import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type Params, type State } from "../../types";
import type { Dataset } from "../../dataset";
import { displayPoints } from "../../dataset";
import type { MoreId } from "../ids";
import type { StepsAnalysis } from "../stepsTypes";
import { dataset, dataDefaults } from "../../../data/presets";
import { neuralDatasets } from "../../../data/more/neural";
import {
  couplings,
  gap,
  nameGroups,
  rungeKutta,
  synchronize,
} from "./oscillators";
import oracle from "./fixtures/oracles.json";

const line = (xs: number[]) => xs.map((x) => ({ x, y: 0 }));
const go = (
  id: MoreId<"neural">,
  points: { x: number; y: number }[],
  params: Partial<Params> = {},
  input?: Dataset,
) => {
  const trace = run(id, points, { ...algorithmDefaults(id), ...params }, input);
  return { trace, end: stateAt(trace, trace.steps.length) };
};
const analysis = (state: State) => state.analysis as StepsAnalysis;
const partition = (labels: number[]) => {
  const names = new Map<number, number>();
  return labels.map((l) => {
    if (l < 0) return -1;
    if (!names.has(l)) names.set(l, names.size);
    return names.get(l)!;
  });
};
const xy = oracle.points.map(([x, y]) => ({ x, y }));
const patterns = (strings: string[]): Dataset => ({
  kind: "matrix",
  values: strings.map((s) => [...s].map(Number)),
});

describe("ART1", () => {
  const lesson = patterns(["1100", "1110", "0011"]);
  const example = (vigilance: number) =>
    go("ART1", displayPoints(lesson), { vigilance, alpha: 0.5 }, lesson).end;
  it("reproduces the worked example of the lesson", () => {
    const end = example(0.6);
    expect(end.labels).toEqual([0, 0, 1]);
    expect(analysis(end).matrix!.values).toEqual([
      [1, 1, 0, 0],
      [0, 0, 1, 1],
    ]);
    expect(example(0.7).labels).toEqual([0, 1, 2]);
  });
  it("ends stable: direct access, vigilance and templates inside their inputs", () => {
    for (const { generate } of neuralDatasets)
      for (const vigilance of [0.4, 0.7]) {
        const data = generate(1, 32, 25);
        if (data.kind !== "numeric") throw new Error("numeric expected");
        const alpha = 0.5;
        const { trace, end } = go(
          "ART1",
          data.display!,
          { vigilance, alpha, maxClusters: 32, epochs: 50 },
          data,
        );
        expect(trace.steps.at(-1)!.result!.stable).toBe("예");
        const templates = analysis(end).matrix!.values;
        data.values.forEach((row, i) => {
          const on = row.reduce((a, b) => a + b, 0);
          const common = templates.map(
            (t) => t.filter((v, j) => v === 1 && row[j] === 1).length,
          );
          const choice = common.map(
            (c, j) => c / (alpha + templates[j].filter(Boolean).length),
          );
          const own = end.labels[i];
          expect(choice[own]).toBeCloseTo(Math.max(...choice), 12);
          expect(common[own] / on).toBeGreaterThanOrEqual(vigilance - 1e-12);
          expect(common[own]).toBe(templates[own].filter(Boolean).length);
        });
      }
  });
  it("only ever switches template features off", () => {
    const data = neuralDatasets[0].generate(42, 48, 25);
    const { trace } = go("ART1", displayPoints(data), {}, data);
    let previous: number[][] = [];
    for (let s = 1; s < trace.steps.length; s++) {
      const now = analysis(stateAt(trace, s)).matrix?.values ?? [];
      previous.forEach((t, j) =>
        t.forEach((v, c) => expect(now[j][c]).toBeLessThanOrEqual(v)),
      );
      previous = now;
    }
    expect(previous.length).toBeGreaterThan(1);
  });
  it("recovers the four recommended glyphs", () => {
    const data = neuralDatasets[0].generate(42, 48, 25);
    const { end } = go("ART1", displayPoints(data), {}, data);
    expect(partition(end.labels)).toEqual(end.labels.map((_, i) => i % 4));
  });
  it("leaves an empty pattern out and refuses non-binary rows", () => {
    const blank = patterns(["110", "000", "110"]);
    expect(go("ART1", displayPoints(blank), {}, blank).end.labels).toEqual([
      0, -1, 0,
    ]);
    const real: Dataset = { kind: "numeric", values: [[0.5], [1]] };
    expect(() => go("ART1", displayPoints(real), {}, real)).toThrow(/0과 1/);
  });
});

