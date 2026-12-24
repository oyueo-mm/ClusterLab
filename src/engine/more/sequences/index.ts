import type { MoreEngines } from "../spec";
import { clusterOne } from "./clusterone";
import { coolcat } from "./coolcat";
import { opsm } from "./opsm";
import { ticc } from "./ticc";
import { traclus } from "./traclus";
import { uShapelets } from "./ushapelets";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const sequencesEngines = {
  TICC: ticc,
  "U-Shapelets": uShapelets,
  TRACLUS: traclus,
  OPSM: opsm,
  COOLCAT: coolcat,
  ClusterONE: clusterOne,
} satisfies MoreEngines<"sequences">;
