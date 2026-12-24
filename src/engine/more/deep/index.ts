import type { MoreEngines } from "../spec";
import { dec } from "./dec";
import { deepcluster } from "./deepcluster";
import { deepect } from "./deepect";
import { dipdeck } from "./dipdeck";
import { dkm } from "./dkm";
import { idec } from "./idec";
import { n2d } from "./n2d";
import { vade } from "./vade";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const deepEngines = {
  DEC: dec,
  IDEC: idec,
  VaDE: vade,
  DeepCluster: deepcluster,
  "Deep K-Means (DKM)": dkm,
  N2D: n2d,
  DipDECK: dipdeck,
  DeepECT: deepect,
} satisfies MoreEngines<"deep">;
