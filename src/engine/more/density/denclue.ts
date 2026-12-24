/**
 * DENCLUE: Hinneburg & Keim (1998), An Efficient Approach to Clustering in Large
 * Multimedia Databases with Noise, with the self-adjusting hill climbing of
 * DENCLUE 2.0: Hinneburg & Gabriel (2007).
 * Reduced: densities are summed over every point (no map-oriented cube grid), and
 * the "path above the noise level" between attractors is searched along straight
 * hops between data points, so a path that leaves the data can be missed.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import {
  compactLabels,
  disjoint,
  dist,
  NOISE,
  narrator,
  rowsOf,
  sqDist,
  UNSEEN,
} from "../kit";
import { boundsOf, contour, pacer, positive } from "./common";

/** Gaussian kernel density estimate with bandwidth h. */
export function kernelDensity(rows: number[][], h: number) {
  const d = rows[0].length,
    unit = 1 / (rows.length * (2 * Math.PI * h * h) ** (d / 2)),
    scale = -1 / (2 * h * h);
  const at = (x: number[]) => {
    let sum = 0;
    for (const row of rows) sum += Math.exp(sqDist(x, row) * scale);
    return sum * unit;
  };
  /** One uphill step: the kernel-weighted mean of all points. */
  const climb = (x: number[]) => {
    // Offsets are averaged around the nearest exponent, so a remote x cannot give 0/0.
    const e = rows.map((row) => sqDist(x, row) * scale),
      top = Math.max(...e),
      next = Array(d).fill(0) as number[];
    let total = 0;
    rows.forEach((row, i) => {
      const w = Math.exp(e[i] - top);
      total += w;
      for (let j = 0; j < d; j++) next[j] += w * row[j];
    });
    return next.map((v) => v / total);
  };
  return { at, climb };
}
export const denclue: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    h = positive(o.bandwidth, "커널 폭"),
    xi = o.densityThreshold;
  if (!(xi >= 0)) throw new Error("최소 밀도는 0 이상이어야 합니다.");
  const say = narrator(r),
    f = kernelDensity(rows, h);
  const level = contour(
    (x, y) => f.at([x, y]),
    boundsOf(points, 3 * h),
    xi,
  ).map((line) => ({ points: line, dashed: true }));
  let labels = rows.map(() => UNSEEN);
  say("initialize", "seed", "점마다 종 모양의 영향력을 놓습니다.", { labels });
  say(
    "density",
    "level",
    `영향력을 모두 더해 밀도를 만들고, 밀도 ${xi}인 등고선을 그립니다.`,
    {},
    { curves: level, facts: { "커널 폭": h, "최소 밀도": xi } },
  );
  const peaks: { x: number[]; density: number }[] = [],
    owner: number[] = [],
    paths: { points: Point[]; label: number }[] = [];
  const centers = (name: (i: number) => number) =>
    peaks.map((p, id) => ({ x: p.x[0], y: p.x[1], id, label: name(id) }));
  const own = (i: number) => (peaks[i].density >= xi ? i : NOISE);
  const shown = pacer(n, 90, 6);
  rows.forEach((row, i) => {
    let x = row,
      steps = 0;
    const path = [points[i]];
    for (; steps < 500; steps++) {
      const next = f.climb(x),
        moved = dist(next, x);
      x = next;
      if (dist(x, [path.at(-1)!.x, path.at(-1)!.y]) > h / 4)
        path.push({ x: x[0], y: x[1] });
      if (moved < h * 1e-4) break;
    }
    path.push({ x: x[0], y: x[1] });
    let peak = peaks.findIndex((p) => dist(p.x, x) < h / 10);
    if (peak < 0) peak = peaks.push({ x, density: f.at(x) }) - 1;
    owner[i] = peak;
    labels[i] = own(peak);
    paths.push({ points: path, label: labels[i] });
    if (shown(i))
      say(
        "move",
        "climb",
        labels[i] >= 0
          ? `점 ${i + 1}이 ${steps + 1}번 올라 봉우리 ${peak + 1}에 닿습니다. 밀도 ${peaks[peak].density.toFixed(2)}`
          : `점 ${i + 1}이 닿은 봉우리는 밀도 ${peaks[peak].density.toFixed(2)}로 낮아 노이즈입니다.`,
        { labels: [...labels], centers: centers(own), focus: [i] },
        {
          curves: [...level, ...paths],
          facts: { "커널 폭": h, "최소 밀도": xi, 봉우리: peaks.length },
        },
      );
  });
  // A climb never goes down, so a point above xi is already joined to its peak.
  const groups = disjoint(peaks.length),
    nodes = [
      ...peaks.map((p, peak) => ({ x: p.x, density: p.density, peak })),
      ...rows.map((x, i) => ({ x, density: f.at(x), peak: owner[i] })),
    ].filter((v) => v.density >= xi);
  const open = (a: number[], b: number[]) => {
    const parts = Math.max(2, 2 * Math.ceil((2 * dist(a, b)) / h));
    // The middle first: that is where a valley usually lies.
    for (let s = 0; s < parts - 1; s++) {
      const t = (parts / 2 + (s % 2 ? -1 : 1) * Math.ceil(s / 2)) / parts;
      if (f.at(a.map((v, j) => v + t * (b[j] - v))) < xi) return false;
    }
    return true;
  };
  const hops: { a: number; b: number; d: number }[] = [];
  for (let a = 0; a < nodes.length; a++)
    for (let b = a + 1; b < nodes.length; b++)
      if (nodes[a].peak !== nodes[b].peak) {
        const d = dist(nodes[a].x, nodes[b].x);
        if (d <= 6 * h) hops.push({ a, b, d });
      }
  hops.sort((p, q) => p.d - q.d);
  const name = (i: number) => (peaks[i].density >= xi ? groups.find(i) : NOISE);
  for (const { a, b } of hops) {
    const p = nodes[a],
      q = nodes[b];
    if (groups.find(p.peak) === groups.find(q.peak) || !open(p.x, q.x))
      continue;
    groups.union(p.peak, q.peak);
    labels = owner.map(name);
    say(
      "merge",
      "ridge",
      `밀도 ${xi} 아래로 내려가지 않는 길이 있어 봉우리 ${p.peak + 1}과 ${q.peak + 1}을 합칩니다.`,
      {
        labels,
        centers: centers(name),
        focus: [],
      },
      {
        curves: [
          ...level,
          ...paths.map((c, i) => ({ ...c, label: labels[i] })),
        ],
      },
    );
  }
  labels = compactLabels(owner.map(name));
  const count = new Set(labels.filter((l) => l >= 0)).size;
  const best = Array.from({ length: count }, (_, label) =>
    owner
      .filter((_, i) => labels[i] === label)
      .reduce((a, b) => (peaks[b].density > peaks[a].density ? b : a)),
  );
  say(
    "finish",
    "done",
    `봉우리 ${peaks.length}개가 군집 ${count}개로 정리되었습니다.`,
    {
      labels,
      focus: [],
      centers: best.map((id, label) => ({
        x: peaks[id].x[0],
        y: peaks[id].x[1],
        id,
        label,
      })),
    },
    {
      curves: [...level, ...paths.map((c, i) => ({ ...c, label: labels[i] }))],
    },
    { attractors: peaks.length, clusters: count },
  );
};
