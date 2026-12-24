import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type Algorithm, type Params } from "../../types";
import { random } from "../../math";
import { displayPoints, type Dataset } from "../../dataset";
import { datasetRegistry } from "../../../data/recommendations";
import { sequencesDatasets } from "../../../data/more/sequences";
import { sequencesLessons } from "../../../data/lessons/more/sequences";
import { sequencesDetails } from "./details";
import { sequencesSpecs } from "./specs";
import { normals } from "../kit";
import { bestKMeans } from "../graph/common";
import {
  graphLoss,
  mixtureStart,
  switchingPath,
  toeplitzLasso,
  windowsOf,
} from "./ticc";
import { bestGap, matchOf, piecesOf, randIndex } from "./ushapelets";
import {
  characteristic,
  lineDistance,
  lineDistances,
  mdl,
  representative,
} from "./traclus";
import { bestModel, chance, plantedShare, ranksOf } from "./opsm";
import { Counts, expectedEntropy, pairEntropy, unlike } from "./coolcat";
import {
  cohesiveness,
  growComplex,
  joinOverlapping,
  overlapScore,
} from "./clusterone";
import lassoReference from "./fixtures/ticc.json";
import lineReference from "./fixtures/traclus.json";

const solve = (id: Algorithm, input: Dataset, params: Partial<Params> = {}) => {
  const trace = run(
    id,
    displayPoints(input),
    { ...algorithmDefaults(id), ...params },
    input,
  );
  return { trace, end: stateAt(trace, trace.steps.length) };
};
const make = (id: string, seed: number, count: number) =>
  datasetRegistry[id].generate(seed, count, datasetRegistry[id].dimensions);
const seeds = [42, 137, 1, 2, 3];
const pairs = (n: number) => (n * (n - 1)) / 2;
/** Adjusted Rand index; noise counts as one more group. */
const agreement = (a: number[], b: number[]) => {
  const count = (keys: (string | number)[]) => {
    const m = new Map<string | number, number>();
    keys.forEach((k) => m.set(k, (m.get(k) ?? 0) + 1));
    return [...m.values()].reduce((s, v) => s + pairs(v), 0);
  };
  const both = count(a.map((v, i) => `${v},${b[i]}`)),
    x = count(a),
    y = count(b),
    chanceLevel = (x * y) / pairs(a.length);
  return (both - chanceLevel) / ((x + y) / 2 - chanceLevel);
};
const count = (labels: number[]) => new Set(labels.filter((l) => l >= 0)).size;
const table = (values: string[][]): Dataset => ({
  kind: "categorical",
  values,
});
const spreadOf = (rows: number[][], k: number, seed: number) =>
  bestKMeans(rows, k, seed, 100).labels;

describe("recommended data", () => {
  it.each(Object.keys(sequencesSpecs) as (keyof typeof sequencesSpecs)[])(
    "%s records a run of a sensible length on the page and on the card",
    (id) => {
      const { recommend } = sequencesSpecs[id] as {
        recommend: {
          primary: string;
          params: Partial<Params>;
          count: number;
          previewCount?: number;
        };
      };
      for (const n of [recommend.count, recommend.previewCount ?? 48]) {
        const { trace, end } = solve(
          id,
          make(recommend.primary, 42, n),
          recommend.params,
        );
        expect(trace.steps.length).toBeGreaterThanOrEqual(15);
        expect(trace.steps.length).toBeLessThanOrEqual(400);
        expect(count(end.labels)).toBeGreaterThanOrEqual(3);
        expect(end.labels.every((l) => l >= -1)).toBe(true);
      }
    },
  );
  it("gives every dataset exactly the rows asked for", () => {
    for (const d of sequencesDatasets)
      for (const n of [2, 7, 48, 101])
        expect(displayPoints(d.generate(3, n, d.dimensions))).toHaveLength(n);
  });
});

