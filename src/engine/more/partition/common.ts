/** Small helpers shared by the variants of K-Means in this group. */
import type { Center, Point } from "../../types";
import { batches, nearest, range } from "../centroid/common";
import { UNSEEN } from "../kit";

export const seedOf = (seed: number, run: number) => (seed + run * 7919) >>> 0;

/**
 * Cluster numbers are arbitrary. Returns `order` with `order[new] = old`, chosen
 * greedily by overlap with `before`, so that a new start or generation keeps the
 * colours of the state on screen.
 */
export function matchOrder(before: number[], labels: number[], k: number) {
  const shared = range(k).map(() => Array(k).fill(0) as number[]);
  labels.forEach((l, i) => {
    if (l >= 0 && before[i] >= 0 && before[i] < k) shared[l][before[i]]++;
  });
  const pairs = shared
    .flatMap((row, old) => row.map((size, now) => ({ size, old, now })))
    .sort((a, b) => b.size - a.size || a.old - b.old || a.now - b.now);
  const order = Array(k).fill(-1) as number[],
    used = new Set<number>();
  for (const { old, now } of pairs)
    if (order[now] < 0 && !used.has(old)) {
      order[now] = old;
      used.add(old);
    }
  return order;
}
export function reorder(labels: number[], order: number[]) {
  const now = new Map(order.map((old, i) => [old, i]));
  return labels.map((l) => (l < 0 ? l : now.get(l)!));
}
/** Closes gaps left by empty clusters without changing the order of the others. */
export function closeGaps(labels: number[]) {
  const kept = [...new Set(labels.filter((l) => l >= 0))].sort((a, b) => a - b);
  return { kept, labels: labels.map((l) => (l < 0 ? l : kept.indexOf(l))) };
}
/** Covariance for the canvas, or nothing for fewer than three members. */
export function ellipse(points: Point[], ids: number[]): Center["cov"] {
  if (ids.length < 3) return undefined;
  const x = ids.reduce((s, i) => s + points[i].x, 0) / ids.length,
    y = ids.reduce((s, i) => s + points[i].y, 0) / ids.length;
  let a = 0,
    b = 0,
    c = 0;
  for (const i of ids) {
    a += (points[i].x - x) ** 2;
    b += (points[i].x - x) * (points[i].y - y);
    c += (points[i].y - y) ** 2;
  }
  return [a / ids.length + 1e-9, b / ids.length, c / ids.length + 1e-9];
}
/** First pass over the rows in visible portions; later passes are one state. */
export function firstPass(
  home: number[],
  show: (labels: number[], batch: number[]) => void,
  parts = 24,
) {
  let labels = home.map(() => UNSEEN);
  for (const batch of batches(range(home.length), parts)) {
    labels = [...labels];
    for (const i of batch) labels[i] = home[i];
    show(labels, batch);
  }
}
export const homes = (rows: number[][], centers: number[][]) =>
  rows.map((row) => nearest(row, centers));
export const members = (labels: number[], label: number) =>
  range(labels.length).filter((i) => labels[i] === label);

// --- small dense algebra -----------------------------------------------------
export const dot = (a: number[], b: number[]) => {
  let s = 0;
  for (let j = 0; j < a.length; j++) s += a[j] * b[j];
  return s;
};
/** Σ (x−m)(x−m)ᵀ over the given rows. */
export function scatter(rows: number[][], ids: number[], mean: number[]) {
  const d = mean.length,
    s = mean.map(() => Array(d).fill(0) as number[]);
  for (const i of ids)
    for (let a = 0; a < d; a++) {
      const u = rows[i][a] - mean[a];
      for (let b = 0; b <= a; b++) s[a][b] += u * (rows[i][b] - mean[b]);
    }
  for (let a = 0; a < d; a++) for (let b = 0; b < a; b++) s[b][a] = s[a][b];
  return s;
}
/** Sum of the scatter matrices around the own center. */
export function within(
  rows: number[][],
  labels: number[],
  centers: number[][],
) {
  const total = rows[0].map(() => rows[0].map(() => 0));
  centers.forEach((c, l) =>
    scatter(rows, members(labels, l), c).forEach((row, a) =>
      row.forEach((v, b) => (total[a][b] += v)),
    ),
  );
  return total;
}
/** Random orthonormal basis (rows are the axes), by Gram–Schmidt on normals. */
export function randomBasis(d: number, normal: () => number) {
  const axes: number[][] = [];
  while (axes.length < d) {
    let v = Array.from({ length: d }, normal);
    for (let twice = 0; twice < 2; twice++)
      for (const e of axes) {
        const s = dot(v, e);
        v = v.map((x, j) => x - s * e[j]);
      }
    const length = Math.sqrt(dot(v, v));
    if (length > 1e-8) axes.push(v.map((x) => x / length));
  }
  return axes;
}
export const project = (rows: number[][], axes: number[][]) =>
  rows.map((row) => axes.map((e) => dot(row, e)));
