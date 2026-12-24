import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import {
  algorithmDefaults,
  type Params,
  type Point,
  type Trace,
} from "../../types";
import { displayPoints, type Dataset } from "../../dataset";
import { validateDataset } from "../../datasetValidation";
import { symmetricEigen } from "../../linalg";
import { distance, silhouette } from "../../math";
import { dataset, dataDefaults } from "../../../data/presets";
import { generateRecommended } from "../../../data/recommendations";
import { centroidDatasets } from "../../../data/more/centroid";
import type { MoreId } from "../ids";
import { hungarian } from "./balanced";
import { eigenSymmetric } from "./common";
import { feasible, normalized } from "./constrainedspectral";
import { featureDistances } from "./kernel";
import { medoidSilhouette } from "./silhouettes";
import fixture from "./fixtures/centroid.json";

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

type Id = MoreId<"centroid">;
const finish = (
  id: Id,
  points: Point[],
  params: Partial<Params>,
  input?: Dataset,
) => {
  const trace = run(id, points, { ...algorithmDefaults(id), ...params }, input);
  return { trace, end: stateAt(trace, trace.steps.length) };
};
/** Same partition whatever the label numbers are. */
const partition = (labels: number[]) => {
  const ids = new Map<number, number>();
  return labels
    .map((l) => (l < 0 ? l : (ids.get(l) ?? ids.set(l, ids.size).size - 1)))
    .join();
};
const bySeed = (body: (seed: number) => void, seeds = 20) => {
  for (let seed = 0; seed < seeds; seed++) body(seed);
};
const metrics = (trace: Trace) => stateAt(trace, trace.steps.length).metric;
/** All labelings of n rows with k labels. */
function* labelings(n: number, k: number): Generator<number[]> {
  for (let code = 0; code < k ** n; code++)
    yield Array.from({ length: n }, (_, i) => Math.floor(code / k ** i) % k);
}
const squared = (points: Point[], labels: number[]) => {
  let total = 0;
  for (const l of new Set(labels.filter((v) => v >= 0))) {
    const own = points.filter((_, i) => labels[i] === l),
      x = own.reduce((s, p) => s + p.x, 0) / own.length,
      y = own.reduce((s, p) => s + p.y, 0) / own.length;
    for (const p of own) total += (p.x - x) ** 2 + (p.y - y) ** 2;
  }
  return total;
};
const small = (id: string, count: number, seed = 42) =>
  dataset(id, { ...dataDefaults, count, seed });
const firstLabels = (trace: Trace) =>
  stateAt(
    trace,
    trace.steps.findIndex((s) => s.kind === "move"),
  ).labels;

describe("Spherical K-Means", () => {
  const example = [
    { x: 3, y: 0 },
    { x: 4, y: 3 },
    { x: 0, y: 2 },
    { x: 3, y: 4 },
  ];
  it("reproduces the worked example of the lesson", () => {
    let seen = false;
    bySeed((seed) => {
      const { trace, end } = finish("Spherical K-Means", example, {
        k: 2,
        seed,
      });
      const seeds = trace.steps
        .filter((s) => s.kind === "initialize")
        .map((s) => s.patch.focus![0]);
      if (seeds.sort().join() !== "0,2") return;
      seen = true;
      expect(partition(end.labels)).toBe("0,0,1,1");
      expect(end.metric.at(-1)).toBeCloseTo(2 * Math.sqrt(3.6), 12);
    });
    expect(seen).toBe(true);
  });
  it("reaches the best total cosine over all labelings, and never lowers it", () => {
    const points = small("blobs", 9);
    const units = points.map((p) => {
      const d = Math.hypot(p.x, p.y);
      return [p.x / d, p.y / d];
    });
    let best = 0;
    for (const labels of labelings(9, 2))
      best = Math.max(
        best,
        [0, 1].reduce((s, l) => {
          const own = units.filter((_, i) => labels[i] === l);
          return (
            s +
            Math.hypot(
              own.reduce((a, u) => a + u[0], 0),
              own.reduce((a, u) => a + u[1], 0),
            )
          );
        }, 0),
      );
    let top = 0;
    bySeed((seed) => {
      const q = metrics(
        finish("Spherical K-Means", points, { k: 2, seed }).trace,
      );
      q.forEach((v, i) => {
        if (i) expect(v).toBeGreaterThanOrEqual(q[i - 1] - 1e-12);
      });
      top = Math.max(top, q.at(-1)!);
      expect(q.at(-1)!).toBeLessThanOrEqual(best + 1e-12);
    });
    expect(top).toBeCloseTo(best, 12);
  });
  it("ignores the length of every row and leaves the origin unlabeled", () => {
    const points = small("four", 40);
    const scaled = points.map((p, i) => {
      const f = 2 ** ((i % 7) - 3);
      return { x: p.x * f, y: p.y * f };
    });
    const labels = (p: Point[]) =>
      finish("Spherical K-Means", p, { k: 3 }).end.labels;
    expect(labels(scaled)).toEqual(labels(points));
    expect(labels([{ x: 0, y: 0 }, ...points])[0]).toBe(-1);
    expect(() =>
      labels([
        { x: 0, y: 0 },
        { x: 0, y: 0 },
      ]),
    ).toThrow("원점");
  });
});

