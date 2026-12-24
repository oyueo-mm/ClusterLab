import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type Params, type Point } from "../../types";
import { memberships } from "../../algorithms/fuzzy";
import { random } from "../../math";
import { sqDist } from "../kit";
import { moreIds, type MoreId } from "../ids";
import { cholesky } from "../mixture/common";
import {
  alternate,
  clusterWeight,
  euclidLogs,
  logOf,
  membershipsOf,
  weightedCenters,
} from "./common";
import { candidateCosts } from "./cmedoids";
import { logExponential, shapesOf } from "./gathgeva";
import { adaptiveNorm, normDistance, normsOf } from "./gustafsonkessel";
import { featureMeans } from "./kernelfuzzy";
import { noiseDistance, type NoiseModel } from "./noise";
import { generateRecommended } from "../../../data/recommendations";
import reference from "./fixtures/numpy.json";

type Id = MoreId<"fuzzy">;
const solve = (id: Id, points: Point[], o: Partial<Params> = {}) => {
  const trace = run(id, points, { ...algorithmDefaults(id), ...o });
  return {
    trace,
    end: stateAt(trace, trace.steps.length),
    result: trace.steps.at(-1)!.result!,
  };
};
const cloud = (n: number, seed: number): Point[] => {
  const rng = random(seed);
  return Array.from({ length: n }, (_, i) => ({
    x: (i % 3) * 0.3 + 0.2 * rng(),
    y: (i % 2) * 0.4 + 0.2 * rng(),
  }));
};
const near = (a: number[][], b: number[][], digits = 7) =>
  a.forEach((row, i) =>
    row.forEach((v, j) => expect(v).toBeCloseTo(b[i][j], digits)),
  );
const falling = (values: number[]) => {
  expect(values.length).toBeGreaterThan(1);
  for (let i = 1; i < values.length; i++)
    expect(values[i]).toBeLessThanOrEqual(values[i - 1] * (1 + 1e-9));
};
const rounds = (iterations: number) => ({ iterations, tolerance: -1 });
/** Most common true group in every found cluster, as a share of all rows. */
const purity = (labels: number[], truth: number[]) => {
  let hit = 0;
  for (const c of new Set(labels.filter((l) => l >= 0))) {
    const count = new Map<number, number>();
    labels.forEach((l, i) => {
      if (l === c) count.set(truth[i], (count.get(truth[i]) ?? 0) + 1);
    });
    hit += Math.max(...count.values());
  }
  return hit / labels.length;
};
const drawn = (id: string, count = 120, seed?: number) => {
  const data = generateRecommended(id, { count, seed });
  if (data.kind !== "numeric") throw new Error("numeric expected");
  return data.values.map(([x, y]) => ({ x, y }));
};

