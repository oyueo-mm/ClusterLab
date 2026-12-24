import { subspaceDetails } from "./details";
import type { AlgorithmDetail } from "../../algorithmDetails";
import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { Recorder, stateAt } from "../../trace";
import { algorithmDefaults, type Params, type Point } from "../../types";
import { displayPoints, type NumericDataset } from "../../dataset";
import { validateDataset } from "../../datasetValidation";
import { random } from "../../math";
import { generateRecommended } from "../../../data/recommendations";
import { lessons } from "../../../data/lessons";
import { subspaceDatasets, subspaceGroup } from "../../../data/more/subspace";
import { subspaceIds } from "./ids";
import { subspaceSpecs } from "./specs";
import type { MoreSpec } from "../spec";
import type { MoreId } from "../ids";
import type { StepsAnalysis } from "../stepsTypes";
import { alternate, fitFlat, toFlat, type Flat } from "./ksubspaces";
import { sparseCode, sparsity } from "./ssc";
import { lowRank, rowSpace } from "./lrr";
import { adaptiveBins, joinUnits, mafia, type Unit } from "./mafia";
import { intervals, maximalCells, thresholds } from "./schism";
import { prune, score, splitBase, type Base } from "./fires";
import { covering, mineRegions, needed, type Rule } from "./inscy";
import open from "./fixtures/opensubspace.json";
import fixture from "./fixtures/representation.json";

type Id = MoreId<"subspace">;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const numeric = (values: number[][]): NumericDataset => ({
  kind: "numeric",
  values,
  // Plane data stays as it is instead of being scaled for the picture.
  ...(values[0].length === 2
    ? { display: values.map(([x, y]) => ({ x, y })) }
    : {}),
  provenance: { generator: "test", seed: 0, parameters: {} },
});
const finish = (
  id: Id,
  input: NumericDataset,
  params: Partial<Params> = {},
) => {
  const trace = run(
    id,
    displayPoints(input),
    { ...algorithmDefaults(id), ...params },
    // The engines without native inputs work on the points of the plane.
    (subspaceSpecs[id] as MoreSpec).inputs.length ? input : undefined,
  );
  return { trace, end: stateAt(trace, trace.steps.length) };
};
/** Rows by generated group (-1 noise) and by found label. */
const wrong = (dataset: string, labels: number[], noiseCounts = true) => {
  let bad = 0;
  const used = new Set<number>();
  for (const g of [0, 1, 2]) {
    const own = labels.filter((_, i) => subspaceGroup(dataset, i) === g),
      count = new Map<number, number>();
    for (const l of own) if (l >= 0) count.set(l, (count.get(l) ?? 0) + 1);
    const [label, top] = [...count].sort((a, b) => b[1] - a[1])[0] ?? [-1, 0];
    // Two groups under one label are not recovered.
    if (used.has(label)) return Infinity;
    used.add(label);
    bad += own.length - top;
  }
  if (noiseCounts)
    bad += labels.filter(
      (l, i) => subspaceGroup(dataset, i) < 0 && l >= 0,
    ).length;
  return bad;
};
const generated = (id: string, seed: number, count: number) =>
  subspaceDatasets
    .find((d) => d.id === id)!
    .generate(seed, count, 0) as NumericDataset;
/** "축 1·3" → 0, 2 */
const axesOf = (name: string | number) =>
  String(name)
    .replace("축 ", "")
    .split("·")
    .map((v) => +v - 1);
const key = (c: { dims: number[]; ids: number[] }) =>
  `${c.dims.join()}|${[...c.ids].sort((a, b) => a - b).join()}`;

