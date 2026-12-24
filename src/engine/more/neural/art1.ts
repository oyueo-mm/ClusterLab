/**
 * ART 1: Carpenter & Grossberg (1987), A massively parallel architecture for a
 * self-organizing neural pattern recognition machine.
 * Bottom-up weights follow the top-down template: b_ij = L z_ji / (L − 1 + |z_j|).
 * T_j = Σ_i b_ij I_i then ranks categories like |I ∧ z_j| / (α + |z_j|) with α = L − 1.
 * Reduced: the membrane and weight differential equations are replaced by their
 * fast-learning equilibrium, and inputs arrive in row order, repeated every epoch.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { rowsOf } from "../kit";
import { resonate } from "./resonance";

/** A pattern as small squares around a point; features fill the rows of a near-square. */
function glyph(row: number[], at: Point, width: number, label?: number) {
  const cols = Math.ceil(Math.sqrt(row.length)),
    side = width / cols,
    top = at.y + (Math.ceil(row.length / cols) * side) / 2;
  return row.map((on, j) => ({
    x: at.x - width / 2 + (j % cols) * side,
    y: top - (Math.floor(j / cols) + 1) * side,
    w: side,
    h: side,
    ...(on ? (label === undefined ? { weight: 1 } : { label }) : {}),
  }));
}
export const art1: MoreEngine = (points, o, r, input) => {
  const rows = input?.kind === "matrix" ? input.values : rowsOf(points, input);
  if (
    rows.length !== points.length ||
    rows.some(
      (row) =>
        row.length !== rows[0].length || row.some((v) => v !== 0 && v !== 1),
    )
  )
    throw new Error("ART 1은 0과 1로만 된 행이 필요합니다.");
  // The current input sits in the middle; each template sits between it and its points.
  const middle = (key: "x" | "y") =>
      (Math.min(...points.map((p) => p[key])) +
        Math.max(...points.map((p) => p[key]))) /
      2,
    center = { x: middle("x"), y: middle("y") };
  const beside = (label: number, labels: number[]) => {
    const own = points.filter((_, i) => labels[i] === label);
    if (!own.length) return undefined;
    const x = own.reduce((s, p) => s + p.x, 0) / own.length - center.x,
      y = own.reduce((s, p) => s + p.y, 0) / own.length - center.y,
      far = Math.hypot(x, y),
      keep = far ? Math.max(0.55, 1 - 0.18 / far) : 0;
    return { x: center.x + x * keep, y: center.y + y * keep };
  };
  resonate(r, o, {
    inputs: rows,
    rate: 1,
    learned: "둘 다 켜진 특성만 템플릿에 남깁니다.",
    view: (weights, i, labels) => {
      const width = weights.length > 6 ? 0.08 : 0.13;
      return {
        cells: [
          ...(rows[i] ? glyph(rows[i], center, 0.13) : []),
          ...weights.flatMap((w, j) => {
            const at = beside(j, labels);
            return at ? glyph(w, at, width, j) : [];
          }),
        ],
        ...(weights.length
          ? { matrix: { title: "범주 템플릿 (행 = 범주)", values: weights } }
          : {}),
      };
    },
  });
};
