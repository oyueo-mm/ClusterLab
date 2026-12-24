import type { MoreEngines } from "../spec";
import { clustream } from "./clustream";
import { deliclu } from "./deliclu";
import { denclue } from "./denclue";
import { dstream } from "./dstream";
import { gdbscan } from "./gdbscan";
import { gridbscan } from "./gridbscan";
import { lsdbc } from "./lsdbc";
import { snn } from "./snn";
import { stdbscan } from "./stdbscan";
import { streamkm } from "./streamkm";
import { svc } from "./svc";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const densityEngines: MoreEngines<"density"> = {
  "SNN Clustering": snn,
  DENCLUE: denclue,
  LSDBC: lsdbc,
  DeLiClu: deliclu,
  "Generalized DBSCAN": gdbscan,
  GriDBSCAN: gridbscan,
  "ST-DBSCAN": stdbscan,
  "D-Stream": dstream,
  CluStream: clustream,
  "StreamKM++": streamkm,
  "Support Vector Clustering": svc,
};