describe("K-Subspaces", () => {
  const rows = [
    [0, 0],
    [3, 1],
    [6, 0],
    [3, 5],
    [3, 8],
  ];
  const upright = (x: number): Flat => ({ mean: [x, 0], axes: [[0, 1]] }),
    level: Flat = { mean: [0, 0], axes: [[1, 0]] };
  it("reproduces the worked example of the lesson", () => {
    const seen: { labels: number[]; cost: number }[] = [];
    const end = alternate(
      rows,
      [level, upright(2.5)],
      1,
      20,
      (_, labels, cost) => seen.push({ labels, cost }),
    );
    expect(seen[0].labels).toEqual([0, 1, 0, 1, 1]);
    expect(seen[0].cost).toBeCloseTo(0.75, 12);
    expect(end.cost).toBeCloseTo(0, 12);
    expect(end.flats[1].mean[0]).toBeCloseTo(3, 12);
    const best = finish("K-Subspaces", numeric(rows), { k: 2 }).end;
    expect(best.metric.at(-1)).toBeCloseTo(0, 12);
  });
  it("finds the least error of all partitions of a small set", () => {
    const rng = random(5),
      small = range(9).map(() => [rng(), rng()]);
    let least = Infinity;
    for (let code = 0; code < 2 ** 8; code++) {
      const labels = small.map((_, i) => (code >> i) & 1);
      const cost = [0, 1].reduce((s, c) => {
        const own = small.filter((_, i) => labels[i] === c);
        if (own.length < 3) return s;
        // Closed form of the smaller eigenvalue of the 2 × 2 scatter matrix.
        const [mx, my] = [0, 1].map(
          (j) => own.reduce((t, p) => t + p[j], 0) / own.length,
        );
        let a = 0,
          b = 0,
          c2 = 0;
        for (const [x, y] of own) {
          a += (x - mx) ** 2;
          b += (x - mx) * (y - my);
          c2 += (y - my) ** 2;
        }
        return s + (a + c2 - Math.hypot(a - c2, 2 * b)) / 2;
      }, 0);
      least = Math.min(least, cost);
    }
    const found = finish("K-Subspaces", numeric(small), {
      k: 2,
      runs: 50,
    }).end.metric;
    expect(found.at(-1)!).toBeCloseTo(least, 10);
    found.forEach((v, i) => {
      if (i) expect(v).toBeLessThanOrEqual(found[i - 1] + 1e-12);
    });
  });
  it("is K-Means when the flats are points", () => {
    const { values } = generated("subspace-lines", 3, 60);
    const start = [0, 1, 2].map((i): Flat => ({ mean: values[i], axes: [] }));
    const ours = alternate(values, start, 0, 100);
    let centers = values.slice(0, 3),
      labels: number[] = [];
    for (;;) {
      const next = values.map((v) => {
        const d = centers.map((c) => (v[0] - c[0]) ** 2 + (v[1] - c[1]) ** 2);
        return d.indexOf(Math.min(...d));
      });
      if (next.join() === labels.join()) break;
      labels = next;
      centers = centers.map((_, c) => {
        const own = values.filter((_, i) => labels[i] === c);
        return [0, 1].map(
          (j) => own.reduce((s, v) => s + v[j], 0) / own.length,
        );
      });
    }
    expect(ours.labels).toEqual(labels);
  });
  it("measures the distance to a plane in three dimensions", () => {
    const plane = fitFlat(
      [
        [0, 0, 1],
        [2, 0, 1],
        [0, 2, 1],
        [2, 2, 1],
      ],
      [0, 1, 2, 3],
      2,
    );
    expect(toFlat([9, -4, 3], plane)).toBeCloseTo(4, 10);
  });
  it("separates crossing lines but not two pieces of one line", () => {
    for (const seed of [42, 137])
      expect(
        wrong(
          "subspace-lines",
          finish("K-Subspaces", generated("subspace-lines", seed, 120)).end
            .labels,
        ),
      ).toBeLessThanOrEqual(6);
    expect(
      wrong(
        "subspace-broken-line",
        finish("K-Subspaces", generated("subspace-broken-line", 42, 120)).end
          .labels,
      ),
    ).toBeGreaterThan(30);
  });
});

