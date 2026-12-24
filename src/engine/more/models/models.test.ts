import { describe, expect, it } from "vitest";
import {
  datasetRegistry,
  generateForRecommendation,
  recommendationParams,
  recommendations,
} from "../../../data/recommendations";
import type { Dataset } from "../../dataset";
import { displayPoints } from "../../dataset";
import { random } from "../../math";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type Params, type Point } from "../../types";
import { moreIds, type MoreId } from "../ids";
import { normals, sqDist } from "../kit";
import { fit, posterior } from "../mixture/common";
import {
  moveArchetype,
  nearestInHull,
  reweigh,
  rssOf,
  solveArchetypes,
} from "./archetypes";
import {
  basis,
  gridClusters,
  gtmE,
  gtmM,
  gtmObjective,
  latticeEdges,
  type GtmModel,
} from "./gtm";
import { covarianceOf, hddcMixture, scree } from "./hddc";
import { baumWelch, mergeToK, scan, type Hmm } from "./hmm";
import {
  balanced,
  nmfLoss,
  product,
  solveNmf,
  updateH,
  updateW,
  type Factors,
} from "./nmf";
import { regressionMixture, residual, weightedLine } from "./regressions";
import reference from "./fixtures/reference.json";

const close = (a: number[][], b: number[][], digits: number) => {
  expect(a.length).toBe(b.length);
  a.forEach((row, i) =>
    row.forEach((v, j) => expect(v).toBeCloseTo(b[i][j], digits)),
  );
};
const rises = (values: number[], slack = 1e-8) =>
  values.slice(1).forEach((v, i) => {
    expect(v).toBeGreaterThanOrEqual(values[i] - slack);
  });
function adjustedRand(a: number[], b: number[]) {
  const pairs = (keys: (string | number)[]) => {
    const count = new Map<string | number, number>();
    for (const k of keys) count.set(k, (count.get(k) ?? 0) + 1);
    return [...count.values()].reduce((s, v) => s + (v * (v - 1)) / 2, 0);
  };
  const both = pairs(a.map((v, i) => `${v}|${b[i]}`)),
    [x, y] = [pairs(a), pairs(b)],
    chance = (x * y) / ((a.length * (a.length - 1)) / 2);
  return (both - chance) / ((x + y) / 2 - chance);
}
/** The generators of these datasets deal the groups out in turn. */
const turns = (n: number, k: number) =>
  Array.from({ length: n }, (_, i) => i % k);
const solve = (
  id: MoreId<"models">,
  dataset: string,
  seed: number,
  count: number,
  params: Partial<Params> = {},
) => {
  const def = datasetRegistry[dataset as keyof typeof datasetRegistry],
    data = def.generate(seed, count, def.dimensions) as Dataset,
    plane = data.kind === "numeric" && data.display,
    trace = run(
      id,
      displayPoints(data),
      { ...algorithmDefaults(id), ...params },
      plane ? undefined : data,
    );
  return { trace, end: stateAt(trace, trace.steps.length) };
};

