import { algorithms } from "../engine/types";
import { describe, expect, it } from "vitest";
import type { Step, Trace } from "../engine/types";
import { searchAlgorithms } from "../data/search";
import { NOISE_BAND, traceComposition, WAITING_BAND } from "./activity";

const step = (part: Partial<Step>) =>
  ({
    kind: "assign",
    description: "",
    patch: {},
    undo: {},
    duration: 1,
    ...part,
  }) as Step;
describe("trace composition", () => {
  const trace = {
    initial: { labels: [-2, -2, -2, -2] },
    steps: [
      step({
        patch: { labels: [0, 0, 1, -1] },
        undo: { labels: [-2, -2, -2, -2] },
      }),
      step({ labelChanges: [{ index: 1, before: 0, after: 1 }] }),
    ],
  } as Trace;
  it("runs from the initial state to the result", () => {
    const columns = traceComposition(trace, 100);
    expect(columns).toHaveLength(3);
    expect(columns[0][WAITING_BAND]).toBe(1);
    expect([columns[1][0], columns[1][1], columns[1][NOISE_BAND]]).toEqual([
      0.5, 0.25, 0.25,
    ]);
    expect([columns[2][0], columns[2][1]]).toEqual([0.25, 0.5]);
    expect(trace.steps[0].patch.labels).toEqual([0, 0, 1, -1]);
  });
  it("always keeps both ends when there are more steps than columns", () => {
    const columns = traceComposition(trace, 2);
    expect(columns[0][WAITING_BAND]).toBe(1);
    expect(columns[1][1]).toBe(0.5);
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
