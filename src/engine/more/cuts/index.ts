import type { MoreEngines } from "../spec";
import { blurring } from "./blurring";
import { borderPeeling } from "./borderpeeling";
import { correlationClustering } from "./correlation";
import { hcs } from "./hcs";
import { normalizedCut } from "./ncut";
import { rcc } from "./rcc";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const cutsEngines = {
  "Border-Peeling": borderPeeling,
  "Blurring Mean Shift": blurring,
  "Robust Continuous Clustering": rcc,
  "Normalized Cut": normalizedCut,
  "Correlation Clustering": correlationClustering,
  HCS: hcs,
} satisfies MoreEngines<"cuts">;
