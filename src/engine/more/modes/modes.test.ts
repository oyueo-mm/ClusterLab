import { describe, expect, it } from "vitest";
import { dataDefaults, dataset } from "../../../data/presets";
import { modesDatasets } from "../../../data/more/modes";
import { dbscan } from "../../algorithms/dbscan";
import { hartiganDip } from "../../algorithms/dipmeans";
import type { Dataset } from "../../dataset";
import { random } from "../../math";
import { Recorder, stateAt } from "../../trace";
import { algorithmDefaults, type Params, type Point } from "../../types";
import { dipTable } from "../deep/dipdeck";
import type { MoreId } from "../ids";
import type { StepsAnalysis } from "../stepsTypes";
import { modalInterval } from "./common";
import { areaOf, fitsUniform } from "./dbclasd";
import { atLeast, pairChances } from "./fdbscan";
import { modesEngines } from "./index";
import { unidip } from "./skinnydip";
import fixture from "./fixtures/modes.json";

type Id = MoreId<"modes">;
const line = (xs: number[]): Point[] => xs.map((x) => ({ x, y: 0 }));
const pointsOf = (rows: number[][]): Point[] =>
  rows.map(([x, y]) => ({ x, y }));
const data = (name: string) =>
  pointsOf(fixture.points[name as keyof typeof fixture.points]);
const finish = (
  id: Id,
  points: Point[],
  params: Partial<Params> = {},
  input?: Dataset,
) => {
  const recorder = new Recorder(points.length, id);
  modesEngines[id](
    points,
    { ...algorithmDefaults(id), ...params },
    recorder,
    input,
  );
  const { trace } = recorder;
  return { trace, end: stateAt(trace, trace.steps.length) };
};
/** Same partition whatever the label numbers are; noise stays noise. */
const partition = (labels: number[]) => {
  const ids = new Map<number, number>();
  return labels
    .map((l) => (l < 0 ? -1 : (ids.get(l) ?? ids.set(l, ids.size).size - 1)))
    .join();
};
const own = (id: string, count: number, seed = 42) => {
  const made = modesDatasets.find((d) => d.id === id)!.generate(seed, count, 2);
  if (made.kind !== "numeric") throw new Error("numeric expected");
  return { input: made, points: pointsOf(made.values) };
};
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clusters = (labels: number[]) =>
  new Set(labels.filter((l) => l >= 0)).size;
/** Share of points whose cluster holds mostly points of the same true group. */
const purity = (labels: number[], truth: (i: number) => number) => {
  let right = 0;
  for (const l of new Set(labels)) {
    const votes = new Map<number, number>();
    labels.forEach((v, i) => {
      if (v === l) votes.set(truth(i), (votes.get(truth(i)) ?? 0) + 1);
    });
    right += Math.max(...votes.values());
  }
  return right / labels.length;
};

describe("DBSCAN++", () => {
  it("reproduces the worked example from every starting point", () => {
    for (let seed = 0; seed < 12; seed++) {
      const { trace, end } = finish("DBSCAN++", line([0, 1, 2, 10, 11, 12]), {
        fraction: 1 / 3,
        epsilon: 2,
        minPts: 3,
        seed,
      });
      expect(partition(end.labels)).toBe("0,0,0,1,1,1");
      expect(end.roles.filter((r) => r === "core")).toHaveLength(2);
      expect(trace.steps.filter((s) => s.kind === "density").length).toBe(2);
    }
  });
  it.each(fixture.dbscan)(
    "equals scikit-learn's DBSCAN when every point is sampled: $data $eps $minPts",
    ({ data: name, eps, minPts, labels, core }) => {
      for (const initialization of ["kcenter", "uniform"]) {
        const { end } = finish("DBSCAN++", data(name), {
          fraction: 1,
          epsilon: eps,
          minPts,
          initialization,
        });
        // Border points may lie within reach of two clusters; cores and noise may not.
        expect(partition(core.map((i) => end.labels[i]))).toBe(
          partition(core.map((i) => labels[i])),
        );
        expect(end.labels.map((l) => l < 0)).toEqual(labels.map((l) => l < 0));
        expect(end.roles.flatMap((r, i) => (r === "core" ? [i] : []))).toEqual(
          core,
        );
      }
    },
  );
  it("counts neighbours in the whole data and follows the nearest core point", () => {
    const points = dataset("density", { ...dataDefaults, count: 120 });
    const { end } = finish("DBSCAN++", points, { fraction: 0.25 });
    const core = end.roles.flatMap((r, i) => (r === "core" ? [i] : []));
    expect(core.length).toBeGreaterThan(5);
    for (const i of core)
      expect(
        points.filter((p) => gap(p, points[i]) <= 0.09).length,
      ).toBeGreaterThanOrEqual(6);
    points.forEach((p, i) => {
      const near = core.reduce((a, b) =>
        gap(points[b], p) < gap(points[a], p) ? b : a,
      );
      expect(end.labels[i]).toBe(
        gap(points[near], p) <= 0.09 ? end.labels[near] : -1,
      );
    });
  });
});

