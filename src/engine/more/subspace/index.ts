import type { MoreEngines } from "../spec";
import { fires } from "./fires";
import { inscy } from "./inscy";
import { ksubspaces } from "./ksubspaces";
import { lrr } from "./lrr";
import { mafia } from "./mafia";
import { schism } from "./schism";
import { ssc } from "./ssc";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const subspaceEngines = {
  "K-Subspaces": ksubspaces,
  "Sparse Subspace Clustering": ssc,
  "Low-Rank Representation": lrr,
  MAFIA: mafia,
  SCHISM: schism,
  FIRES: fires,
  INSCY: inscy,
} satisfies MoreEngines<"subspace">;
