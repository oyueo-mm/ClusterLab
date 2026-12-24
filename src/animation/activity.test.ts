import { algorithms } from "../engine/types";
import { describe, expect, it } from "vitest";
import type { Step, Trace } from "../engine/types";
import { searchAlgorithms } from "../data/search";
import { traceActivity } from "./activity";

const step = (part: Partial<Step>) =>
  ({
    kind: "assign",
    description: "",
    patch: {},
    undo: {},
    duration: 1,
    ...part,
  }) as Step;
describe("trace activity", () => {
  const trace = {
    steps: [
      step({}),
      step({ patch: { labels: [0, 0, 1] }, undo: { labels: [-2, -2, -2] } }),
      step({ labelChanges: [{ index: 1, before: 0, after: 1 }] }),
      step({ patch: { labels: [0, 1, 1] }, undo: { labels: [0, 1, 1] } }),
    ],
  } as Trace;
  it("counts the points relabelled by each recorded step", () => {
    expect(traceActivity(trace, 10)).toEqual([0, 3, 1, 0]);
  });
  it("keeps every peak when steps share a bar", () => {
    expect(traceActivity(trace, 2)).toEqual([3, 1]);
  });
});
describe("algorithm search", () => {
  it("prefers literal matches and only then tolerates skipped letters", () => {
    expect(searchAlgorithms("dbscan")[0]).toBe("DBSCAN");
    expect(searchAlgorithms("K-평균")[0]).toBe("K-Means");
    expect(searchAlgorithms("kmns")).toContain("K-Means");
    expect(searchAlgorithms("qq")).toEqual([]);
    expect(searchAlgorithms(" ")).toHaveLength(algorithms.length);
  });
});
