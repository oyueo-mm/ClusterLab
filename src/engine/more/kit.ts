import { ndBounds } from "../ndMath";
import { numericRows, type Dataset } from "../dataset";
import type { EventKind, Params, Point, State, Step } from "../types";
import type { Recorder } from "../trace";
import type { StepsAnalysis } from "./stepsTypes";
import { random } from "../math";

export const NOISE = -1;
export const UNSEEN = -2;

/** Original rows, checked. Never the display projection when a dataset is given. */
export function rowsOf(points: Point[], input?: Dataset): number[][] {
  const rows = numericRows(points, input),
    d = rows[0]?.length;
  if (
    !d ||
    rows.length !== points.length ||
    rows.some((r) => r.length !== d || r.some((v) => !Number.isFinite(v)))
  )
    throw new Error("같은 차원의 유한한 수치 행이 필요합니다.");
  return rows;
}
/** Maps an original row to the canvas, using the same first two axes as the points. */
export function projector(points: Point[], rows: number[][]) {
  const bounds = ndBounds(rows);
  const axis = (j: number, key: "x" | "y") => {
    const column = Math.min(j, bounds.length - 1),
      [lo, hi] = bounds[column];
    let low = 0,
      high = 0;
    rows.forEach((r, i) => {
      if (r[column] < rows[low][column]) low = i;
      if (r[column] > rows[high][column]) high = i;
    });
    const from = points[low][key],
      span = points[high][key] - from;
    return (row: number[]) =>
      hi > lo ? from + (span * (row[column] - lo)) / (hi - lo) : from;
  };
  const x = axis(0, "x"),
    y = axis(1, "y");
  return (row: number[]): Point => ({ x: x(row), y: y(row) });
}
export const sqDist = (a: number[], b: number[]) => {
  let s = 0;
  for (let j = 0; j < a.length; j++) s += (a[j] - b[j]) ** 2;
  return s;
};
export const dist = (a: number[], b: number[]) => Math.sqrt(sqDist(a, b));
export function meanOf(rows: number[][], ids: number[]): number[] {
  const m = Array(rows[0].length).fill(0) as number[];
  for (const i of ids) rows[i].forEach((v, j) => (m[j] += v));
  return m.map((v) => v / ids.length);
}
export function shuffle<T>(items: T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** k-means++ over original rows; returns at most as many ids as distinct rows. */
export function plusPlus(rows: number[][], k: number, seed: number): number[] {
  const rng = random(seed),
    chosen = [Math.floor(rng() * rows.length)];
  const near = rows.map((r) => sqDist(r, rows[chosen[0]]));
  while (chosen.length < k) {
    const total = near.reduce((a, b) => a + b, 0);
    if (!(total > 0)) break;
    let left = rng() * total,
      pick = near.findIndex((v) => (left -= v) < 0);
    if (pick < 0) pick = near.indexOf(Math.max(...near));
    chosen.push(pick);
    rows.forEach(
      (r, i) => (near[i] = Math.min(near[i], sqDist(r, rows[pick]))),
    );
  }
  return chosen;
}
export function normals(rng: () => number) {
  return () =>
    Math.sqrt(-2 * Math.log(Math.max(1e-300, rng()))) *
    Math.cos(2 * Math.PI * rng());
}
/** Contiguous labels by first appearance; negative labels stay. */
export function compactLabels(labels: number[]): number[] {
  const ids = new Map<number, number>();
  return labels.map((l) => {
    if (l < 0) return l;
    if (!ids.has(l)) ids.set(l, ids.size);
    return ids.get(l)!;
  });
}
/** Union–find with path halving. */
export function disjoint(n: number) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  return {
    find,
    union(a: number, b: number) {
      const x = find(a),
        y = find(b);
      if (x === y) return false;
      parent[Math.max(x, y)] = Math.min(x, y);
      return true;
    },
  };
}
/** Emits real states. `analysis` is merged over the previous one, key by key. */
export function narrator(r: Recorder) {
  let analysis: StepsAnalysis = { kind: "steps", phase: "" };
  return (
    kind: EventKind,
    phase: string,
    description: string,
    patch: Partial<Omit<State, "analysis">> = {},
    extra: Partial<Omit<StepsAnalysis, "kind" | "phase">> = {},
    result?: Step["result"],
  ) => {
    analysis = { ...analysis, ...extra, phase };
    r.emit(kind, description, { ...patch, analysis }, result);
  };
}
/** True for the first few and then powers of two: keeps long loops readable. */
export const milestone = (count: number, first = 6) =>
  count <= first || Number.isInteger(Math.log2(count));
export function wholeK(o: Params, n: number) {
  if (!Number.isSafeInteger(o.k) || o.k < 1)
    throw new Error("군집 수 K는 1 이상의 정수여야 합니다.");
  return Math.min(o.k, n);
}
