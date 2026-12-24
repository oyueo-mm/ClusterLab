/**
 * Fuzzy ART: Carpenter, Grossberg & Rosen (1991), Fuzzy ART: fast stable learning and
 * categorization of analog patterns by an adaptive resonance system.
 * Every feature is rescaled to 0–1 and complement coded, I = (a, 1 − a), so a category
 * weight w = (u, 1 − v) is the box with corners u and v. Fast commit, slow recode:
 * the first input of a category is learned fully, later ones at rate β.
 * Reduced: inputs arrive in row order, repeated every epoch.
 */
import type { MoreEngine } from "../spec";
import { projector, rowsOf } from "../kit";
import { resonate } from "./resonance";

export const fuzzyart: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    project = projector(points, rows),
    d = rows[0].length;
  if (!(o.learningRate > 0 && o.learningRate <= 1))
    throw new Error("학습률은 0보다 크고 1 이하여야 합니다.");
  const lo = rows[0].map((_, j) => Math.min(...rows.map((x) => x[j]))),
    span = lo.map((v, j) => Math.max(...rows.map((x) => x[j])) - v);
  const inputs = rows.map((row) => {
    const a = row.map((v, j) => (span[j] > 0 ? (v - lo[j]) / span[j] : 0));
    return [...a, ...a.map((v) => 1 - v)];
  });
  const back = (a: number[]) => project(a.map((v, j) => lo[j] + v * span[j]));
  const boxes = (weights: number[][]) =>
    weights.map((w, label) => {
      const from = back(w.slice(0, d)),
        to = back(w.slice(d).map((v) => 1 - v));
      return {
        x: from.x,
        y: from.y,
        w: Math.max(0, to.x - from.x),
        h: Math.max(0, to.y - from.y),
        label,
      };
    });
  resonate(r, o, {
    inputs,
    rate: o.learningRate,
    learned: "상자를 그 점 쪽으로 넓힙니다.",
    view: (weights) => ({ cells: boxes(weights) }),
  });
};
