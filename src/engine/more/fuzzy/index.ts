import type { MoreEngines } from "../spec";
import { fuzzyCMedoids } from "./cmedoids";
import { gathGeva } from "./gathgeva";
import { gustafsonKessel } from "./gustafsonkessel";
import { kernelFuzzy } from "./kernelfuzzy";
import { noiseClustering } from "./noise";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const fuzzyEngines = {
  "Gustafson–Kessel": gustafsonKessel,
  "Gath–Geva": gathGeva,
  "Fuzzy C-Medoids": fuzzyCMedoids,
  "Kernel Fuzzy C-Means": kernelFuzzy,
  "Noise Clustering": noiseClustering,
} satisfies MoreEngines<"fuzzy">;