describe("Sparse Subspace Clustering", () => {
  const unit = (rows: number[][]) =>
    rows.map((r) => r.map((v) => v / Math.hypot(...r)));
  it("reproduces the worked example of the lesson", () => {
    const rows = [
      [1, 0],
      [2, 0],
      [0, 1],
      [0, 3],
    ];
    const x = unit(rows);
    expect(sparsity(x, 20)).toBeCloseTo(20, 12);
    const c = sparseCode(x, 0, 20);
    expect(c[1]).toBeCloseTo(0.95, 8);
    expect([c[0], c[2], c[3]]).toEqual([0, 0, 0]);
    const { labels } = finish("Sparse Subspace Clustering", numeric(rows), {
      k: 2,
    }).end;
    expect(labels).toEqual([0, 0, 1, 1]);
  });
  it("reaches the minimum scikit-learn's Lasso finds, with the same partners", () => {
    const { rows, lambda, objective, support } = fixture.lasso,
      x = unit(rows);
    expect(sparsity(x, 20)).toBeCloseTo(lambda, 8);
    x.forEach((row, i) => {
      const c = sparseCode(x, i, lambda),
        rest = row.map((v, q) => c.reduce((s, w, j) => s - w * x[j][q], v)),
        value =
          c.reduce((s, v) => s + Math.abs(v), 0) +
          (lambda / 2) * rest.reduce((s, v) => s + v * v, 0);
      expect(value).toBeCloseTo(objective[i], 8);
      expect(range(c.length).filter((j) => Math.abs(c[j]) > 1e-6)).toEqual(
        support[i],
      );
      // Optimality: |xⱼᵀr| ≤ 1/λ, with equality and the right sign on the support.
      c.forEach((v, j) => {
        if (j === i) return;
        const pull = x[j].reduce((s, w, q) => s + w * rest[q], 0) * lambda;
        if (Math.abs(v) > 1e-9) expect(pull).toBeCloseTo(Math.sign(v), 6);
        else expect(Math.abs(pull)).toBeLessThanOrEqual(1 + 1e-6);
      });
    });
  });
  it("separates a plane and two lines, and leaves the origin out", () => {
    for (const seed of [42, 137]) {
      const data = generated("subspace-plane-lines", seed, 120);
      expect(
        wrong(
          "subspace-plane-lines",
          finish("Sparse Subspace Clustering", data).end.labels,
        ),
      ).toBe(0);
      const more = numeric([...data.values, [0, 0, 0]]);
      expect(finish("Sparse Subspace Clustering", more).end.labels.at(-1)).toBe(
        -1,
      );
    }
    const missed = finish(
      "Sparse Subspace Clustering",
      generated("subspace-lines", 42, 120),
    ).end.labels;
    expect(wrong("subspace-lines", missed)).toBeGreaterThan(30);
  });
});

