import { describe, expect, it } from "vitest";
import { dataDefaults, dataset } from "../../../data/presets";
import { partitionDatasets } from "../../../data/more/partition";
import { prototypesDatasets } from "../../../data/more/prototypes";
import { dbscan } from "../../algorithms/dbscan";
import { displayPoints, type Dataset } from "../../dataset";
import { random } from "../../math";
import { run } from "../../run";
import { Recorder, stateAt } from "../../trace";
import { algorithmDefaults, type Params, type Point } from "../../types";
import { membershipsOf } from "../fuzzy/common";
import type { MoreId } from "../ids";
import { normals } from "../kit";
import type { StepsAnalysis } from "../stepsTypes";
import { associate, condense, critical, type Soft } from "./annealing";
import { linearSolve, lloyd } from "./common";
import { guaranteedDrop } from "./globalkmeans";
import { prototypesEngines } from "./index";
import { algebraicShell, fitShell, shellError } from "./shells";
import { betweenByColumn, sparseWeights } from "./sparsekmeans";
import { prototypesSpecs } from "./specs";
import { judge } from "./subtractive";
import fixture from "./fixtures/prototypes.json";

type Id = MoreId<"prototypes">;
const seeds = [42, 137, 1, 2, 3];
const line = (xs: number[]): Point[] => xs.map((x) => ({ x, y: 0 }));
const pointsOf = (rows: number[][]): Point[] =>
  rows.map(([x, y]) => ({ x, y }));
const numeric = (values: number[][]): Dataset => ({ kind: "numeric", values });
const finish = (
  id: Id,
  points: Point[],
  params: Partial<Params> = {},
  input?: Dataset,
) => {
  const recorder = new Recorder(points.length, id);
  prototypesEngines[id](
    points,
    { ...algorithmDefaults(id), ...params },
    recorder,
    input,
  );
  const { trace } = recorder;
  return { trace, end: stateAt(trace, trace.steps.length) };
};
const own = (id: string, count: number, seed = 42) => {
  const input = [...prototypesDatasets, ...partitionDatasets]
    .find((d) => d.id === id)!
    .generate(seed, count, 2);
  return { input, points: displayPoints(input) };
};
const partition = (labels: number[]) => {
  const ids = new Map<number, number>();
  return labels
    .map((l) => (l < 0 ? -1 : (ids.get(l) ?? ids.set(l, ids.size).size - 1)))
    .join();
};
const clusters = (labels: number[]) =>
  new Set(labels.filter((l) => l >= 0)).size;
const analysisOf = (state: { analysis?: unknown }) =>
  state.analysis as StepsAnalysis;
/** Largest share of rows named correctly by some one-to-one naming of three groups. */
const accuracy = (labels: number[]) =>
  Math.max(
    ...[
      [0, 1, 2],
      [0, 2, 1],
      [1, 0, 2],
      [1, 2, 0],
      [2, 0, 1],
      [2, 1, 0],
    ].map((name) => labels.filter((l, i) => name[l] === i % 3).length),
  ) / labels.length;

describe("shared helpers", () => {
  it("solves linear systems and reports singular ones", () => {
    expect(
      linearSolve(
        [
          [0, 2],
          [3, 1],
        ],
        [4, 5],
      ),
    ).toEqual([1, 2]);
    expect(
      linearSolve(
        [
          [1, 2],
          [2, 4],
        ],
        [1, 2],
      ),
    ).toBeUndefined();
  });
});

