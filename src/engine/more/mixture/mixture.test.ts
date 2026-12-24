import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type Algorithm, type Params } from "../../types";
import { displayPoints, type Dataset } from "../../dataset";
import {
  generateRecommended,
  recommendationParams,
  recommendations,
} from "../../../data/recommendations";
import { supportsDataset } from "../../registry";
import { moreIds } from "../ids";
import { sqDist } from "../kit";
import { mixtureLessons } from "../../../data/lessons/more/mixture";
import {
  digamma,
  fit,
  logGamma,
  posterior,
  trigamma,
  weightedMean,
  weightedScatter,
  type Mixture,
} from "./common";
import { dpMixture, dpPrior } from "./dpgmm";
import { solveDof, tMixture, tWeight } from "./studentt";
import { factorAxes, mfaMixture } from "./factoranalyzers";
import {
  meanLength,
  solveKappa,
  logConstant,
  vmfMixture,
  unit,
} from "./vonmisesfisher";
import {
  correspondence,
  encode,
  lcaMixture,
  lcaParameters,
} from "./latentclass";
import { guMixture, regionVolume, sparseRows } from "./gaussianuniform";
import {
  betaMean,
  betaMixture,
  betaVariance,
  contour,
  solveBeta,
} from "./beta";
import { ppca, ppcaMixture } from "./ppca";
import oracle from "./fixtures/oracles.json";

const tight = { seed: 3, iterations: 20000, tolerance: 1e-13 };
const last = <T>(xs: T[]) => xs[xs.length - 1];
const near = (a: number[][], b: number[][], digits: number) =>
  a.forEach((row, i) =>
    row.forEach((v, j) => expect(v).toBeCloseTo(b[i][j], digits)),
  );
const one = (n: number) => Array.from({ length: n }, () => [1]);
const best = <M>(m: Mixture<M>, runs = 8, tolerance = tight.tolerance) =>
  fit(m, { ...tight, tolerance }, runs);
const numeric = (values: number[][]): Dataset => ({ kind: "numeric", values });
const final = (algorithm: Algorithm, data: Dataset, o: Partial<Params>) => {
  const trace = run(
    algorithm,
    displayPoints(data),
    { ...algorithmDefaults(algorithm), ...o },
    supportsDataset(algorithm, data.kind) ? data : undefined,
  );
  return stateAt(trace, trace.steps.length);
};

describe("special functions", () => {
  it("match exact values", () => {
    expect(logGamma(0.5)).toBeCloseTo(0.5 * Math.log(Math.PI), 12);
    expect(logGamma(6)).toBeCloseTo(Math.log(120), 11);
    expect(digamma(1)).toBeCloseTo(-0.5772156649015329, 11);
    expect(digamma(0.5)).toBeCloseTo(-0.5772156649015329 - 2 * Math.LN2, 11);
    expect(trigamma(1)).toBeCloseTo(Math.PI ** 2 / 6, 11);
    expect(trigamma(0.5)).toBeCloseTo(Math.PI ** 2 / 2, 11);
  });
});

