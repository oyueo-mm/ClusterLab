import type { MoreEngines } from "../spec";
import { cash } from "./cash";
import { copac } from "./copac";
import { dish } from "./dish";
import { eric } from "./eric";
import { fourc } from "./fourc";
import { hisc } from "./hisc";
import { lmclus } from "./lmclus";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const correlationEngines = {
  DiSH: dish,
  HiSC: hisc,
  "4C": fourc,
  CASH: cash,
  LMCLUS: lmclus,
  COPAC: copac,
  ERiC: eric,
} satisfies MoreEngines<"correlation">;