describe("HMM Clustering", () => {
  const twoStates = (stay: number): Hmm => ({
    start: [0.5, 0.5],
    move: [
      [stay, 1 - stay],
      [1 - stay, stay],
    ],
    means: [0, 2],
    variances: [1, 1],
  });
  it("matches the worked example", () => {
    const p = [0.9, 0.1].map((stay) => Math.exp(scan([0, 2], twoStates(stay))));
    expect(p[0]).toBeCloseTo(0.0275, 4);
    expect(p[1]).toBeCloseTo(0.0751, 4);
    expect(p[1] / (p[0] + p[1])).toBeCloseTo(0.732, 3);
  });
  it("sums over every path", () => {
    const x = [0.3, 1.9, -0.4, 2.2, 1],
      h: Hmm = {
        start: [0.2, 0.5, 0.3],
        move: [
          [0.5, 0.2, 0.3],
          [0.1, 0.8, 0.1],
          [0.6, 0.3, 0.1],
        ],
        means: [0, 1, 2],
        variances: [0.3, 0.8, 0.5],
      };
    let total = 0;
    for (let code = 0; code < 3 ** x.length; code++) {
      let p = 1,
        before = -1;
      x.forEach((v, t) => {
        const s = Math.floor(code / 3 ** t) % 3;
        p *=
          (t ? h.move[before][s] : h.start[s]) *
          (Math.exp(-((v - h.means[s]) ** 2) / (2 * h.variances[s])) /
            Math.sqrt(2 * Math.PI * h.variances[s]));
        before = s;
      });
      total += p;
    }
    expect(scan(x, h)).toBeCloseTo(Math.log(total), 10);
  });
  it("agrees with hmmlearn on likelihoods and on Baum–Welch", () => {
    const { series, start, scores, rounds, fitted, fittedScore } =
      reference.hmm;
    series.forEach((x, i) => expect(scan(x, start)).toBeCloseTo(scores[i], 6));
    let h: Hmm = start;
    const likelihood: number[] = [],
      ones = series.map(() => 1);
    for (let t = 0; t < rounds; t++) {
      const next = baumWelch(series, ones, h, 0);
      likelihood.push(next.logLikelihood);
      h = next.model;
    }
    rises(likelihood);
    close([h.means, h.variances], [fitted.means, fitted.variances], 6);
    close([h.start, ...h.move], [fitted.start, ...fitted.move], 6);
    expect(series.reduce((s, x) => s + scan(x, h), 0)).toBeCloseTo(
      fittedScore,
      6,
    );
  });
  it("counts a series of weight two like two copies", () => {
    const { series, start } = reference.hmm,
      a = baumWelch(series.slice(0, 2), [2, 1], start, 0),
      b = baumWelch([series[0], series[0], series[1]], [1, 1, 1], start, 0);
    close(a.model.move, b.model.move, 10);
    expect(a.logLikelihood).toBeCloseTo(b.logLikelihood, 9);
  });
  it("merges by the farthest pair", () => {
    const x = [0, 1, 3, 7, 7.5, 20],
      naive = (k: number) => {
        let sets = x.map((v) => [v]);
        const heights: number[] = [];
        while (sets.length > k) {
          let best: [number, number, number] = [0, 0, Infinity];
          sets.forEach((a, i) =>
            sets.forEach((b, j) => {
              const far = Math.max(
                ...a.flatMap((u) => b.map((v) => Math.abs(u - v))),
              );
              if (i < j && far < best[2]) best = [i, j, far];
            }),
          );
          heights.push(best[2]);
          const joined = [...sets[best[0]], ...sets[best[1]]];
          sets = [
            ...sets.filter((_, i) => i !== best[0] && i !== best[1]),
            joined,
          ];
        }
        return heights;
      };
    expect(
      mergeToK(
        x.map((a) => x.map((b) => Math.abs(a - b))),
        2,
      ).map((m) => m.height),
    ).toEqual(naive(2));
  });
  it("needs enough states to tell a rising tooth from a falling one", () => {
    for (const seed of [42, 137, 1, 2, 3]) {
      const score = (hidden: number) =>
        adjustedRand(
          solve("HMM Clustering", "models-ramps", seed, 24, { k: 2, hidden })
            .end.labels,
          turns(24, 2),
        );
      expect(score(4)).toBe(1);
      expect(score(2)).toBeLessThan(0.4);
    }
  });
  it("raises the likelihood of the mixture", () => {
    // Two states are too few here, so EM still has work to do after the merging.
    const { end } = solve("HMM Clustering", "models-ramps", 42, 24, { k: 2 });
    expect(end.metric.length).toBeGreaterThan(3);
    rises(end.metric, 1e-6);
  });
});

