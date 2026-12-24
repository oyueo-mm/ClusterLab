import type { MoreEngines } from "../spec";
import { art1 } from "./art1";
import { fuzzyart } from "./fuzzyart";
import { hsyncnet } from "./hsyncnet";
import { somsc } from "./somsc";
import { syncnet } from "./syncnet";
import { syncsom } from "./syncsom";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const neuralEngines = {
  ART1: art1,
  "Fuzzy ART": fuzzyart,
  "SOM-SC": somsc,
  SyncNet: syncnet,
  HSyncNet: hsyncnet,
  "Sync-SOM": syncsom,
} satisfies MoreEngines<"neural">;
