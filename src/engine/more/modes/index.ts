import type { MoreEngines } from "../spec";
import { dbclasd } from "./dbclasd";
import { dbscanpp } from "./dbscanpp";
import { fdbscan } from "./fdbscan";
import { mddbscan } from "./mddbscan";
import { quickshift } from "./quickshift";
import { rnndbscan } from "./rnndbscan";
import { skinnydip } from "./skinnydip";
import { tomato } from "./tomato";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const modesEngines = {
  "DBSCAN++": dbscanpp,
  "RNN-DBSCAN": rnndbscan,
  "Multi Density DBSCAN": mddbscan,
  FDBSCAN: fdbscan,
  DBCLASD: dbclasd,
  "Quick Shift": quickshift,
  ToMATo: tomato,
  SkinnyDip: skinnydip,
} satisfies MoreEngines<"modes">;
