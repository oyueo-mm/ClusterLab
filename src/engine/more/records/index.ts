import type { MoreEngines } from "../spec";
import { cactus } from "./cactus";
import { clope } from "./clope";
import { clustree } from "./clustree";
import { dbstream } from "./dbstream";
import { limbo } from "./limbo";
import { softDtwKMeans } from "./softdtw";
import { squeezer } from "./squeezer";
import { streamKMedian } from "./stream";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const recordsEngines = {
  Squeezer: squeezer,
  CLOPE: clope,
  CACTUS: cactus,
  LIMBO: limbo,
  STREAM: streamKMedian,
  ClusTree: clustree,
  DBSTREAM: dbstream,
  "Soft-DTW K-Means": softDtwKMeans,
} satisfies MoreEngines<"records">;
