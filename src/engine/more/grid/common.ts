import type { Point } from "../../types";
import type { StepsAnalysis } from "../stepsTypes";

export type Cell = NonNullable<StepsAnalysis["cells"]>[number];

/** "축 1·3" for the zero-based attribute list [0, 2]. */
export const axes = (dims: number[]) =>
  dims.length ? `축 ${dims.map((j) => j + 1).join("·")}` : "없음";

/** Square that covers all points, so that grid cells are squares too. */
export function square(points: Point[]) {
  let x = Infinity,
    y = Infinity,
    x2 = -Infinity,
    y2 = -Infinity;
  for (const p of points) {
    x = Math.min(x, p.x);
    y = Math.min(y, p.y);
    x2 = Math.max(x2, p.x);
    y2 = Math.max(y2, p.y);
  }
  const side = Math.max(x2 - x, y2 - y) || 1;
  if (!Number.isFinite(side)) throw new Error("좌표 범위가 너무 큽니다.");
  return { x: (x + x2 - side) / 2, y: (y + y2 - side) / 2, side };
}
/** Index of the half-open grid cell; the upper border belongs to the last cell. */
export const cellIndex = (
  value: number,
  from: number,
  side: number,
  m: number,
) => Math.max(0, Math.min(m - 1, Math.floor(((value - from) / side) * m)));

/** Covariance of the displayed points of one cluster: [xx, xy, yy]. */
export function spread(points: Point[], ids: number[]) {
  let x = 0,
    y = 0;
  for (const i of ids) {
    x += points[i].x / ids.length;
    y += points[i].y / ids.length;
  }
  const cov: [number, number, number] = [1e-6, 0, 1e-6];
  for (const i of ids) {
    const dx = points[i].x - x,
      dy = points[i].y - y;
    cov[0] += (dx * dx) / ids.length;
    cov[1] += (dx * dy) / ids.length;
    cov[2] += (dy * dy) / ids.length;
  }
  return { x, y, cov };
}
export const membersOf = (labels: number[], label: number) =>
  labels.flatMap((l, i) => (l === label ? [i] : []));

function logGamma(z: number): number {
  const g = [
    676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012,
    9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5)
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  const x = z - 1,
    t = x + 7.5;
  const s = g.reduce((a, c, i) => a + c / (x + i + 1), 0.99999999999980993);
  return (
    0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(s)
  );
}
/** Regularized upper incomplete gamma Q(a, x): series below a+1, Lentz fraction above. */
export function gammaQ(a: number, x: number): number {
  if (x <= 0) return 1;
  const front = Math.exp(a * Math.log(x) - x - logGamma(a));
  if (x < a + 1) {
    let term = 1 / a,
      total = term;
    for (let k = 1; k < 1000 && term > total * 1e-16; k++)
      total += term *= x / (a + k);
    return 1 - front * total;
  }
  const tiny = 1e-300;
  let b = x + 1 - a,
    c = 1 / tiny,
    d = 1 / b,
    h = d;
  for (let k = 1; k < 1000; k++) {
    const an = -k * (k - a);
    b += 2;
    d = an * d + b;
    d = 1 / (Math.abs(d) < tiny ? tiny : d);
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    h *= d * c;
    if (Math.abs(d * c - 1) < 1e-15) break;
  }
  return front * h;
}
/** P(χ²_dof ≥ value). */
export const chiSquareTail = (value: number, dof: number) =>
  gammaQ(dof / 2, value / 2);
/** P(X ≥ count) for a Poisson variable with the given mean. */
export function poissonTail(count: number, mean: number): number {
  if (count <= 0) return 1;
  if (!(mean > 0)) return 0;
  if (count <= mean) {
    let term = Math.exp(-mean),
      below = 0;
    for (let k = 0; k < count; k++) {
      below += term;
      term *= mean / (k + 1);
    }
    return Math.max(0, 1 - below);
  }
  // Sum the small upper tail directly instead of losing it to 1 - P(X < count).
  let term = Math.exp(count * Math.log(mean) - mean - logGamma(count + 1)),
    total = 0;
  for (let k = count; term > total * 1e-17; k++) {
    total += term;
    term *= mean / (k + 1);
  }
  return total;
}
