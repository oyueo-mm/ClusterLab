import { describe, expect, it } from "vitest";
import type { Step, Trace } from "../engine/types";
import { Recorder, stateAt } from "../engine/trace";
import { agnes } from "../engine/algorithms/agnes";
import { algorithmDefaults } from "../engine/types";
import { advance } from "../engine/trace";
import { needsStableColours, stableLabels, traceIdentity } from "./identity";
import { LabelFlow } from "./labelFlow";
import { tracePace } from "./pace";

describe("playback pace", () => {
  const trace = {
    steps: [
      ...Array.from({ length: 1000 }, () => ({
        kind: "assign",
        duration: 600,
      })),
      { kind: "update", duration: 600 },
    ] as Step[],
  } as Trace;
  it("reads the first repetitions out, then hurries, and spares rare steps", () => {
    const pace = tracePace(trace);
    expect([...pace.slice(0, 3)]).toEqual([600, 600, 600]);
    expect(pace[1000]).toBe(600);
    expect(pace[500]).toBeLessThan(10);
    expect(pace.reduce((a, b) => a + b, 0)).toBeLessThan(11_000);
  });
  it("only changes time: every step is still visited", () => {
    const pace = tracePace(trace);
    expect(advance(0, 600, 50, trace, pace)).toBe(1);
    expect(advance(0, 1e6, 50, trace, pace)).toBe(1001);
  });
});
describe("stable display colours", () => {
  it("keeps a region's colour through renumbering merges and greys lone points", () => {
    const sequence = [
      [0, 1, 2, 3, 4, 5, 6, 7, 8],
      [0, 0, 1, 2, 3, 4, 5, 6, 7],
      [0, 0, 0, 1, 2, 3, 4, 4, 5],
      [1, 1, 1, 1, 1, 0, 0, 0, 0],
    ];
    expect(needsStableColours(sequence)).toBe(true);
    const stable = stableLabels(sequence);
    expect(stable[3]).toEqual(sequence[3]);
    expect(stable[0]).toEqual(Array(9).fill(-2));
    expect(stable[1].slice(0, 2)).toEqual([1, 1]);
    expect(stable[2].slice(0, 3)).toEqual([1, 1, 1]);
    expect(stable[2].slice(6, 8)).toEqual([0, 0]);
  });
  it("ends on exactly the labels AGNES computed", () => {
    const points = Array.from({ length: 24 }, (_, i) => ({
      x: ((i * 7) % 24) / 24,
      y: ((i * 11) % 24) / 24,
    }));
    const recorder = new Recorder(points.length, "AGNES");
    agnes(points, algorithmDefaults("AGNES"), recorder);
    const { trace } = recorder,
      labels = traceIdentity(trace)!,
      last = trace.steps.length;
    expect(labels(last)).toEqual(stateAt(trace, last).labels);
    // Same grouping at every step, apart from the greyed lone points.
    for (let i = 0; i <= last; i++) {
      const raw = stateAt(trace, i).labels,
        display = labels(i);
      raw.forEach((a, p) =>
        raw.forEach((b, q) => {
          if (a >= 0 && a === b) expect(display[p]).toBe(display[q]);
        }),
      );
    }
  });
  it("leaves noise and the engine's labels untouched", () => {
    const labels = [-1, 9, 9];
    expect(stableLabels([labels, [-1, 0, 0]])[0]).toEqual([-1, 0, 0]);
    expect(labels).toEqual([-1, 9, 9]);
  });
});
it("label flow eases on the clock and can be instant", () => {
  const flow = new LabelFlow(100).update([0, 0], 0);
  expect(flow.progress(0, 0)).toBe(1);
  flow.update([1, 0], 1000);
  expect(flow.from).toEqual([0, 0]);
  expect(flow.progress(0, 1000)).toBe(0);
  expect(flow.progress(0, 1100)).toBe(1);
  flow.update([2, 0], 1200, true);
  expect(flow.progress(0, 1200)).toBe(1);
});
