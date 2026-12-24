import { describe, expect, it } from "vitest";
import { dataDefaults, dataset } from "../../../data/presets";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type Params, type Point } from "../../types";
import type { Dataset } from "../../dataset";
import type { MoreId } from "../ids";
import { cholesky } from "../mixture/common";
import { dot, within } from "./common";
import { entropyWeights, weightedRun } from "./ewkm";
import { kmeansOperator, mutationShares, selectionShares } from "./genetic";
import { harmonicStep, harmonicWeights } from "./kharmonic";
import { discriminant } from "./ldakmeans";
import { em, ksDistance, normalCdf, projectModel } from "./pgmeans";
import { subspaceRun } from "./subkmeans";
import { concentrate } from "./trimmed";
import reference from "./fixtures/reference.json";

type Id = MoreId<"partition">;
const finish = (
  id: Id,
  points: Point[],
  params: Partial<Params>,
  input?: Dataset,
) => {
  const trace = run(id, points, { ...algorithmDefaults(id), ...params }, input);
  return { trace, end: stateAt(trace, trace.steps.length) };
};
const partition = (labels: number[]) => {
  const ids = new Map<number, number>();
  return labels
    .map((l) => (l < 0 ? l : (ids.get(l) ?? ids.set(l, ids.size).size - 1)))
    .join();
};
const line = (xs: number[]) => xs.map((x) => ({ x, y: 0 }));
const points = (id: string, count: number, seed = 42) =>
  dataset(id, { ...dataDefaults, count, seed });
const rowsFrom = (p: Point[]) => p.map(({ x, y }) => [x, y]);
function* labelings(n: number, k: number): Generator<number[]> {
  for (let code = 0; code < k ** n; code++)
    yield Array.from({ length: n }, (_, i) => Math.floor(code / k ** i) % k);
}
/** Squared error of a labeling; −1 is left out. Written apart from the engines. */
const squared = (rows: number[][], labels: number[]) => {
  let total = 0;
  for (const l of new Set(labels.filter((v) => v >= 0))) {
    const own = rows.filter((_, i) => labels[i] === l);
    for (let j = 0; j < rows[0].length; j++) {
      const m = own.reduce((s, r) => s + r[j], 0) / own.length;
      for (const r of own) total += (r[j] - m) ** 2;
    }
  }
  return total;
};
const never = (values: number[], direction: "up" | "down", slack = 1e-9) => {
  for (let i = 1; i < values.length; i++)
    if (direction === "down")
      expect(values[i]).toBeLessThanOrEqual(values[i - 1] + slack);
    else expect(values[i]).toBeGreaterThanOrEqual(values[i - 1] - slack);
};
const kinds = (t: ReturnType<typeof run>) => t.steps.map((s) => s.kind);

describe("Trimmed K-Means", () => {
  it("reproduces the worked example of the lesson", () => {
    const { end, trace } = finish(
      "Trimmed K-Means",
      line([0, 1, 2, 10, 11, 12, 40]),
      {
        k: 2,
        fraction: 0.14,
      },
    );
    expect(partition(end.labels)).toBe("0,0,0,1,1,1,-1");
    expect(end.centers.map((c) => c.x).sort((a, b) => a - b)).toEqual([1, 11]);
    expect(trace.steps.at(-1)!.result!.objective).toBeCloseTo(4 / 6, 12);
  });
  it("finds the best trimming and labeling of all on small data", () => {
    for (const seed of [1, 2, 3, 4]) {
      const p = points("outliers", 9, seed),
        rows = rowsFrom(p);
      let best = Infinity;
      for (const l of labelings(9, 3)) {
        // Label 2 plays the part of the trimmed rows: ⌈9·0.2⌉ = 2 of them.
        if (l.filter((v) => v === 2).length !== 2) continue;
        best = Math.min(
          best,
          squared(
            rows,
            l.map((v) => (v === 2 ? -1 : v)),
          ) / 7,
        );
      }
      const { trace } = finish("Trimmed K-Means", p, {
        k: 2,
        fraction: 0.2,
        runs: 40,
        seed,
      });
      expect(trace.steps.at(-1)!.result!.objective).toBeCloseTo(best, 10);
    }
  });
  it("never raises the trimmed objective by a concentration step", () => {
    const rows = rowsFrom(points("outliers", 80));
    let centers = [rows[0], rows[1], rows[7]];
    const values: number[] = [];
    for (let t = 0; t < 12; t++) {
      const pass = concentrate(rows, centers, 68);
      values.push(pass.objective);
      expect(pass.labels.filter((l) => l < 0)).toHaveLength(12);
      centers = centers.map((c, l) => {
        const own = rows.filter((_, i) => pass.labels[i] === l);
        return own.length
          ? [0, 1].map((j) => own.reduce((s, r) => s + r[j], 0) / own.length)
          : c;
      });
    }
    never(values, "down");
  });
  it("trims nothing at α = 0", () =>
    expect(
      finish("Trimmed K-Means", points("blobs", 30), { fraction: 0 }).end
        .labels,
    ).not.toContain(-1));
});