describe("Kernel K-Means", () => {
  it("reproduces the worked example of the lesson", () => {
    const { end } = finish("Kernel K-Means", line([0, 1, 3]), {
      k: 2,
      gamma: Math.LN2,
    });
    expect(partition(end.labels)).toBe("0,0,1");
    expect(end.metric.at(-1)).toBeCloseTo(0.5, 12);
    const kernel = [0, 1, 3].map((a) =>
      Float64Array.from([0, 1, 3], (b) => 2 ** -((a - b) ** 2)),
    );
    const { distances } = featureDistances(kernel, [0, 0, 1], 2);
    expect(distances[1][0]).toBeCloseTo(0.25, 12);
    expect(distances[1][1]).toBeCloseTo(1.875, 12);
  });
  it("measures the same distances as explicit coordinates of the feature space", () => {
    const points = small("moons", 20),
      kernel = points.map((a) =>
        Float64Array.from(points, (b) =>
          Math.exp(-20 * ((a.x - b.x) ** 2 + (a.y - b.y) ** 2)),
        ),
      );
    // K = VΛVᵀ, so the rows of VΛ^½ are coordinates with exactly these inner products.
    const { values, vectors } = symmetricEigen(kernel.map((r) => [...r]));
    const coordinates = vectors.map((row) =>
      row.map((v, j) => v * Math.sqrt(Math.max(0, values[j]))),
    );
    const labels = points.map((_, i) => (i * 7) % 3);
    const { distances } = featureDistances(kernel, labels, 3);
    for (let c = 0; c < 3; c++) {
      const own = coordinates.filter((_, i) => labels[i] === c),
        mean = own[0].map(
          (_, j) => own.reduce((s, v) => s + v[j], 0) / own.length,
        );
      coordinates.forEach((v, i) =>
        expect(distances[i][c]).toBeCloseTo(
          v.reduce((s, x, j) => s + (x - mean[j]) ** 2, 0),
          9,
        ),
      );
    }
  });
  it("separates the moons that K-Means cuts straight, with a falling objective", () => {
    for (const seed of [42, 137]) {
      const points = small("moons", 120, seed),
        truth = partition(points.map((_, i) => i % 2));
      const { trace, end } = finish("Kernel K-Means", points, {
        k: 2,
        gamma: 20,
      });
      expect(partition(end.labels)).toBe(truth);
      end.metric.forEach((v, i) => {
        if (i) expect(v).toBeLessThan(end.metric[i - 1]);
      });
      const plain = run("K-Means", points, {
        ...algorithmDefaults("K-Means"),
        k: 2,
      });
      expect(partition(stateAt(plain, plain.steps.length).labels)).not.toBe(
        truth,
      );
      const curves = trace.steps
        .flatMap((s) => s.analysisDelta?.changes ?? [])
        .filter((c) => c.key === "curves");
      expect(curves.length).toBeGreaterThan(0);
    }
  });
  it("prefers halves to rings: the limit told in the lesson", () => {
    const points = small("circles", 120),
      { end } = finish("Kernel K-Means", points, { k: 2, gamma: 20 });
    const kernel = points.map((a) =>
      Float64Array.from(points, (b) =>
        Math.exp(-20 * ((a.x - b.x) ** 2 + (a.y - b.y) ** 2)),
      ),
    );
    const rings = points.map((_, i) => i % 2),
      { distances } = featureDistances(kernel, rings, 2);
    expect(end.metric.at(-1)!).toBeLessThan(
      rings.reduce((s, l, i) => s + distances[i][l], 0),
    );
  });
});

