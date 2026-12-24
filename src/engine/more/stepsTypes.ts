import type { Point } from "../types";

/** Shared analysis state of the second volume. Coordinates here are display units. */
export interface StepsAnalysis {
  kind: "steps";
  phase: string;
  /** Short key numbers, e.g. { "목적함수": 1.2 }. */
  facts?: Record<string, number | string>;
  /** Rectangles drawn under the points: grid cells, blocks, boxes. */
  cells?: {
    x: number;
    y: number;
    w: number;
    h: number;
    label?: number;
    /** 0–1, darkness of an unlabeled cell. */
    weight?: number;
  }[];
  /** Polylines drawn over the points: contours, axes, climb paths. */
  curves?: { points: Point[]; label?: number; dashed?: boolean }[];
  /** Ordered values with an optional cut, e.g. reachability or eigenvalues. */
  bars?: {
    title: string;
    values: number[];
    labels?: number[];
    threshold?: number;
  };
  matrix?: { title: string; values: number[][] };
  /** A learned or spectral space; first two axes are drawn in the panel. */
  embedding?: number[][];
  embeddingCenters?: number[][];
  embeddingTitle?: string;
  table?: { title: string; columns: string[]; rows: (string | number)[][] };
}
