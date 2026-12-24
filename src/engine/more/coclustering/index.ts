import type { MoreEngines } from "../spec";
import { floc } from "./floc";
import { isa } from "./isa";
import { itcc } from "./itcc";
import { xmotifs } from "./xmotifs";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const coclusteringEngines = {
  xMOTIFs: xmotifs,
  ISA: isa,
  FLOC: floc,
  "Information-Theoretic Co-Clustering": itcc,
} satisfies MoreEngines<"coclustering">;