describe("Mixture of Regressions", () => {
  it("matches the worked example", () => {
    const rows = [
        [0, 0],
        [1, 1],
        [2, 4],
      ],
      one = weightedLine(rows, [1, 2, 1]);
    expect(one.line).toEqual([-0.5, 2]);
    expect(one.variance).toBeCloseTo(0.25, 12);
    expect(rows.map((r) => residual(r, one.line))).toEqual([0.5, -0.5, 0.5]);
    expect(1 / (1 + Math.exp(-2))).toBeCloseTo(0.881, 3);
    // The same share from the posterior itself: errors 0 and 2σ.
    const row = [[0, 1]],
      e = posterior(
        regressionMixture([...row, [1, 5], [2, 9]], 2).joint({
          weights: [0.5, 0.5],
          lines: [
            [1, 0],
            [2, 0],
          ],
          variances: [0.25, 0.25],
        }),
      );
    expect(e.responsibilities[0][0]).toBeCloseTo(0.881, 3);
  });
  it("follows an EM written with numpy", () => {
    const { rows, rounds, logLikelihood, weights, lines, variances } =
        reference.regression,
      mixture = regressionMixture(rows, 2);
    let model = mixture.maximize(
      rows.map(([, y]) => (y > 0.5 ? [0, 1] : [1, 0])),
    );
    for (let t = 0; t < rounds; t++) {
      const e = posterior(mixture.joint(model));
      expect(e.logLikelihood).toBeCloseTo(logLikelihood[t], 6);
      if (t < rounds - 1) model = mixture.maximize(e.responsibilities, model);
    }
    close(model.lines, lines, 6);
    close([model.weights, model.variances], [weights, variances], 6);
  });
  it("never loses likelihood", () => {
    const rng = random(4),
      rows = Array.from({ length: 50 }, () => [rng(), rng()]);
    for (const seed of [1, 2, 3])
      rises(
        fit(regressionMixture(rows, 3), {
          seed,
          iterations: 100,
          tolerance: 1e-9,
        }).objective,
        1e-7,
      );
  });
  it("finds both crossing lines, which K-Means cuts in half", () => {
    for (const seed of [42, 137, 1, 2, 3]) {
      const { end } = solve(
          "Mixture of Regressions",
          "models-crossing",
          seed,
          120,
        ),
        slopes = (
          end.analysis as unknown as {
            table: { rows: number[][] };
          }
        ).table.rows
          .map((r) => r[2])
          .sort((a, b) => a - b);
      // About five standard errors of a slope through 60 points.
      expect(Math.abs(slopes[0] + 0.7)).toBeLessThan(0.1);
      expect(Math.abs(slopes[1] - 0.72)).toBeLessThan(0.1);
      expect(adjustedRand(end.labels, turns(120, 2))).toBeGreaterThan(0.8);
      const points = displayPoints(
          datasetRegistry[
            "models-crossing" as keyof typeof datasetRegistry
          ].generate(seed, 120, 2) as Dataset,
        ),
        plain = run("K-Means", points, {
          ...algorithmDefaults("K-Means"),
          k: 2,
        });
      expect(
        adjustedRand(stateAt(plain, plain.steps.length).labels, turns(120, 2)),
      ).toBeLessThan(0.2);
    }
  });
});

describe("HDDC", () => {
  it("matches the worked example", () => {
    const values = [9, 4, 1, 0.8, 0.6],
      d = scree(values, 0.2);
    expect(d).toBe(2);
    const b = (1 + 0.8 + 0.6) / 3;
    expect(b).toBeCloseTo(0.8, 12);
    expect(9 / 9 + 2.4 / b).toBeCloseTo(4, 12);
    expect(9 / b).toBeCloseTo(11.25, 12);
    expect(scree(values, 0.7)).toBe(1);
    expect(scree(values, 0)).toBe(4);
  });
  it("gives the density of the shortened covariance", () => {
    const { rows, dims, threshold, noise, logDensity } = reference.hddc.one,
      mixture = hddcMixture(rows, 1, threshold, 1e-12),
      m = mixture.maximize(rows.map(() => [1]));
    expect(m.dims).toEqual([dims]);
    expect(m.noise[0]).toBeCloseTo(noise, 8);
    mixture
      .joint(m)
      .forEach(([v], i) => expect(v).toBeCloseTo(logDensity[i], 6));
    const sigma = covarianceOf(m, 0),
      trace = sigma.reduce((s, row, i) => s + row[i], 0);
    // Averaging the small variances keeps their sum.
    expect(trace).toBeCloseTo(
      m.spectra[0].reduce((a, b) => a + b, 0),
      9,
    );
  });
  it("is scikit-learn's full mixture when every axis is kept", () => {
    const { rows, responsibilities, logLikelihood } = reference.hddc,
      mixture = hddcMixture(rows, 2, 0, 1e-12);
    let m = mixture.maximize(responsibilities);
    for (const expected of logLikelihood) {
      const e = posterior(mixture.joint(m));
      expect(e.logLikelihood).toBeCloseTo(expected, 6);
      m = mixture.maximize(e.responsibilities, m);
    }
    expect(m.dims).toEqual([2, 2]);
  });
  it("finds the own number of axes of each group", () => {
    for (const seed of [42, 137, 1, 2, 3]) {
      const { end } = solve("HDDC", "models-subspaces", seed, 150, { k: 3 }),
        dims = (
          end.analysis as unknown as { table: { rows: number[][] } }
        ).table.rows.map((r) => r[1]);
      expect([...dims].sort()).toEqual([1, 2, 5]);
      expect(adjustedRand(end.labels, turns(150, 3))).toBeGreaterThan(0.9);
    }
  });
});

