/** Regenerate the light catalog text: npx vite-node scripts/catalog-metadata.ts */
import { writeFileSync } from "node:fs";
import { format } from "prettier";
import { algorithms } from "../src/engine/types";
import { catalogEntry } from "./catalogEntry";
writeFileSync(
  "src/data/catalogMetadata.json",
  await format(
    JSON.stringify(
      Object.fromEntries(algorithms.map((id) => [id, catalogEntry(id)])),
    ),
    { parser: "json" },
  ),
);
