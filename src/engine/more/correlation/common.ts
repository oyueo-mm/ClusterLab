import { symmetricEigen } from "../../linalg";
import type { Dataset } from "../../dataset";
import type { Point } from "../../types";
import type { StepsAnalysis } from "../stepsTypes";
import { meanOf, NOISE, UNSEEN, type narrator } from "../kit";

type Curve = NonNullable<StepsAnalysis["curves"]>[number];
export type Say = ReturnType<typeof narrator>;

export interface LocalPca {
  mean: number[];
  /** Largest first. */
  values: number[];
  /** axes[i] is the unit eigenvector of values[i]. */
  axes: number[][];
}
/** Covariance (divided by the row count) around the mean, diagonalised. */
export function pca(rows: number[][], ids: number[]): LocalPca {
  const mean = meanOf(rows, ids),
    d = mean.length;
  const cov = Array.from({ length: d }, () => Array<number>(d).fill(0));
  for (const i of ids)
    for (let a = 0; a < d; a++)
      for (let b = a; b < d; b++)
        cov[a][b] += (rows[i][a] - mean[a]) * (rows[i][b] - mean[b]);
  for (let a = 0; a < d; a++)
    for (let b = a; b < d; b++) cov[b][a] = cov[a][b] /= ids.length;
  const { values, vectors } = symmetricEigen(cov);
  const order = values.map((_, j) => j).reverse();
  return {
    mean,
    values: order.map((j) => Math.max(0, values[j])),
    axes: order.map((j) => vectors.map((row) => row[j])),
  };
}
export const dot = (a: number[], b: number[]) =>
  a.reduce((s, v, j) => s + v * b[j], 0);
export const minus = (a: number[], b: number[]) => a.map((v, j) => v - b[j]);
/** Squared length of `v` left after removing the span of orthonormal `axes`. */
export const residual = (v: number[], axes: number[][]) =>
  Math.max(
    0,
    axes.reduce((s, axis) => s - dot(v, axis) ** 2, dot(v, v)),
  );
/** Fewest leading axes that explain the share `alpha`; coinciding points give 0. */
export function correlationDimension(values: number[], alpha: number) {
  const total = values.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (sum / total >= alpha - 1e-12) return i + 1;
  }
  return values.length;
}
/** The k nearest rows, the row itself first; ties by index. */
export function nearest(rows: number[][], i: number, k: number) {
  const far = rows.map((r) => dot(minus(r, rows[i]), minus(r, rows[i])));
  far[i] = -1;
  return far
    .map((_, j) => j)
    .sort((a, b) => far[a] - far[b] || a - b)
    .slice(0, k);
}

function solve(a: number[][], b: number[]) {
  const n = b.length,
    m = a.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++)
      if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < n; r++)
      if (r !== c) {
        const f = m[r][c] / m[c][c];
        for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k];
      }
  }
  return m.map((row, i) => row[n] / row[i]);
}
/**
 * Original coordinates to the canvas. Displays are affine views of the rows, so the
 * map is recovered by least squares; 2D points are their own display.
 */
export function canvas(points: Point[], rows: number[][], input?: Dataset) {
  if (!input) return (v: number[]): Point => ({ x: v[0], y: v[1] });
  const mean = meanOf(
      rows,
      rows.map((_, i) => i),
    ),
    d = mean.length;
  const gram = Array.from({ length: d }, () => Array<number>(d).fill(0));
  const right = { x: Array<number>(d).fill(0), y: Array<number>(d).fill(0) };
  const middle = {
    x: points.reduce((s, p) => s + p.x, 0) / points.length,
    y: points.reduce((s, p) => s + p.y, 0) / points.length,
  };
  rows.forEach((row, i) => {
    const v = minus(row, mean);
    for (let a = 0; a < d; a++) {
      right.x[a] += v[a] * (points[i].x - middle.x);
      right.y[a] += v[a] * (points[i].y - middle.y);
      for (let b = 0; b < d; b++) gram[a][b] += v[a] * v[b];
    }
  });
  const ridge = 1e-9 * (1e-9 + gram.reduce((s, row, a) => s + row[a], 0));
  gram.forEach((row, a) => (row[a] += ridge));
  const x = solve(gram, right.x),
    y = solve(gram, right.y);
  return (row: number[]): Point => {
    const v = minus(row, mean);
    return { x: middle.x + dot(v, x), y: middle.y + dot(v, y) };
  };
}
const along = (mean: number[], steps: [number[], number][]) =>
  steps.reduce((v, [axis, t]) => v.map((c, j) => c + t * axis[j]), mean);