describe("Low-Rank Representation", () => {
  const flip = (a: number[][]) => a[0].map((_, j) => a.map((r) => r[j]));
  const solve = (rows: number[][], lambda: number, iterations = 1000) => {
    const { b, qt, norm } = rowSpace(flip(rows)),
      x = b.map((r) => r.map((v) => v / norm)),
      out = lowRank(x, qt, lambda, iterations);
    const z = range(rows.length).map((i) =>
      range(rows.length).map((j) =>
        qt.reduce((s, q, a) => s + q[i] * out.z[a][j], 0),
      ),
    );
    return { ...out, full: z };
  };
  it("reproduces the worked example of the lesson", () => {
    const rows = [
      [1, 0],
      [2, 0],
      [0, 1],
      [0, 2],
    ];
    const { full, singular } = solve(rows, 10);
    const expected = [
      [0.2, 0.4, 0, 0],
      [0.4, 0.8, 0, 0],
      [0, 0, 0.2, 0.4],
      [0, 0, 0.4, 0.8],
    ];
    full.forEach((r, i) =>
      r.forEach((v, j) => expect(v).toBeCloseTo(expected[i][j], 6)),
    );
    expect(singular.reduce((a, v) => a + v, 0)).toBeCloseTo(2, 6);
    expect(
      finish("Low-Rank Representation", numeric(rows), { k: 2, lambda: 10 }).end
        .labels,
    ).toEqual([0, 0, 1, 1]);
  });
  it("gives the projector VVᵀ of numpy's SVD when no error is allowed", () => {
    const { full } = solve(fixture.lrr.exactRows, 100);
    fixture.lrr.exact.forEach((r, i) =>
      r.forEach((v, j) => expect(full[i][j]).toBeCloseTo(v, 5)),
    );
  });
  it("agrees with a full-size numpy solver on corrupted lines", () => {
    const { rows, lambda, objective, corner } = fixture.lrr,
      { full, singular, e } = solve(rows, lambda);
    const errors = rows.reduce(
      (s, _, i) => s + Math.hypot(...e.map((line) => line[i])),
      0,
    );
    expect(singular.reduce((a, v) => a + v, 0) + lambda * errors).toBeCloseTo(
      objective,
      5,
    );
    corner.forEach((r, i) =>
      r.forEach((v, j) => expect(full[i][j]).toBeCloseTo(v, 3)),
    );
  });
  it("separates independent lines but not a plane and two lines", () => {
    for (const seed of [42, 137])
      for (const id of ["subspace-space-lines", "subspace-lines-outliers"])
        expect(
          wrong(
            id,
            finish("Low-Rank Representation", generated(id, seed, 120)).end
              .labels,
            false,
          ),
        ).toBe(0);
    const id = "subspace-plane-lines";
    expect(
      wrong(
        id,
        finish("Low-Rank Representation", generated(id, 42, 120)).end.labels,
      ),
    ).toBeGreaterThan(10);
  });
});

