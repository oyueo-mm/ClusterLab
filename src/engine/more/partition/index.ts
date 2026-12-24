import type { MoreEngines } from "../spec";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const partitionEngines = {} satisfies MoreEngines<"partition">;