describe("K-Harmonic Means", () => {
  it("reproduces the worked example of the lesson", () => {
    const { centers, membership, weight } = harmonicStep(
      [[0], [4]],
      [[1], [2]],
      2,
    );
    expect(membership[0][0] * weight[0]).toBeCloseTo(0.64, 10);
    expect(membership[0][1] * weight[0]).toBeCloseTo(0.04, 10);
    expect(membership[1][0] * weight[1]).toBeCloseTo(16 / 169, 10);
    expect(membership[1][1] * weight[1]).toBeCloseTo(81 / 169, 10);
    expect(centers[0][0]).toBeCloseTo(0.515, 3);
    expect(centers[1][0]).toBeCloseTo(3.692, 3);
  });
  it("matches the plain formula and lowers the harmonic objective to a stationary point", () => {
    const rows = rowsFrom(points("blobs", 60));
    for (const p of [2, 3]) {
      const plain = (c: number[][]) =>
        rows.reduce(
          (s, r) =>
            s +
            c.length /
              c.reduce(
                (t, v) => t + Math.hypot(r[0] - v[0], r[1] - v[1]) ** -p,
                0,
              ),
          0,
        );
      let centers = [
        [0.31, 0.32],
        [0.33, 0.31],
        [0.7, 0.4],
      ];
      const values: number[] = [];
      for (let t = 0; t < 400; t++) {
        const step = harmonicStep(rows, centers, p);
        if (t < 5) expect(step.objective).toBeCloseTo(plain(centers), 9);
        values.push(step.objective);
        centers = step.centers;
      }
      never(values, "down");
      const at = plain(centers),
        h = 1e-5;
      centers.forEach((c, k) =>
        c.forEach((_, j) => {
          const shift = (by: number) =>
            plain(
              centers.map((v, l) =>
                v.map((x, a) => (l === k && a === j ? x + by : x)),
              ),
            );
          expect(Math.abs((shift(h) - shift(-h)) / (2 * h))).toBeLessThan(
            1e-4 * Math.max(1, at),
          );
        }),
      );
    }
  });
  it("stays finite when a center lies on a row", () => {
    const w = harmonicWeights([[0], [1]], [[0], [3]], 3.5);
    expect([...w.weight, ...w.membership.flat()].every(Number.isFinite)).toBe(
      true,
    );
    expect(w.weight[0]).toBeLessThan(1e-6);
  });
});