describe("MAFIA", () => {
  it("reproduces the worked example of the lesson", () => {
    const grid = adaptiveBins([0, 0.5, 1, 1.5, 2.2, 2.4, 8], 4, 0.5, 1.5);
    expect(grid.heights).toEqual([2, 2, 0, 1]);
    expect(grid.bins.map((b) => [b.from * 8, b.to * 8, b.count])).toEqual([
      [0, 4, 6],
      [4, 6, 0],
      [6, 8, 1],
    ]);
    expect(grid.bins.map((b) => b.limit)).toEqual([5.25, 2.625, 2.625]);
  });
  it("joins exactly the pairs that differ in one axis", () => {
    const unit = (...bins: [number, number][]): Unit => ({ bins, ids: [] });
    const up = joinUnits([
      unit([0, 1], [1, 2]),
      unit([1, 2], [2, 0]),
      unit([0, 1], [1, 3]),
      unit([3, 1], [4, 1]),
    ]);
    // Same axis twice, or two different axes, is no candidate.
    expect(up).toEqual([
      [
        [0, 1],
        [1, 2],
        [2, 0],
      ],
    ]);
  });
  /** Every dense cell of every subset of axes, by counting; no bottom-up search. */
  const bruteForce = (rows: number[][], o: Params) => {
    const d = rows[0].length,
      grids = range(d).map((j) =>
        adaptiveBins(
          rows.map((r) => r[j]),
          o.gridBins,
          o.beta,
          o.alpha,
        ),
      );
    const dense: { dims: number[]; bins: number[]; ids: number[] }[] = [];
    for (let mask = 1; mask < 2 ** d; mask++) {
      const dims = range(d).filter((j) => (mask >> j) & 1),
        cells = new Map<string, number[]>();
      rows.forEach((_, i) => {
        const at = dims.map((j) => grids[j].own[i]).join();
        cells.set(at, [...(cells.get(at) ?? []), i]);
      });
      for (const [at, ids] of cells) {
        const bins = at.split(",").map(Number);
        if (bins.every((b, q) => ids.length > grids[dims[q]].bins[b].limit))
          dense.push({ dims, bins, ids });
      }
    }
    // Keep a cell unless a dense cell with one more axis lies in it, then join neighbours.
    const open = dense.filter(
      (u) =>
        !dense.some(
          (v) =>
            v.dims.length === u.dims.length + 1 &&
            u.dims.every((j, q) => v.bins[v.dims.indexOf(j)] === u.bins[q]),
        ),
    );
    const left = new Set(open),
      sizes: string[] = [];
    for (const u of open) {
      if (!left.delete(u)) continue;
      const group = [u];
      for (const a of group)
        for (const b of [...left])
          if (
            a.dims.join() === b.dims.join() &&
            a.bins.reduce((s, v, q) => s + Math.abs(v - b.bins[q]), 0) === 1
          ) {
            left.delete(b);
            group.push(b);
          }
      sizes.push(
        `${u.dims.join()}:${new Set(group.flatMap((v) => v.ids)).size}`,
      );
    }
    return sizes.sort();
  };
  it("finds the dense cells of a count over all subsets of axes", () => {
    for (const [id, seed] of [
      ["subspace-plates", 42],
      ["subspace-plates", 7],
      ["subspace-blocks", 137],
      ["subspace-bands", 42],
      ["subspace-bands", 137],
    ] as const) {
      const data = generated(id, seed, 180),
        o = algorithmDefaults("MAFIA");
      // Called directly: the catalog offers two axes, the engine takes any number.
      const recorder = new Recorder(180, "MAFIA");
      mafia(displayPoints(data), o, recorder, data);
      const found = (recorder.state.analysis as StepsAnalysis).table!.rows.map(
        (r) => `${axesOf(r[0]).join()}:${r[1]}`,
      );
      expect(found.length).toBeGreaterThan(0);
      expect(found.sort()).toEqual(bruteForce(data.values, o));
    }
  });
  it("finds plates of different width where equal cells would cut them", () => {
    for (const seed of [42, 137]) {
      const id = "subspace-plates",
        { labels } = finish("MAFIA", generated(id, seed, 240)).end;
      expect(new Set(labels.filter((l) => l >= 0)).size).toBe(3);
      expect(wrong(id, labels)).toBeLessThan(24);
      expect(
        wrong(
          "subspace-blocks",
          finish("MAFIA", generated("subspace-blocks", seed, 240)).end.labels,
        ),
      ).toBeLessThan(6);
    }
  });
});