describe("Balanced K-Means", () => {
  it("reproduces the worked example of the lesson", () =>
    bySeed((seed) => {
      const { end } = finish("Balanced K-Means", line([0, 1, 2, 10]), {
        k: 2,
        seed,
      });
      expect(partition(end.labels)).toBe("0,0,1,1");
      expect(end.metric.at(-1)).toBeCloseTo(32.5, 12);
    }));
  it("solves the assignment like SciPy and, at every entry, like brute force", () => {
    const { costs, total } = fixture.assignment;
    const slots = hungarian(costs.length, (i, j) => costs[i][j]);
    expect(new Set(slots).size).toBe(costs.length);
    expect(slots.reduce((s, j, i) => s + costs[i][j], 0)).toBeCloseTo(
      total,
      12,
    );
    const size = 6,
      best = (rows: number, used: number): number =>
        rows < 0
          ? 0
          : Math.min(
              ...Array.from({ length: size }, (_, j) =>
                used & (1 << j)
                  ? Infinity
                  : costs[rows][j] + best(rows - 1, used | (1 << j)),
              ),
            );
    hungarian(
      size,
      (i, j) => costs[i][j],
      (row, slotOf) =>
        expect(
          slotOf.reduce((s, j, i) => s + (j < 0 ? 0 : costs[i][j]), 0),
        ).toBeCloseTo(best(row, 0), 12),
    );
  });
  it("keeps sizes within one, lowers the error and finds the balanced optimum", () => {
    const points = small("overlap", 10);
    let best = Infinity;
    for (const labels of labelings(10, 3)) {
      const sizes = [0, 1, 2].map((l) => labels.filter((v) => v === l).length);
      if (Math.max(...sizes) - Math.min(...sizes) <= 1)
        best = Math.min(best, squared(points, labels));
    }
    let reached = Infinity;
    bySeed((seed) => {
      const { end } = finish("Balanced K-Means", points, { k: 3, seed });
      const sizes = [0, 1, 2].map(
        (l) => end.labels.filter((v) => v === l).length,
      );
      expect(sizes.sort()).toEqual([3, 3, 4]);
      end.metric.forEach((v, i) => {
        if (i) expect(v).toBeLessThanOrEqual(end.metric[i - 1] + 1e-12);
      });
      expect(squared(points, end.labels)).toBeCloseTo(end.metric.at(-1)!, 12);
      reached = Math.min(reached, end.metric.at(-1)!);
    }, 40);
    expect(reached).toBeCloseTo(best, 12);
  });
  it("still fills every cluster when rows coincide", () => {
    const { end } = finish("Balanced K-Means", line([1, 1, 1, 1, 1]), { k: 3 });
    expect(new Set(end.labels).size).toBe(3);
  });
});

describe("K-Means--", () => {
  it("reproduces the worked example of the lesson", () => {
    let seen = false;
    bySeed((seed) => {
      const { trace, end } = finish(
        "K-Means--",
        line([0, 1, 2, 10, 11, 12, 100]),
        { k: 2, outliers: 1, seed },
      );
      if ([...trace.steps[0].patch.focus!].sort().join() !== "0,3") return;
      seen = true;
      expect(partition(end.labels)).toBe("0,0,0,1,1,1,-1");
      expect(end.metric.at(-1)).toBeCloseTo(4, 12);
      expect(end.centers.map((c) => c.x).sort((a, b) => a - b)).toEqual([
        1, 11,
      ]);
    }, 300);
    expect(seen).toBe(true);
  });
  it("finds the best choice of outliers and clusters found by brute force", () => {
    const points = small("outliers", 9);
    let best = Infinity;
    // Label 2 stands for the two outliers.
    for (const labels of labelings(9, 3))
      if (labels.filter((l) => l === 2).length === 2)
        best = Math.min(
          best,
          squared(
            points,
            labels.map((l) => (l === 2 ? -1 : l)),
          ),
        );
    let reached = Infinity;
    bySeed((seed) => {
      const { end } = finish("K-Means--", points, { k: 2, outliers: 2, seed });
      expect(end.labels.filter((l) => l < 0)).toHaveLength(2);
      end.metric.forEach((v, i) => {
        if (i) expect(v).toBeLessThanOrEqual(end.metric[i - 1] + 1e-12);
      });
      expect(end.metric.at(-1)!).toBeGreaterThanOrEqual(best - 1e-12);
      reached = Math.min(reached, end.metric.at(-1)!);
    }, 40);
    expect(reached).toBeCloseTo(best, 12);
  });
  it("is a K-Means fixed point when nothing is set aside", () => {
    const points = small("overlap", 60),
      { end } = finish("K-Means--", points, {
        k: 3,
        outliers: 0,
        iterations: 200,
      });
    expect(end.labels.every((l) => l >= 0)).toBe(true);
    points.forEach((p, i) => {
      const d = end.centers.map((c) => Math.hypot(p.x - c.x, p.y - c.y));
      expect(d[end.labels[i]]).toBeCloseTo(Math.min(...d), 12);
    });
  });
});

