import type { MoreEngines } from "../spec";
import { kcenter } from "./kcenter";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const centroidEngines = {
  "K-Center": kcenter,
} as MoreEngines<"centroid">;
