import { expect, it } from "vitest";
import { metadata } from "./metadata";
import { algorithms } from "../engine/types";
import { catalogEntry } from "../../scripts/catalogEntry";
it("keeps the light catalog in sync with lessons and specs", () => {
  expect(Object.keys(metadata).sort()).toEqual([...algorithms].sort());
  for (const id of algorithms) expect(metadata[id]).toEqual(catalogEntry(id));
});