describe("Hartigan–Wong K-Means", () => {
  it("leaves the partition where Lloyd stops, as in the lesson", () => {
    let seen = false;
    bySeed((seed) => {
      const { trace, end } = finish("Hartigan–Wong K-Means", line([0, 3, 5]), {
        k: 2,
        seed,
      });
      expect(partition(end.labels)).toBe("0,1,1");
      expect(end.metric.at(-1)).toBeCloseTo(2, 12);
      if (partition(firstLabels(trace)) !== "0,0,1") return;
      seen = true;
      expect(end.metric[0]).toBeCloseTo(4.5, 12);
      expect(trace.steps.filter((s) => s.kind === "swap")).toHaveLength(1);
    });
    expect(seen).toBe(true);
  });
  it("ends where no single move helps, with exact bookkeeping on the way", () => {
    let transfers = 0;
    for (const id of ["overlap", "uniform", "density"])
      bySeed((seed) => {
        const points = small(id, 40, seed),
          { trace, end } = finish("Hartigan–Wong K-Means", points, {
            k: 4,
            seed,
            iterations: 100,
          });
        let at = 0;
        trace.steps.forEach((step, i) => {
          if (step.kind !== "swap") return;
          at++;
          const state = stateAt(trace, i + 1);
          expect(state.metric.at(-1)).toBeCloseTo(
            squared(points, state.labels),
            10,
          );
          expect(state.metric.at(-1)!).toBeLessThan(state.metric.at(-2)!);
        });
        transfers += at;
        const error = squared(points, end.labels);
        end.labels.forEach((own, i) => {
          if (end.labels.filter((l) => l === own).length < 2) return;
          for (let to = 0; to < 4; to++) {
            const moved = [...end.labels];
            moved[i] = to;
            expect(squared(points, moved)).toBeGreaterThanOrEqual(
              error - 1e-10,
            );
          }
        });
      }, 8);
    expect(transfers).toBeGreaterThan(20);
  });
  it("reaches the optimum over all labelings", () => {
    const points = small("overlap", 9);
    let best = Infinity,
      reached = Infinity;
    for (const labels of labelings(9, 3))
      if (new Set(labels).size === 3)
        best = Math.min(best, squared(points, labels));
    bySeed((seed) => {
      const { end } = finish("Hartigan–Wong K-Means", points, { k: 3, seed });
      expect(end.metric.at(-1)!).toBeGreaterThanOrEqual(best - 1e-12);
      reached = Math.min(reached, end.metric.at(-1)!);
    });
    expect(reached).toBeCloseTo(best, 12);
  });
});

