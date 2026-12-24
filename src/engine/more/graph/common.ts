import type { Dataset } from "../../dataset";
import type { EventKind, Params, Point, State } from "../../types";
import type { Recorder } from "../../trace";
import type { Bicluster, MatrixAnalysis } from "../../matrixTypes";
import { symmetricEigen } from "../../linalg";
import {
  communityGraph,
  type SparseGraph,
} from "../../algorithms/communityCommon";
import {
  biclusterMemberships,
  meanSquaredResidue,
} from "../../algorithms/matrixCommon";
import { milestone, narrator, plusPlus, sqDist } from "../kit";

/** Reads the network (or the union-kNN graph of numeric rows) and opens the narration. */
export function openGraph(
  points: Point[],
  o: Params,
  r: Recorder,
  input?: Dataset,
) {
  const graph = communityGraph(points, o, input);
  return {
    graph,
    /** Drawn edges; a self loop has no length to draw. */
    edges: graph.edges.filter((e) => e.a !== e.b),
    say: narrator(r),
    made: input?.kind !== "graph",
  };
}
export const graphIntro = (made: boolean, edges: number) =>
  made
    ? `가까운 이웃끼리 이어 간선 ${edges}개인 그래프를 만듭니다.`
    : `간선 ${edges}개인 그래프를 읽습니다.`;
/** Records early operations one by one, then every few, so big inputs stay readable. */
export function pacer(n: number, steps = 60) {
  const every = Math.max(1, Math.ceil(n / steps));
  let count = 0;
  return () => milestone(++count) || count % every === 0;
}
export const xlogx = (x: number) => (x > 1e-15 ? x * Math.log(x) : 0);
export const seedOf = (seed: number, run: number) => seed + 7919 * run;

export interface KMeansRun {
  labels: number[];
  centers: number[][];
  inertia: number;
  /** Assignment and centres after each pass, first pass included. */
  history: { labels: number[]; centers: number[][] }[];
}
/** Lloyd's K-Means with k-means++ starts; the run with the least squared error wins. */
export function bestKMeans(
  rows: number[][],
  k: number,
  seed: number,
  passes: number,
  starts = 10,
): KMeansRun {
  let best: KMeansRun | undefined;
  for (let run = 0; run < starts; run++) {
    let centers = plusPlus(rows, k, seedOf(seed, run)).map((i) => [...rows[i]]);
    let labels: number[] = [],
      inertia = 0;
    const history: KMeansRun["history"] = [];
    for (let pass = 0; pass < passes; pass++) {
      inertia = 0;
      const next = rows.map((row) => {
        let at = 0,
          near = Infinity;
        centers.forEach((c, j) => {
          const d = sqDist(row, c);
          if (d < near) {
            near = d;
            at = j;
          }
        });
        inertia += near;
        return at;
      });
      const same = next.every((l, i) => l === labels[i]);
      labels = next;
      if (same) break;
      centers = centers.map((old, j) => {
        const sum = Array(old.length).fill(0) as number[];
        let count = 0;
        rows.forEach((row, i) => {
          if (labels[i] !== j) return;
          count++;
          row.forEach((v, a) => (sum[a] += v));
        });
        return count ? sum.map((v) => v / count) : old;
      });
      history.push({ labels, centers });
    }
    if (!best || inertia < best.inertia - 1e-12)
      best = { labels, centers, inertia, history };
  }
  return best!;
}
/** Thin singular value decomposition from the smaller Gram matrix, largest first. */
export function svd(a: number[][]) {
  const n = a.length,
    m = a[0].length,
    wide = m > n,
    p = wide ? n : m,
    q = wide ? m : n;
  const at = (i: number, j: number) => (wide ? a[j][i] : a[i][j]);
  const gram = Array.from({ length: p }, () => Array(p).fill(0) as number[]);
  for (let x = 0; x < p; x++)
    for (let y = x; y < p; y++) {
      let s = 0;
      for (let i = 0; i < q; i++) s += at(i, x) * at(i, y);
      gram[x][y] = gram[y][x] = s;
    }
  const eigen = symmetricEigen(gram);
  const order = eigen.values.map((_, i) => p - 1 - i);
  const values = order.map((j) => Math.sqrt(Math.max(0, eigen.values[j])));
  const small = order.map((j) => eigen.vectors.map((row) => row[j]));
  const large = small.map((v, c) =>
    Array.from({ length: q }, (_, i) => {
      if (!(values[c] > 1e-7 * values[0])) return 0;
      let s = 0;
      for (let x = 0; x < p; x++) s += at(i, x) * v[x];
      return s / values[c];
    }),
  );
  /** left[c] and right[c] are the c-th singular vectors. */
  return {
    values,
    left: wide ? small : large,
    right: wide ? large : small,
  };
}
export function bicluster(
  values: number[][],
  id: number,
  rows: number[],
  columns: number[],
): Bicluster {
  const residue =
    rows.length && columns.length
      ? meanSquaredResidue(values, rows, columns).residue
      : undefined;
  return { id, rows, columns, residue, originalResidue: residue };
}
/** Narration for engines that select rows and columns together. */
export function matrixNarrator(
  r: Recorder,
  method: string,
  values: number[][],
) {
  let biclusters: Bicluster[] = [];
  return (
    kind: EventKind,
    phase: string,
    description: string,
    patch: Partial<Omit<State, "analysis">> & {
      biclusters?: Bicluster[];
      rows?: number[];
      columns?: number[];
    } = {},
    result?: Record<string, number | string>,
  ) => {
    const { biclusters: next, rows = [], columns = [], ...state } = patch;
    if (next) biclusters = next;
    const membership = biclusterMemberships(
      values.length,
      values[0].length,
      biclusters,
    );
    const analysis: MatrixAnalysis = {
      kind: "biclustering",
      method,
      phase,
      values,
      selectedRows: rows,
      selectedColumns: columns,
      biclusters,
      rowMemberships: membership.rows,
      columnMemberships: membership.columns,
    };
    r.emit(kind, description, { ...state, analysis }, result);
  };
}
/** Ids of the entries equal to `value`. */
export const idsOf = (labels: number[], value: number) =>
  labels.flatMap((l, i) => (l === value ? [i] : []));
/** Weighted colour mix for overlapping groups; an unassigned node keeps its own colour. */
export function shares(groups: number[][], n: number): number[][] {
  const own = Array.from({ length: n }, () => [] as number[]);
  groups.forEach((members, c) => members.forEach((i) => own[i].push(c)));
  return own.map((ids) =>
    ids.length
      ? groups.map((_, c) => (ids.includes(c) ? 1 / ids.length : 0))
      : [],
  );
}
export type { SparseGraph };
/** Renumbers overlapping groups so that groups owning a colour come first, without gaps. */
export function orderGroups(groups: number[][], labels: number[]) {
  const owned = new Set(labels.filter((l) => l >= 0)),
    ids = groups.map((_, c) => c),
    order = [
      ...ids.filter((c) => owned.has(c)),
      ...ids.filter((c) => !owned.has(c)),
    ];
  return {
    order,
    groups: order.map((c) => groups[c]),
    labels: labels.map((l) => (l < 0 ? l : order.indexOf(l))),
  };
}