describe("RNN-DBSCAN", () => {
  it("reproduces the worked example of the lesson", () => {
    const { end } = finish("RNN-DBSCAN", line([0, 1, 3]), { neighbors: 1 });
    expect(end.labels).toEqual([0, 0, -1]);
    expect(end.roles).toEqual(["core", "core", "noise"]);
  });
  it.each(fixture.rnn)(
    "agrees with sklearn-ann: $data k=$k",
    ({ data: name, k, labels, core }) => {
      const points = data(name),
        { trace, end } = finish("RNN-DBSCAN", points, { neighbors: k });
      expect(end.roles.flatMap((r, i) => (r === "core" ? [i] : []))).toEqual(
        core,
      );
      expect(clusters(end.labels)).toBe(clusters(labels));
      // Before left-over points are attached, both versions follow the same rules.
      const last = trace.steps.findLastIndex((s) => s.kind === "expand"),
        grown = stateAt(trace, last + 1).labels,
        kept = grown.flatMap((l, i) => (l >= 0 ? [i] : []));
      expect(partition(kept.map((i) => grown[i]))).toBe(
        partition(kept.map((i) => labels[i])),
      );
      // Left-over points: brute force over the definition with core-to-core links.
      const near = points.map((p, i) =>
        points
          .map((_, j) => j)
          .filter((j) => j !== i)
          .sort((a, b) => gap(points[a], p) - gap(points[b], p) || a - b)
          .slice(0, k),
      );
      const isCore = new Set(core),
        reach = new Map<number, number>();
      for (const i of core)
        for (const j of near[i])
          if (isCore.has(j))
            reach.set(
              grown[i],
              Math.max(reach.get(grown[i]) ?? 0, gap(points[i], points[j])),
            );
      grown.forEach((l, i) => {
        if (l >= 0) return expect(end.labels[i]).toBe(l);
        const to = near[i].find(
          (j) =>
            isCore.has(j) && gap(points[i], points[j]) <= reach.get(grown[j])!,
        );
        expect(end.labels[i]).toBe(to === undefined ? -1 : grown[to]);
      });
    },
  );
});

describe("Multi Density DBSCAN", () => {
  it("reproduces the worked example of the lesson", () => {
    const { trace, end } = finish(
      "Multi Density DBSCAN",
      line([0, 1, 2, 10, 13, 16]),
      { neighbors: 2, upperThreshold: 2, minSize: 3 },
    );
    expect(partition(end.labels)).toBe("0,0,0,1,1,1");
    const starts = trace.steps.flatMap((s, i) =>
      s.kind === "core" ? [stateAt(trace, i + 1).focus[0]] : [],
    );
    expect(starts).toEqual([1, 4]);
  });
  it.each(fixture.mddbscan)(
    "equals ClustPy: $data k=$k var=$var size=$size",
    ({ data: name, k, var: factor, size, labels }) => {
      const { end } = finish("Multi Density DBSCAN", data(name), {
        neighbors: k,
        upperThreshold: factor,
        minSize: size,
      });
      expect(partition(end.labels)).toBe(partition(labels));
    },
  );
});