describe("Global K-Means", () => {
  it("reproduces the worked example of the lesson", () => {
    const rows = [[0], [1], [5], [14]];
    expect([0, 1, 14].map((v) => lloyd(rows, [[5], [v]], 100).error)).toEqual([
      41, 41, 14,
    ]);
    expect(guaranteedDrop(rows, [[5]])).toEqual([40, 40, 0, 81]);
    for (const selection of ["all", "fast"]) {
      const { end } = finish("Global K-Means", line([0, 1, 5, 14]), {
        k: 2,
        selection,
      });
      expect(end.metric).toEqual([122, 14]);
      expect(partition(end.labels)).toBe("0,0,0,1");
    }
  });
  it("matches scikit-learn's K-Means started from every candidate", () => {
    const { rows, errors } = fixture.global,
      { end } = finish(
        "Global K-Means",
        pointsOf(rows),
        { k: errors.length },
        numeric(rows),
      );
    expect(end.metric).toHaveLength(errors.length);
    end.metric.forEach((v, i) => expect(v).toBeCloseTo(errors[i], 9));
  });
  it("lowers the error by at least the bound of the fast variant", () => {
    const { rows } = fixture.global;
    const centers = [rows[0], rows[20]],
      before = rows.reduce(
        (s, x) =>
          s +
          Math.min(
            ...centers.map((c) => (x[0] - c[0]) ** 2 + (x[1] - c[1]) ** 2),
          ),
        0,
      );
    guaranteedDrop(rows, centers).forEach((b, i) =>
      expect(lloyd(rows, [...centers, rows[i]], 100).error).toBeLessThanOrEqual(
        before - b + 1e-12,
      ),
    );
  });
  it("finds the nine islands on every seed, where one K-Means run does not", () => {
    let missed = 0;
    for (const seed of seeds) {
      const { input, points } = own("partition-islands", 135, seed),
        truth = partition(points.map((_, i) => i % 9)),
        { end } = finish("Global K-Means", points, { k: 9 }, input);
      expect(partition(end.labels)).toBe(truth);
      for (let start = 0; start < 10; start++) {
        const plain = run("K-Means", points, {
          ...algorithmDefaults("K-Means"),
          k: 9,
          iterations: 100,
          seed: start,
        });
        if (partition(stateAt(plain, plain.steps.length).labels) !== truth)
          missed++;
      }
    }
    expect(missed).toBeGreaterThan(5);
    expect(missed).toBeLessThan(25);
  });
  it("stops early when no further center can help", () => {
    const { end } = finish("Global K-Means", line([1, 1, 1, 4, 4]), { k: 5 });
    expect(clusters(end.labels)).toBe(2);
  });
});

