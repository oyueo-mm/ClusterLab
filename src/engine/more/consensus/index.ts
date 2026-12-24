import type { MoreEngines } from "../spec";
import { coregularized } from "./coregularized";
import { cspa } from "./cspa";
import { hgpa } from "./hgpa";
import { mcla } from "./mcla";
import { nrkmeans } from "./nrkmeans";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const consensusEngines = {
  CSPA: cspa,
  HGPA: hgpa,
  MCLA: mcla,
  "NR-Kmeans": nrkmeans,
  "Co-Regularized Spectral Clustering": coregularized,
} satisfies MoreEngines<"consensus">;