describe("GTM", () => {
  it("matches the worked example", () => {
    const e = gtmE([[0.5]], { weights: [], nodes: [[0], [2]], variance: 1 });
    expect(e.responsibilities[0][0]).toBeCloseTo(0.731, 3);
    expect(e.responsibilities[0][1]).toBeCloseTo(0.269, 3);
    const groups = gridClusters([5, 4, 0, 0, 0, 0, 0, 3, 6], 3, 0.1);
    expect(groups.filter((g) => g < 0)).toHaveLength(5);
    expect(groups[0]).toBe(groups[1]);
    expect(groups[7]).toBe(groups[8]);
    expect(groups[0]).not.toBe(groups[8]);
  });
  it("joins every pair of neighbours once", () => {
    const edges = latticeEdges(4);
    expect(edges).toHaveLength(24);
    expect(new Set(edges.map((e) => `${e.a}-${e.b}`)).size).toBe(24);
    for (const { a, b } of edges)
      expect(
        Math.abs((a % 4) - (b % 4)) +
          Math.abs(Math.floor(a / 4) - Math.floor(b / 4)),
      ).toBe(1);
  });
  it("follows ugtm from the same start, and the penalised likelihood rises", () => {
    const f = reference.gtm,
      lattice = Array.from({ length: f.side ** 2 }, (_, i) => [
        -1 + (2 * (i % f.side)) / (f.side - 1),
        -1 + (2 * Math.floor(i / f.side)) / (f.side - 1),
      ]),
      phi = basis(lattice, f.bases);
    close([phi[7]], [f.phiRow], 8);
    let m: GtmModel = { weights: [[0]], nodes: f.nodes, variance: f.variance };
    const objective: number[] = [];
    for (let t = 0; t < f.rounds; t++) {
      const e = gtmE(f.rows, m);
      expect(e.logLikelihood).toBeCloseTo(f.logLikelihood[t], 5);
      if (t) objective.push(gtmObjective(e.logLikelihood, m, f.lambda_));
      m = gtmM(f.rows, e.responsibilities, phi, f.lambda_, m.variance, 1e-12);
    }
    close(m.nodes, f.final, 5);
    expect(m.variance).toBeCloseTo(f.finalVariance, 6);
    rises(objective);
  });
  it("separates the moons where the grid is empty", () => {
    for (const seed of [42, 137, 1, 2, 3]) {
      const { end } = solve("GTM", "moons", seed, 160);
      expect(adjustedRand(end.labels, turns(160, 2))).toBe(1);
    }
  });
});