describe("SCHISM", () => {
  it("reproduces the worked example of the lesson", () => {
    const [one, two, three, four] = thresholds(100, 4, 5, 0.01, 1);
    expect(one).toBeCloseTo(0.503, 3);
    expect(two).toBeCloseTo(0.255, 3);
    expect(three).toBeCloseTo(0.152, 3);
    expect(four).toBe(three);
    expect([one, two, three].map((v) => Math.ceil(100 * v))).toEqual([
      51, 26, 16,
    ]);
  });
  it("finds the maximal cells of a count over all combinations of intervals", () => {
    const rng = random(11),
      xi = 4;
    for (const share of [0.08, 0.15, 0.25]) {
      const rows = range(60).map((i) =>
          range(4).map((j) => ((i + j) % 3 ? rng() : 0.3 + 0.1 * rng())),
        ),
        grid = intervals(rows, xi);
      // With one threshold for all sizes, every part of a frequent cell is frequent too.
      const good: { items: number[]; ids: number[] }[] = [];
      for (let code = 1; code < (xi + 1) ** 4; code++) {
        const items = range(4).flatMap((j) => {
          const b = Math.floor(code / (xi + 1) ** j) % (xi + 1);
          return b ? [j * xi + b - 1] : [];
        });
        const ids = range(60).filter((i) =>
          items.every((v) => grid[Math.floor(v / xi)].own[i] === v % xi),
        );
        if (ids.length / 60 >= share) good.push({ items, ids });
      }
      const maximal = good.filter(
        (g) =>
          !good.some(
            (h) =>
              h.items.length > g.items.length &&
              g.items.every((v) => h.items.includes(v)),
          ),
      );
      const text = (c: { items: number[]; ids: number[] }) =>
        `${c.items.join()}|${[...c.ids].sort((a, b) => a - b).join()}`;
      const found = maximalCells(grid, xi, Array(4).fill(share) as number[]);
      expect(found.length).toBeGreaterThan(1);
      expect(found.map(text).sort()).toEqual(maximal.map(text).sort());
    }
  });
  it("matches the clusters of OpenSubspace", () => {
    for (const { rows, ...all } of open.cases)
      for (const { xi, tau, u, clusters } of [all.schism, all.schismLoose]) {
        const n = rows.length,
          d = rows[0].length,
          grid = intervals(rows, xi);
        // It assigns by the value over the interval width, without taking the smallest
        // value away first; the cells themselves are compared by applying the same rule.
        // It also asks a cell on p axes for the threshold of p − 1, one step behind the
        // definition and the program of the authors, so it gets that list here.
        const own = thresholds(n, d, xi, tau, u),
          late = [own[0], ...own.slice(0, -1)];
        const cells = maximalCells(grid, xi, late).map(({ items }) => ({
          dims: items.map((v) => Math.floor(v / xi)),
          ids: range(n).filter((i) =>
            items.every((v) => {
              const j = Math.floor(v / xi);
              return Math.floor((rows[i][j] * xi) / grid[j].size) === v % xi;
            }),
          ),
        }));
        expect(cells.map(key).sort()).toEqual(clusters.map(key).sort());
      }
  });
  it("finds the blob and both bands", () => {
    for (const seed of [42, 137]) {
      const id = "subspace-bands",
        { labels } = finish("SCHISM", generated(id, seed, 180)).end;
      expect(new Set(labels.filter((l) => l >= 0)).size).toBe(3);
      expect(wrong(id, labels)).toBeLessThanOrEqual(5);
    }
  });
});

describe("FIRES", () => {
  const base = (axis: number, ids: number[]): Base => ({ axis, ids });
  it("reproduces the worked example of the lesson", () => {
    const a = base(0, range(16)),
      b = base(1, range(16)),
      c = base(2, [3, 40, 41]);
    expect(score([a, b, c])).toBe(9);
    expect(score([a, b])).toBe(16);
    expect(score([a])).toBe(4);
    expect(prune([a, b, c])).toEqual([a, b]);
  });
  it("cuts a base cluster that holds two clusters", () => {
    const { bases, cuts } = splitBase(
      [base(0, range(40)), base(1, range(20)), base(2, range(40).slice(20))],
      26,
    );
    expect(cuts).toBe(1);
    expect(bases.map((b) => b.ids.length)).toEqual([20, 20, 20, 20]);
  });
  it("matches the clusters of OpenSubspace", () => {
    for (const { rows: plain, fires } of open.cases) {
      // An axis with two small clusters stands in front, because the program compares its
      // very first base cluster with a similarity left over from another one.
      const rows = plain.map((v, i) => [fires.helper[i], ...v]),
        n = rows.length;
      // Its refinement radius for three axes, the only size that occurs here.
      const epsilon2 = (fires.postEpsilon * n) / n ** (1 / 3);
      const { trace, end } = finish("FIRES", numeric(rows), {
        epsilon: fires.epsilon,
        minPts: fires.minPts,
        neighbors: fires.neighbors,
        level: fires.level,
        epsilon2,
      });
      const refined = trace.steps
        .filter((s) => s.kind === "refine" && s.patch.focus!.length)
        .map((s) => s.patch.focus!);
      // It keeps the core points only, without the border points of DBSCAN.
      const table = (end.analysis as StepsAnalysis).table!.rows;
      const cores = refined.map((ids, c) => {
        const dims = axesOf(table[c][0]);
        return key({
          dims,
          ids: ids.filter(
            (i) =>
              ids.filter(
                (j) =>
                  Math.hypot(...dims.map((q) => rows[i][q] - rows[j][q])) <=
                  epsilon2,
              ).length >= fires.minPts,
          ),
        });
      });
      expect(cores.sort()).toEqual(fires.clusters.map(key).sort());
      expect(new Set(end.labels.filter((l) => l >= 0)).size).toBe(
        fires.clusters.length,
      );
    }
  });
  it("finds the blob and both bands", () => {
    for (const seed of [42, 137]) {
      const id = "subspace-bands",
        { labels } = finish("FIRES", generated(id, seed, 180)).end;
      expect(new Set(labels.filter((l) => l >= 0)).size).toBe(3);
      expect(wrong(id, labels)).toBeLessThanOrEqual(5);
    }
  });
});

