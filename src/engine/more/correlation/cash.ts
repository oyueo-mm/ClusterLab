/**
 * CASH: Achtert, Böhm, David, Kröger & Zimek (2008), Global Correlation Clustering
 * Based on the Hough Transform (Statistical Analysis and Data Mining 1(3)).
 * Every 2D point becomes the curve f(a) = x cos a + y sin a of all lines through it.
 * The (angle, distance) space is cut into distance slices no wider than `jitter`, and
 * the angle of the interval crossed by most curves is halved until `level`.
 * Reductions: 2D data only, so there is no recursion into lower-dimensional flats.
 * Search is strictly best-first; ELKI dives into the better child and may miss the best
 * interval. Splitting clusters on a slice border are repaired by refitting a line and
 * collecting unassigned points within jitter/2, ELKI's optional "adjust" step.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { narrator, NOISE, rowsOf, UNSEEN } from "../kit";
import { flat, minus, pca, residual } from "./common";

export interface Interval {
  from: number;
  to: number;
  low: number;
  high: number;
  level: number;
  ids: number[];
}
/** Exact range of x cos a + y sin a for a in [from, to], a part of [0, pi]. */
export function curveRange(p: number[], from: number, to: number) {
  const f = (a: number) => p[0] * Math.cos(a) + p[1] * Math.sin(a),
    size = Math.hypot(p[0], p[1]);
  let low = Math.min(f(from), f(to)),
    high = Math.max(f(from), f(to));
  const top = Math.atan2(p[1], p[0]);
  for (const [angle, value] of [
    [top, size],
    [top - Math.PI, -size],
    [top + Math.PI, -size],
  ])
    if (angle >= from && angle <= to) {
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  return [low, high];
}
const crossing = (
  rows: number[][],
  ids: number[],
  from: number,
  to: number,
  low: number,
  high: number,
) =>
  ids.filter((i) => {
    const [a, b] = curveRange(rows[i], from, to);
    return a <= high && b >= low;
  });

export const cash: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    say = narrator(r);
  if (rows[0].length !== 2)
    throw new Error("이 CASH는 2차원 점에서 직선을 찾습니다.");
  const all = rows.map((_, i) => i),
    ranges = rows.map((p) => curveRange(p, 0, Math.PI)),
    low = Math.min(...ranges.map((v) => v[0])),
    high = Math.max(...ranges.map((v) => v[1])),
    slices = Math.max(1, Math.ceil((high - low) / o.epsilon));
  if (slices > 2000)
    throw new Error("띠 폭이 데이터 크기에 비해 너무 좁습니다. 폭을 키우세요.");
  const thick = (high - low) / slices || o.epsilon;
  /** The visible piece of the line x cos a + y sin a = delta. */
  const middle = {
    x: rows.reduce((s, v) => s + v[0], 0) / n,
    y: rows.reduce((s, v) => s + v[1], 0) / n,
  };
  const size = Math.max(
    ...rows.map((v) => Math.hypot(v[0] - middle.x, v[1] - middle.y)),
    0.05,
  );
  const line = (a: number, delta: number): Point[] => {
    const c = Math.cos(a),
      s = Math.sin(a),
      gap = delta - middle.x * c - middle.y * s;
    return [-size, size].map((t) => ({
      x: middle.x + gap * c - t * s,
      y: middle.y + gap * s + t * c,
    }));
  };
  const band = (v: Interval) =>
    [v.from, v.to].flatMap((a) =>
      [v.low, v.high].map((delta) => ({
        points: line(a, delta),
        dashed: true,
      })),
    );
  let left = all;
  const grid = () =>
    Array.from({ length: 10 }, (_, y) =>
      Array.from(
        { length: 10 },
        (_, x) =>
          crossing(
            rows,
            left,
            ((x + 0.5) * Math.PI) / 10,
            ((x + 0.5) * Math.PI) / 10,
            low + (y * (high - low)) / 10,
            low + ((y + 1) * (high - low)) / 10,
          ).length,
      ),
    );
  const matrix = () => ({
    title: "후보 직선에 걸린 점 수 (세로 거리 10칸, 가로 각도 10칸)",
    values: grid(),
  });
  say(
    "initialize",
    "transform",
    "점마다 그 점을 지나는 모든 직선을 각도와 거리의 곡선으로 바꿉니다.",
    { focus: [] },
    { matrix: matrix(), facts: { "거리 칸": slices, "칸 너비": thick } },
  );
  let heap: Interval[] = [];
  const add = (v: Omit<Interval, "ids">, ids: number[]) => {
    const kept = crossing(rows, ids, v.from, v.to, v.low, v.high);
    if (kept.length >= o.minPts) heap.push({ ...v, ids: kept });
    return kept.length;
  };
  for (let s = 0; s < slices; s++)
    add(
      {
        from: 0,
        to: Math.PI,
        low: low + s * thick,
        high:
          s === slices - 1
            ? Math.max(high, low + slices * thick)
            : low + (s + 1) * thick,
        level: 0,
      },
      left,
    );
  say(
    "grid",
    "slices",
    `거리 축을 ${slices}칸으로 나누고, 점 ${o.minPts}개 이상이 지나는 ${heap.length}칸을 남깁니다.`,
  );
  const labels = Array<number>(n).fill(UNSEEN),
    found: ReturnType<typeof flat> = [];
  let splits = 0,
    clusters = 0;
  while (heap.length) {
    // Children never hold more curves than their parent, so the first interval popped
    // at the final level has the most curves of all.
    let best = 0;
    heap.forEach((v, i) => {
      const b = heap[best];
      if (
        v.ids.length > b.ids.length ||
        (v.ids.length === b.ids.length && v.level > b.level)
      )
        best = i;
    });
    const [v] = heap.splice(best, 1);
    if (v.level < o.level) {
      const half = (v.from + v.to) / 2,
        base = { low: v.low, high: v.high, level: v.level + 1 };
      const a = add({ ...base, from: v.from, to: half }, v.ids),
        b = add({ ...base, from: half, to: v.to }, v.ids);
      splits++;
      if (splits <= 4 || splits % 25 === 0 || v.level === o.level - 1)
        say(
          "split",
          "halve",
          `각도 구간을 반으로 나눕니다. ${v.ids.length}개 중 왼쪽에 ${a}개, 오른쪽에 ${b}개가 남습니다.`,
          { focus: v.ids },
          {
            curves: [...found, ...band(v)],
            facts: {
              깊이: v.level + 1,
              "남은 구간": heap.length,
              "반으로 나눈 횟수": splits,
            },
          },
        );
      continue;
    }
    say(
      "density",
      "interval",
      `곡선 ${v.ids.length}개가 겹친 구간을 찾았습니다. 가장 촘촘한 후보입니다.`,
      { focus: v.ids },
      { curves: [...found, ...band(v)] },
    );
    const model = pca(rows, v.ids),
      axes = model.axes.slice(0, 1),
      picked = new Set(v.ids);
    for (const i of left)
      if (residual(minus(rows[i], model.mean), axes) <= (thick / 2) ** 2)
        picked.add(i);
    const ids = [...picked].sort((a, b) => a - b),
      label = clusters++;
    ids.forEach((i) => (labels[i] = label));
    found.push(...flat(rows, ids, 1, (p) => ({ x: p[0], y: p[1] }), label));
    left = left.filter((i) => !picked.has(i));
    heap = heap.flatMap((w) => {
      const kept = w.ids.filter((i) => !picked.has(i));
      return kept.length >= o.minPts ? [{ ...w, ids: kept }] : [];
    });
    say(
      "assign",
      "cluster",
      `직선을 다시 맞추고 점 ${ids.length}개를 군집 ${label + 1}로 묶어 덜어 냅니다.`,
      { labels: [...labels], focus: [] },
      {
        curves: [...found],
        matrix: matrix(),
        facts: { 군집: clusters, "남은 점": left.length },
      },
    );
  }
  left.forEach((i) => (labels[i] = NOISE));
  say(
    "finish",
    "done",
    clusters
      ? `직선 ${clusters}개를 찾았고, 남은 점 ${left.length}개는 노이즈입니다.`
      : `점 ${o.minPts}개 이상을 지나는 직선이 없습니다.`,
    { labels: [...labels], focus: [] },
    { curves: [...found] },
    { clusters, noise: left.length },
  );
};