describe("PAMSIL and PAMMEDSIL", () => {
  const example = line([0, 1, 5, 6]);
  it("reproduce the worked examples of the lessons", () => {
    const full = finish("PAMSIL", example, { k: 2 }).end;
    expect(full.centers.map((c) => c.x)).toEqual([1, 5]);
    expect(full.metric).toHaveLength(1);
    expect(full.metric[0]).toBeCloseTo((1 - 1 / 5.5 + 1 - 1 / 4.5) / 2, 12);
    const short = finish("PAMMEDSIL", example, { k: 2 }).end;
    expect(short.metric).toHaveLength(1);
    expect(short.metric[0]).toBeCloseTo(0.9, 12);
    const d = example.map((a) => example.map((b) => Math.abs(a.x - b.x)));
    expect(medoidSilhouette(d, [0, 2]).score).toBeCloseTo(
      (1 + 0.75 + 1 + 5 / 6) / 4,
      12,
    );
  });
  /** Labels and both scores computed from scratch. */
  const judge = (points: Point[], medoids: number[]) => {
    const labels = points.map((p) => {
      const d = medoids.map((m) => distance(p, points[m]));
      return d.indexOf(Math.min(...d));
    });
    return {
      labels,
      PAMSIL: silhouette(points, labels)!,
      PAMMEDSIL:
        points.reduce((s, p) => {
          const [a, b] = medoids
            .map((m) => distance(p, points[m]))
            .sort((x, y) => x - y);
          return s + 1 - a / b;
        }, 0) / points.length,
    };
  };
  for (const id of ["PAMSIL", "PAMMEDSIL"] as const) {
    it(`${id}: a recomputed score that rises until no exchange helps`, () => {
      for (const name of ["overlap", "satellite", "uniform"]) {
        const points = small(name, 24),
          { end } = finish(id, points, { k: 3, iterations: 100 }),
          medoids = end.centers.map((c) => c.id!);
        const own = judge(points, medoids);
        expect(end.labels).toEqual(own.labels);
        expect(end.metric.at(-1)).toBeCloseTo(own[id], 10);
        end.metric.forEach((v, i) => {
          if (i) expect(v).toBeGreaterThan(end.metric[i - 1]);
        });
        medoids.forEach((_, c) =>
          points.forEach((_, j) => {
            if (medoids.includes(j)) return;
            const trial = [...medoids];
            trial[c] = j;
            expect(judge(points, trial)[id]).toBeLessThanOrEqual(
              own[id] + 1e-10,
            );
          }),
        );
      }
    });
    it(`${id}: matches the best pair of medoids on separated groups`, () => {
      const points = small("line", 16);
      let best = -1;
      for (let a = 0; a < 16; a++)
        for (let b = a + 1; b < 16; b++)
          best = Math.max(best, judge(points, [a, b])[id]);
      expect(finish(id, points, { k: 2 }).end.metric.at(-1)).toBeCloseTo(
        best,
        10,
      );
    });
  }
  it("PAMSIL keeps small groups apart that PAM merges", () => {
    const data = generateRecommended("centroid-small-groups", { count: 80 }),
      points = displayPoints(data),
      truth = partition(
        points.map((_, i) => (i % 8 === 3 ? 1 : i % 8 === 7 ? 2 : 0)),
      );
    expect(partition(finish("PAMSIL", points, { k: 3 }).end.labels)).toBe(
      truth,
    );
    const pam = run("PAM", points, { ...algorithmDefaults("PAM"), k: 3 });
    expect(partition(stateAt(pam, pam.steps.length).labels)).not.toBe(truth);
  });
  it("one location is one cluster", () => {
    for (const id of ["PAMSIL", "PAMMEDSIL"] as const)
      expect(finish(id, line([2, 2, 2]), { k: 2 }).end.labels).toEqual([
        0, 0, 0,
      ]);
  });
});