describe("ISODATA", () => {
  it("reproduces the worked example of the lesson", () => {
    const { trace, end } = finish("ISODATA", line([0, 1, 2, 10, 11, 12]), {
      k: 2,
      minSize: 2,
      threshold: 3,
      epsilon: 4,
      seed: 1,
    });
    expect(partition(end.labels)).toBe("0,0,0,1,1,1");
    expect(end.centers.map((c) => c.x).sort((a, b) => a - b)).toEqual([1, 11]);
    expect(trace.steps.length).toBeGreaterThan(4);
  });
  it("splits one cluster by half a standard deviation", () => {
    // Two seeds leave one of them with fewer than four rows; one cluster is ≤ K/2.
    let split = 0;
    for (let seed = 0; seed < 20; seed++) {
      const { trace } = finish("ISODATA", line([0, 1, 2, 10, 11, 12]), {
        k: 2,
        minSize: 4,
        threshold: 3,
        epsilon: 4,
        iterations: 3,
        seed,
      });
      const at = trace.steps.findIndex((s) => s.kind === "split");
      if (at < 0) continue;
      split++;
      const [a, b] = stateAt(trace, at + 1)
        .centers.map((c) => c.x)
        .sort((x, y) => x - y);
      expect(a).toBeCloseTo(6 - Math.sqrt(154 / 6) / 2, 10);
      expect(b).toBeCloseTo(6 + Math.sqrt(154 / 6) / 2, 10);
    }
    expect(split).toBeGreaterThan(0);
  });
  it("merges two close centers into their weighted mean", () => {
    const xs = [0, 0.1, 0.2, 0.3, 5, 5.1, 5.2, 5.3];
    let merged = 0;
    for (let seed = 0; seed < 20; seed++) {
      const { trace, end } = finish("ISODATA", line(xs), {
        k: 3,
        minSize: 1,
        threshold: 1,
        epsilon: 1,
        seed,
      });
      expect(partition(end.labels)).toBe("0,0,0,0,1,1,1,1");
      const at = trace.steps.findIndex((s) => s.kind === "merge");
      if (at < 0) continue;
      merged++;
      for (const c of stateAt(trace, at + 1).centers)
        expect(
          Math.min(Math.abs(c.x - 0.15), Math.abs(c.x - 5.15)),
        ).toBeLessThan(1e-9);
    }
    expect(merged).toBeGreaterThan(0);
  });
  it("is Lloyd's K-Means when it may neither drop, split nor merge", () => {
    const p = points("anisotropic", 60),
      rows = rowsFrom(p);
    const { trace, end } = finish("ISODATA", p, {
      k: 3,
      minSize: 1,
      threshold: 99,
      epsilon: 0,
      iterations: 200,
    });
    let centers = trace.steps[0].patch.focus!.map((i) => rows[i]),
      labels: number[] = [];
    for (let t = 0; t < 200; t++) {
      labels = rows.map((r) => {
        const d = centers.map((c) => (r[0] - c[0]) ** 2 + (r[1] - c[1]) ** 2);
        return d.indexOf(Math.min(...d));
      });
      centers = centers.map((_, l) =>
        [0, 1].map((j) => {
          const own = rows.filter((_, i) => labels[i] === l);
          return own.reduce((s, r) => s + r[j], 0) / own.length;
        }),
      );
    }
    expect(end.labels).toEqual(labels);
    expect(kinds(trace)).not.toContain("split");
  });
});

describe("PG-Means", () => {
  it("reproduces the worked example of the lesson", () => {
    const one = projectModel(
      {
        weights: [1],
        means: [[1, 2]],
        covs: [
          [
            [2, 1],
            [1, 3],
          ],
        ],
      },
      [0.6, 0.8],
    );
    expect(one.means[0]).toBeCloseTo(2.2, 12);
    expect(one.deviations[0] ** 2).toBeCloseTo(3.6, 12);
    expect(
      ksDistance([-1, 0, 1], { weights: [1], means: [0], deviations: [1] }).gap,
    ).toBeCloseTo(0.1747, 4);
  });
  it("agrees with scipy on the distance to a mixture", () => {
    const { values, distance, ...model } = reference.ks;
    expect(ksDistance(values, model).gap).toBeCloseTo(distance, 6);
    expect(normalCdf(1.959963985)).toBeCloseTo(0.975, 6);
  });
  it("raises the likelihood in every EM step", () => {
    const rows = rowsFrom(points("anisotropic", 90)),
      cov = [
        [0.02, 0],
        [0, 0.02],
      ];
    const fit = em(
      rows,
      {
        weights: [0.3, 0.3, 0.4],
        means: [rows[0], rows[1], rows[5]],
        covs: [cov, cov, cov],
      },
      60,
      1e-8,
    );
    never(fit.values, "up", 1e-7);
    // Independent density of the final model.
    const total = rows.reduce((s, x) => {
      const p = fit.model.weights.reduce((t, w, j) => {
        const [[a, b], [, c]] = fit.model.covs[j],
          det = a * c - b * b,
          [u, v] = [x[0] - fit.model.means[j][0], x[1] - fit.model.means[j][1]];
        return (
          t +
          (w * Math.exp(-(c * u * u - 2 * b * u * v + a * v * v) / (2 * det))) /
            (2 * Math.PI * Math.sqrt(det))
        );
      }, 0);
      return s + Math.log(p);
    }, 0);
    expect(fit.values.at(-1)).toBeCloseTo(total, 6);
  });
  it("finds the number of Gaussian groups on most samples", () => {
    const counts = [42, 1, 2, 3].map(
      (seed) =>
        finish("PG-Means", points("anisotropic", 120, seed), {}).end.centers
          .length,
    );
    expect(counts.filter((c) => c === 3).length).toBeGreaterThanOrEqual(3);
  }, 30000);
});