describe("TICC", () => {
  const turns = [0, 1, 2, 0, 2, 1],
    truth = Array.from({ length: 240 }, (_, i) => turns[Math.floor(i / 40)]);
  it.each(seeds)(
    "finds the states that K-Means cannot see, data seed %i",
    (seed) => {
      const data = make("sequences-machine", seed, 240);
      if (data.kind !== "stream") throw new Error("stream expected");
      const rows = data.samples.map((s) => s.values),
        { end, trace } = solve("TICC", data, { seed });
      expect(agreement(end.labels, truth)).toBeGreaterThan(0.85);
      expect(agreement(spreadOf(rows, 3, seed), truth)).toBeLessThan(0.3);
      // The mixture sees the same windows, but not their order.
      const loose = mixtureStart(windowsOf(rows, 3), 3, seed);
      expect(agreement(loose, truth.slice(0, 238))).toBeLessThan(
        agreement(end.labels, truth),
      );
      if (trace.steps.at(-1)!.result!.revived === "false")
        end.metric.forEach((v, i) => {
          if (i) expect(v).toBeLessThanOrEqual(end.metric[i - 1] + 1e-3);
        });
    },
  );
  it.each(lassoReference.cases.map((c, i) => [i, c] as const))(
    "solves the Toeplitz graphical lasso like a bounded scipy solver, case %i",
    (_, c) => {
      const { theta } = toeplitzLasso(
        c.S,
        c.sensors,
        c.penalty,
        undefined,
        1e-9,
        20000,
      );
      expect(graphLoss(theta, c.S, c.penalty)).toBeCloseTo(c.loss, 5);
      theta.forEach((row, i) =>
        row.forEach((v, j) => expect(v).toBeCloseTo(c.theta[i][j], 2)),
      );
      const w = theta.length / c.sensors;
      for (let i = 0; i < c.sensors * (w - 1); i++)
        for (let j = 0; j < c.sensors * (w - 1); j++)
          expect(theta[i + c.sensors][j + c.sensors]).toBeCloseTo(
            theta[i][j],
            12,
          );
    },
  );
  it("finds the cheapest of all paths", () => {
    const rng = random(4);
    for (let round = 0; round < 30; round++) {
      const costs = Array.from({ length: 7 }, () =>
          Array.from({ length: 3 }, () => 4 * rng()),
        ),
        penalty = [0, 0.7, 2, 9][round % 4],
        price = (path: number[]) =>
          path.reduce(
            (s, c, t) =>
              s + costs[t][c] + (t && c !== path[t - 1] ? penalty : 0),
            0,
          );
      let best = Infinity;
      for (let code = 0; code < 3 ** 7; code++)
        best = Math.min(
          best,
          price(costs.map((_, t) => Math.floor(code / 3 ** t) % 3)),
        );
      const found = switchingPath(costs, penalty);
      expect(found.cost).toBeCloseTo(best, 10);
      expect(price(found.path)).toBeCloseTo(best, 10);
    }
  });
  it("follows the worked example", () => {
    const costs = [
      [1, 4],
      [1, 4],
      [3, 1],
      [1, 4],
    ];
    expect(switchingPath(costs, 0)).toEqual({ path: [0, 0, 1, 0], cost: 4 });
    expect(switchingPath(costs, 3)).toEqual({ path: [0, 0, 0, 0], cost: 6 });
    expect(switchingPath(costs, 0.5)).toEqual({ path: [0, 0, 1, 0], cost: 5 });
  });
});

describe("U-Shapelets", () => {
  const truth = Array.from({ length: 36 }, (_, i) => i % 3);
  it.each(seeds)("finds hidden marks, data seed %i", (seed) => {
    const data = make("sequences-marks", seed, 36);
    if (data.kind !== "timeseries") throw new Error("time series expected");
    const { end } = solve("U-Shapelets", data, { seed });
    expect(agreement(end.labels, truth)).toBeGreaterThan(0.75);
    expect(
      agreement(
        spreadOf(
          data.series.map((s) => s.values),
          3,
          seed,
        ),
        truth,
      ),
    ).toBeLessThan(0.3);
  });
  it("measures the best match like a plain search", () => {
    const next = normals(random(6)),
      series = Array.from({ length: 30 }, next),
      piece = Array.from({ length: 7 }, next);
    const tidy = (v: number[]) => {
      const m = v.reduce((a, b) => a + b, 0) / v.length,
        s = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);
      return v.map((x) => (x - m) / s);
    };
    const all = Array.from({ length: 24 }, (_, p) =>
      Math.sqrt(
        tidy(series.slice(p, p + 7)).reduce(
          (s, v, i) => s + (v - tidy(piece)[i]) ** 2,
          0,
        ) / 7,
      ),
    );
    const found = matchOf(piecesOf(piece, 7)[0], piecesOf(series, 7));
    expect(found.distance).toBeCloseTo(Math.min(...all), 10);
    expect(found.at).toBe(all.indexOf(Math.min(...all)));
    // Height and scale do not matter.
    const moved = piecesOf(
      series.map((v) => 5 * v - 40),
      7,
    );
    expect(matchOf(piecesOf(piece, 7)[0], moved).distance).toBeCloseTo(
      found.distance,
      8,
    );
  });
  it("follows the worked example", () => {
    const found = bestGap([1.2, 0.1, 0.3, 1.3, 0.2, 1.1], 2)!;
    expect(found.near).toBe(3);
    expect(found.gap).toBeCloseTo(0.837, 3);
    expect(found.cut).toBeCloseTo(0.7, 12);
    // 0.2 + 0.082 leaves out the series at 0.3.
    expect(0.2 + Math.sqrt(0.02 / 3)).toBeCloseTo(0.282, 3);
    expect(randIndex([0, 0, 1], [1, 1, 0])).toBe(1);
    expect(randIndex([0, 0, 1], [0, 1, 1])).toBeCloseTo(1 / 3, 12);
  });
});

