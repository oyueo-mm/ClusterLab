import type { MoreEngines } from "../spec";
import { canopy } from "./canopy";
import { chameleon } from "./chameleon";
import { clink } from "./clink";
import { cobweb } from "./cobweb";
import { evidence } from "./evidence";
import { finch } from "./finch";
import { hacam } from "./hacam";
import { leader } from "./leader";
import { nnchain } from "./nnchain";
import { slink } from "./slink";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const hierarchyEngines: MoreEngines<"hierarchy"> = {
  CHAMELEON: chameleon,
  FINCH: finch,
  HACAM: hacam,
  COBWEB: cobweb,
  SLINK: slink,
  CLINK: clink,
  "NN-Chain HAC": nnchain,
  "Evidence Accumulation Clustering": evidence,
  Leader: leader,
  Canopy: canopy,
};