describe("FDBSCAN", () => {
  it("reproduces the probabilities of the lesson", () => {
    expect(atLeast([1, 0.8, 0.5], 2)).toBeCloseTo(0.9, 12);
    expect(atLeast([1, 0.8, 0.5], 3)).toBeCloseTo(0.4, 12);
    expect(0.8 * atLeast([1, 0.5], 1)).toBeCloseTo(0.8, 12);
    expect(0.5 * atLeast([1, 0.8], 1)).toBeCloseTo(0.5, 12);
  });
  it("sums the same tail as listing every subset", () => {
    const rng = random(5),
      chances = Array.from({ length: 10 }, () => rng());
    for (let least = 0; least <= 11; least++) {
      let total = 0;
      for (let set = 0; set < 1 << chances.length; set++) {
        let p = 1,
          size = 0;
        chances.forEach((c, j) => {
          const inside = (set >> j) & 1;
          size += inside;
          p *= inside ? c : 1 - c;
        });
        if (size >= least) total += p;
      }
      expect(atLeast(chances, least)).toBeCloseTo(total, 10);
    }
  });
  it("estimates pair probabilities near scipy's noncentral chi-square", () => {
    for (const { d, s1, s2, eps, p } of fixture.pairs) {
      // Independent clouds: the mean over seeds must close in on the exact value.
      let mean = 0;
      for (let seed = 0; seed < 60; seed++)
        mean +=
          pairChances(
            [
              [0, 0],
              [d, 0],
            ],
            [s1, s2],
            eps,
            40,
            seed,
          )[1][0] / 60;
      expect(Math.abs(mean - p)).toBeLessThan(0.03);
    }
  });
  it.each(fixture.dbscan)(
    "equals scikit-learn's DBSCAN without uncertainty: $data $eps $minPts",
    ({ data: name, eps, minPts, labels, core }) => {
      const points = data(name),
        { end } = finish(
          "FDBSCAN",
          points,
          { epsilon: eps, minPts, threshold: 0.5 },
          { kind: "numeric", values: points.map((p) => [p.x, p.y, 0]) },
        );
      expect(partition(core.map((i) => end.labels[i]))).toBe(
        partition(core.map((i) => labels[i])),
      );
      expect(end.labels.map((l) => l < 0)).toEqual(labels.map((l) => l < 0));
    },
  );
  it("does not let vague positions bridge two groups that DBSCAN joins", () => {
    const { input, points } = own("modes-fixes", 150);
    const { end } = finish("FDBSCAN", points, {}, input);
    expect(clusters(end.labels)).toBe(2);
    const plain = new Recorder(points.length, "DBSCAN");
    dbscan(
      points,
      { ...algorithmDefaults("DBSCAN"), epsilon: 0.07, minPts: 5 },
      plain,
    );
    expect(clusters(plain.state.labels)).toBe(1);
  });
});

describe("DBCLASD", () => {
  it("reproduces the chi-square test of the lesson", () => {
    const square = [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ];
    expect(areaOf(square, 1)).toBe(4);
    const { seen, chi, p } = fitsUniform([1, 1, 1, 1], 4);
    expect(1 - (1 - Math.PI / 4) ** 4).toBeCloseTo(0.998, 3);
    expect(seen).toEqual([0, 4]);
    expect(chi).toBeCloseTo(4, 12);
    expect(p).toBeCloseTo(0.0455, 4);
  });
  it("matches scipy's chi-square test on the same classes", () => {
    const { gaps, area, seen, chi, p } = fixture.chi,
      mine = fitsUniform(gaps, area);
    expect(mine.seen).toEqual(seen);
    expect(mine.chi).toBeCloseTo(chi, 9);
    expect(mine.p).toBeCloseTo(p, 9);
  });
  it("uses the distribution that uniform points on a torus really have", () => {
    const rng = random(3),
      n = 60,
      values: number[] = [];
    for (let round = 0; round < 60; round++) {
      const xs = Array.from({ length: n }, () => [rng(), rng()]);
      for (const a of xs) {
        const d = Math.min(
          ...xs
            .filter((b) => b !== a)
            .map((b) =>
              Math.hypot(
                ...a.map((v, j) => {
                  const t = Math.abs(v - b[j]);
                  return Math.min(t, 1 - t);
                }),
              ),
            ),
        );
        values.push(1 - (1 - Math.PI * d * d) ** n);
      }
    }
    // F(gap) must be uniform on [0, 1]; the largest gap between the curves stays small.
    values.sort((a, b) => a - b);
    const worst = Math.max(
      ...values.map((v, i) => Math.abs(v - (i + 0.5) / values.length)),
    );
    expect(worst).toBeLessThan(0.03);
  });
  it("reports the test of the finished cluster, as recomputed from its members", () => {
    const { points } = own("modes-plots", 240),
      { trace } = finish("DBCLASD", points),
      closed = trace.steps.findLastIndex((s) => s.kind === "stability"),
      state = stateAt(trace, closed + 1),
      members = state.focus,
      gaps = members.map((i) =>
        Math.min(
          ...members
            .filter((j) => j !== i)
            .map((j) => gap(points[i], points[j])),
        ),
      );
    const p = fitsUniform(
      gaps,
      areaOf(
        members.map((i) => [points[i].x, points[i].y]),
        Math.max(...gaps),
      ),
    ).p;
    const { facts } = state.analysis as StepsAnalysis;
    expect(p).toBeCloseTo(Number(facts!["카이제곱 p값"]), 9);
    expect(p).toBeGreaterThanOrEqual(0.001);
  });
  it("separates the plots of different planting density", () => {
    const { points } = own("modes-plots", 360),
      { end } = finish("DBCLASD", points);
    expect(clusters(end.labels)).toBe(3);
    expect(
      purity(end.labels, (i) => {
        const g = i % 20;
        return g === 19 ? -1 : g < 8 ? 0 : g < 13 ? 1 : 2;
      }),
    ).toBeGreaterThan(0.93);
  });
});