describe("every mixture on its recommended data", () => {
  const groups: Record<string, (i: number, n: number) => number> = {
    five: (i) => i % 5,
    outliers: (i) => (i % 7 === 0 ? -1 : i % 3),
    "mixture-factors": (i) => i % 3,
    "mixture-directions": (i) => i % 4,
    "mixture-survey": (i, n) => Math.floor((3 * i) / n),
    "mixture-ratios": (i) => i % 3,
    "mixture-local-axes": (i) => i % 3,
  };
  for (const algorithm of moreIds.mixture)
    it(`${algorithm}: finds the structure, the objective never falls, labels follow the posterior`, () => {
      const entry = recommendations[algorithm][0];
      for (const seed of [42, 137]) {
        const data = generateRecommended(entry.datasetId, {
          count: entry.count,
          seed,
        });
        const trace = run(
          algorithm,
          displayPoints(data),
          recommendationParams(algorithm, entry),
          supportsDataset(algorithm, data.kind) ? data : undefined,
        );
        const end = stateAt(trace, trace.steps.length),
          truth = groups[entry.datasetId];
        const used = new Set(end.labels.filter((l) => l >= 0));
        expect([...used].sort((a, b) => a - b)).toEqual(
          [...used].map((_, i) => i),
        );
        // Majority vote: rows whose cluster mostly holds their own group.
        const votes = new Map<number, Map<number, number>>();
        end.labels.forEach((l, i) => {
          const g = truth(i, entry.count);
          if (g < 0 || l < 0) return;
          const v = votes.get(l) ?? new Map<number, number>();
          votes.set(l, v.set(g, (v.get(g) ?? 0) + 1));
        });
        const right = [...votes.values()].reduce(
          (s, v) => s + Math.max(...v.values()),
          0,
        );
        const members = end.labels.filter(
          (_, i) => truth(i, entry.count) >= 0,
        ).length;
        const kinds = new Set(
          end.labels.map((_, i) => truth(i, entry.count)).filter((g) => g >= 0),
        );
        expect(used.size).toBe(kinds.size);
        expect(right / members).toBeGreaterThan(
          algorithm === "Latent Class Analysis" ? 0.8 : 0.9,
        );
        end.metric
          .slice(1)
          .forEach((v, i) => expect(v - end.metric[i]).toBeGreaterThan(-1e-8));
        end.responsibilities.forEach((row, i) => {
          if (end.labels[i] < 0) return expect(row).toEqual([]);
          expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
          expect(row[end.labels[i]]).toBe(Math.max(...row));
        });
      }
    });
  for (const algorithm of moreIds.mixture)
    it(`${algorithm}: accepts two rows, duplicates and K above n`, () => {
      const input = mixtureLessons[algorithm].experimentDataset;
      const rows =
        input?.kind === "categorical"
          ? [
              ["a", "b"],
              ["c", "b"],
            ]
          : [
              [0.2, 0.3],
              [0.7, 0.6],
            ];
      for (const values of [rows, [rows[0], rows[0], rows[0]]]) {
        const data = (
          input?.kind === "categorical"
            ? { kind: "categorical", values }
            : {
                kind: "numeric",
                values,
                display: values.map(([x, y]) => ({ x, y })),
              }
        ) as Dataset;
        const end = final(algorithm, data, { k: 6, latent: 2 });
        expect(end.labels.every((l) => l >= -1)).toBe(true);
        expect(end.metric.every(Number.isFinite)).toBe(true);
      }
    });
});

describe("Bayesian GMM / DP-GMM", () => {
  it("reproduces the worked example of the lesson", () => {
    // Counts 6, 3, 0 with α = 1 and three sticks.
    const rows = Array.from({ length: 9 }, (_, i) => [i < 6 ? i / 10 : 5 + i]);
    const resp = rows.map((_, i) => (i < 6 ? [1, 0, 0] : [0, 1, 0]));
    const m = dpMixture(rows, 3, dpPrior(rows, 1)).maximize(resp);
    expect(m.sticks[0]).toEqual([7, 4]);
    expect(m.sticks[1]).toEqual([4, 1]);
    expect(m.weights[0]).toBeCloseTo(7 / 11, 12);
    expect(m.weights[1]).toBeCloseTo((4 / 11) * 0.8, 12);
    expect(m.weights[2]).toBeCloseTo((4 / 11) * 0.2, 12);
  });
  it("follows scikit-learn's variational updates and bound", () => {
    const o = oracle.dpgmm,
      mixture = dpMixture(o.X, o.truncation, dpPrior(o.X, o.alpha));
    let resp = o.first.map((g) =>
      Array.from({ length: o.truncation }, (_, j) => +(j === g)),
    );
    let model = mixture.maximize(resp);
    const after: number[] = [];
    for (let i = 0; i < o.mSteps; i++) {
      resp = posterior(mixture.joint(model)).responsibilities;
      model = mixture.maximize(resp);
      // The bound right after the M-step, for the posterior that produced it.
      const joint = mixture.joint(model);
      after.push(
        resp.reduce(
          (s, row, n) =>
            s +
            row.reduce(
              (t, p, j) => (p > 0 ? t + p * (joint[n][j] - Math.log(p)) : t),
              0,
            ),
          mixture.penalty!(model),
        ),
      );
    }
    near(model.means, o.means, 6);
    model.scales.forEach((s, j) =>
      near(
        s.map((row) => row.map((v) => v / model.nu[j])),
        o.covs[j],
        6,
      ),
    );
    near(posterior(mixture.joint(model)).responsibilities, o.resp, 6);
    o.boundGain.forEach((g, i) =>
      expect(after[i + 1] - after[i]).toBeCloseTo(g, 6),
    );
  });
  it("equals the exact marginal likelihood when there is one component", () => {
    const { X, logEvidence } = oracle.evidence,
      f = fit(dpMixture(X, 1, dpPrior(X, 1)), tight);
    expect(last(f.objective)).toBeCloseTo(logEvidence, 8);
  });
  it("shows components dying: fewer centers at the end than at the start", () => {
    const entry = recommendations["Bayesian GMM / DP-GMM"][0],
      data = generateRecommended(entry.datasetId, { count: entry.count });
    const trace = run(
      "Bayesian GMM / DP-GMM",
      displayPoints(data),
      recommendationParams("Bayesian GMM / DP-GMM", entry),
    );
    const sizes = trace.steps.flatMap((s) =>
      s.patch.centers ? [s.patch.centers.length] : [],
    );
    expect(sizes[0]).toBe(10);
    expect(last(sizes)).toBe(5);
    expect(new Set(sizes).size).toBeGreaterThan(3);
  });
});

