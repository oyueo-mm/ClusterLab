/**
 * DOC: Procopiuc, Jones, Agarwal & Murali (2002), A Monte Carlo Algorithm for Fast
 * Projective Clustering. A random pivot and a small random sample propose the bounded
 * attributes; the box of half-width w with the best μ(|C|, |D|) = |C| (1/β)^|D| wins,
 * its points are removed and the search repeats.
 * The trial counts 2/α and (2/α)^r ln 4 are those of the paper, but the total for one
 * cluster is capped at 400 000 trials to stay interactive. The same pivot and attribute
 * set always give the same box, so repeated proposals are not recounted. Boxes
 * that bound no attribute are ignored.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { narrator, projector, rowsOf } from "../kit";
import { axes, type Cell } from "./common";

export const TRIALS = 400_000;
export function plan(alpha: number, beta: number, d: number) {
  const r = Math.max(
      1,
      Math.ceil(Math.log(2 * d) / Math.log(1 / (2 * beta)) - 1e-9),
    ),
    outer = Math.ceil(2 / alpha - 1e-9),
    wanted = Math.ceil((2 / alpha) ** r * Math.log(4)),
    inner = Math.max(1, Math.min(wanted, Math.floor(TRIALS / outer)));
  return { r, outer, inner, wanted };
}
export const quality = (size: number, dims: number, beta: number) =>
  size * (1 / beta) ** dims;
interface Box {
  pivot: number;
  dims: number[];
  ids: number[];
  value: number;
}
export const doc: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    { alpha, beta, bandwidth: w } = o,
    project = projector(points, rows),
    rng = random(o.seed),
    say = narrator(r);
  if (!(alpha > 0 && alpha <= 1) || !(beta > 0 && beta < 0.5) || !(w > 0))
    throw new Error("α는 0~1, β는 0~0.5, 상자 반너비는 0보다 커야 합니다.");
  if (d > 50) throw new Error("DOC는 50개 축까지 계산합니다.");
  const run = plan(alpha, beta, d),
    least = alpha * n;
  const low = rows[0].map((_, j) => Math.min(...rows.map((v) => v[j]))),
    high = rows[0].map((_, j) => Math.max(...rows.map((v) => v[j])));
  const rectangle = (box: Box, label: number): Cell => {
    const p = rows[box.pivot],
      side = (j: number, sign: number) =>
        box.dims.includes(j) ? p[j] + sign * w : sign < 0 ? low[j] : high[j];
    const a = project(p.map((_, j) => side(j, -1))),
      b = project(p.map((_, j) => side(j, 1)));
    return {
      x: a.x,
      y: d > 1 ? a.y : a.y - 0.02,
      w: b.x - a.x,
      h: d > 1 ? b.y - a.y : 0.04,
      label,
    };
  };
  let labels = rows.map(() => -2),
    left = rows.map((_, i) => i);
  const done: Box[] = [];
  const table = () => ({
    title: "군집을 묶는 축",
    columns: ["군집", "점", "축", "품질"],
    rows: done.map((c, i) => [i + 1, c.ids.length, axes(c.dims), c.value]),
  });
  say(
    "initialize",
    "start",
    `한 변이 ${2 * w}인 상자를 옮겨 가며 점 ${Math.ceil(least)}개 이상을 담는 곳을 찾습니다.`,
    { labels },
    {
      facts: {
        "표본 크기 r": run.r,
        "기준점 시도": run.outer,
        "기준점마다 표본": run.inner,
      },
    },
  );
  while (done.length < o.k && left.length >= Math.max(2, least)) {
    const id = done.length,
      size = Math.min(run.r, left.length);
    let best: Box | undefined;
    for (let outer = 0; outer < run.outer; outer++) {
      const pivot = left[Math.floor(rng() * left.length)],
        p = rows[pivot],
        tried = new Set<number>();
      let improved = false;
      for (let trial = 0; trial < run.inner; trial++) {
        const sample: number[] = [];
        while (sample.length < size) {
          const q = left[Math.floor(rng() * left.length)];
          if (!sample.includes(q)) sample.push(q);
        }
        let key = 0;
        const dims: number[] = [];
        for (let j = 0; j < d; j++)
          if (sample.every((q) => Math.abs(rows[q][j] - p[j]) <= w)) {
            dims.push(j);
            key += 2 ** j;
          }
        if (!dims.length || tried.has(key)) continue;
        tried.add(key);
        const ids = left.filter((i) =>
          dims.every((j) => Math.abs(rows[i][j] - p[j]) <= w),
        );
        if (ids.length < least) continue;
        const value = quality(ids.length, dims.length, beta);
        if (best && value <= best.value) continue;
        best = { pivot, dims, ids, value };
        improved = true;
        const inside = new Set(ids);
        say(
          "dimension",
          "candidate",
          `더 좋은 상자입니다. ${axes(dims)}을 묶고 점 ${ids.length}개를 담습니다.`,
          {
            focus: [pivot],
            labels: labels.map((l, i) => (inside.has(i) ? id : l)),
          },
          {
            cells: [
              ...done.map((c, i) => rectangle(c, i)),
              rectangle(best, id),
            ],
            facts: {
              "기준점 시도": `${outer + 1}/${run.outer}`,
              "담은 점": ids.length,
              "묶은 축": dims.length,
              품질: value,
            },
          },
        );
      }
      if (!improved && outer % Math.ceil(run.outer / 6) === 0)
        say(
          "visit",
          "pivot",
          "이 기준점 둘레에서는 더 좋은 상자가 나오지 않습니다.",
          { focus: [pivot] },
          {},
        );
    }
    if (!best) {
      say(
        "prune",
        "stop",
        `남은 점에서는 ${Math.ceil(least)}개 이상을 담는 상자를 찾지 못해 멈춥니다.`,
        { focus: [] },
      );
      break;
    }
    const inside = new Set(best.ids);
    done.push(best);
    labels = labels.map((l, i) => (inside.has(i) ? id : l));
    left = left.filter((i) => !inside.has(i));
    say(
      "extract",
      "cluster",
      `가장 좋은 상자를 ${id + 1}번째 군집으로 정하고 그 점들을 뺍니다. 남은 점은 ${left.length}개입니다.`,
      { labels, focus: [] },
      { cells: done.map((c, i) => rectangle(c, i)), table: table() },
    );
  }
  labels = labels.map((l) => Math.max(l, -1));
  say(
    "finish",
    "done",
    `군집 ${done.length}개를 찾았습니다. 어느 상자에도 없는 점 ${left.length}개는 노이즈입니다.`,
    { labels, focus: [] },
    {},
    { clusters: done.length },
  );
};
