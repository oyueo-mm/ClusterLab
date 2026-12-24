import type { Point } from "../../types";
import type { StepsAnalysis } from "../stepsTypes";

/** One flag per attribute: true where the point's surroundings are tight. */
export type Preference = boolean[];
export const both = (a: Preference, b: Preference): Preference =>
  a.map((v, j) => v && b[j]);
export const same = (a: Preference, b: Preference) =>
  a.every((v, j) => v === b[j]);
/** Attributes left free, i.e. the dimension of the axis-parallel subspace. */
export const free = (w: Preference) => w.filter((v) => !v).length;
/** Euclidean distance over the flagged attributes (or over the others). */
export function within(
  a: number[],
  b: number[],
  w: Preference,
  flagged = true,
) {
  let s = 0;
  for (let j = 0; j < a.length; j++)
    if (w[j] === flagged) s += (a[j] - b[j]) ** 2;
  return Math.sqrt(s);
}
/** Subspace distance: dimensions are compared first, then the length. */
export interface SubspaceDistance {
  dimension: number;
  length: number;
}
export const closer = (a: SubspaceDistance, b: SubspaceDistance) =>
  a.dimension - b.dimension || a.length - b.length;

/** OPTICS walk without a radius over a lexicographic distance. */
export function subspaceOrder(
  n: number,
  reach: (from: number) => (to: number) => SubspaceDistance,
  visit: (i: number, best: SubspaceDistance, predecessor: number) => void,
) {
  const far = { dimension: Infinity, length: Infinity },
    best = Array<SubspaceDistance>(n).fill(far),
    predecessor = Array<number>(n).fill(-1),
    done = Array<boolean>(n).fill(false);
  for (let step = 0; step < n; step++) {
    let next = -1;
    for (let i = 0; i < n; i++)
      if (!done[i] && (next < 0 || closer(best[i], best[next]) < 0)) next = i;
    done[next] = true;
    visit(next, best[next], predecessor[next]);
    const to = reach(next);
    for (let j = 0; j < n; j++) {
      if (done[j]) continue;
      const value = to(j);
      if (closer(value, best[j]) < 0) {
        best[j] = value;
        predecessor[j] = next;
      }
    }
  }
}
/** In 2D: a tick along the attribute that is left free. */
export function preferenceTick(
  p: Point,
  w: Preference,
): NonNullable<StepsAnalysis["curves"]> {
  if (w.length !== 2 || free(w) !== 1) return [];
  const h = 0.014,
    dx = w[0] ? 0 : h,
    dy = w[1] ? 0 : h;
  return [
    {
      points: [
        { x: p.x - dx, y: p.y - dy },
        { x: p.x + dx, y: p.y + dy },
      ],
    },
  ];
}
export const tightNames = (w: Preference) => {
  const names = w.flatMap((v, j) => (v ? [`${j + 1}번`] : []));
  return names.length ? names.join("·") + " 축" : "없음";
};