describe("Student-t Mixture", () => {
  it("reproduces the worked example of the lesson", () => {
    expect(tWeight(4, 2, 0)).toBeCloseTo(1.5, 12);
    expect(tWeight(4, 2, 2)).toBeCloseTo(1, 12);
    expect(tWeight(4, 2, 200)).toBeCloseTo(0.0294, 4);
    // The M-step from an old model centred at 0 with Σ = diag(1/2, 1).
    const rows = [
        [0, 0],
        [1, 0],
        [10, 0],
      ],
      old = {
        weights: [1],
        means: [[0, 0]],
        scales: [],
        factors: [
          [
            [Math.SQRT1_2, 0],
            [0, 1],
          ],
        ],
        dof: [4],
      };
    const m = tMixture(rows, 1, 4, false).maximize(one(3), old);
    expect(m.means[0][0]).toBeCloseTo(0.5116, 4);
  });
  it("matches SciPy's multivariate t density", () => {
    const o = oracle.tDensity,
      L = o.scales.map(([[a, b], [, c]]) => [
        [Math.sqrt(a), 0],
        [b / Math.sqrt(a), Math.sqrt(c - (b * b) / a)],
      ]);
    near(tMixture(o.X, 2, 4, true).joint({ ...o, factors: L }), o.joint, 8);
  });
  it("matches SciPy's maximum-likelihood fit of one t distribution", () => {
    const o = oracle.t1,
      f = best(
        tMixture(
          o.x.map((v) => [v]),
          1,
          4,
          true,
        ),
        1,
      ),
      m = last(f.models);
    expect(last(f.objective)).toBeCloseTo(o.logLikelihood, 6);
    expect(m.dof[0]).toBeCloseTo(o.dof, 2);
    expect(m.means[0][0]).toBeCloseTo(o.loc, 3);
    expect(Math.sqrt(m.scales[0][0][0])).toBeCloseTo(o.scale, 3);
  });
  it("keeps ν inside its limits", () => {
    expect(solveDof(-1.0000001)).toBe(100);
    expect(solveDof(-50)).toBe(1);
  });
});

describe("Mixture of Factor Analyzers", () => {
  it("reproduces the worked example of the lesson", () => {
    // Λ = (2, 1)ᵀ, Ψ = diag(1, 1): Σ = [[5, 2], [2, 2]], β = (1/3, 1/6).
    const m = { loadings: [[[2], [1]]], x: [3, 0] };
    const s = m.loadings[0].map((a, i) =>
      m.loadings[0].map((b, j) => a[0] * b[0] + +(i === j)),
    );
    expect(s).toEqual([
      [5, 2],
      [2, 2],
    ]);
    const det = 5 * 2 - 2 * 2,
      beta = [(2 * 2 - 1 * 2) / det, (-2 * 2 + 1 * 5) / det];
    expect(beta[0]).toBeCloseTo(1 / 3, 12);
    expect(beta[1]).toBeCloseTo(1 / 6, 12);
    expect(beta[0] * 3).toBeCloseTo(1, 12);
    expect(factorAxes([[2], [1]])[0].map(Math.abs)).toEqual([2, 1]);
  });
  it("matches scikit-learn's FactorAnalysis with one component", () => {
    const o = oracle.factorAnalysis,
      f = best(mfaMixture(o.X, 1, o.q), 1, 1e-11);
    expect(last(f.objective)).toBeCloseTo(o.logLikelihood, 4);
    near(last(f.models).covs[0], o.cov, 3);
  });
  it("reaches the optimum a direct SciPy search finds for two components", () => {
    const o = oracle.mfa2,
      f = best(mfaMixture(o.X, 2, o.q), 3, 1e-11);
    expect(last(f.objective)).toBeCloseTo(o.logLikelihood, 4);
    near([last(f.models).noise], [o.noise], 3);
  });
});

