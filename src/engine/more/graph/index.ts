import type { MoreEngines } from "../spec";
import { chineseWhispers } from "./chinesewhispers";
import { infomap } from "./infomap";
import { bigclam } from "./bigclam";
import { sbm } from "./sbm";
import { oslom } from "./oslom";
import { cocluster } from "./cocluster";
import { biclustering } from "./biclustering";
import { plaid } from "./plaid";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const graphEngines: MoreEngines<"graph"> = {
  "Chinese Whispers": chineseWhispers,
  Infomap: infomap,
  BigCLAM: bigclam,
  "Stochastic Block Model": sbm,
  OSLOM: oslom,
  "Spectral Co-Clustering": cocluster,
  "Spectral Biclustering": biclustering,
  "Plaid Model": plaid,
};