/** The flat a set of rows lies on: a segment for a line, an outline for a plane. */
export function flat(
  rows: number[][],
  ids: number[],
  dimension: number,
  at: (row: number[]) => Point,
  label?: number,
  dashed?: boolean,
): Curve[] {
  if (!ids.length || dimension < 1 || rows[0].length < 2) return [];
  const { mean, axes } = pca(rows, ids);
  const reach = axes.slice(0, 2).map((axis) => {
    const t = ids.map((i) => dot(minus(rows[i], mean), axis));
    return [Math.min(...t), Math.max(...t)];
  });
  const [u, v] = axes,
    [a, b] = reach;
  const corners: number[][] =
    dimension === 1
      ? a.map((t) => along(mean, [[u, t]]))
      : [
          [a[0], b[0]],
          [a[1], b[0]],
          [a[1], b[1]],
          [a[0], b[1]],
          [a[0], b[0]],
        ].map(([s, t]) =>
          along(mean, [
            [u, s],
            [v, t],
          ]),
        );
  return [
    {
      points: corners.map(at),
      ...(label === undefined ? {} : { label }),
      ...(dashed ? { dashed } : {}),
    },
  ];
}
/** A short tick through a point along its main local direction. */
export const tick = (
  row: number[],
  model: LocalPca,
  at: (row: number[]) => Point,
  half = 0.014,
): Curve => ({
  points: [-half, half].map((t) => at(along(row, [[model.axes[0], t]]))),
});
export const members = (labels: number[], label: number) =>
  labels.flatMap((l, i) => (l === label ? [i] : []));

/**
 * Generalized DBSCAN (Sander et al., 1998): neighbourhoods and the core test are given.
 * `neighbors` contain the point itself. Core points expand, the rest become borders.
 */
export function gdbscan(
  neighbors: number[][],
  core: boolean[],
  say: Say,
  finished: (label: number, labels: number[]) => Partial<StepsAnalysis>,
  what: string,
) {
  const n = neighbors.length,
    labels = Array<number>(n).fill(UNSEEN),
    stride = Math.max(1, Math.ceil(n / 200));
  const roles = () =>
    labels.map((l, i) =>
      l === UNSEEN
        ? "unvisited"
        : l < 0
          ? "noise"
          : core[i]
            ? "core"
            : "border",
    );
  let cluster = 0,
    grown = 0;
  for (let start = 0; start < n; start++) {
    if (labels[start] !== UNSEEN || !core[start]) continue;
    const queue = [start];
    labels[start] = cluster;
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      if (!core[i]) continue;
      let added = 0;
      for (const j of neighbors[i])
        if (labels[j] < 0) {
          labels[j] = cluster;
          queue.push(j);
          added++;
        }
      if (added && grown++ % stride === 0)
        say(
          "expand",
          "expand",
          i === start
            ? `점 ${i + 1}에서 군집 ${cluster + 1}을 시작합니다. ${what} ${added}개를 붙입니다.`
            : `점 ${i + 1}의 ${what} ${added}개를 군집 ${cluster + 1}에 붙입니다.`,
          { labels: [...labels], roles: roles(), focus: [i] },
          { facts: { 군집: cluster + 1, "찾은 점": queue.length } },
        );
    }
    say(
      "extract",
      "cluster",
      `더 붙일 점이 없습니다. 군집 ${cluster + 1}은 점 ${queue.length}개입니다.`,
      { labels: [...labels], roles: roles(), focus: [] },
      finished(cluster, labels),
    );
    cluster++;
  }
  labels.forEach((l, i) => {
    if (l === UNSEEN) labels[i] = NOISE;
  });
  const noise = members(labels, NOISE).length;
  say(
    "assign",
    "noise",
    noise
      ? `어느 군집에도 붙지 않은 점 ${noise}개는 노이즈입니다.`
      : "노이즈로 남은 점이 없습니다.",
    { labels: [...labels], roles: roles(), focus: [] },
    { facts: { 군집: cluster, 노이즈: noise } },
  );
  return { labels, count: cluster };
}
/** Every row's local model, with ticks appearing in about a dozen batches. */
export function localModels<T extends { pca: LocalPca; strong: number }>(
  rows: number[][],
  at: (row: number[]) => Point,
  say: Say,
  fit: (i: number) => { model: T; ids: number[]; radius: number },
  describe: (i: number, model: T) => string,
): { models: T[]; ticks: Curve[] } {
  const n = rows.length,
    d = rows[0].length,
    models: T[] = [],
    ticks: Curve[] = [],
    batch = Math.max(1, Math.ceil(n / 12));
  rows.forEach((row, i) => {
    const { model, ids, radius } = fit(i);
    models.push(model);
    if (model.strong > 0 && model.strong < d)
      ticks.push(tick(row, model.pca, at));
    if (i < 4 || (i + 1) % batch === 0 || i === n - 1)
      say(
        "eigen",
        "local",
        describe(i, model),
        { focus: [i, ...ids.filter((j) => j !== i)], radius },
        { curves: [...ticks], facts: { "방향을 구한 점": i + 1 } },
      );
  });
  return { models, ticks };
}
