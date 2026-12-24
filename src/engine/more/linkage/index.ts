import type { MoreEngines } from "../spec";
import { bhc } from "./bhc";
import { convex } from "./convex";
import { genie } from "./genie";
import { minimax } from "./minimax";
import { pic } from "./pic";
import { selfTuning } from "./selftuning";
import { specialK } from "./specialk";
import { zahn } from "./zahn";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const linkageEngines = {
  Genie: genie,
  "Zahn MST Clustering": zahn,
  "Minimax Linkage": minimax,
  "Bayesian Hierarchical Clustering": bhc,
  "Convex Clustering": convex,
  "Power Iteration Clustering": pic,
  "Self-Tuning Spectral Clustering": selfTuning,
  SpecialK: specialK,
} satisfies MoreEngines<"linkage">;
