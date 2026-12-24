import type { MoreEngines } from "../spec";
import { archetypes } from "./archetypes";
import { gtm } from "./gtm";
import { hddc } from "./hddc";
import { hmmMixture } from "./hmm";
import { nmf } from "./nmf";
import { regressions } from "./regressions";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const modelsEngines = {
  "HMM Clustering": hmmMixture,
  "Mixture of Regressions": regressions,
  HDDC: hddc,
  GTM: gtm,
  "NMF Clustering": nmf,
  "Archetypal Analysis": archetypes,
} satisfies MoreEngines<"models">;