describe("Quick Shift", () => {
  it("reproduces the worked example of the lesson", () => {
    const { trace, end } = finish("Quick Shift", line([0, 1, 2, 10]), {
      bandwidth: 1,
      threshold: 3,
    });
    expect(end.labels).toEqual([0, 0, 0, 1]);
    const tree = trace.steps.findIndex((s) => s.kind === "rank"),
      links = stateAt(trace, tree + 1)
        .edges.map(({ a, b }) => [a, b])
        .sort((a, b) => a[0] - b[0]);
    expect(links).toEqual([
      [0, 1],
      [2, 1],
      [3, 2],
    ]);
  });
  it.each(fixture.quick)(
    "equals density from scikit-learn plus direct search: $data h=$h",
    ({ data: name, h, tau, density, parent, labels }) => {
      const { trace, end } = finish("Quick Shift", data(name), {
        bandwidth: h,
        threshold: tau,
      });
      expect(partition(end.labels)).toBe(partition(labels));
      const tree = trace.steps.findIndex((s) => s.kind === "rank"),
        state = stateAt(trace, tree + 1),
        up = parent.map((_, i) => i);
      for (const { a, b } of state.edges) up[a] = b;
      expect(up).toEqual(parent);
      const first = trace.steps.findIndex((s) => s.kind === "density"),
        { bars } = stateAt(trace, first + 1).analysis as StepsAnalysis,
        sorted = [...density].sort((a, b) => b - a);
      bars!.values.forEach((v, i) => expect(v).toBeCloseTo(sorted[i], 7));
    },
  );
});

describe("ToMATo", () => {
  const hills = line([0, 0, 0, 1, 2, 2]);
  it("reproduces the worked example of the lesson", () => {
    const run = (threshold: number) =>
      finish("ToMATo", hills, { bandwidth: 0.3, epsilon: 1, threshold });
    expect(partition(run(0.4).end.labels)).toBe("0,0,0,0,0,0");
    expect(partition(run(0.2).end.labels)).toBe("0,0,0,0,1,1");
    const { bars } = run(0.2).end.analysis as StepsAnalysis;
    expect(bars!.values).toHaveLength(2);
    expect(bars!.values[0]).toBe(1);
    expect(bars!.values[1]).toBeCloseTo(0.328, 3);
  });
  it.each(fixture.tomato)(
    "equals GUDHI: $data h=$h r=$r tau=$tau",
    ({ data: name, h, r, tau, labels, weights, persistence, peaks }) => {
      const { trace, end } = finish("ToMATo", data(name), {
        bandwidth: h,
        epsilon: r,
        threshold: tau,
      });
      // GUDHI has no noise label: compare before low peaks are dropped.
      const cut = trace.steps.findIndex((s) => s.kind === "prune"),
        before = stateAt(trace, cut < 0 ? trace.steps.length : cut).labels,
        shown = before.flatMap((l, i) => (l >= 0 ? [i] : []));
      expect(partition(shown.map((i) => before[i]))).toBe(
        partition(shown.map((i) => labels[i])),
      );
      end.labels.forEach((l, i) => {
        const peak = Math.max(
          ...weights.filter((_, j) => labels[j] === labels[i]),
        );
        expect(l < 0).toBe(peak < tau);
      });
      const { bars } = end.analysis as StepsAnalysis;
      const expected = [...persistence, ...peaks].sort((a, b) => b - a);
      expect(bars!.values).toHaveLength(Math.min(60, expected.length));
      bars!.values.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 7));
    },
  );
});

