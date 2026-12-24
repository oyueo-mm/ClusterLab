/**
 * Phase oscillators with identical natural frequency on a graph, the Kuramoto-type model
 * behind SyncNet, HSyncNet and Sync-SOM (Novikov & Benderskaya 2014; PyClustering):
 *   dθ_i/dt = (1/|N_i|) Σ_{j∈N_i} sin(θ_j − θ_i)
 * All phases are advanced together by classical Runge–Kutta with step 0.25.
 * Groups are oscillators joined by couplings whose phase gap is below TOLERANCE.
 * PyClustering compares phases only, so two unconnected groups that happen to stop at
 * the same phase merge there; here a coupling is also required.
 */
import type { Edge, Point } from "../../types";
import { disjoint } from "../kit";

export const STEP = 0.25;
export const TOLERANCE = 0.1;
/** Slowest phase change, in radians per unit time, that still counts as moving. */
const RESTING = 1e-5;
const TURN = 2 * Math.PI;

export const wrap = (a: number) => a - TURN * Math.floor(a / TURN);
export const gap = (a: number, b: number) => {
  const d = Math.abs(wrap(a - b));
  return Math.min(d, TURN - d);
};
/** Couplings in compressed rows: the neighbours of i are to[from[i]] … to[from[i + 1] − 1]. */
export interface Couplings {
  from: Int32Array;
  to: Int32Array;
}
export function couplings(n: number, edges: Edge[]): Couplings {
  const from = new Int32Array(n + 1),
    to = new Int32Array(edges.length * 2);
  for (const { a, b } of edges) {
    from[a + 1]++;
    from[b + 1]++;
  }
  for (let i = 0; i < n; i++) from[i + 1] += from[i];
  const at = from.slice(0, n);
  for (const { a, b } of edges) {
    to[at[a]++] = b;
    to[at[b]++] = a;
  }
  return { from, to };
}
export function velocity({ from, to }: Couplings, theta: ArrayLike<number>) {
  const n = from.length - 1,
    s = new Float64Array(n),
    c = new Float64Array(n),
    out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    s[i] = Math.sin(theta[i]);
    c[i] = Math.cos(theta[i]);
  }
  for (let i = 0; i < n; i++) {
    let sines = 0,
      cosines = 0;
    for (let e = from[i]; e < from[i + 1]; e++) {
      sines += s[to[e]];
      cosines += c[to[e]];
    }
    const degree = from[i + 1] - from[i];
    out[i] = degree ? (sines * c[i] - cosines * s[i]) / degree : 0;
  }
  return out;
}
export function rungeKutta(net: Couplings, theta: number[], h = STEP) {
  const moved = (k: Float64Array, by: number) =>
    theta.map((v, i) => v + by * k[i]);
  const k1 = velocity(net, theta),
    k2 = velocity(net, moved(k1, h / 2)),
    k3 = velocity(net, moved(k2, h / 2)),
    k4 = velocity(net, moved(k3, h));
  return {
    theta: theta.map(
      (v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]),
    ),
    speed: k1.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
  };
}
/** Local order: mean of exp(−|gap|) over couplings; 1 when all coupled phases agree. */
export function localOrder(edges: Edge[], theta: number[]) {
  if (!edges.length) return 1;
  let s = 0;
  for (const { a, b } of edges) s += Math.exp(-gap(theta[a], theta[b]));
  return s / edges.length;
}
export interface Frame {
  step: number;
  theta: number[];
  order: number;
  /** Group root of every oscillator. */
  roots: number[];
}
export function lockedRoots(edges: Edge[], theta: number[]) {
  const sets = disjoint(theta.length);
  for (const { a, b } of edges)
    if (gap(theta[a], theta[b]) < TOLERANCE) sets.union(a, b);
  return theta.map((_, i) => sets.find(i));
}
/** Integrates until the couplings agree, nothing moves, or the step limit is reached. */
export function synchronize(
  edges: Edge[],
  start: number[],
  target: number,
  limit: number,
  growth = 1.17,
) {
  const net = couplings(start.length, edges),
    frames: Frame[] = [];
  let theta = start,
    order = localOrder(edges, theta),
    step = 0,
    due = 1,
    end: "synced" | "resting" | "limit" = "synced";
  const keep = () =>
    frames.push({
      step,
      theta: theta.map(wrap),
      order,
      roots: lockedRoots(edges, theta),
    });
  while (order < target) {
    if (step >= limit) {
      end = "limit";
      break;
    }
    const next = rungeKutta(net, theta);
    if (next.speed < RESTING) {
      end = "resting";
      break;
    }
    theta = next.theta;
    // The order is read at every step early on, then once per 1/16 of the elapsed time.
    if (++step % (1 + (step >> 4)) === 0 || step >= due)
      order = localOrder(edges, theta);
    if (step >= due) {
      keep();
      due = Math.max(step + 1, Math.ceil(step * growth));
    }
  }
  if (frames.at(-1)?.step !== step) {
    order = localOrder(edges, theta);
    keep();
  }
  return { frames, end };
}
/**
 * Gives groups lasting names: a group keeps the name most of its members had in the
 * previous frame. Names that survive to the end become 0, 1, 2 … by first member, so no
 * colour changes at the last step. Groups under `least` stay unnamed (−2) until the end.
 */