describe("Sparse K-Means", () => {
  it("reproduces the worked example of the lesson", () => {
    const { weights, cut } = sparseWeights([6, 5, 2], 1.4);
    expect(cut).toBeCloseTo(2, 9);
    [0.8, 0.6, 0].forEach((v, j) => expect(weights[j]).toBeCloseTo(v, 9));
    expect(sparseWeights([6, 5, 2], 2).weights[2]).toBeCloseTo(
      2 / Math.sqrt(65),
      12,
    );
    expect(13 / Math.sqrt(65)).toBeCloseTo(1.61, 2);
  });
  it("beats every feasible weighting tried at random", () => {
    const rng = random(5);
    for (let t = 0; t < 30; t++) {
      const a = Array.from({ length: 6 }, () => 10 * rng()),
        s = 1 + 1.4 * rng(),
        { weights } = sparseWeights(a, s),
        value = (w: number[]) => w.reduce((v, x, j) => v + x * a[j], 0);
      expect(Math.hypot(...weights)).toBeCloseTo(1, 9);
      expect(weights.reduce((x, y) => x + y, 0)).toBeLessThanOrEqual(s + 1e-9);
      for (let q = 0; q < 200; q++) {
        const raw = a.map(() => rng() ** 4),
          fit = Math.max(
            Math.hypot(...raw),
            raw.reduce((x, y) => x + y, 0) / s,
          );
        expect(value(raw.map((v) => v / fit))).toBeLessThanOrEqual(
          value(weights) + 1e-9,
        );
      }
    }
  });
  it("matches K-Means of scikit-learn alternated with weights solved by SciPy", () => {
    const { rows, s, weights, labels, objective } = fixture.sparse,
      { end } = finish(
        "Sparse K-Means",
        pointsOf(rows),
        { k: 3, lambda: s, selection: "raw" },
        numeric(rows),
      );
    expect(partition(end.labels)).toBe(partition(labels));
    expect(end.metric.at(-1)!).toBeCloseTo(objective, 3);
    const mine = sparseWeights(betweenByColumn(rows, end.labels), s).weights;
    mine.forEach((w, j) => expect(Math.abs(w - weights[j])).toBeLessThan(1e-3));
  });
  it("never lowers its objective, and repairs the mixed start on every seed", () => {
    for (const seed of seeds) {
      const { input, points } = own("prototypes-needle-columns", 60, seed),
        { trace, end } = finish(
          "Sparse K-Means",
          points,
          prototypesSpecs["Sparse K-Means"].recommend.params,
          input,
        );
      const first = stateAt(
        trace,
        trace.steps.findIndex((s) => s.kind === "move") + 1,
      ).labels;
      expect(accuracy(first)).toBeLessThan(0.95);
      expect(accuracy(end.labels)).toBe(1);
      const bars = analysisOf(end).bars!.values;
      expect(bars.flatMap((v, j) => (v > 0 ? [j] : []))).toEqual([
        0, 1, 2, 3, 4, 5,
      ]);
      end.metric.forEach((v, i) => {
        if (i) expect(v).toBeGreaterThanOrEqual(end.metric[i - 1] - 1e-9);
      });
    }
  });
  it("fails on the buried groups: the limit told in the lesson", () => {
    const scores = seeds.map((seed) => {
      const { input, points } = own("prototypes-buried-columns", 60, seed);
      return accuracy(finish("Sparse K-Means", points, {}, input).end.labels);
    });
    expect(Math.min(...scores)).toBeLessThan(0.6);
  });
  it("is plain K-Means with equal weights when s is large and columns agree", () => {
    // Both columns are the same, so their weights stay equal.
    const values = [0, 1, 2, 9, 10, 11].map((v) => [v, v]),
      { end } = finish(
        "Sparse K-Means",
        pointsOf(values),
        { k: 2, lambda: 5 },
        numeric(values),
      );
    expect(partition(end.labels)).toBe("0,0,0,1,1,1");
    analysisOf(end).bars!.values.forEach((w) =>
      expect(w).toBeCloseTo(Math.SQRT1_2, 12),
    );
  });
});