describe("Fuzzy ART", () => {
  it("reproduces the worked example of the lesson", () => {
    const { end } = go(
      "Fuzzy ART",
      [
        { x: 0, y: 0 },
        { x: 0.2, y: 0.1 },
        { x: 1, y: 1 },
      ],
      { vigilance: 0.7, alpha: 0.01, learningRate: 1 },
    );
    expect(end.labels).toEqual([0, 0, 1]);
    const [box, other] = analysis(end).cells!;
    expect(box.x).toBeCloseTo(0);
    expect(box.w).toBeCloseTo(0.2);
    expect(box.h).toBeCloseTo(0.1);
    expect([other.x, other.y, other.w, other.h]).toEqual([1, 1, 0, 0]);
  });
  it("covers its points with boxes no larger than d(1 − ρ)", () => {
    for (const vigilance of [0.3, 0.6, 0.85])
      for (const id of ["overlap", "moons"]) {
        const points = dataset(id, { ...dataDefaults, count: 80 });
        const { end, trace } = go("Fuzzy ART", points, {
          vigilance,
          maxClusters: 60,
          epochs: 50,
        });
        expect(trace.steps.at(-1)!.result!.stable).toBe("예");
        const width = (key: "x" | "y") =>
          Math.max(...points.map((p) => p[key])) -
          Math.min(...points.map((p) => p[key]));
        const boxes = analysis(end).cells!;
        for (const b of boxes)
          expect(b.w / width("x") + b.h / width("y")).toBeLessThanOrEqual(
            2 * (1 - vigilance) + 1e-9,
          );
        points.forEach((p, i) => {
          const b = boxes[end.labels[i]];
          expect(p.x).toBeGreaterThanOrEqual(b.x - 1e-9);
          expect(p.x).toBeLessThanOrEqual(b.x + b.w + 1e-9);
          expect(p.y).toBeGreaterThanOrEqual(b.y - 1e-9);
          expect(p.y).toBeLessThanOrEqual(b.y + b.h + 1e-9);
        });
      }
  });
  it("recovers the recommended islands", () => {
    const points = dataset("sparse", dataDefaults);
    const { end } = go("Fuzzy ART", points);
    expect(partition(end.labels)).toEqual(points.map((_, i) => i % 3));
  });
});