describe("INSCY", () => {
  const rule: Rule = {
    epsilon: 0.08,
    minPts: 10,
    factor: 3,
    minSize: 25,
    redundancy: 0.5,
  };
  it("reproduces the worked example of the lesson", () => {
    const o = { ...rule, epsilon: 0.1, factor: 2, minPts: 5 },
      at = (p: number) => needed(100, [1, 1, 1], range(p), o);
    expect(at(1)).toBeCloseTo(40, 10);
    expect(at(2)).toBeCloseTo(6.283, 3);
    expect(at(3)).toBe(5);
  });
  /** Clusters every subset of axes on its own, without regions, tree or skipping. */
  const everywhere = (rows: number[][], o: Rule) => {
    const n = rows.length,
      d = rows[0].length;
    const spans = range(d).map((j) => {
      const v = rows.map((r) => r[j]);
      return Math.max(...v) - Math.min(...v);
    });
    const all: { dims: number[]; ids: number[] }[] = [];
    for (let mask = 1; mask < 2 ** d; mask++) {
      const dims = range(d).filter((j) => (mask >> j) & 1),
        near = (a: number, b: number) =>
          dims.reduce((s, j) => s + (rows[a][j] - rows[b][j]) ** 2, 0) <=
          o.epsilon ** 2;
      const bar = needed(n, spans, dims, o),
        dense = range(n).filter(
          (a) => range(n).filter((b) => b !== a && near(a, b)).length >= bar,
        ),
        left = new Set(dense);
      for (const a of dense) {
        if (!left.delete(a)) continue;
        const group = [a];
        for (const x of group)
          for (const y of [...left])
            if (near(x, y)) {
              left.delete(y);
              group.push(y);
            }
        if (group.length >= o.minSize)
          all.push({ dims, ids: group.sort((x, y) => x - y) });
      }
    }
    return all;
  };
  it("equals clustering every subspace when only full copies are dropped", () => {
    for (const seed of [1, 42, 137]) {
      const rows = generated("subspace-bands", seed, 120).values,
        o = { ...rule, minPts: 6, factor: 1.5, minSize: 8, redundancy: 1 };
      const all = everywhere(rows, o),
        kept = all.filter(
          (c) =>
            !all.some(
              (b) =>
                b.dims.length > c.dims.length &&
                c.dims.every((j) => b.dims.includes(j)) &&
                c.ids.every((i) => b.ids.includes(i)),
            ),
        );
      expect(kept.length).toBeLessThan(all.length);
      expect(mineRegions(rows, o).map(key).sort()).toEqual(
        kept.map(key).sort(),
      );
    }
  });
  it("returns true clusters that no larger subspace covers for r below one", () => {
    const rows = generated("subspace-bands", 42, 180).values,
      found = mineRegions(rows, rule),
      all = new Set(everywhere(rows, rule).map(key));
    expect(found.length).toBeGreaterThan(2);
    for (const c of found) {
      expect(all).toContain(key(c));
      expect(covering(found, c.dims, c.ids, rule.redundancy)).toBeUndefined();
    }
  });
  it("finds the same three-axis clusters as OpenSubspace", () => {
    for (const { rows, inscy } of open.cases) {
      const found = mineRegions(rows, {
        epsilon: inscy.epsilon,
        minPts: inscy.minPts,
        factor: inscy.density,
        minSize: inscy.minSize,
        redundancy: inscy.rate,
      });
      const high = (list: { dims: number[]; ids: number[] }[]) =>
        list
          .filter((c) => c.dims.length > 2)
          .map(key)
          .sort();
      expect(high(found)).toEqual(high(inscy.clusters));
    }
  });
  it("finds the blob and both bands", () => {
    for (const seed of [42, 137]) {
      const id = "subspace-bands",
        { labels } = finish("INSCY", generated(id, seed, 180)).end;
      expect(new Set(labels.filter((l) => l >= 0)).size).toBe(3);
      expect(wrong(id, labels)).toBeLessThanOrEqual(5);
    }
  });
});

