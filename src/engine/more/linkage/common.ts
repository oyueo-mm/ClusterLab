/** Shared parts of the linkage group: distances, spanning trees, balls, eigenvectors. */
import type { Point } from "../../types";
import { dist, disjoint, type narrator } from "../kit";
import { eigenSymmetric } from "../centroid/common";
import { groupsOf } from "../hierarchy/common";

export type Say = ReturnType<typeof narrator>;
export interface Link {
  a: number;
  b: number;
  weight: number;
}
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export function distanceMatrix(rows: number[][]): Float64Array[] {
  const d = rows.map(() => new Float64Array(rows.length));
  for (let i = 0; i < rows.length; i++)
    for (let j = 0; j < i; j++) d[i][j] = d[j][i] = dist(rows[i], rows[j]);
  return d;
}
/** Prim's minimum spanning tree in the order the edges are found. */
export function spanningTree(rows: number[][]): Link[] {
  const n = rows.length,
    near = new Float64Array(n).fill(Infinity),
    from = new Int32Array(n),
    inside = new Uint8Array(n),
    links: Link[] = [];
  let at = 0;
  inside[0] = 1;
  while (links.length < n - 1) {
    let next = -1;
    for (let j = 0; j < n; j++) {
      if (inside[j]) continue;
      const d = dist(rows[at], rows[j]);
      if (d < near[j]) {
        near[j] = d;
        from[j] = at;
      }
      if (next < 0 || near[j] < near[next]) next = j;
    }
    links.push({ a: from[next], b: next, weight: near[next] });
    inside[next] = 1;
    at = next;
  }
  return links;
}
/** Shows the tree growing in about eight pieces. */
export function growTree(say: Say, tree: Link[], parts = 8) {
  const size = Math.max(1, Math.ceil(tree.length / parts));
  for (let end = size; ; end += size) {
    const shown = tree.slice(0, end),
      last = shown[shown.length - 1];
    say(
      "mst",
      "tree",
      end >= tree.length
        ? "모든 점이 가장 짧은 간선들로 이어졌습니다."
        : `아직 떨어진 점 가운데 가장 가까운 점을 잇습니다. 거리 ${last.weight.toFixed(3)}`,
      { edges: shown, focus: [last.a, last.b] },
      { facts: { 간선: shown.length } },
    );
    if (end >= tree.length) return;
  }
}
/** Connected components of the graph on n nodes, in order of first appearance. */
export function components(n: number, links: { a: number; b: number }[]) {
  const sets = disjoint(n);
  for (const l of links) sets.union(l.a, l.b);
  return groupsOf(range(n).map((i) => sets.find(i)));
}
/** Boundary of a ball on the canvas; `at` maps an original row to the canvas. */
export const ball = (
  center: number[],
  radius: number,
  at: (row: number[]) => Point,
): Point[] =>
  range(41).map((i) => {
    const row = [...center],
      angle = (i * Math.PI) / 20;
    row[0] += radius * Math.cos(angle);
    if (row.length > 1) row[1] += radius * Math.sin(angle);
    return at(row);
  });
/** The `count` leading eigenpairs by |λ| or by λ; `vectors[j]` belongs to `values[j]`. */
export function leading(matrix: number[][], count: number, magnitude = false) {
  const { values, vectors } = eigenSymmetric(matrix),
    size = (j: number) => (magnitude ? Math.abs(values[j]) : values[j]),
    order = range(values.length)
      .sort((a, b) => size(b) - size(a) || b - a)
      .slice(0, count);
  return {
    values: order.map((j) => values[j]),
    vectors: order.map((j) => Array.from(vectors[j])),
  };
}
/** D^-1/2 W D^-1/2; rows without any weight stay zero. */
export function symmetricNormalized(w: number[][]) {
  const root = w.map((row) => Math.sqrt(row.reduce((a, b) => a + b, 0)));
  return w.map((row, i) =>
    row.map((v, j) => (v ? v / (root[i] * root[j]) : 0)),
  );
}
/** Heaviest `most` pairs of a symmetric weight matrix, for drawing only. */
export function heaviest(w: ArrayLike<number>[], most: number): Link[] {
  const links: Link[] = [];
  for (let i = 0; i < w.length; i++)
    for (let j = 0; j < i; j++)
      if (w[i][j] > 1e-6) links.push({ a: j, b: i, weight: w[i][j] });
  return links.sort((x, y) => y.weight - x.weight).slice(0, most);
}
export const integer = (value: number, least: number, name: string) => {
  if (!Number.isSafeInteger(value) || value < least)
    throw new Error(`${name} ${least} 이상의 정수여야 합니다.`);
  return value;
};
export const above = (value: number, name: string, least = 0) => {
  if (!Number.isFinite(value) || value <= least)
    throw new Error(`${name} ${least}보다 커야 합니다.`);
  return value;
};