describe("Entropy-Weighted K-Means", () => {
  it("reproduces the worked example of the lesson", () => {
    const w = entropyWeights([1, 3], 2);
    expect(w[0]).toBeCloseTo(0.7311, 4);
    expect(w[1]).toBeCloseTo(0.2689, 4);
  });
  it("gives the weights that minimize the entropy objective", () => {
    const d = [0.4, 1.1, 0.7],
      lambda = 0.8,
      f = (w: number[]) =>
        w.reduce((s, v, j) => s + v * d[j] + lambda * v * Math.log(v), 0),
      best = f(entropyWeights(d, lambda));
    for (let a = 0.02; a < 0.98; a += 0.02)
      for (let b = 0.02; a + b < 0.99; b += 0.02)
        expect(f([a, b, 1 - a - b])).toBeGreaterThanOrEqual(best - 1e-12);
  });
  it("equals the C code of the R package wskm from the same centers", () => {
    for (const e of reference.ewkm) {
      const { passes } = weightedRun(
        reference.ewkmRows,
        e.start.map((i) => reference.ewkmRows[i]),
        e.lambda,
        100,
        1e-5,
        false,
      )!;
      // The C code divides the change by the signed objective, so it stops as soon as
      // the objective is negative; compare after the same number of passes.
      const last = passes[e.passes - 1];
      expect(last.labels).toEqual(e.labels);
      last.weights
        .flat()
        .forEach((v, i) => expect(v).toBeCloseTo(e.weights.flat()[i], 7));
      last.centers
        .flat()
        .forEach((v, i) => expect(v).toBeCloseTo(e.centers.flat()[i], 7));
      never(
        passes.map((p) => p.objective),
        "down",
        1e-3,
      );
    }
  });
});

describe("SubKmeans", () => {
  const { rows, subkmeans } = reference;
  it("reproduces the worked example of the lesson", () => {
    const { rounds } = subspaceRun(
      [
        [0, 0],
        [0, 6],
        [4, 0],
        [4, 6],
      ],
      [
        [1, 0],
        [0, 1],
      ],
      1,
      [
        [0, 0],
        [4, 6],
      ],
      10,
    );
    const last = rounds.at(-1)!;
    expect(last.values[0]).toBeCloseTo(-16, 10);
    expect(last.m).toBe(1);
    expect(last.cost).toBeCloseTo(36, 10);
    expect(Math.abs(last.axes[0][0])).toBeCloseTo(1, 10);
  });
  it("equals ClustPy from the same rotation and centers", () => {
    const { rounds } = subspaceRun(
      rows,
      subkmeans.axes,
      2,
      subkmeans.start.map((i) => rows[i]),
      300,
    );
    const last = rounds.at(-1)!;
    expect(partition(last.labels)).toBe(partition(subkmeans.labels));
    expect(last.m).toBe(subkmeans.m);
    expect(last.cost).toBeCloseTo(subkmeans.cost, 6);
    subkmeans.projector.forEach((row, a) =>
      row.forEach((v, b) =>
        expect(
          last.axes.slice(0, last.m).reduce((s, e) => s + e[a] * e[b], 0),
        ).toBeCloseTo(v, 5),
      ),
    );
  });
  it("never raises the cost, which is the scatter left in both spaces", () => {
    const { rounds } = subspaceRun(
      rows,
      subkmeans.axes,
      2,
      [rows[0], rows[1], rows[2]],
      300,
    );
    never(
      rounds.map((r) => r.cost),
      "down",
    );
    const last = rounds.at(-1)!,
      put = (axes: number[][]) => rows.map((r) => axes.map((e) => dot(e, r)));
    expect(last.cost).toBeCloseTo(
      squared(put(last.axes.slice(0, last.m)), last.labels) +
        squared(
          put(last.axes.slice(last.m)),
          rows.map(() => 0),
        ),
      8,
    );
  });
});