describe("Constrained Spectral Clustering", () => {
  const matrices = (
    rows: number[][],
    gamma: number,
    must: number[][],
    cannot: number[][],
  ) => {
    const w = rows.map((a, i) =>
        rows.map((b, j) =>
          i === j
            ? 0
            : Math.exp(-gamma * a.reduce((s, v, q) => s + (v - b[q]) ** 2, 0)) +
              1e-6,
        ),
      ),
      q = rows.map(() => rows.map(() => 0));
    for (const [a, b] of must) q[a][b] = q[b][a] = 1;
    for (const [a, b] of cannot) q[a][b] = q[b][a] = -1;
    return normalized(w, q);
  };
  it("reproduces the worked example of the lesson", () => {
    const w = Math.SQRT2,
      corners = [
        [0, 1],
        [w, 1],
        [0, 0],
        [w, 0],
      ],
      { laplacian, constraint, trivial } = matrices(
        corners,
        Math.LN2,
        [
          [0, 1],
          [2, 3],
        ],
        [],
      );
    const found = feasible(laplacian, constraint, trivial, 8 / 35);
    expect(found).toHaveLength(1);
    expect(found[0].cost).toBeCloseTo(10 / 7, 4);
    expect(found[0].agreement).toBeCloseTo(8 / 7, 4);
    expect(found[0].lambda).toBeCloseTo(1.5625, 4);
    const input: Dataset = {
      kind: "constrained",
      data: { kind: "numeric", values: corners },
      mustLink: [
        [0, 1],
        [2, 3],
      ],
      cannotLink: [],
    };
    const go = (data: Dataset) =>
      partition(
        finish(
          "Constrained Spectral Clustering",
          displayPoints(data),
          { k: 2, gamma: Math.LN2, alpha: 0.2 },
          data,
        ).end.labels,
      );
    expect(go(input)).toBe("0,0,1,1");
    expect(
      go({
        ...input,
        mustLink: [
          [0, 2],
          [1, 3],
        ],
      }),
    ).toBe("0,1,0,1");
  });
  it("finds the same generalized eigenpairs as NumPy", () => {
    const { points, gamma, must, cannot, shift, solutions } = fixture;
    const { laplacian, constraint, trivial } = matrices(
      points,
      gamma,
      must,
      cannot,
    );
    const found = feasible(laplacian, constraint, trivial, shift);
    expect(found).toHaveLength(solutions.length);
    found.forEach((s, i) => {
      expect(s.lambda).toBeCloseTo(solutions[i].lam, 7);
      expect(s.cost).toBeCloseTo(solutions[i].cost, 9);
      expect(s.agreement).toBeCloseTo(solutions[i].agreement, 9);
      expect(s.agreement).toBeGreaterThan(shift);
      const v = s.vector(),
        dot = v.reduce((a, x, j) => a + x * solutions[i].vector[j], 0);
      expect(Math.abs(dot)).toBeCloseTo(1, 9);
    });
  });
  it("diagonalizes like the Jacobi solver", () => {
    const { laplacian } = matrices(fixture.points, fixture.gamma, [[0, 1]], []),
      own = eigenSymmetric(laplacian),
      jacobi = symmetricEigen(laplacian);
    own.values.forEach((v, j) => {
      expect(v).toBeCloseTo(jacobi.values[j], 10);
      laplacian.forEach((row, i) =>
        expect(
          row.reduce((s, x, q) => s + x * own.vectors[j][q], 0),
        ).toBeCloseTo(v * own.vectors[j][i], 10),
      );
    });
    // A repeated eigenvalue and an already diagonal matrix.
    expect(
      eigenSymmetric([
        [2, 0, 0],
        [0, 1, 0],
        [0, 0, 2],
      ]).values,
    ).toEqual([1, 2, 2]);
    // Hundreds of eigenvalues at zero beside three large ones.
    const rows = Array.from({ length: 300 }, (_, i) => [
        Math.sin(i),
        Math.cos(3 * i),
        Math.sin(5 * i + 1),
      ]),
      low = eigenSymmetric(
        rows.map((a) =>
          rows.map((b) => a.reduce((s, v, j) => s + v * b[j], 0)),
        ),
      ).values;
    expect(low.filter((v) => v > 1)).toHaveLength(3);
    expect(Math.max(...low.slice(0, 297).map(Math.abs))).toBeLessThan(1e-9);
  });
  it("turns the cut the way the links point", () => {
    for (const [id, seed] of [
      ["centroid-corner-links", 42],
      ["centroid-corner-links", 137],
      ["centroid-moon-links", 42],
      ["centroid-moon-links", 137],
    ] as const) {
      const data = generateRecommended(id, { seed }),
        { end } = finish(
          "Constrained Spectral Clustering",
          displayPoints(data),
          {},
          data,
        );
      expect(partition(end.labels)).toBe(
        partition(end.labels.map((_, i) => i % 2)),
      );
    }
  });
  it("needs at least one constraint", () => {
    const data: Dataset = {
      kind: "constrained",
      data: { kind: "numeric", values: [[0], [1], [2]] },
      mustLink: [],
      cannotLink: [],
    };
    expect(() =>
      finish("Constrained Spectral Clustering", displayPoints(data), {}, data),
    ).toThrow("하나 이상");
  });
});

describe("edge cases of the group", () => {
  const ids = [
    "Spherical K-Means",
    "Kernel K-Means",
    "Balanced K-Means",
    "K-Means--",
    "Hartigan–Wong K-Means",
    "PAMSIL",
    "PAMMEDSIL",
  ] as const;
  for (const id of ids)
    it(`${id}: two rows, coinciding rows and K above n`, () => {
      for (const points of [line([1, 2]), line([1, 1]), line([1, 1, 2, 2, 2])])
        for (const k of [2, 9]) {
          const { end } = finish(id, points, { k });
          const used = [...new Set(end.labels.filter((l) => l >= 0))].sort();
          expect(end.labels.every((l) => l >= -1)).toBe(true);
          expect(used).toEqual(used.map((_, i) => i));
          expect(used.length).toBeGreaterThan(0);
        }
    });
  it("datasets return exactly the requested rows and repeat", () => {
    for (const definition of centroidDatasets)
      for (const count of [2, 3, 48, 250]) {
        const data = definition.generate(7, count, 2);
        validateDataset(data);
        expect(displayPoints(data)).toHaveLength(count);
        expect(definition.generate(7, count, 2)).toEqual(data);
      }
  });
});