describe("TRACLUS", () => {
  const { segments, distances, eps, least, labels, core } = lineReference;
  const lines = segments.map(([a, b]) => ({
    a: { x: a[0], y: a[1] },
    b: { x: b[0], y: b[1] },
  }));
  it("measures lines like numpy, in both orders", () => {
    lines.forEach((a, i) =>
      lines.forEach((b, j) => {
        if (i === j) return;
        expect(lineDistance(a, b)).toBeCloseTo(distances[i][j], 4);
        expect(lineDistance(b, a)).toBeCloseTo(lineDistance(a, b), 10);
      }),
    );
  });
  it("groups separate lines like scikit-learn's DBSCAN", () => {
    // Every line is a path of two points, so nothing can be cut.
    const input: Dataset = {
      kind: "numeric",
      values: segments.flatMap(([a, b], p) => [
        [a[0], a[1], p, 0],
        [b[0], b[1], p, 1],
      ]),
    };
    const { end } = solve("TRACLUS", input, { epsilon: eps, minPts: least }),
      own = segments.map((_, i) => end.labels[2 * i]);
    expect(core.length).toBeGreaterThan(20);
    expect(agreement(own, labels)).toBe(1);
    expect(own.map((l) => l < 0)).toEqual(labels.map((l) => l < 0));
  });
  it.each(seeds)("finds the shared road, data seed %i", (seed) => {
    const data = make("sequences-routes", seed, 240);
    if (data.kind !== "numeric") throw new Error("rows expected");
    const { end } = solve("TRACLUS", data, { seed });
    // Points of the road between the two corners, away from the junctions.
    const road = data.values.flatMap((v, i) =>
        v[0] > 44 && v[0] < 58 ? [end.labels[i]] : [],
      ),
      shared = Math.max(
        ...[...new Set(road)].map((l) => road.filter((x) => x === l).length),
      );
    expect(shared / road.length).toBeGreaterThan(0.9);
    // The two ways in are different groups.
    const starts = (top: boolean) =>
      new Set(
        data.values.flatMap((v, i) =>
          v[3] === 1 && end.labels[i] >= 0 && v[1] > 50 === top
            ? [end.labels[i]]
            : [],
        ),
      );
    for (const l of starts(true)) expect(starts(false).has(l)).toBe(false);
  });
  it("separates two directions on one road", () => {
    const data = make("sequences-twoway", 42, 240),
      { end } = solve("TRACLUS", data);
    expect(count(end.labels)).toBe(2);
    expect(end.labels[0]).not.toBe(end.labels[15]);
    expect(end.labels[0]).toBe(end.labels[45]);
  });
  it("cuts at a corner and keeps a straight path whole", () => {
    const straight = Array.from({ length: 9 }, (_, i) => ({ x: 5 * i, y: 0 })),
      corner = straight.map((p, i) => (i < 5 ? p : { x: 20, y: 5 * (i - 4) }));
    expect(characteristic(straight)).toEqual([0, 8]);
    const cuts = characteristic(corner);
    expect(cuts.length).toBeGreaterThan(2);
    expect(cuts.some((c) => Math.abs(c - 4) <= 1)).toBe(true);
    // One straight piece of 40 units: log₂ 40 against 8·log₂ 5 bits.
    expect(mdl(straight, 0, 8, true)).toBeCloseTo(Math.log2(40), 12);
    expect(mdl(straight, 0, 8, false)).toBeCloseTo(8 * Math.log2(5), 12);
  });
  it("draws the average of parallel lines", () => {
    const group = [0, 2, 4].map((y) => ({
      a: { x: 0, y },
      b: { x: 10, y },
    }));
    const line = representative(group, 3, 1);
    expect(line).toEqual([
      { x: 0, y: 2 },
      { x: 10, y: 2 },
    ]);
  });
  it("follows the worked example", () => {
    const d = lineDistances(
      { a: { x: 0, y: 0 }, b: { x: 10, y: 0 } },
      { a: { x: 2, y: 3 }, b: { x: 6, y: 6 } },
    );
    expect(d.perpendicular).toBeCloseTo(5, 12);
    expect(d.parallel).toBeCloseTo(2, 12);
    expect(d.angular).toBeCloseTo(3, 12);
  });
});

