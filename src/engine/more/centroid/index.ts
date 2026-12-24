import type { MoreEngines } from "../spec";
import { balanced } from "./balanced";
import { constrainedSpectral } from "./constrainedspectral";
import { hartiganWong } from "./hartiganwong";
import { kcenter } from "./kcenter";
import { kernelKMeans } from "./kernel";
import { kmeansMinusMinus } from "./minusminus";
import { pammedsil, pamsil } from "./silhouettes";
import { spherical } from "./spherical";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const centroidEngines = {
  "Spherical K-Means": spherical,
  "Kernel K-Means": kernelKMeans,
  "Balanced K-Means": balanced,
  "K-Means--": kmeansMinusMinus,
  "K-Center": kcenter,
  "Hartigan–Wong K-Means": hartiganWong,
  PAMSIL: pamsil,
  PAMMEDSIL: pammedsil,
  "Constrained Spectral Clustering": constrainedSpectral,
} satisfies MoreEngines<"centroid">;
