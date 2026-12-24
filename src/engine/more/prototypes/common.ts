/** Small helpers shared by this group. */
import type { Dataset } from "../../dataset";
import type { Point } from "../../types";
import { sse } from "../centroid/common";

const flatten = (rows: number[][]) => {
  const d = rows[0].length,
    out = new Float64Array(rows.length * d);
  rows.forEach((row, i) => out.set(row, i * d));
  return out;
};
export interface Lloyd {
  labels: number[];
  centers: number[][];
  error: number;
}
/**
 * Lloyd's iterations from given centers until no row changes its center. `watch`
 * sees every assignment with the centers that made it and the means that follow.
 */
export function lloyd(
  rows: number[][],
  start: number[][],
  limit: number,
  watch?: (labels: number[], centers: number[][]) => void,
): Lloyd {
  const n = rows.length,
    d = rows[0].length,
    k = start.length,
    x = flatten(rows),
    centers = flatten(start),
    labels = new Int32Array(n).fill(-1),
    sizes = new Float64Array(k),
    sums = new Float64Array(k * d);
  /** Nearest center of every row; true when a label changed. */
  const assign = () => {
    let changed = false;
    for (let i = 0; i < n; i++) {
      let best = 0,
        least = Infinity;
      for (let c = 0; c < k; c++) {
        let s = 0;
        for (let a = i * d, b = c * d, end = a + d; a < end; a++, b++) {
          const v = x[a] - centers[b];
          s += v * v;
        }
        if (s < least) {
          least = s;
          best = c;
        }
      }
      if (labels[i] !== best) {
        labels[i] = best;
        changed = true;
      }
    }
    return changed;
  };
  const table = () =>
    start.map((_, c) => Array.from(centers.subarray(c * d, (c + 1) * d)));
  assign();
  for (let t = 0; t < limit; t++) {
    sizes.fill(0);
    sums.fill(0);
    for (let i = 0; i < n; i++) {
      const c = labels[i];
      sizes[c]++;
      for (let a = 0; a < d; a++) sums[c * d + a] += x[i * d + a];
    }
    // An empty cluster keeps its center.
    for (let c = 0; c < k; c++)
      if (sizes[c])
        for (let a = 0; a < d; a++)
          centers[c * d + a] = sums[c * d + a] / sizes[c];
    watch?.(Array.from(labels), table());
    if (!assign()) break;
  }
  const last = Array.from(labels),
    means = table();
  return { labels: last, centers: means, error: sse(rows, last, means) };
}
/** Column names of the dataset, or plain words for the two axes of the canvas. */
export const columnNames = (d: number, input?: Dataset) =>
  Array.from(
    { length: d },
    (_, j) =>
      (input && "featureNames" in input
        ? input.featureNames?.[j]
        : undefined) ?? (d === 2 ? ["가로", "세로"][j] : `열 ${j + 1}`),
  );
/** Closed outline of an axis-parallel ellipse. */
export const ring = (at: Point, rx: number, ry: number, parts = 48): Point[] =>
  Array.from({ length: parts + 1 }, (_, a) => {
    const angle = (2 * Math.PI * a) / parts;
    return { x: at.x + rx * Math.cos(angle), y: at.y + ry * Math.sin(angle) };
  });
/** Closed convex outline of points on the canvas (Andrew's monotone chain). */
export function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const { x, y } of list) {
      while (out.length > 1) {
        const a = out[out.length - 2],
          b = out[out.length - 1];
        if ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) > 0) break;
        out.pop();
      }
      out.push({ x, y });
    }
    return out;
  };
  return [...half(sorted), ...half(sorted.reverse()).slice(1)];
}
/** Solves A x = b by elimination with row pivoting; undefined when A is singular. */
export function linearSolve(a: number[][], b: number[]): number[] | undefined {
  const n = b.length,
    m = a.map((row, i) => [...row, b[i]]),
    size = Math.max(...a.flat().map(Math.abs));
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++)
      if (Math.abs(m[i][c]) > Math.abs(m[p][c])) p = i;
    if (!(Math.abs(m[p][c]) > 1e-12 * size)) return undefined;
    [m[c], m[p]] = [m[p], m[c]];
    for (let i = c + 1; i < n; i++) {
      const f = m[i][c] / m[c][c];
      for (let j = c; j <= n; j++) m[i][j] -= f * m[c][j];
    }
  }
  const x = Array(n).fill(0) as number[];
  for (let i = n - 1; i >= 0; i--) {
    let s = m[i][n];
    for (let j = i + 1; j < n; j++) s -= m[i][j] * x[j];
    x[i] = s / m[i][i];
  }
  return x;
}