describe("Deterministic Annealing", () => {
  it("reproduces the worked example of the lesson", () => {
    const rows = [[0], [1], [9], [10]],
      p = rows.map(() => [1]);
    expect(critical(rows, p, 0, [5]).temperature).toBeCloseTo(41, 12);
    const { trace, end } = finish(
      "Deterministic Annealing",
      line([0, 1, 9, 10]),
      {
        threshold: 0.02,
      },
    );
    expect(partition(end.labels)).toBe("0,0,1,1");
    expect(end.centers.map((c) => c.x).sort((a, b) => a - b)).toEqual([
      0.5, 9.5,
    ]);
    expect(trace.steps.filter((s) => s.kind === "split")).toHaveLength(1);
    // Below 2·0.25 the two centers split again.
    const colder = finish("Deterministic Annealing", line([0, 1, 9, 10]), {
      threshold: 0.01,
    });
    expect(clusters(colder.end.labels)).toBe(4);
  });
  it("splits a pair of centers below the critical temperature and joins it above", () => {
    const rows = own("prototypes-families", 60).points.map((p) => [p.x, p.y]);
    const mean = [0, 1].map((a) => rows.reduce((s, x) => s + x[a], 0) / 60),
      { temperature, axis } = critical(
        rows,
        rows.map(() => [1]),
        0,
        mean,
      );
    const gap = (T: number) => {
      let soft: Soft = {
        centers: [-1, 1].map((sign) =>
          mean.map((v, a) => v + 1e-5 * sign * axis[a]),
        ),
        mass: [0.5, 0.5],
      };
      for (let t = 0; t < 400; t++)
        soft = condense(rows, associate(rows, soft, T).p, soft);
      return Math.hypot(
        soft.centers[0][0] - soft.centers[1][0],
        soft.centers[0][1] - soft.centers[1][1],
      );
    };
    expect(gap(1.05 * temperature)).toBeLessThan(1e-9);
    expect(gap(0.95 * temperature)).toBeGreaterThan(0.05);
  });
  it("never raises the free energy at a fixed temperature", () => {
    const rows = fixture.annealing.rows;
    let soft: Soft = {
        centers: rows.slice(0, 5).map((r) => [...r]),
        mass: Array(5).fill(0.2) as number[],
      },
      last = Infinity;
    for (let t = 0; t < 60; t++) {
      const { p, energy } = associate(rows, soft, 0.05);
      expect(energy).toBeLessThanOrEqual(last + 1e-12);
      last = energy;
      soft = condense(rows, p, soft);
    }
  });
  it("has the centers of a NumPy run with perturbed twins at every temperature", () => {
    const { rows, first, path } = fixture.annealing,
      { trace } = finish(
        "Deterministic Annealing",
        pointsOf(rows),
        { threshold: 0.02, iterations: 1000 },
        numeric(rows),
      );
    // The last state at each temperature.
    const states = new Map<string, number[][]>();
    trace.steps.forEach((step, i) => {
      if (step.kind === "finish") return;
      const state = stateAt(trace, i + 1);
      states.set(
        Number(analysisOf(state).facts!["온도"]).toPrecision(8),
        state.centers.map((c) => [c.x, c.y]).sort((a, b) => a[0] - b[0]),
      );
    });
    expect(states.size).toBe(path.length + 2);
    expect(Math.max(...[...states.keys()].map(Number))).toBeCloseTo(
      first / 0.9,
      6,
    );
    for (const { T, centers } of path) {
      const mine = states.get(T.toPrecision(8))!;
      expect(mine).toHaveLength(centers.length);
      centers.forEach((c, j) =>
        c.forEach((v, a) =>
          expect(Math.abs(mine[j][a] - v)).toBeLessThan(1e-3),
        ),
      );
    }
    expect(new Set(path.map((s) => s.centers.length))).toEqual(
      new Set([2, 3, 4]),
    );
  });
  it("opens the families first and the islands later, on every seed and card", () => {
    for (const seed of seeds)
      for (const count of [48, 150]) {
        const { input, points } = own("prototypes-families", count, seed),
          islands = partition(points.map((_, i) => i % 5)),
          families = partition(points.map((_, i) => +(i % 5 > 1)));
        const labels = (threshold: number) =>
          partition(
            finish("Deterministic Annealing", points, { threshold }, input).end
              .labels,
          );
        expect(labels(0.04)).toBe(islands);
        expect(labels(0.2)).toBe(families);
      }
  });
  it("copes with coinciding rows", () => {
    const { end } = finish("Deterministic Annealing", line([2, 2, 2]));
    expect(end.labels).toEqual([0, 0, 0]);
  });
});

describe("Subtractive Clustering", () => {
  it("reproduces the worked example of the lesson", () => {
    const { trace, end } = finish(
      "Subtractive Clustering",
      line([0, 0.1, 0.2, 0.9, 1]),
    );
    expect(partition(end.labels)).toBe("0,0,0,1,1");
    expect(end.centers.map((c) => c.id)).toEqual([1, 4]);
    const potential = analysisOf(stateAt(trace, 2)).bars!.values;
    expect(potential[1]).toBeCloseTo(2.558, 3);
    expect(potential[3]).toBeCloseTo(1.779, 3);
    const left = analysisOf(end).bars!.values;
    expect(left[0]).toBeLessThan(0);
    expect(left[3]).toBeCloseTo(0.263, 3);
    expect(left[1]).toBeCloseTo(0, 4);
  });
  it("judges candidates by potential and distance", () => {
    expect(judge(0.6, 0.1, 0.5, 0.15)).toBe("accept");
    expect(judge(0.1, 9, 0.5, 0.15)).toBe("reject");
    expect(judge(0.4, 0.61, 0.5, 0.15)).toBe("accept");
    expect(judge(0.4, 0.59, 0.5, 0.15)).toBe("skip");
  });
  it("chooses the same rows as the formulas written in NumPy", () => {
    const { rows, runs } = fixture.subtractive;
    for (const { ra, centers, skipped } of runs) {
      const { trace, end } = finish(
        "Subtractive Clustering",
        pointsOf(rows),
        { epsilon: ra },
        numeric(rows),
      );
      expect(end.centers.map((c) => c.id)).toEqual(centers);
      expect(trace.steps.at(-1)!.result!.skipped).toBe(skipped);
    }
    expect(runs.some((r) => r.skipped > 0)).toBe(true);
  });
  it("finds the five islands on every seed", () => {
    for (const seed of seeds)
      expect(
        clusters(
          finish(
            "Subtractive Clustering",
            dataset("five", { ...dataDefaults, seed }),
          ).end.labels,
        ),
      ).toBe(5);
  });
});