describe("Gustafson–Kessel", () => {
  it("reproduces the worked example", () => {
    const n = adaptiveNorm(
      [
        [4, 0],
        [-4, 0],
        [0, 2],
        [0, -2],
      ],
      [1, 1, 1, 1],
      4,
      [0, 0],
    );
    expect(n.cov).toEqual([
      [8, 0],
      [0, 2],
    ]);
    expect(normDistance(n, [4, 0])).toBeCloseTo(8, 12);
    expect(normDistance(n, [0, 2])).toBeCloseTo(8, 12);
  });
  it("matches numpy round by round", () => {
    const g = reference.gustafsonKessel;
    const got = alternate(
      reference.start,
      g.m,
      rounds(g.rounds),
      (u, old?: ReturnType<typeof normsOf>) =>
        normsOf(reference.x, u, g.m, old),
      (norms) =>
        reference.x.map((x) => norms.map((n) => logOf(normDistance(n, x)))),
    );
    near(got.rounds.at(-1)!.u, g.u);
    near(
      got.rounds.at(-1)!.model.map((n) => n.center),
      g.centers,
    );
    got.rounds.forEach((x, t) =>
      expect(x.objective).toBeCloseTo(g.objective[t], 7),
    );
  });
  it("never raises the objective", () => {
    for (const seed of [1, 2, 3])
      falling(
        solve("Gustafson–Kessel", cloud(60, seed), { warmIterations: 0 }).end
          .metric,
      );
  });
  it("mislabels far fewer points of parallel ellipses than round distances", () => {
    let mine = 0,
      round = 0;
    for (const seed of [42, 137, 1, 2, 3]) {
      const points = drawn("fuzzy-directions", 120, seed),
        truth = points.map((_, i) => i % 3),
        fcm = run("Fuzzy C-Means", points, {
          ...algorithmDefaults("Fuzzy C-Means"),
          k: 3,
          iterations: 100,
        });
      mine += 1 - purity(solve("Gustafson–Kessel", points).end.labels, truth);
      round += 1 - purity(stateAt(fcm, fcm.steps.length).labels, truth);
    }
    expect(mine / 5).toBeLessThan(0.05);
    expect(mine).toBeLessThan(round / 2);
  });
  it("survives points on a line", () => {
    const line = Array.from({ length: 12 }, (_, i) => ({
      x: i < 6 ? i * 0.1 : 2 + i * 0.1,
      y: 0.5,
    }));
    const { end } = solve("Gustafson–Kessel", line, { k: 2 });
    expect(new Set(end.labels.slice(0, 6)).size).toBe(1);
    expect(end.labels[0]).not.toBe(end.labels[11]);
  });
});
describe("Gath–Geva", () => {
  it("reproduces the worked example", () => {
    const shape = (center: number[], v: number, prior: number) => {
      const cov = [
        [v, 0],
        [0, v],
      ];
      return { center, cov, factor: cholesky(cov), prior };
    };
    const logs = [shape([0, 0], 1, 0.2), shape([4, 0], 4, 0.8)].map((s) =>
      logExponential(s, [2, 0]),
    );
    expect(Math.exp(logs[0])).toBeCloseTo(36.945, 3);
    expect(Math.exp(logs[1])).toBeCloseTo(8.2436, 4);
    expect(membershipsOf([logs], 2)[0][0]).toBeCloseTo(0.1824, 4);
  });
  it("matches numpy, which forms the exponential directly", () => {
    const g = reference.gathGeva;
    const got = alternate(
      reference.start,
      g.m,
      rounds(g.rounds),
      (u, old?: ReturnType<typeof shapesOf>) =>
        shapesOf(reference.x, u, g.m, 1e-12, old),
      (s) => reference.x.map((x) => s.map((v) => logExponential(v, x))),
    );
    near(got.rounds.at(-1)!.u, g.u);
    near(
      got.rounds.at(-1)!.model.map((s) => s.center),
      g.centers,
    );
  });
  it("keeps the wide group whole where equal volumes break it", () => {
    const points = drawn("fuzzy-sizes"),
      truth = points.map((_, i) => [0, 1, 0, 2][i % 4]);
    const mine = purity(solve("Gath–Geva", points).end.labels, truth),
      equal = purity(solve("Gustafson–Kessel", points).end.labels, truth);
    expect(mine).toBeGreaterThan(0.98);
    expect(equal).toBeLessThan(0.95);
  });
});
describe("Fuzzy C-Medoids", () => {
  it("reproduces the worked example", () => {
    const xs = [0, 1, 2, 3, 14],
      table = xs.map((a) => xs.map((b) => Math.abs(a - b)));
    expect(
      candidateCosts(
        table,
        xs.map(() => [1]),
        0,
        2,
      ),
    ).toEqual([20, 17, 16, 17, 50]);
    const { end } = solve(
      "Fuzzy C-Medoids",
      xs.map((x) => ({ x, y: 0 })),
      { k: 1 },
    );
    expect(end.centers.map((c) => c.id)).toEqual([2]);
  });
  it("falls steadily and stops where every medoid is the best free row", () => {
    for (const metric of ["euclidean", "manhattan"]) {
      const points = cloud(40, 5),
        { end, trace } = solve("Fuzzy C-Medoids", points, { k: 3, metric });
      falling(end.metric);
      expect(trace.steps.at(-1)!.result!.converged).toBe("true");
      const far = (a: Point, b: Point) =>
          metric === "manhattan"
            ? Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
            : Math.hypot(a.x - b.x, a.y - b.y),
        ids = end.centers.map((c) => c.id!);
      ids.forEach((id, j) => {
        const cost = points.map((p) =>
          points.reduce(
            (s, q, i) => s + end.responsibilities[i][j] ** 1.5 * far(p, q),
            0,
          ),
        );
        const free = cost.filter((_, p) => p === id || !ids.includes(p));
        expect(cost[id]).toBeLessThanOrEqual(Math.min(...free) + 1e-9);
      });
    }
  });
});
describe("Kernel Fuzzy C-Means", () => {
  it("reproduces the worked example", () => {
    const f = featureMeans(
      [
        [1, 0.5, 0.5],
        [0.5, 1, 0.25],
        [0.5, 0.25, 1],
      ],
      [[1], [1], [0]],
      2,
    );
    expect(f.norms[0]).toBeCloseTo(0.75, 12);
    expect(f.distances.map((d) => d[0])).toEqual([0.25, 0.25, 1]);
  });
  it("is Fuzzy C-Means when the kernel is the inner product", () => {
    const rows = cloud(25, 8).map((p) => [p.x, p.y]),
      kernel = rows.map((a) => rows.map((b) => a[0] * b[0] + a[1] * b[1])),
      rng = random(4),
      first = rows.map(() => {
        const v = 0.1 + 0.8 * rng();
        return [v, 1 - v];
      });
    const mine = alternate(
      first,
      2,
      rounds(6),
      (u) => featureMeans(kernel, u, 2),
      (f) => f.distances.map((d) => d.map(logOf)),
    );
    // The first-volume Fuzzy C-Means supplies the memberships of the other side.
    let u = first;
    for (let t = 0; t < 6; t++)
      u = memberships(
        rows.map(([x, y]) => ({ x, y })),
        weightedCenters(rows, u, 2, 2).map(([x, y]) => ({ x, y })),
        2,
      );
    near(mine.rounds.at(-1)!.u, u);
  });
  it("never raises the objective and separates the moons", () => {
    const points = drawn("moons"),
      { end } = solve("Kernel Fuzzy C-Means", points);
    falling(end.metric);
    expect(
      purity(
        end.labels,
        points.map((_, i) => i % 2),
      ),
    ).toBe(1);
  });
});
describe("Noise Clustering", () => {
  it("reproduces the worked example", () => {
    const u = membershipsOf(
      [
        [1, 4, 4],
        [100, 64, 4],
      ].map((d) => d.map(logOf)),
      2,
    );
    near([u[0]], [[2 / 3, 1 / 6, 1 / 6]], 12);
    expect(u[1][2]).toBeCloseTo(0.907, 3);
  });
  it("matches numpy with a renewed noise distance", () => {
    const g = reference.noise,
      first = reference.start.map((r) => [...r.map((v) => v * 0.8), 0.2]);
    const got = alternate<NoiseModel>(
      first,
      g.m,
      rounds(g.rounds),
      (u) => {
        const centers = weightedCenters(reference.x, u, g.m, 2);
        return {
          centers,
          noise: noiseDistance(reference.x, centers, g.lambda),
        };
      },
      (model) =>
        euclidLogs(reference.x, model.centers).map((d) => [
          ...d,
          logOf(model.noise),
        ]),
    );
    const last = got.rounds.at(-1)!;
    near(last.u, g.u);
    near(last.model.centers, g.centers);
    expect(last.model.noise).toBeCloseTo(g.noise, 7);
  });
  it("never raises the objective while the noise distance is fixed", () => {
    for (const seed of [1, 2, 3])
      falling(
        solve("Noise Clustering", cloud(60, seed), { epsilon: 0.1 }).end.metric,
      );
  });
  it("leaves exactly the far points out, and their pull with them", () => {
    const points = drawn("fuzzy-outliers"),
      { end } = solve("Noise Clustering", points);
    end.labels.forEach((l, i) => expect(l < 0).toBe(i % 10 === 9));
    // Every centre sits within a small distance of the mean of its own group.
    for (const g of [0, 1, 2]) {
      const own = points.filter((_, i) => i % 10 < 9 && (i % 10) % 3 === g),
        mean = [
          own.reduce((s, p) => s + p.x, 0) / own.length,
          own.reduce((s, p) => s + p.y, 0) / own.length,
        ];
      expect(
        Math.min(...end.centers.map((c) => sqDist([c.x, c.y], mean))),
      ).toBeLessThan(0.01 ** 2);
    }
  });
});
describe("every fuzzy engine", () => {
  const cases: [string, Point[], Partial<Params>][] = [
    ["two rows", cloud(2, 1), { k: 2 }],
    ["more clusters than rows", cloud(4, 2), { k: 9 }],
    ["one repeated point", Array(6).fill({ x: 0.4, y: 0.4 }), { k: 3 }],
    ["duplicates", [...cloud(5, 3), ...cloud(5, 3), ...cloud(5, 3)], { k: 4 }],
    ["sharp memberships", cloud(30, 4), { k: 3, fuzziness: 1.05 }],
  ];
  for (const id of moreIds.fuzzy)
    for (const [name, points, o] of cases)
      it(`${id}: ${name}`, () => {
        const { end, trace } = solve(id, points, o);
        const { centers, responsibilities, metric } = end;
        expect(trace.steps.length).toBeGreaterThanOrEqual(4);
        const used = [...new Set(end.labels.filter((l) => l >= 0))].sort(
          (a, b) => a - b,
        );
        expect(used).toEqual(used.map((_, i) => i));
        expect(end.labels.every((l) => l >= -1)).toBe(true);
        end.responsibilities.forEach((row, i) => {
          if (end.labels[i] >= 0)
            expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
        });
        expect(
          JSON.stringify({ centers, responsibilities, metric }),
        ).not.toMatch(/null/);
      });
  it("weights are the memberships to the power m", () => {
    expect(clusterWeight([[0.5], [0.2]], 0, 2).total).toBeCloseTo(0.29, 12);
  });
});
