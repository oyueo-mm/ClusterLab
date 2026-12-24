import type { MoreEngines } from "../spec";
import { ewkm } from "./ewkm";
import { genetic } from "./genetic";
import { isodata } from "./isodata";
import { kharmonic } from "./kharmonic";
import { ldaKMeans } from "./ldakmeans";
import { pgmeans } from "./pgmeans";
import { subKMeans } from "./subkmeans";
import { trimmed } from "./trimmed";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const partitionEngines = {
  "Trimmed K-Means": trimmed,
  "K-Harmonic Means": kharmonic,
  ISODATA: isodata,
  "PG-Means": pgmeans,
  "Entropy-Weighted K-Means": ewkm,
  SubKmeans: subKMeans,
  "LDA-K-Means": ldaKMeans,
  "Genetic K-Means": genetic,
} satisfies MoreEngines<"partition">;