describe("subspace group", () => {
  it("generates valid, deterministic datasets of the requested size", () => {
    for (const d of subspaceDatasets)
      for (const count of [24, 120]) {
        const a = d.generate(7, count, 0);
        expect(displayPoints(a)).toHaveLength(count);
        expect(() => validateDataset(a)).not.toThrow();
        expect(a).toEqual(d.generate(7, count, 0));
      }
  });
  it.each(subspaceIds)("%s replays its recommendations and its card", (id) => {
    const { recommend: r }: MoreSpec = subspaceSpecs[id],
      detail: AlgorithmDetail = subspaceDetails[id];
    const go = (dataset: string, count: number, params?: Partial<Params>) =>
      finish(
        id,
        generateRecommended(dataset, { count }) as NumericDataset,
        params,
      );
    const primary = go(r.primary, r.count, r.params);
    const kinds = new Set(primary.trace.steps.map((s) => s.kind));
    for (const kind of lessons[id].events) expect(kinds).toContain(kind);
    for (const kind of kinds) expect(detail.traceKinds).toContain(kind);
    expect(primary.trace.steps.length).toBeGreaterThanOrEqual(12);
    expect(primary.trace.steps.length).toBeLessThanOrEqual(400);
    for (const { labels } of [
      primary.end,
      go(r.extra, r.count, { ...r.params, ...r.extraParams }).end,
      go(r.primary, r.previewCount ?? 48, { ...r.params, ...r.previewParams })
        .end,
    ]) {
      const found = labels.filter((l) => l >= 0);
      expect(new Set(found).size).toBe(3);
      expect(found.length).toBeGreaterThan(labels.length / 2);
    }
    go(r.limit, r.count, { ...r.params, ...r.limitParams });
  });
  it.each(subspaceIds)(
    "%s survives tiny, repeated and larger inputs",
    (id) => {
      const small = { k: 5, minPts: 2, minSize: 2 };
      for (const rows of [
        [
          [0.1, 0.2],
          [0.5, 0.1],
        ],
        range(7).map(() => [0.3, 0.4]),
      ]) {
        const { labels } = finish(id, numeric(rows), small).end;
        expect(labels).toHaveLength(rows.length);
        expect(labels.every((l) => l >= -1)).toBe(true);
      }
      const plain: Point[] = range(20).map((i) => ({ x: i % 5, y: i % 3 }));
      const trace = run(id, plain, { ...algorithmDefaults(id), ...small });
      expect(stateAt(trace, trace.steps.length).labels).toHaveLength(20);
      const large = finish(
        id,
        generated(subspaceSpecs[id].recommend.primary, 7, 600),
      );
      expect(large.trace.steps.length).toBeLessThanOrEqual(400);
    },
    60000,
  );
});