describe("von Mises–Fisher Mixture", () => {
  it("reproduces the worked example of the lesson", () => {
    const data = unit([
      [3, 4],
      [8, 6],
    ]);
    near(
      data,
      [
        [0.6, 0.8],
        [0.8, 0.6],
      ],
      12,
    );
    const m = vmfMixture(data, 1).maximize(one(2)),
      r = Math.hypot(0.7, 0.7);
    expect(r).toBeCloseTo(0.98995, 5);
    near([m.means[0]], [[Math.SQRT1_2, Math.SQRT1_2]], 12);
    // The paper's approximation, and the exact root that replaces it.
    expect((r * 2 - r ** 3) / (1 - r * r)).toBeCloseTo(50.49, 2);
    expect(meanLength(2, m.kappa[0])).toBeCloseTo(r, 10);
    expect(m.kappa[0]).toBeCloseTo(50, 1);
  });
  it("matches SciPy's density from 2 to 9 dimensions", () => {
    for (const { d, kappa, X, logpdf } of oracle.vmfDensity)
      X.forEach((x, i) =>
        expect(logConstant(d, kappa) + kappa * x[1]).toBeCloseTo(logpdf[i], 7),
      );
  });
  it("matches SciPy's fit of one component and its direct search for two", () => {
    const o = oracle.vmfFit,
      m = vmfMixture(o.X, 1).maximize(one(o.X.length));
    near([m.means[0]], [o.mean], 8);
    expect(m.kappa[0] / o.kappa).toBeCloseTo(1, 5);
    const f = best(vmfMixture(unit(oracle.vmf2.X), 2));
    expect(last(f.objective)).toBeCloseTo(oracle.vmf2.logLikelihood, 5);
    near(
      [[...last(f.models).kappa].sort((a, b) => a - b)],
      [oracle.vmf2.kappa],
      2,
    );
  });
  it("ignores length, and refuses rows without a direction", () => {
    const { X } = oracle.vmf2,
      scaled = X.map((row, i) => row.map((v) => v * (1 + (i % 5))));
    const o = { k: 2 };
    expect(
      final("von Mises–Fisher Mixture", numeric(scaled), o).labels,
    ).toEqual(final("von Mises–Fisher Mixture", numeric(X), o).labels);
    expect(() =>
      final(
        "von Mises–Fisher Mixture",
        numeric([
          [0, 0],
          [1, 0],
        ]),
        o,
      ),
    ).toThrow(/방향/);
    expect(solveKappa(3, 0)).toBeLessThan(1e-5);
    expect(solveKappa(3, 1)).toBe(2000);
  });
});

