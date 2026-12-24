import type { Point, State } from "../engine/types";
import { isMore, moreIds } from "../engine/more/ids";
import type { Algorithm } from "../engine/types";

const networks: readonly string[] = [...moreIds.deep, ...moreIds.latent];
const projections: readonly string[] = ["SubKmeans", "LDA-K-Means"];
const alongTime: readonly string[] = ["TICC"];
/** Methods whose clusters live in a space they learn, not in the given columns. */
export const learnsSpace = (algorithm: Algorithm) =>
  isMore(algorithm) &&
  (networks.includes(algorithm) ||
    projections.includes(algorithm) ||
    alongTime.includes(algorithm));
export const learnedSpaceName = (algorithm: Algorithm) =>
  alongTime.includes(algorithm)
    ? "시간 순서"
    : projections.includes(algorithm)
      ? "찾은 축"
      : "잠재 공간";

export interface LatentFrame {
  points: Point[];
  centers: Point[];
}
/** The unit frame every latent map is fitted into, so the view never jumps. */
export const latentFrame: Point[] = [
  { x: 0.06, y: 0.06 },
  { x: 0.94, y: 0.94 },
];
const frames = new WeakMap<number[][], LatentFrame>();

/** Recorded latent coordinates of one step, scaled evenly into the unit square. */
export function latentPlace(state: State): LatentFrame | null {
  const analysis = state.analysis;
  if (analysis?.kind !== "steps" || !analysis.embedding?.length) return null;
  const known = frames.get(analysis.embedding);
  if (known) return known;
  const rows = analysis.embedding,
    axis = (j: number) => rows.map((row) => row[j] ?? 0),
    xs = axis(0),
    ys = axis(1),
    left = Math.min(...xs),
    bottom = Math.min(...ys),
    width = Math.max(...xs) - left,
    height = Math.max(...ys) - bottom,
    scale = 0.8 / (Math.max(width, height) || 1);
  const at = (row: number[]) => ({
    x: 0.5 + ((row[0] ?? 0) - left - width / 2) * scale,
    y: 0.5 + ((row[1] ?? 0) - bottom - height / 2) * scale,
  });
  const frame = {
    points: rows.map(at),
    centers: (analysis.embeddingCenters ?? []).map(at),
  };
  frames.set(rows, frame);
  return frame;
}
export const between = (a: Point[], b: Point[], t: number): Point[] =>
  b.map((q, i) => {
    const p = a[i] ?? q;
    return { ...q, x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
  });