describe("OPSM", () => {
  const kinds = [0, 1, 2, 0, 1, 2, 0, 3],
    truth = Array.from({ length: 60 }, (_, i) => kinds[i % 8]);
  it.each(seeds)("recovers the shared orders, data seed %i", (seed) => {
    const data = make("sequences-ratings", seed, 60);
    if (data.kind !== "matrix") throw new Error("matrix expected");
    const { end } = solve("OPSM", data, { seed });
    expect(agreement(end.labels, truth)).toBeGreaterThan(0.9);
    // K-Means does not find them even when every row has the same mean and spread.
    const tidy = data.values.map((row) => {
      const mean = row.reduce((a, b) => a + b, 0) / row.length,
        size = Math.hypot(...row.map((v) => v - mean));
      return row.map((v) => (v - mean) / size);
    });
    expect(agreement(spreadOf(tidy, 3, seed), truth)).toBeLessThan(
      agreement(end.labels, truth),
    );
    const boxes = (
      end.analysis as { biclusters?: { rows: number[]; columns: number[] }[] }
    ).biclusters!;
    expect(boxes).toHaveLength(3);
  });
  it("finds nothing in random tables", () => {
    for (const seed of seeds)
      expect(
        count(
          solve("OPSM", make("sequences-ratings-random", seed, 60)).end.labels,
        ),
      ).toBe(0);
  });
  it("matches a search over all orders", () => {
    const rng = random(12);
    for (let round = 0; round < 6; round++) {
      const values = Array.from({ length: 18 }, (_, i) => {
          const row = Array.from({ length: 5 }, rng);
          if (i % 2) {
            const low = [row[3], row[0], row[4]].sort((a, b) => a - b);
            [row[3], row[0], row[4]] = low;
          }
          return row;
        }),
        ranks = ranksOf(values);
      for (const s of [2, 3, 4]) {
        let most = 0;
        const walk = (order: number[]) => {
          if (order.length === s) {
            most = Math.max(
              most,
              values.filter((v) =>
                order.every((c, q) => !q || v[order[q - 1]] < v[c]),
              ).length,
            );
            return;
          }
          for (let c = 0; c < 5; c++)
            if (!order.includes(c)) walk([...order, c]);
        };
        walk([]);
        const model = bestModel(
            ranks,
            values.map((_, i) => i),
            s,
            1000,
          )!,
          order = [...model.low, ...model.high];
        expect(model.rows).toHaveLength(most);
        for (const i of model.rows)
          order.forEach((c, q) => {
            if (q) expect(values[i][order[q - 1]]).toBeLessThan(values[i][c]);
          });
      }
    }
  });
  it("estimates a share that solves its equation", () => {
    // n = 40, m = 8, s = 5, two columns fixed; 25 rows keep the order.
    const gaps = Array.from({ length: 25 }, (_, i) => [6, 5, 4, 3, 1][i % 5]),
      p = plantedShare(gaps, 40, 8, 5, 2),
      a = gaps.map((g) => (g < 3 ? 0 : (g * (g - 1) * (g - 2)) / 6 / 56)),
      b = 1 / (28 * 2);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
    expect(a.reduce((s, v) => s + v / (p * v + (1 - p) * b), 0)).toBeCloseTo(
      40,
      1,
    );
  });
  it("follows the worked example", () => {
    const ranks = ranksOf([
      [1, 5, 9],
      [2, 3, 8],
      [7, 1, 4],
      [10, 20, 30],
    ]);
    expect(ranks[0]).toEqual(ranks[3]);
    const model = bestModel(ranks, [0, 1, 2, 3], 3, 100)!;
    expect([...model.low, ...model.high]).toEqual([0, 1, 2]);
    expect(model.rows).toEqual([0, 1, 3]);
    expect(chance(4, 3, 3, 3)).toBeCloseTo((6 * 21) / 1296, 12);
  });
});

