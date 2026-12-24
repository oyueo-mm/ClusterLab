import type { MoreEngines } from "../spec";
import { copra } from "./copra";
import { demon } from "./demon";
import { leadingEigen } from "./eigenvector";
import { lfm } from "./lfm";
import { linkCommunities } from "./linkcommunities";
import { mcode } from "./mcode";
import { paris } from "./paris";
import { scan } from "./scan";
import { slpa } from "./slpa";
import { spinglass } from "./spinglass";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const communityEngines = {
  "SCAN (Structural Clustering)": scan,
  SLPA: slpa,
  DEMON: demon,
  Spinglass: spinglass,
  "Leading Eigenvector": leadingEigen,
  Paris: paris,
  COPRA: copra,
  LFM: lfm,
  MCODE: mcode,
  "Link Communities": linkCommunities,
} satisfies MoreEngines<"community">;