describe("Latent Class Analysis", () => {
  it("reproduces the worked example of the lesson", () => {
    // Type 1 says yes with 0.9 and 0.8, type 2 with 0.2 and 0.3; both are equally common.
    const mixture = lcaMixture(
      [
        [1, 1],
        [1, 0],
      ],
      [2, 2],
      2,
    );
    const e = posterior(
      mixture.joint({
        weights: [0.5, 0.5],
        answers: [
          [
            [0.1, 0.9],
            [0.2, 0.8],
          ],
          [
            [0.8, 0.2],
            [0.7, 0.3],
          ],
        ],
      }),
    );
    expect(e.responsibilities[0][0]).toBeCloseTo(0.72 / 0.78, 12);
    expect(e.responsibilities[1][0]).toBeCloseTo(0.18 / 0.32, 12);
    expect(lcaParameters(2, [2, 2, 2])).toBe(7);
  });
  it("recovers exact probabilities from three yes–no items", () => {
    // Three binary items and two classes are just identified: 7 cells, 7 parameters.
    const yes = [
        [0.9, 0.8, 0.7],
        [0.2, 0.3, 0.1],
      ],
      weights = [0.4, 0.6],
      codes: number[][] = [];
    for (let cell = 0; cell < 8; cell++) {
      const row = [cell & 1, (cell >> 1) & 1, (cell >> 2) & 1];
      const p = weights.reduce(
        (s, w, c) =>
          s + row.reduce((t, v, j) => t * (v ? yes[c][j] : 1 - yes[c][j]), w),
        0,
      );
      for (let i = 0; i < Math.round(5000 * p); i++) codes.push(row);
    }
    expect(codes).toHaveLength(5000);
    const f = fit(lcaMixture(codes, [2, 2, 2], 2), {
        seed: 1,
        iterations: 400,
        tolerance: 1e-13,
      }),
      m = last(f.models),
      first = m.answers[0][0][1] > 0.5 ? 0 : 1;
    [first, 1 - first].forEach((c, i) => {
      expect(m.weights[c]).toBeCloseTo(weights[i], 3);
      yes[i].forEach((p, j) => expect(m.answers[c][j][1]).toBeCloseTo(p, 3));
    });
  });
  it("reaches the best optimum a direct SciPy search finds", () => {
    const f = best(lcaMixture(oracle.lca.codes, [3, 3, 2, 3], 2), 12);
    expect(last(f.objective)).toBeCloseTo(oracle.lca.logLikelihood, 4);
  });
  it("puts alike answers together on the map and refuses numeric input", () => {
    const { codes, levels } = encode([
      ["b", "x"],
      ["a", "y"],
      ["b", "x"],
    ]);
    expect(levels).toEqual([
      ["a", "b"],
      ["x", "y"],
    ]);
    const map = correspondence(codes, [2, 2]);
    expect(sqDist(map[0], map[2])).toBeCloseTo(0, 12);
    expect(sqDist(map[0], map[1])).toBeGreaterThan(0.1);
    expect(() =>
      final(
        "Latent Class Analysis",
        numeric([
          [1, 2],
          [3, 4],
        ]),
        {},
      ),
    ).toThrow();
  });
});

describe("Gaussian–Uniform Mixture", () => {
  it("reproduces the worked example of the lesson", () => {
    // Weight 0.9 N(0, 0.01 I) against 0.1 uniform on the unit square.
    const gaussian = (r2: number) =>
      (0.9 / (2 * Math.PI * 0.01)) * Math.exp(-r2 / 0.02);
    expect(gaussian(0)).toBeCloseTo(14.32, 2);
    expect(gaussian(0.09)).toBeCloseTo(0.1591, 4);
    expect(gaussian(0.16)).toBeCloseTo(0.0048, 4);
    // The corners fix V = 1; check rows at distance 0, 0.3 and 0.4 of the mean.
    const rows = [
      [0, 0],
      [1, 1],
      [0, 1],
      [1, 0],
      [0.5, 0.5],
      [0.8, 0.5],
      [0.9, 0.5],
    ];
    expect(regionVolume(rows)).toBeCloseTo(1, 12);
    const joint = guMixture(rows, 1, 0.1).joint({
      weights: [0.9, 0.1],
      means: [[0.5, 0.5]],
      covs: [],
      factors: [
        [
          [0.1, 0],
          [0, 0.1],
        ],
      ],
    });
    const share = posterior(joint).responsibilities.map((row) => row[1]);
    expect(share[4]).toBeCloseTo(0.0069, 4);
    expect(share[5]).toBeCloseTo(0.386, 3);
    expect(share[6]).toBeCloseTo(0.954, 3);
  });
  it("reaches the optimum a direct SciPy search finds", () => {
    const o = oracle.gaussianUniform;
    expect(regionVolume(o.X)).toBeCloseTo(o.volume, 8);
    const f = best(guMixture(o.X, 2, 0.2), 3);
    expect(last(f.objective)).toBeCloseTo(o.logLikelihood, 5);
    expect(last(last(f.models).weights)).toBeCloseTo(o.noise, 3);
  });
  it("flags the lonely row first and labels scattered rows as noise", () => {
    expect(sparseRows([[0], [0.1], [9], [0.2]], 0.25, 1)).toEqual([2]);
    const entry = recommendations["Gaussian–Uniform Mixture"][0],
      data = generateRecommended(entry.datasetId, { count: entry.count }),
      end = final("Gaussian–Uniform Mixture", data, entry.params);
    const noise = end.labels.flatMap((l, i) => (l === -1 ? [i] : []));
    expect(noise.length).toBeGreaterThan(8);
    // Every seventh row was scattered at random when the preset was made.
    expect(
      noise.filter((i) => i % 7 === 0).length / noise.length,
    ).toBeGreaterThan(0.7);
  });
});

