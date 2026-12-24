import type { MoreEngines } from "../spec";
import { bang } from "./bang";
import { doc } from "./doc";
import { orclus } from "./orclus";
import { p3c } from "./p3c";
import { predecon } from "./predecon";
import { sting } from "./sting";
import { subclu } from "./subclu";
import { wavecluster } from "./wavecluster";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const gridEngines = {
  STING: sting,
  WaveCluster: wavecluster,
  BANG: bang,
  ORCLUS: orclus,
  SUBCLU: subclu,
  PreDeCon: predecon,
  DOC: doc,
  P3C: p3c,
} satisfies MoreEngines<"grid">;
