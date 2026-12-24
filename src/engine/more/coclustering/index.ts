import type { MoreEngines } from "../spec";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const coclusteringEngines = {} satisfies MoreEngines<"coclustering">;