describe("COOLCAT", () => {
  const uneven = [0, 0, 0, 0, 0, 0, 1, 1, 2, 3];
  it("finds clusters of unequal size better than K-Means on indicators", () => {
    const score = { own: 0, simple: 0 };
    for (const seed of seeds) {
      const data = make("sequences-orders-unequal", seed, 100);
      if (data.kind !== "categorical") throw new Error("categories expected");
      const truth = data.values.map((_, i) => uneven[i % 10]),
        kinds = data.values[0].map((_, j) => [
          ...new Set(data.values.map((v) => v[j])),
        ]),
        own = agreement(solve("COOLCAT", data, { seed }).end.labels, truth);
      expect(own).toBeGreaterThan(0.6);
      score.own += own / seeds.length;
      score.simple +=
        agreement(
          spreadOf(
            data.values.map((v) =>
              v.flatMap((x, j) => kinds[j].map((y) => (x === y ? 1 : 0))),
            ),
            4,
            seed,
          ),
          truth,
        ) / seeds.length;
    }
    expect(score.own).toBeGreaterThan(score.simple + 0.1);
  });
  const entropy = (rows: string[][], labels: number[]) => {
    let total = 0;
    for (const c of new Set(labels)) {
      const own = rows.filter((_, i) => labels[i] === c);
      for (let j = 0; j < rows[0].length; j++)
        for (const v of new Set(own.map((r) => r[j]))) {
          const p = own.filter((r) => r[j] === v).length / own.length;
          total -= own.length * p * Math.log2(p);
        }
    }
    return total / rows.length;
  };
  const rng = random(3),
    codes = Array.from({ length: 40 }, () =>
      Array.from({ length: 4 }, () => String(Math.floor(3 * rng()))),
    );
  it("keeps the entropy right while records come and go", () => {
    const c = new Counts(4);
    codes.forEach((row) => c.add(row));
    codes.slice(0, 15).forEach((row) => c.remove(row));
    const rest = codes.slice(15),
      same = rest.map(() => 0);
    expect(c.load / c.size).toBeCloseTo(entropy(rest, same), 10);
    const labels = codes.map((_, i) => i % 3);
    expect(expectedEntropy(codes, labels)).toBeCloseTo(
      entropy(codes, labels),
      10,
    );
  });
  it("puts every record where the entropy rises least", () => {
    const { trace } = solve("COOLCAT", table(codes), {
      k: 3,
      fraction: 0,
      sampleSize: 20,
    });
    let before = stateAt(trace, 0).labels;
    let checked = 0;
    for (let t = 1; t <= trace.steps.length; t++) {
      const now = stateAt(trace, t).labels,
        fresh = now.flatMap((l, i) => (l >= 0 && before[i] < 0 ? [i] : []));
      if (trace.steps[t - 1].kind === "assign") {
        expect(fresh).toHaveLength(1);
        const kept = before.flatMap((l, i) => (l >= 0 ? [i] : [])),
          rows = [...kept, fresh[0]].map((i) => codes[i]),
          tries = [0, 1, 2].map((c) =>
            entropy(rows, [...kept.map((i) => before[i]), c]),
          );
        expect(tries[now[fresh[0]]]).toBeCloseTo(Math.min(...tries), 10);
        checked++;
      }
      before = now;
    }
    expect(checked).toBe(37);
  });
  it("starts from the two most different records", () => {
    const sample = codes.map((_, i) => i),
      chosen = unlike(codes, sample, 4);
    expect(pairEntropy(codes[chosen[0]], codes[chosen[1]])).toBe(
      Math.max(...codes.flatMap((a) => codes.map((b) => pairEntropy(a, b)))),
    );
    expect(new Set(chosen).size).toBe(4);
    expect(2 * entropy([codes[0], codes[1]], [0, 0])).toBeCloseTo(
      2 * pairEntropy(codes[0], codes[1]),
      12,
    );
  });
  it("follows the worked example", () => {
    const a = new Counts(2),
      b = new Counts(2);
    a.add(["빨강", "원"]);
    a.add(["빨강", "원"]);
    b.add(["파랑", "네모"]);
    expect(a.rise(["빨강", "네모"])).toBeCloseTo(2.755, 3);
    expect(b.rise(["빨강", "네모"])).toBeCloseTo(2, 12);
    const rows = [
      ["빨강", "원"],
      ["빨강", "원"],
      ["파랑", "네모"],
      ["빨강", "네모"],
    ];
    expect(expectedEntropy(rows, [0, 0, 1, 1])).toBeCloseTo(0.5, 12);
    expect(expectedEntropy(rows, [0, 0, 1, 0])).toBeCloseTo(0.689, 3);
  });
});