describe("Beta Mixture", () => {
  it("reproduces the worked example of the lesson", () => {
    expect(betaMean([2, 8])).toBeCloseTo(0.2, 12);
    expect(betaVariance([2, 8])).toBeCloseTo(16 / 1100, 12);
    // Mean 0.2 and variance 16/1100 give back a+b = 10.
    expect((0.2 * 0.8) / (16 / 1100) - 1).toBeCloseTo(10, 10);
    const joint = betaMixture([[0.5]], 1).joint({
      weights: [1],
      shapes: [[[2, 8]]],
    });
    // Beta(2, 8) at 0.5: 72 · 0.5 · 0.5⁷ = 0.28125.
    expect(Math.exp(joint[0][0])).toBeCloseTo(0.28125, 10);
  });
  it("inverts its own expected statistics", () => {
    for (const [a, b] of [
      [0.4, 0.7],
      [2, 9],
      [300, 40],
    ]) {
      const s = digamma(a + b),
        found = solveBeta([1, 1], digamma(a) - s, digamma(b) - s);
      expect(found[0] / a).toBeCloseTo(1, 6);
      expect(found[1] / b).toBeCloseTo(1, 6);
    }
  });
  it("matches SciPy's fit of one distribution and its direct search for two", () => {
    const o = oracle.betaFit,
      x = o.x.map((v) => [v]),
      m = betaMixture(x, 1),
      model = m.maximize(one(x.length));
    expect(model.shapes[0][0][0]).toBeCloseTo(o.a, 3);
    expect(model.shapes[0][0][1]).toBeCloseTo(o.b, 3);
    expect(posterior(m.joint(model)).logLikelihood).toBeCloseTo(
      o.logLikelihood,
      7,
    );
    const f = best(betaMixture(oracle.beta2.X, 2));
    expect(last(f.objective)).toBeCloseTo(oracle.beta2.logLikelihood, 5);
  });
  it("draws contours of equal density and rejects values outside 0 to 1", () => {
    const line = contour([2, 9], [5, 3], 1),
      log = (p: { x: number; y: number }) =>
        Math.log(p.x) +
        8 * Math.log(1 - p.x) +
        4 * Math.log(p.y) +
        2 * Math.log(1 - p.y);
    line.forEach((p) => expect(log(p)).toBeCloseTo(log(line[0]), 6));
    expect(contour([0.5, 2], [2, 2], 1)).toEqual([]);
    expect(() =>
      run(
        "Beta Mixture",
        [
          { x: 0.2, y: 1.4 },
          { x: 0.1, y: 0.3 },
        ],
        algorithmDefaults("Beta Mixture"),
      ),
    ).toThrow(/0과 1/);
  });
});

describe("Mixture of Probabilistic PCA", () => {
  it("reproduces the worked example of the lesson", () => {
    const s = [
        [5, 4, 0],
        [4, 5, 0],
        [0, 0, 3],
      ],
      p = ppca(s, 1, 0);
    expect(p.spread[0]).toBeCloseTo(9, 10);
    expect(p.noise).toBeCloseTo(2, 10);
    near(
      p.cov,
      [
        [5.5, 3.5, 0],
        [3.5, 5.5, 0],
        [0, 0, 2],
      ],
      9,
    );
  });
  it("matches scikit-learn's PCA likelihood with one component", () => {
    const { X } = oracle.factorAnalysis,
      o = oracle.ppca,
      mixture = ppcaMixture(X, 1, o.q),
      m = mixture.maximize(one(X.length));
    expect(posterior(mixture.joint(m)).logLikelihood).toBeCloseTo(
      o.logLikelihood,
      7,
    );
    expect(m.noise[0]).toBeCloseTo(o.noise, 9);
    near(m.covs[0], o.cov, 8);
  });
  it("equals scikit-learn's full GMM when only one direction is left over", () => {
    const o = oracle.gmmEquivalent,
      f = best(ppcaMixture(o.X, 2, 1), 5);
    expect(last(f.objective)).toBeCloseTo(o.logLikelihood, 5);
    near([[...last(f.models).weights].sort((a, b) => a - b)], [o.weights], 4);
  });
  it("keeps the mean variance: the model and the sample covariance share a trace", () => {
    const { X } = oracle.factorAnalysis,
      ones = X.map(() => 1),
      s = weightedScatter(X, ones, weightedMean(X, ones, X.length), X.length),
      trace = (a: number[][]) => a.reduce((t, row, i) => t + row[i], 0);
    expect(trace(ppca(s, 2, 0).cov)).toBeCloseTo(trace(s), 9);
  });
});