describe("LDA-K-Means", () => {
  /** Two diamonds, four times wider along x in scatter, four apart in x and three in y. */
  const diamond = [
    [-2, 0],
    [2, 0],
    [0, -1],
    [0, 1],
    [2, 3],
    [6, 3],
    [4, 2],
    [4, 4],
  ];
  const two = [0, 0, 0, 0, 1, 1, 1, 1];
  it("reproduces the worked example of the lesson", () => {
    const { axes, ratio } = discriminant(diamond, two, 1);
    expect(axes[0][1] / axes[0][0]).toBeCloseTo(3, 6);
    expect(ratio).toBeCloseTo(6.5, 6);
  });
  it("beats every other direction on the ratio of scatters", () => {
    const f = (e: number[]) => {
      const y = diamond.map((r) => [dot(r, e)]),
        own = squared(y, two);
      return (
        (squared(
          y,
          two.map(() => 0),
        ) -
          own) /
        own
      );
    };
    const { axes, ratio } = discriminant(diamond, two, 1);
    expect(f(axes[0])).toBeCloseTo(ratio, 6);
    for (let t = 0; t < 180; t++) {
      const a = (t * Math.PI) / 180;
      expect(f([Math.cos(a), Math.sin(a)])).toBeLessThanOrEqual(ratio + 1e-6);
    }
  });
  it("scales the reduced space to unit within scatter", () => {
    const { axes } = discriminant(diamond, two, 1),
      own = within(diamond, two, [
        [0, 0],
        [4, 3],
      ]);
    expect(
      dot(
        axes[0],
        own.map((row) => dot(row, axes[0])),
      ),
    ).toBeCloseTo(1, 6);
    expect(cholesky(own)[0][0]).toBeCloseTo(4, 12);
  });
  it("reaches the labels and the subspace of ClustPy", () => {
    const { rows, lda } = reference;
    const { end } = finish(
      "LDA-K-Means",
      line(rows.map((_, i) => i)),
      { k: 3 },
      {
        kind: "numeric",
        values: rows,
      },
    );
    expect(partition(end.labels)).toBe(partition(lda.labels));
    const { axes } = discriminant(rows, end.labels, 2),
      [a, b] = axes,
      la = Math.sqrt(dot(a, a)),
      u = a.map((v) => v / la),
      s = dot(b, u),
      w = b.map((v, j) => v - s * u[j]),
      lw = Math.sqrt(dot(w, w));
    lda.projector.forEach((row, i) =>
      row.forEach((v, j) =>
        expect(u[i] * u[j] + (w[i] * w[j]) / lw ** 2).toBeCloseTo(v, 5),
      ),
    );
  });
});

describe("Genetic K-Means", () => {
  it("reproduces the worked example of the lesson", () => {
    [0.5375, 0.3333, 0.1292].forEach((v, i) =>
      expect(selectionShares([2, 4, 6])[i]).toBeCloseTo(v, 4),
    );
    [13 / 27, 9 / 27, 5 / 27].forEach((v, i) =>
      expect(mutationShares([1, 3, 5])[i]).toBeCloseTo(v, 12),
    );
  });
  it("reaches the least squared error of all labelings", () => {
    for (const seed of [1, 2, 3]) {
      const p = points("uniform", 9, seed),
        rows = rowsFrom(p);
      let best = Infinity;
      for (const l of labelings(9, 3)) best = Math.min(best, squared(rows, l));
      const { trace, end } = finish("Genetic K-Means", p, { k: 3, seed });
      expect(trace.steps.at(-1)!.result!.sse).toBeCloseTo(best, 10);
      expect(squared(rows, end.labels)).toBeCloseTo(best, 10);
    }
  });
  it("keeps the best error seen and every cluster filled", () => {
    const { end } = finish("Genetic K-Means", points("five", 50), {
      k: 7,
    });
    never(end.metric, "down");
    expect(new Set(end.labels).size).toBe(7);
    const rows = rowsFrom(points("five", 30));
    const next = kmeansOperator(
      rows,
      rows.map((_, i) => (i < 28 ? 0 : i - 27)),
      4,
    );
    expect(new Set(next).size).toBe(3 + +next.includes(3));
    // Equal rows: the plain K-Means step would empty all clusters but one.
    expect(
      new Set(kmeansOperator([[1], [1], [1], [1]], [0, 0, 1, 2], 3)).size,
    ).toBe(3);
  });
});

it("survives duplicates, two rows and more clusters than rows", () => {
  const ids: Id[] = [
    "Trimmed K-Means",
    "K-Harmonic Means",
    "ISODATA",
    "PG-Means",
    "Entropy-Weighted K-Means",
    "SubKmeans",
    "LDA-K-Means",
    "Genetic K-Means",
  ];
  const cases = [
    line([0, 1]),
    line([1, 1]),
    line([1, 1, 1, 1, 1]),
    line([0, 0, 0, 5, 5]),
    points("duplicates", 40),
  ];
  for (const id of ids)
    for (const p of cases)
      for (const k of [1, 3, 9]) {
        const { end } = finish(id, p, { k });
        expect(end.labels.every((l) => l >= -1)).toBe(true);
        const used = [...new Set(end.labels.filter((l) => l >= 0))].sort(
          (a, b) => a - b,
        );
        expect(used).toEqual(used.map((_, i) => i));
        expect(end.centers.every((c) => Number.isFinite(c.x + c.y))).toBe(true);
      }
}, 30000);