describe("ClusterONE", () => {
  type Net = Parameters<typeof growComplex>[0];
  const net = (n: number, links: [number, number, number][]) => {
    const adjacency = Array.from(
      { length: n },
      () => new Map<number, number>(),
    );
    links.forEach(([a, b, w]) => {
      adjacency[a].set(b, w);
      adjacency[b].set(a, w);
    });
    return { adjacency } as unknown as Net;
  };
  /** Cohesiveness from the list of links. */
  const from = (
    links: [number, number, number][],
    own: Set<number>,
    penalty: number,
  ) => {
    let inside = 0,
      border = 0;
    for (const [a, b, w] of links)
      if (own.has(a) && own.has(b)) inside += w;
      else if (own.has(a) || own.has(b)) border += w;
    return inside / (inside + border + penalty * own.size);
  };
  it.each(seeds)("finds overlapping complexes, data seed %i", (seed) => {
    const data = make("sequences-complexes", seed, 48),
      { end } = solve("ClusterONE", data, { seed });
    expect(count(end.labels)).toBe(4);
    // The last eight proteins hang on by one weak link.
    expect(end.labels.slice(40).every((l) => l === -1)).toBe(true);
    expect(end.labels.slice(0, 40).every((l) => l >= 0)).toBe(true);
    // The first two proteins of every complex work in two of them.
    end
      .responsibilities!.slice(0, 40)
      .forEach((row, i) =>
        expect(row.filter((v) => v > 0).length).toBe(i % 10 < 2 ? 2 : 1),
      );
    // Without the penalty the hangers-on come in.
    const free = solve("ClusterONE", data, { seed, cost: 0 }).end.labels;
    expect(free.slice(40).some((l) => l >= 0)).toBe(true);
  });
  it("takes the best single step each time and stops at a local best", () => {
    const rng = random(8);
    let moves = 0;
    for (let round = 0; round < 12; round++) {
      const n = 14,
        links: [number, number, number][] = [];
      for (let a = 0; a < n; a++)
        for (let b = 0; b < a; b++)
          if (rng() < (a % 2 === b % 2 ? 0.7 : 0.15))
            links.push([b, a, 0.2 + rng()]);
      const penalty = [0, 1, 2][round % 3],
        next = (own: Set<number>, i: number) => {
          const other = new Set(own);
          if (!other.delete(i)) other.add(i);
          return other;
        },
        connected = (own: Set<number>) => {
          const seen = new Set([...own].slice(0, 1));
          for (let grew = true; grew;) {
            grew = false;
            for (const [a, b] of links)
              if (own.has(a) && own.has(b) && seen.has(a) !== seen.has(b)) {
                seen.add(a).add(b);
                grew = true;
              }
          }
          return seen.size === own.size;
        };
      const best = (own: Set<number>) =>
        Math.max(
          ...Array.from({ length: n }, (_, i) => next(own, i))
            .filter((v) => v.size > 0 && (v.size > own.size || connected(v)))
            .map((v) => from(links, v, penalty)),
        );
      let own = new Set([round % n]);
      const grown = growComplex(
        net(n, links),
        round % n,
        penalty,
        0,
        ({ members, nodes, before, after }) => {
          expect(before).toBeCloseTo(from(links, own, penalty) || 0, 10);
          // Weights differ, so ties do not occur after the first link.
          if (nodes.length === 1) expect(after).toBeCloseTo(best(own), 10);
          own = new Set(members);
          expect(after).toBeCloseTo(from(links, own, penalty), 10);
          expect(after).toBeGreaterThan(before);
          moves++;
        },
      );
      expect(best(new Set(grown.members))).toBeLessThanOrEqual(
        grown.cohesion + 1e-9,
      );
    }
    expect(moves).toBeGreaterThan(40);
  });
  it("joins whole chains of overlapping groups", () => {
    const groups = [
      [0, 1, 2, 3],
      [1, 2, 3, 4],
      [2, 3, 4, 5],
      [8, 9, 10],
    ];
    expect(overlapScore(groups[0], groups[1])).toBeCloseTo(9 / 16, 12);
    expect(overlapScore(groups[0], groups[2])).toBeCloseTo(1 / 4, 12);
    expect(joinOverlapping(groups, 0.5).map((g) => g.members)).toEqual([
      [0, 1, 2, 3, 4, 5],
      [8, 9, 10],
    ]);
    expect(joinOverlapping(groups, 0.8)).toHaveLength(4);
  });
  it("follows the worked example", () => {
    const g = net(4, [
      [0, 1, 1],
      [0, 2, 1],
      [1, 2, 1],
      [2, 3, 0.2],
    ]);
    const steps: number[] = [];
    const grown = growComplex(g, 2, 2, 0, (m) => {
      steps.push(m.after);
      expect(m.nodes).toEqual([0, 1]);
    });
    expect(grown.members).toEqual([0, 1, 2]);
    expect(steps[0]).toBeCloseTo(0.326, 3);
    const one = { inside: 1, border: 2.2, size: 2 };
    expect(cohesiveness(one, 2)).toBeCloseTo(0.139, 3);
    expect(cohesiveness({ inside: 3.2, border: 0, size: 4 }, 2)).toBeCloseTo(
      0.286,
      3,
    );
    expect(growComplex(g, 2, 0, 0).members).toEqual([0, 1, 2, 3]);
  });
});

