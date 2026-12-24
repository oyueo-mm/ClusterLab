import type { Algorithm } from "../engine/types";
import type { CategoryId } from "../navigation/categories";
import json from "./catalogMetadata.json" with { type: "json" };
/** Extracted from lessons and research records by scripts/catalog-metadata.ts. */
export interface CatalogEntry {
  summary: string;
  related: Algorithm[];
  category: CategoryId;
  validation: string;
}
export const metadata = json as unknown as Record<Algorithm, CatalogEntry>;
