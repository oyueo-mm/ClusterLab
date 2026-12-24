import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults } from "../../types";
import { dataset, dataDefaults } from "../../../data/presets";

const line = (xs: number[]) => xs.map((x) => ({ x, y: 0 }));
describe("K-Center", () => {
  it("reproduces the worked example of the lesson", () => {
    const trace = run("K-Center", line([0, 1, 9, 10]), {
      ...algorithmDefaults("K-Center"),
      k: 2,
    });
    const end = stateAt(trace, trace.steps.length);
    expect(end.labels[0]).toBe(end.labels[1]);
    expect(end.labels[2]).toBe(end.labels[3]);
    expect(end.labels[0]).not.toBe(end.labels[2]);
    expect(end.metric.at(-1)).toBeCloseTo(1);
  });
  it("stays within twice the optimum found by brute force", () => {
    const points = dataset("overlap", { ...dataDefaults, count: 14 });
    const d = (a: number, b: number) =>
      Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y);
    let best = Infinity;
    for (let a = 0; a < 14; a++)
      for (let b = a + 1; b < 14; b++)
        for (let c = b + 1; c < 14; c++)
          best = Math.min(
            best,
            Math.max(
              ...points.map((_, i) => Math.min(d(i, a), d(i, b), d(i, c))),
            ),
          );
    for (let seed = 0; seed < 10; seed++) {
      const trace = run("K-Center", points, {
        ...algorithmDefaults("K-Center"),
        k: 3,
        seed,
      });
      const radius = stateAt(trace, trace.steps.length).metric.at(-1)!;
      expect(radius).toBeGreaterThanOrEqual(best - 1e-12);
      expect(radius).toBeLessThanOrEqual(2 * best + 1e-12);
    }
  });
});