describe("awkward input", () => {
  const primary = Object.entries(sequencesSpecs) as [
    keyof typeof sequencesSpecs,
    { recommend: { primary: string } },
  ][];
  it.each(primary)("%s copes with very few rows", (id, spec) => {
    for (const n of [2, 3, 5]) {
      const { end } = solve(id, make(spec.recommend.primary, 1, n), { k: 9 });
      expect(end.labels).toHaveLength(n);
      expect(end.labels.every((l) => l >= -1)).toBe(true);
    }
  });
  it.each(primary)("%s copes with identical rows", (id, spec) => {
    const data = make(spec.recommend.primary, 1, 12);
    const same: Dataset =
      data.kind === "stream"
        ? {
            ...data,
            samples: data.samples.map((s) => ({ ...s, values: [1, 1] })),
          }
        : data.kind === "timeseries"
          ? {
              ...data,
              series: data.series.map((s) => ({
                ...s,
                values: data.series[0].values,
              })),
            }
          : data.kind === "categorical" || data.kind === "matrix"
            ? ({
                ...data,
                values: data.values.map(() => data.values[0]),
              } as Dataset)
            : data;
    const { end } = solve(id, same);
    expect(end.labels.every((l) => l >= -1)).toBe(true);
  });
  it("says what is wrong", () => {
    expect(() =>
      solve("TRACLUS", {
        kind: "numeric",
        values: [
          [0, 0],
          [1, 1],
        ],
      }),
    ).toThrow("경로 번호");
    expect(() =>
      solve("OPSM", {
        kind: "matrix",
        values: [
          [0, 1],
          [1, 2],
        ],
      }),
    ).toThrow("열이 세 개");
  });
  it.each(primary)("%s records the step kinds its lesson names", (id, spec) => {
    const { recommend } = spec as {
        recommend: { primary: string; count: number };
      },
      { trace } = solve(id, make(recommend.primary, 42, recommend.count)),
      kinds = [...new Set(trace.steps.map((s) => s.kind))].sort();
    expect(kinds).toEqual([...sequencesLessons[id].events].sort());
    expect(kinds).toEqual([...sequencesDetails[id].traceKinds].sort());
  });
});