describe("QT Clustering", () => {
  it("reproduces the worked example of the lesson", () => {
    const { trace, end } = finish(
      "QT Clustering",
      line([0, 1, 2, 3, 7, 8, 20]),
      { epsilon: 2, minSize: 2 },
    );
    expect(end.labels).toEqual([0, 0, 0, -1, 1, 1, -1]);
    expect(end.metric).toEqual([3, 2]);
    expect(trace.steps.filter((s) => s.kind === "extract")).toHaveLength(2);
  });
  it("matches a Python version that rebuilds every candidate every time", () => {
    const { rows, runs } = fixture.qt;
    for (const { limit, least, clusters: expected } of runs) {
      const labels = rows.map(() => -1);
      expected.forEach((members, l) => members.forEach((i) => (labels[i] = l)));
      const { end } = finish(
        "QT Clustering",
        pointsOf(rows),
        { epsilon: limit, minSize: least },
        numeric(rows),
      );
      expect(end.labels).toEqual(labels);
    }
  });
  it("keeps every diameter within the limit and the sizes in falling order", () => {
    const points = dataset("overlap", { ...dataDefaults, count: 90 }),
      { end } = finish("QT Clustering", points, { epsilon: 0.2, minSize: 3 });
    points.forEach((a, i) =>
      points.forEach((b, j) => {
        if (end.labels[i] >= 0 && end.labels[i] === end.labels[j])
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThanOrEqual(0.2);
      }),
    );
    end.metric.forEach((v, i) => {
      if (i) expect(v).toBeLessThanOrEqual(end.metric[i - 1]);
    });
  });
  it("finds the six colonies and leaves scattered rows, on every seed", () => {
    for (const seed of seeds) {
      const { input, points } = own("prototypes-colonies", 150, seed),
        { end } = finish("QT Clustering", points, {}, input);
      expect(clusters(end.labels)).toBe(6);
      const noise = end.labels.flatMap((l, i) => (l < 0 ? [i] : []));
      expect(noise.length).toBeGreaterThan(10);
      // Most of what is left was scattered on purpose.
      expect(
        noise.filter((i) => i % 5 === 4).length / noise.length,
      ).toBeGreaterThan(0.7);
    }
  });
});