describe("NMF Clustering", () => {
  it("matches the worked example", () => {
    const v = [
        [2, 1],
        [4, 2],
      ],
      start: Factors = { w: [[1], [1]], h: [[1, 1]] };
    expect(nmfLoss(v, start, "frobenius")).toBe(5.5);
    const one = { w: updateW(v, start, "frobenius"), h: start.h };
    close(one.w, [[1.5], [3]], 12);
    expect(nmfLoss(v, one, "frobenius")).toBeCloseTo(1.25, 12);
    const two = { w: one.w, h: updateH(v, one, "frobenius") };
    close(two.h, [[4 / 3, 2 / 3]], 12);
    close(product(two), v, 12);
  });
  it("agrees with scikit-learn for both losses and never gets worse", () => {
    const { values, w, h, rounds } = reference.nmf;
    for (const loss of ["kl", "frobenius"] as const) {
      const { stages } = solveNmf(values, { w, h }, loss, rounds, -1),
        end = stages.at(-1)!.f;
      expect(stages).toHaveLength(2 * rounds + 1);
      close(end.w, reference.nmf[loss].w, 5);
      close(end.h, reference.nmf[loss].h, 5);
      rises(stages.map((s) => -s.loss));
    }
  });
  it("scales the parts without changing the product", () => {
    const { w, h } = reference.nmf,
      b = balanced({ w, h });
    close(product(b), product({ w, h }), 10);
    b.h.forEach((row) => expect(Math.hypot(...row)).toBeCloseTo(1, 12));
  });
  it("leaves a row of zeros out and refuses negative cells", () => {
    const go = (values: number[][]) => {
      const data: Dataset = { kind: "matrix", values },
        trace = run(
          "NMF Clustering",
          displayPoints(data),
          { ...algorithmDefaults("NMF Clustering"), k: 2 },
          data,
        );
      return stateAt(trace, trace.steps.length).labels;
    };
    const labels = go([
      [3, 3, 0],
      [0, 0, 0],
      [0, 0, 5],
      [1, 1, 0],
    ]);
    expect(labels[1]).toBe(-1);
    expect(labels[0]).toBe(labels[3]);
    expect(labels[0]).not.toBe(labels[2]);
    expect(() =>
      go([
        [1, -1],
        [1, 2],
      ]),
    ).toThrow("0 이상");
  });
});

describe("Archetypal Analysis", () => {
  const corners = [
      [0, 0],
      [4, 0],
      [0, 4],
    ],
    mix = (w: number[], z: number[][]) =>
      z[0].map((_, j) => w.reduce((s, v, i) => s + v * z[i][j], 0));
  it("matches the worked example", () => {
    close([nearestInHull(corners, [1, 1])], [[0.5, 0.25, 0.25]], 10);
    const w = nearestInHull(corners, [3, 3]);
    close([w], [[0, 0.5, 0.5]], 10);
    expect(rssOf([[3, 3]], [w], corners)).toBeCloseTo(2, 10);
    const { stages } = solveArchetypes(corners, [0], 5, 1e-9);
    close([stages.at(-1)!.z[0]], [[4 / 3, 4 / 3]], 10);
  });
  it("finds the nearest point of a hull (optimality conditions)", () => {
    const rng = random(8),
      normal = normals(rng);
    for (let round = 0; round < 60; round++) {
      const d = 1 + (round % 4),
        hull = Array.from({ length: 2 + (round % 9) }, () =>
          Array.from({ length: d }, normal),
        ),
        target = Array.from({ length: d }, () => 1.5 * normal()),
        w = nearestInHull(hull, target),
        x = mix(w, hull);
      expect(Math.min(...w)).toBeGreaterThanOrEqual(0);
      expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
      // No corner lies further towards the target than x does.
      for (const c of hull)
        expect(
          c.reduce((s, v, j) => s + (v - x[j]) * (target[j] - x[j]), 0),
        ).toBeLessThan(1e-7);
    }
  });
  it("moves one archetype to its best place", () => {
    const rows = reference.archetypes.rows,
      s = reweigh(rows, {
        a: [],
        b: [],
        z: [rows[0], rows[5], rows[9]],
        rss: 0,
      }),
      moved = moveArchetype(rows, s, 1),
      rng = random(3);
    expect(moved.rss).toBeLessThan(s.rss);
    for (let t = 0; t < 300; t++) {
      const raw = rows.map(() => rng() ** 8),
        total = raw.reduce((a, b) => a + b, 0),
        other = mix(
          raw.map((v) => v / total),
          rows,
        );
      expect(rssOf(rows, s.a, [s.z[0], other, s.z[2]])).toBeGreaterThanOrEqual(
        moved.rss - 1e-9,
      );
    }
  });
  it("reaches the error of the Python package and never gets worse", () => {
    const { rows, rss, archetypes: theirs } = reference.archetypes,
      tries = Array.from({ length: 10 }, (_, t) =>
        solveArchetypes(rows, [t, t + 10, t + 20], 500, 1e-10),
      );
    for (const { stages } of tries) rises(stages.map((s) => -s.rss));
    const best = tries
      .map((t) => t.stages.at(-1)!)
      .reduce((a, b) => (b.rss < a.rss ? b : a));
    expect(best.rss).toBeLessThan(rss * 1.001);
    expect(best.rss).toBeGreaterThan(rss * 0.98);
    for (const z of theirs)
      expect(Math.min(...best.z.map((v) => sqDist(v, z)))).toBeLessThan(0.01);
  });
  it("goes to the corners and ignores a group in the middle", () => {
    const true3 = [
      [0.1, 0.14],
      [0.9, 0.24],
      [0.42, 0.9],
    ];
    for (const seed of [42, 137, 1, 2, 3]) {
      const { end } = solve(
        "Archetypal Analysis",
        "models-triangle",
        seed,
        120,
      );
      for (const [x, y] of true3)
        expect(
          Math.min(...end.centers.map((c) => Math.hypot(c.x - x, c.y - y))),
        ).toBeLessThan(0.06);
      const middle = solve("Archetypal Analysis", "models-center", seed, 120, {
        k: 4,
      }).end;
      expect(
        Math.min(
          ...middle.centers.map((c) => Math.hypot(c.x - 0.47, c.y - 0.43)),
        ),
      ).toBeGreaterThan(0.15);
    }
  });
});

