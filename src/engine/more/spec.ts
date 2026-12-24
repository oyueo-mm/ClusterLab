import type { AlgorithmDetail } from "../algorithmDetails";
import type { Dataset } from "../dataset";
import type { Field } from "../parameters";
import type { Params, Point } from "../types";
import type { Recorder } from "../trace";
import type { MoreGroup, MoreId } from "./ids";

export type MoreEngine = (
  points: Point[],
  params: Params,
  recorder: Recorder,
  input?: Dataset,
) => void;

/** Everything the catalog, lab, search and tests need to know about one algorithm. */
export interface MoreSpec {
  koreanName: string;
  /** Two or three words shown beside the name, e.g. "밀도·격자". */
  family: string;
  /** Extra search words: full name, abbreviation, Korean transliteration. */
  aliases: string;
  /**
   * Native dataset kinds. Empty means the engine is a 2D point engine and opens in
   * the point lab with its large editable canvas.
   */
  inputs: Dataset["kind"][];
  /** False when bare 2D points are meaningless (categorical, graph-only, matrix …). */
  points?: boolean;
  fields: Field[];
  defaults?: Partial<Params>;
  autoK?: boolean;
  noiseLabels?: boolean;
  hierarchical?: boolean;
  overlap?: boolean;
  /** The result depends on `seed`. */
  seeded: boolean;
  /** Fewest rows the engine accepts; 2 when omitted. */
  minimum?: number;
  /** False when Euclidean silhouette would judge the wrong thing. */
  silhouette?: boolean;
  /** State.edges connect centers (neurons) rather than points. */
  neurons?: boolean;
  /** "variant" = an optimisation or variation of another algorithm. */
  classification?:
    "algorithm" | "variant" | "model-family" | "related-learning";
  unassignedLabel?: string;
  /** Extra working memory in bytes, on top of 192 bytes a row. */
  workingBytes?: (n: number, params: Params) => number;
  recommend: {
    /** Dataset ids from the registry; `alternate` is the primary under another seed. */
    primary: string;
    extra: string;
    limit: string;
    purpose: string;
    observe: string;
    params?: Partial<Params>;
    /** Parameters for the other two datasets, when the first ones do not transfer. */
    extraParams?: Partial<Params>;
    limitParams?: Partial<Params>;
    /** Rows in the lab; 120 for points and 48 for graphs are good starting sizes. */
    count: number;
    limitCount?: number;
    /** Cards use 48 rows; some methods need more, or a wider reach, to show their point. */
    previewCount?: number;
    previewParams?: Partial<Params>;
    /** Cards keep the given columns although the method records a space of its own. */
    previewGiven?: boolean;
  };
  load: () => Promise<MoreEngine>;
}
export type MoreSpecs<G extends MoreGroup> = Record<MoreId<G>, MoreSpec>;
export type MoreDetails<G extends MoreGroup> = Record<
  MoreId<G>,
  AlgorithmDetail
>;
export type MoreEngines<G extends MoreGroup> = Record<MoreId<G>, MoreEngine>;