describe("SOM-SC", () => {
  it("reproduces the worked example of the lesson", () => {
    const rate = 0.5 * Math.exp(-1);
    let shown = false;
    for (let seed = 0; seed < 40; seed++) {
      const { trace, end } = go("SOM-SC", line([0, 1, 9, 10]), {
        k: 2,
        radius: 1,
        learningRate: 0.5,
        epochs: 1,
        seed,
      });
      expect(end.labels).toEqual([0, 0, 1, 1]);
      const order = trace.steps
        .filter((s) => s.kind === "distance")
        .map((s) => s.patch.focus![0]);
      if (
        order.indexOf(0) < order.indexOf(1) &&
        order.indexOf(3) < order.indexOf(2)
      ) {
        shown = true;
        expect(end.centers[0].x).toBeCloseTo(rate, 12);
        expect(end.centers[1].x).toBeCloseTo(10 - rate, 12);
      }
    }
    expect(shown).toBe(true);
  });
  it("matches the scikit-learn K-Means optimum on separated blobs", () => {
    for (const seed of [1, 2, 3]) {
      const { end } = go("SOM-SC", xy, { k: 3, seed });
      expect(partition(end.labels)).toEqual(partition(oracle.kmeans.labels));
      const inertia = xy.reduce((s, p, i) => {
        const c = end.centers.find((v) => v.label === end.labels[i])!;
        return s + (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
      }, 0);
      expect(inertia).toBeGreaterThanOrEqual(oracle.kmeans.inertia - 1e-12);
      expect(inertia).toBeLessThan(oracle.kmeans.inertia * 1.05);
    }
  });
  it("moves neighbours only while the radius reaches them", () => {
    const moved = (radius: number) => {
      const { trace } = go("SOM-SC", line([0, 0.1, 9.9, 10]), {
        k: 3,
        radius,
        epochs: 1,
      });
      const first = trace.steps.findIndex((s) => s.kind === "prototype") + 1;
      const start = stateAt(trace, 1).centers,
        after = stateAt(trace, first).centers;
      return after.filter((c, j) => c.x !== start[j].x).length;
    };
    expect(moved(1)).toBeLessThanOrEqual(1);
    expect(moved(6)).toBeGreaterThanOrEqual(2);
  });
  it("numbers clusters without gaps when neurons stay empty", () => {
    const { end } = go("SOM-SC", line([0, 0, 0, 1]), { k: 4 });
    expect(Math.max(...end.labels) + 1).toBe(new Set(end.labels).size);
  });
});

describe("phase oscillators", () => {
  it("follow the closed form for two coupled oscillators", () => {
    const net = couplings(2, [{ a: 0, b: 1 }]);
    let theta = [0, Math.PI / 2];
    const at: number[] = [];
    for (let s = 1; s <= 8; s++) {
      theta = rungeKutta(net, theta).theta;
      at.push(theta[1] - theta[0]);
      expect(theta[0] + theta[1]).toBeCloseTo(Math.PI / 2, 12);
    }
    expect(at[3]).toBeCloseTo(2 * Math.atan(Math.exp(-2)), 3);
    expect(at[3]).toBeCloseTo(0.269, 3);
    expect(at[7]).toBeCloseTo(0.037, 3);
  });
  it("match SciPy's adaptive solver on a random geometric graph", () => {
    const net = couplings(
      oracle.phase.start.length,
      oracle.phase.edges.map(([a, b]) => ({ a, b })),
    );
    let theta = oracle.phase.start;
    for (let t = 0; t < oracle.phase.time; t += 0.25)
      theta = rungeKutta(net, theta).theta;
    theta.forEach((v, i) => expect(v).toBeCloseTo(oracle.phase.end[i], 3));
  });
  it("can rest in a full twist around a ring", () => {
    const n = 12,
      ring = Array.from({ length: n }, (_, i) => ({ a: i, b: (i + 1) % n }));
    const { frames, end } = synchronize(
      ring,
      ring.map((_, i) => (2 * Math.PI * i) / n + 0.01 * (i % 2)),
      0.998,
      5000,
    );
    expect(end).toBe("resting");
    const theta = frames.at(-1)!.theta;
    for (const { a, b } of ring)
      expect(gap(theta[a], theta[b])).toBeCloseTo((2 * Math.PI) / n, 3);
  });
  it("keep group names stable and compact at the end", () => {
    const named = nameGroups(
      [
        [0, 0, 2, 3, 3, 3],
        [0, 0, 0, 3, 3, 3],
        [0, 0, 0, 3, 3, 3],
      ],
      () => 2,
    );
    expect(named).toEqual([
      [0, 0, -2, 1, 1, 1],
      [0, 0, 0, 1, 1, 1],
      [0, 0, 0, 1, 1, 1],
    ]);
  });
});

describe("SyncNet", () => {
  it("finds the connected components of the radius graph (networkx)", () => {
    const { epsilon, labels } = oracle.components;
    const alone = labels.map(
      (l) => labels.filter((other) => other === l).length < 2,
    );
    for (const seed of [1, 42]) {
      const { end } = go("SyncNet", xy, { epsilon, seed, fraction: 0.9999 });
      expect(end.labels).toEqual(
        partition(labels.map((l, i) => (alone[i] ? -1 : l))),
      );
    }
  });
  it("separates the recommended moons and leaves a lone point out", () => {
    const points = [...dataset("moons", dataDefaults), { x: 3, y: 3 }];
    const { trace, end } = go("SyncNet", points);
    expect(end.labels.slice(0, -1)).toEqual(
      points.slice(0, -1).map((_, i) => i % 2),
    );
    expect(end.labels.at(-1)).toBe(-1);
    expect(trace.steps.at(-1)!.result!.order).toBeGreaterThanOrEqual(0.998);
  });
});

describe("HSyncNet", () => {
  const levels = (end: State) =>
    analysis(end).table!.rows as [number, number, number, number][];
  it("reproduces the worked example of the lesson", () => {
    const { end } = go("HSyncNet", line([0, 1, 4, 5]), {
      k: 1,
      neighbors: 1,
      fraction: 0.05,
    });
    const rows = levels(end);
    expect(rows.map((r) => r[1])).toEqual([1, 2.25, 3]);
    expect(rows.map((r) => r[3])).toEqual([2, 2, 1]);
    expect(end.labels).toEqual([0, 0, 0, 0]);
  });
  it("visits the radii and group counts computed with numpy and networkx", () => {
    const { k, neighbors, fraction, labels } = oracle.hierarchy;
    const { end } = go("HSyncNet", xy, { k, neighbors, fraction });
    const rows = levels(end);
    expect(rows).toHaveLength(oracle.hierarchy.levels.length);
    rows.forEach((row, i) => {
      expect(row[1]).toBeCloseTo(oracle.hierarchy.levels[i][0], 10);
      expect(row[3]).toBe(oracle.hierarchy.levels[i][1]);
    });
    expect(end.labels).toEqual(labels);
  });
  it("stops on duplicates, with K above n, and on two points", () => {
    for (const [xs, k] of [
      [[1, 1, 1, 1, 5], 1],
      [[0, 1, 2], 12],
      [[0, 1], 1],
    ] as [number[], number][]) {
      const { end } = go("HSyncNet", line(xs), { k });
      expect(new Set(end.labels).size).toBeLessThanOrEqual(
        Math.min(k, xs.length),
      );
    }
  });
});

describe("Sync-SOM", () => {
  it("reproduces the worked example of the lesson", () => {
    const corners = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 3 },
      { x: 1, y: 3 },
    ];
    const { trace, end } = go("Sync-SOM", corners, {
      grid: 2,
      radius: 1,
      epsilon: 1.5,
    });
    expect(end.labels).toEqual([0, 0, 1, 1]);
    expect(end.edges).toHaveLength(2);
    expect(end.centers.map((c) => [c.x, c.y])).toEqual([
      [0, 0],
      [0, 3],
      [1, 0],
      [1, 3],
    ]);
    expect(trace.steps.some((s) => s.kind === "extract")).toBe(true);
  });
  it("couples exactly the neurons whose points meet, and groups their components", () => {
    const points = dataset("moons", { ...dataDefaults, count: 60 });
    const epsilon = 0.14;
    const { end } = go("Sync-SOM", points, { epsilon });
    const owner = points.map((p) => {
      const d = end.centers.map((c) => Math.hypot(c.x - p.x, c.y - p.y));
      return d.indexOf(Math.min(...d));
    });
    const expected = new Set<string>();
    const root = end.centers.map((_, i) => i);
    points.forEach((p, i) =>
      points.forEach((q, j) => {
        if (owner[i] >= owner[j]) return;
        if (Math.hypot(p.x - q.x, p.y - q.y) > epsilon) return;
        expected.add(`${owner[i]}:${owner[j]}`);
        const from = root[owner[j]],
          to = root[owner[i]];
        root.forEach((r, c) => (root[c] = r === from ? to : r));
      }),
    );
    expect(new Set(end.edges.map((e) => `${e.a}:${e.b}`))).toEqual(expected);
    expect(end.labels).toEqual(partition(owner.map((w) => root[w])));
  });
  it("separates the recommended moons", () => {
    const { end } = go("Sync-SOM", dataset("moons", dataDefaults));
    expect(end.labels).toEqual(end.labels.map((_, i) => i % 2));
  });
});

describe("every neural engine", () => {
  const ids = [
    "Fuzzy ART",
    "SOM-SC",
    "SyncNet",
    "HSyncNet",
    "Sync-SOM",
  ] as const;
  it("survives two points, all-equal points and K above n", () => {
    for (const id of ids)
      for (const xs of [
        [0, 1],
        [2, 2, 2, 2],
      ]) {
        const { trace, end } = go(id, line(xs), { k: 9 });
        expect(trace.steps.length).toBeGreaterThanOrEqual(4);
        expect(end.labels.every((l) => l >= -1)).toBe(true);
        const used = new Set(end.labels.filter((l) => l >= 0));
        expect(Math.max(-1, ...used) + 1).toBe(used.size);
      }
  });
});