export function nameGroups(
  frames: number[][],
  least: (frame: number) => number,
): number[][] {
  let previous: number[] = [],
    count = 0;
  const named = frames.map((roots, f) => {
    const members = new Map<number, number[]>();
    roots.forEach((root, i) => {
      const list = members.get(root);
      if (list) list.push(i);
      else members.set(root, [i]);
    });
    const labels = Array(roots.length).fill(-2) as number[],
      taken = new Set<number>();
    for (const ids of [...members.values()]
      .filter((ids) => ids.length >= least(f))
      .sort((a, b) => b.length - a.length)) {
      const votes = new Map<number, number>();
      for (const i of ids)
        if (previous[i] >= 0 && !taken.has(previous[i]))
          votes.set(previous[i], (votes.get(previous[i]) ?? 0) + 1);
      const name = votes.size
        ? [...votes].reduce((a, b) => (b[1] > a[1] ? b : a))[0]
        : count++;
      taken.add(name);
      for (const i of ids) labels[i] = name;
    }
    previous = labels;
    return labels;
  });
  const names = new Map<number, number>();
  for (const l of named.at(-1) ?? [])
    if (l >= 0 && !names.has(l)) names.set(l, names.size);
  for (const labels of named)
    for (const l of labels)
      if (l >= 0 && !names.has(l)) names.set(l, names.size);
  return named.map((labels) => labels.map((l) => (l < 0 ? l : names.get(l)!)));
}
/** A clock hand at every oscillator, pointing at its phase. */
export const hands = (at: Point[], theta: number[], labels: number[]) =>
  at.map((p, i) => ({
    points: [
      p,
      {
        x: p.x + 0.03 * Math.cos(theta[i]),
        y: p.y + 0.03 * Math.sin(theta[i]),
      },
    ],
    label: labels[i],
  }));
export function phaseBars(theta: number[], labels: number[]) {
  const order = theta.map((_, i) => i).sort((a, b) => theta[a] - theta[b]);
  return {
    title: "진동자 위상 (0–2π, 작은 값부터)",
    values: order.map((i) => theta[i]),
    labels: order.map((i) => labels[i]),
  };
}
/** Every pair, sorted by distance, ready for growing radii. */
export function pairs(rows: number[][]) {
  const list: Required<Edge>[] = [];
  for (let a = 0; a < rows.length; a++)
    for (let b = a + 1; b < rows.length; b++) {
      let s = 0;
      for (let j = 0; j < rows[a].length; j++)
        s += (rows[a][j] - rows[b][j]) ** 2;
      list.push({ a, b, weight: Math.sqrt(s) });
    }
  return list.sort((p, q) => p.weight - q.weight);
}
/** Couplings kept in the recording: the shortest ones when there are very many. */
export const drawnEdges = (edges: Edge[], limit = 4000) =>
  edges.slice(0, limit).map(({ a, b }) => ({ a, b }));
/** While phases move, a dense network would hide the clock hands, so its lines go. */
export const quietEdges = (count: number, n: number) =>
  count > 4 * n ? { edges: [] } : {};
export const SYNC_LIMIT = 2500;
export function assertSize(n: number) {
  if (n > SYNC_LIMIT)
    throw new Error(
      `진동자끼리의 연결을 모두 계산하므로 점은 ${SYNC_LIMIT}개까지 쓸 수 있습니다.`,
    );
}
