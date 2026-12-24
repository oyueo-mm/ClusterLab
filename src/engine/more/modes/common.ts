import type { Recorder } from "../../trace";
import type { EventKind, Point, State, Step } from "../../types";
import type { StepsAnalysis } from "../stepsTypes";
import { dist, sqDist } from "../kit";

export { fixed, pacer, positive, whole } from "../density/common";

/**
 * Like the kit's narrator, but hands back the recorded objects themselves, so a panel
 * that did not change (a graph, many circles) is stored once and not at every step.
 */
export function teller(r: Recorder) {
  return (
    kind: EventKind,
    phase: string,
    description: string,
    patch: Partial<Omit<State, "analysis">> = {},
    extra: Partial<Omit<StepsAnalysis, "kind" | "phase">> = {},
    result?: Step["result"],
  ) => {
    const before = r.state.analysis as StepsAnalysis | undefined;
    r.emit(
      kind,
      description,
      { ...patch, analysis: { ...before, ...extra, kind: "steps", phase } },
      result,
    );
  };
}
/** Every row within `radius` of every row, itself included, by index. */
export const withinRadius = (rows: number[][], radius: number) =>
  rows.map((a) => rows.flatMap((b, j) => (dist(a, b) <= radius ? [j] : [])));
/** Gaussian kernel density of every row, scaled so that the densest row is 1. */
export function kernelDensity(rows: number[][], width: number): number[] {
  const f = rows.map(() => 1);
  for (let i = 0; i < rows.length; i++)
    for (let j = 0; j < i; j++) {
      const v = Math.exp(-sqDist(rows[i], rows[j]) / (2 * width * width));
      f[i] += v;
      f[j] += v;
    }
  const top = f.reduce((a, b) => Math.max(a, b), 0);
  return f.map((v) => v / top);
}
export const ring = (c: Point, rx: number, ry: number, corners = 20): Point[] =>
  Array.from({ length: corners + 1 }, (_, i) => {
    const t = (2 * Math.PI * i) / corners;
    return { x: c.x + rx * Math.cos(t), y: c.y + ry * Math.sin(t) };
  });

/**
 * Hartigan's dip together with the modal interval, as indices into the sorted values.
 * `hartiganDip` of Dip-Means returns only the number; UniDip also needs the interval on
 * which the empirical distribution is steepest. The tests hold both to the same dip.
 */
export function modalInterval(x: number[]) {
  const n = x.length;
  let low = 0,
    high = n - 1,
    bound = 1;
  if (n < 4 || x[0] === x[n - 1]) return { dip: 0, low, high };
  // Ranks are compared, so the values only need a common, exact binary scale.
  const largest = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
    scale = 2 ** -Math.floor(Math.log2(largest)),
    z = x.map((v) => v * scale);
  /** Convex minorant (side 1) or concave majorant (side −1) of the ranks on [low, high]. */
  const envelope = (side: 1 | -1) => {
    const chain: number[] = [];
    for (let c = low; c <= high; c++) {
      while (chain.length > 1) {
        const a = chain[chain.length - 2],
          b = chain[chain.length - 1],
          turn = (z[b] - z[a]) * (c - b) - (b - a) * (z[c] - z[b]);
        if (side * turn > 0) break;
        chain.pop();
      }
      chain.push(c);
    }
    const at = new Array<number>(n).fill(NaN),
      from = new Array<number>(n).fill(low),
      to = new Array<number>(n).fill(high);
    for (let k = 0; k + 1 < chain.length; k++) {
      const a = chain[k],
        b = chain[k + 1];
      for (let v = a; v < b || (v === high && b === high); v++) {
        from[v] = a;
        to[v] = b;
        if (z[b] > z[a]) at[v] = a + ((z[v] - z[a]) * (b - a)) / (z[b] - z[a]);
      }
    }
    return { chain, at, from, to };
  };
  for (let round = 0; round < n; round++) {
    const lower = envelope(1),
      upper = envelope(-1);
    if (lower.chain.length === 2 && upper.chain.length === 2) break;
    let gap = 0,
      nextLow = low,
      nextHigh = high;
    for (const v of upper.chain.slice(1, -1)) {
      const d = v - lower.at[v] + 1;
      if (d >= gap) [gap, nextLow, nextHigh] = [d, lower.from[v], v];
    }
    for (const v of lower.chain.slice(1, -1)) {
      const d = upper.at[v] - v + 1;
      if (d >= gap) [gap, nextLow, nextHigh] = [d, v, upper.to[v]];
    }
    if (gap < bound) break;
    // Outside the new interval the envelopes stay: how far do the ranks leave them?
    const tail = (
      chain: number[],
      inside: (a: number, b: number) => boolean,
      sign: number,
    ) => {
      for (let k = 0; k + 1 < chain.length; k++) {
        const a = chain[k],
          b = chain[k + 1];
        if (!inside(a, b) || !(z[b] > z[a])) continue;
        for (let v = a; v <= b; v++) {
          const line = a + ((z[v] - z[a]) * (b - a)) / (z[b] - z[a]);
          bound = Math.max(bound, sign * (v - line) + 1);
        }
      }
    };
    tail(lower.chain, (a) => a < nextLow, 1);
    tail(upper.chain, (_, b) => b > nextHigh, -1);
    if (nextLow === low && nextHigh === high) break;
    low = nextLow;
    high = nextHigh;
  }
  return { dip: bound / (2 * n), low, high };
}