describe("on the recommended data", () => {
  const groups: Partial<Record<MoreId<"models">, number>> = {
    "HMM Clustering": 3,
    "Mixture of Regressions": 2,
    HDDC: 3,
    GTM: 2,
    "NMF Clustering": 4,
  };
  for (const id of moreIds.models)
    it(`${id} opens with a good picture`, () => {
      const entry = recommendations[id][0],
        data = generateForRecommendation(id, entry),
        plane = data.kind === "numeric" && data.display,
        trace = run(
          id,
          displayPoints(data),
          recommendationParams(id, entry),
          plane ? undefined : data,
        ),
        end = stateAt(trace, trace.steps.length),
        k = groups[id];
      if (k)
        expect(
          adjustedRand(end.labels, turns(end.labels.length, k)),
        ).toBeGreaterThan(0.85);
      expect(trace.steps.length).toBeGreaterThan(15);
      expect(trace.steps.length).toBeLessThan(400);
      expect(
        trace.steps.every((s) => !/NaN|Infinity|undefined/.test(s.description)),
      ).toBe(true);
    });
});

describe("edge cases", () => {
  const sets: [string, Point[]][] = [
    [
      "two rows",
      [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
    ],
    ["identical rows", Array.from({ length: 7 }, () => ({ x: 0.4, y: 0.4 }))],
    ["a level line", [0, 0, 0, 1, 1, 1, 2].map((x) => ({ x, y: 0.5 }))],
    ["an upright line", [0, 1, 2, 3, 4].map((y) => ({ x: 0.5, y }))],
  ];
  const shaped = (id: string, points: Point[]): Dataset | undefined =>
    id === "HMM Clustering"
      ? {
          kind: "timeseries",
          series: points.map((p, i) => ({
            id: `${i}`,
            times: [0, 1, 2],
            values: [p.x, p.y, p.x],
          })),
        }
      : id === "NMF Clustering"
        ? { kind: "matrix", values: points.map((p) => [p.x, p.y, 0.1]) }
        : undefined;
  for (const id of moreIds.models)
    it(`${id}: tiny and degenerate rows with K larger than n`, () => {
      for (const [, points] of sets)
        for (const k of [1, 9]) {
          const data = shaped(id, points),
            trace = run(
              id,
              data ? displayPoints(data) : points,
              { ...algorithmDefaults(id), k },
              data,
            ),
            end = stateAt(trace, trace.steps.length),
            used = [...new Set(end.labels.filter((l) => l >= 0))].sort(
              (a, b) => a - b,
            );
          expect(Math.min(...end.labels)).toBeGreaterThanOrEqual(-1);
          expect(used).toEqual(used.map((_, i) => i));
          expect(JSON.stringify(end.analysis)).not.toMatch(/null/);
          expect(end.metric.every(Number.isFinite)).toBe(true);
        }
    });
});