describe("SkinnyDip", () => {
  it("reproduces the dips of the lesson", () => {
    const pairs = [0, 0, 0, 0, 1, 1, 1, 1],
      even = [0, 1, 2, 3, 4, 5, 6, 7],
      pValue = dipTable(42);
    expect(modalInterval(pairs).dip).toBeCloseTo(0.25, 12);
    expect(modalInterval(even).dip).toBeCloseTo(1 / 16, 12);
    expect(pValue(pairs)).toBeLessThan(0.05);
    expect(pValue(even)).toBe(1);
    expect(unidip(pairs, 0.05, pValue)).toHaveLength(2);
    expect(unidip(even, 0.05, pValue)).toHaveLength(1);
  });
  it("finds the dip of Dip-Means and the interval of diptest", () => {
    for (const { x, dip, low, high } of fixture.dip) {
      const mine = modalInterval(x);
      expect(mine.dip).toBeCloseTo(dip, 9);
      expect([mine.low, mine.high]).toEqual([low, high]);
    }
    const rng = random(8);
    for (let round = 0; round < 60; round++) {
      const n = 4 + Math.floor(rng() * 60),
        x = Array.from({ length: n }, () =>
          rng() < 0.4 ? rng() * 0.2 : rng(),
        ).sort((a, b) => a - b);
      expect(modalInterval(x).dip).toBeCloseTo(
        Math.max(hartiganDip(x), 1 / (2 * n)),
        12,
      );
    }
  });
  it.each(fixture.skinny.map((v, i) => ({ ...v, i })))(
    "agrees with ClustPy on clusters in noise, sample $i",
    ({ points, labels, k }) => {
      const { end } = finish("SkinnyDip", pointsOf(points), {
        significance: 0.05,
      });
      expect(clusters(end.labels)).toBe(k);
      expect(partition(end.labels)).toBe(partition(labels));
    },
  );
  it("keeps the hidden clusters apart although two of three points are noise", () => {
    const { points } = own("modes-sea", 480),
      { end } = finish("SkinnyDip", points);
    expect(clusters(end.labels)).toBe(4);
    expect(
      purity(end.labels, (i) => (i % 3 ? -1 : Math.floor(i / 3) % 4)),
    ).toBeGreaterThan(0.93);
  });
});

describe("the modes group", () => {
  const ids = Object.keys(modesEngines) as Id[];
  it.each(ids)("%s survives tiny and repeated input", (id) => {
    const inputs = [
      line([0.2, 0.8]),
      Array.from({ length: 9 }, () => ({ x: 0.5, y: 0.5 })),
      Array.from({ length: 12 }, (_, i) => ({
        x: (i % 3) / 3,
        y: (i % 2) / 2,
      })),
    ];
    for (const points of inputs) {
      const { trace, end } = finish(
        id,
        points,
        {},
        id === "FDBSCAN"
          ? { kind: "numeric", values: points.map((p) => [p.x, p.y, 0.05]) }
          : undefined,
      );
      expect(trace.steps.length).toBeGreaterThanOrEqual(4);
      expect(end.labels.every((l) => l >= -1)).toBe(true);
      const used = [...new Set(end.labels.filter((l) => l >= 0))].sort(
        (a, b) => a - b,
      );
      expect(used).toEqual(used.map((_, i) => i));
    }
  });
});