describe("Fuzzy C-Shells", () => {
  it("reproduces the worked example of the lesson", () => {
    const u = membershipsOf([[Math.log(1), Math.log(4)]], 2)[0];
    expect(u[0]).toBeCloseTo(0.8, 12);
    const shell = algebraicShell(
      [
        [0, 0],
        [2, 0],
        [0, 2],
      ],
      [1, 1, 1],
    )!;
    expect(shell.center[0]).toBeCloseTo(1, 12);
    expect(shell.center[1]).toBeCloseTo(1, 12);
    expect(shell.radius).toBeCloseTo(Math.SQRT2, 12);
  });
  it("fits weighted circles like SciPy's least squares", () => {
    for (const { rows, w, shell, error } of fixture.shells) {
      let mine = { center: rows[0], radius: 0.1 };
      for (let t = 0; t < 300; t++) {
        const next = fitShell(rows, w, mine);
        expect(shellError(rows, w, next)).toBeLessThanOrEqual(
          shellError(rows, w, mine) + 1e-12,
        );
        mine = next;
      }
      expect(shellError(rows, w, mine)).toBeCloseTo(error, 9);
      [...mine.center, mine.radius].forEach((v, a) =>
        expect(v).toBeCloseTo(shell[a], 4),
      );
    }
  });
  it("recovers the three crossing circles on every seed, also on the card", () => {
    const truth = [
      [0.42, 0.72, 0.16],
      [0.64, 0.52, 0.24],
      [0.36, 0.4, 0.26],
    ];
    for (const seed of seeds)
      for (const count of [90, 180]) {
        const { input, points } = own("prototypes-crossing-rings", count, seed),
          { end } = finish("Fuzzy C-Shells", points, {}, input);
        const rows = analysisOf(end)
          .table!.rows.map((row) => row.slice(1).map(Number))
          .sort((a, b) => a[2] - b[2]);
        rows.forEach((row, j) =>
          row.forEach((v, a) =>
            expect(Math.abs(v - truth[j][a])).toBeLessThan(0.01),
          ),
        );
        end.metric.forEach((v, i) => {
          if (i) expect(v).toBeLessThanOrEqual(end.metric[i - 1] + 1e-12);
        });
      }
  });
  it("separates rings that DBSCAN joins into one", () => {
    const { input, points } = own("prototypes-crossing-rings", 180),
      { end } = finish("Fuzzy C-Shells", points, {}, input);
    expect(clusters(end.labels)).toBe(3);
    const found = [0.03, 0.04, 0.05, 0.06, 0.07, 0.08, 0.1].map((epsilon) => {
      const recorder = new Recorder(points.length, "DBSCAN");
      dbscan(
        points,
        { ...algorithmDefaults("DBSCAN"), epsilon, minPts: 3 },
        recorder,
      );
      const { labels } = recorder.state;
      // The largest cluster, as a share of all rows; one ring holds at most 39%.
      return Math.max(
        ...labels.map((l) =>
          l < 0 ? 0 : labels.filter((m) => m === l).length,
        ),
      );
    });
    // Either the rings break into short arcs or they run together.
    expect(found.at(-1)).toBe(180);
  });
  it("finds a sphere in three dimensions", () => {
    const normal = normals(random(11)),
      rows = Array.from({ length: 60 }, (_, i) => {
        const v = [normal(), normal(), normal()],
          size = Math.hypot(...v),
          [x, r] = i % 2 ? [0, 1] : [1, 2];
        return [x + (r * v[0]) / size, (r * v[1]) / size, (r * v[2]) / size];
      });
    const { end } = finish(
      "Fuzzy C-Shells",
      pointsOf(rows),
      { k: 2 },
      numeric(rows),
    );
    const radii = analysisOf(end)
      .table!.rows.map((row) => Number(row[3]))
      .sort();
    expect(radii[0]).toBeCloseTo(1, 1);
    expect(radii[1]).toBeCloseTo(2, 1);
  });
});

describe("awkward input", () => {
  const ids = Object.keys(prototypesEngines) as Id[];
  for (const id of ids)
    it(`${id}: two rows, duplicates, K above n and labels that are complete`, () => {
      for (const points of [
        line([0, 1]),
        line([1, 1]),
        line([0, 0, 0, 5, 5]),
        dataset("duplicates", { ...dataDefaults, count: 40 }),
      ]) {
        const input = numeric(points.map((p) => [p.x, p.y])),
          { trace, end } = finish(
            id,
            points,
            { k: 7 },
            id === "Sparse K-Means" ? input : undefined,
          );
        expect(trace.steps.length).toBeGreaterThanOrEqual(2);
        expect(end.labels.every((l) => l >= -1)).toBe(true);
        const used = [...new Set(end.labels.filter((l) => l >= 0))].sort(
          (a, b) => a - b,
        );
        expect(used).toEqual(used.map((_, i) => i));
      }
    });
});
