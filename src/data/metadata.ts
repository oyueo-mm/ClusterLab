import type { Algorithm } from "../engine/types";
import json from "./catalogMetadata.json";
/** Summaries and neighbours, extracted from the lessons by scripts/catalog-metadata.ts. */
export const metadata = json as unknown as Record<
  Algorithm,
  { summary: string; related: Algorithm[] }
>;
