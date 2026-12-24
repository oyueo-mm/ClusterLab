import { linkageDetails } from "./details";
import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type Params, type Point } from "../../types";
import { random } from "../../math";
import { eigenSymmetric } from "../centroid/common";
import { dataset, dataDefaults } from "../../../data/presets";
import { linkageDatasets } from "../../../data/more/linkage";
import type { MoreId } from "../ids";
import { linkageSpecs } from "./specs";
import { gini } from "./genie";
import { minimaxTree } from "./minimax";
import {
  believed,
  bhcMerges,
  join,
  leaf,
  logMarginal,
  posterior,
  priorOf,
  statsOf,
  pooled,
  type Branch,
  type Prior,
} from "./bhc";
import { neighborWeights, solve } from "./convex";
import { affinity, powerStep } from "./pic";
import { alignmentCost, alignPass, localAffinity } from "./selftuning";
import { embed, knnGraph, radiusGraph, zzTop } from "./specialk";
import { leading, range, spanningTree, symmetricNormalized } from "./common";

type Id = MoreId<"linkage">;
const ids = Object.keys(linkageSpecs) as Id[];
const line = (xs: number[]) => xs.map((x) => ({ x, y: 0 }));
const rowsOf = (points: Point[]) => points.map((p) => [p.x, p.y]);
const preset = (id: string, count: number, seed = 42) =>
  dataset(id, { ...dataDefaults, count, seed });
const spacing = (count: number, seed = 42) => {
  const data = linkageDatasets[0].generate(seed, count, 2);
  if (data.kind !== "numeric") throw new Error("numeric expected");
  return data.values.map(([x, y]) => ({ x, y }));
};
const finish = (id: Id, points: Point[], params: Partial<Params> = {}) => {
  const trace = run(id, points, { ...algorithmDefaults(id), ...params });
  return { trace, end: stateAt(trace, trace.steps.length) };
};
/** Same partition whatever the label numbers are. */
const partition = (labels: ArrayLike<number>) => {
  const seen = new Map<number, number>();
  return Array.from(labels, (l) =>
    l < 0 ? l : (seen.get(l) ?? seen.set(l, seen.size).size - 1),
  ).join();
};
const byGroups = (n: number, groups: number[][]) => {
  const labels = Array(n).fill(-1) as number[];
  groups.forEach((g, l) => g.forEach((i) => (labels[i] = l)));
  return partition(labels);
};
const euclid = (a: number[], b: number[]) =>
  Math.hypot(...a.map((v, j) => v - b[j]));

describe("every engine of the group", () => {
  for (const id of ids) {
    const spec = linkageSpecs[id];
    it(`${id}: two rows, duplicates and more clusters than rows`, () => {
      for (const points of [
        line([0, 1]),
        line([1, 1]),
        line([0, 0, 0, 1, 1]),
        line([2, 2, 2, 2, 2, 2]),
      ]) {
        const { end, trace } = finish(id, points, { k: 9 });
        expect(trace.steps.length).toBeGreaterThan(1);
        expect(end.labels.every((l) => l >= -1)).toBe(true);
        const used = [...new Set(end.labels.filter((l) => l >= 0))].sort();
        expect(used).toEqual(range(used.length));
      }
    });
    it(`${id}: only emits the events it declares`, () => {
      const { trace } = finish(id, preset("blobs", 48), { k: 3 });
      expect([...new Set(trace.steps.map((s) => s.kind))].sort()).toEqual(
        linkageDetails[id].traceKinds
          .filter((k) => trace.steps.some((s) => s.kind === k))
          .sort(),
      );
    });
  }
});

describe("Genie", () => {
  const example = line([0, 1, 2.1, 10, 11.2, 30]);
  it("reproduces the worked example of the lesson", () => {
    expect(gini([3, 1, 1, 1])).toBeCloseTo(1 / 3, 12);
    expect(gini([3, 2, 1])).toBeCloseTo(1 / 3, 12);
    const at = (threshold: number) =>
      partition(finish("Genie", example, { k: 2, threshold }).end.labels);
    expect(at(0.3)).toBe("0,0,0,1,1,1");
    expect(at(1)).toBe("0,0,0,0,0,1");
  });
  it("gini equals the mean absolute difference definition", () => {
    const rng = random(3);
    for (let t = 0; t < 30; t++) {
      const c = range(2 + Math.floor(rng() * 8)).map(
          () => 1 + Math.floor(rng() * 20),
        ),
        pairs = c.flatMap((a, i) => c.slice(i + 1).map((b) => Math.abs(a - b))),
        total = c.reduce((a, b) => a + b, 0);
      expect(gini(c)).toBeCloseTo(
        pairs.reduce((a, b) => a + b, 0) / ((c.length - 1) * total),
        12,
      );
    }
  });
  /** The definition over all pairs of clusters; no spanning tree involved. */
  const brute = (rows: number[][], k: number, limit: number) => {
    let groups = rows.map((_, i) => [i]);
    while (groups.length > k) {
      const sizes = groups.map((g) => g.length),
        least = Math.min(...sizes),
        forced = gini(sizes) > limit;
      let best = [0, 1],
        low = Infinity;
      for (let a = 0; a < groups.length; a++)
        for (let b = a + 1; b < groups.length; b++) {
          if (forced && Math.min(sizes[a], sizes[b]) !== least) continue;
          for (const i of groups[a])
            for (const j of groups[b]) {
              const d = euclid(rows[i], rows[j]);
              if (d < low) {
                low = d;
                best = [a, b];
              }
            }
        }
      const [a, b] = best;
      groups = [
        ...groups.filter((_, i) => i !== a && i !== b),
        [...groups[a], ...groups[b]],
      ];
    }
    return groups;
  };
  it("equals the all-pairs definition without a spanning tree", () => {
    for (const id of ["overlap", "outliers", "moons"])
      for (const seed of [1, 2, 3])
        for (const threshold of [0.1, 0.3, 0.6, 1]) {
          const points = preset(id, 36, seed);
          expect(
            partition(finish("Genie", points, { k: 4, threshold }).end.labels),
          ).toBe(byGroups(36, brute(rowsOf(points), 4, threshold)));
        }
  });
  it("is single linkage at threshold 1, where outliers take whole clusters", () => {
    const points = preset("outliers", 120),
      single = run("AGNES", points, {
        ...algorithmDefaults("AGNES"),
        linkage: "single",
        k: 3,
      }),
      loose = finish("Genie", points, { k: 3, threshold: 1 }).end.labels,
      strict = finish("Genie", points, { k: 3, threshold: 0.3 }).end.labels,
      sizes = (l: number[]) =>
        range(3)
          .map((c) => l.filter((v) => v === c).length)
          .sort((a, b) => a - b);
    expect(partition(loose)).toBe(
      partition(stateAt(single, single.steps.length).labels),
    );
    expect(sizes(loose)[1]).toBeLessThan(3);
    expect(sizes(strict)[0]).toBeGreaterThan(30);
  });
});

describe("Zahn MST Clustering", () => {
  const example = line([0, 1, 2, 3, 6, 7, 8, 9, 20, 24, 28, 32]);
  const params = { scaleCoefficient: 2, alpha: 3, level: 2, minSize: 1 };
  it("reproduces the worked example of the lesson", () => {
    expect(
      partition(finish("Zahn MST Clustering", example, params).end.labels),
    ).toBe("0,0,0,0,1,1,1,1,2,2,2,2");
  });
  it("agrees with neighbourhoods found by path distance in the tree", () => {
    for (const id of ["moons", "blobs", "density"])
      for (const level of [1, 2, 4]) {
        const points = preset(id, 50),
          tree = spanningTree(rowsOf(points)),
          n = points.length;
        const steps = (from: number, skip: number) => {
          const d = Array(n).fill(Infinity) as number[];
          d[from] = 0;
          for (let round = 0; round < n; round++)
            tree.forEach((e, i) => {
              if (i === skip) return;
              d[e.a] = Math.min(d[e.a], d[e.b] + 1);
              d[e.b] = Math.min(d[e.b], d[e.a] + 1);
            });
          return d;
        };
        const kept = tree.filter((edge, i) => {
          const sides = [edge.a, edge.b]
            .map((end) => {
              const d = steps(end, i);
              return tree
                .filter((e, j) => j !== i && Math.max(d[e.a], d[e.b]) <= level)
                .map((e) => e.weight);
            })
            .filter((s) => s.length);
          return !sides.every((s) => {
            const mean = s.reduce((a, b) => a + b, 0) / s.length,
              sd = Math.sqrt(
                s.reduce((a, b) => a + (b - mean) ** 2, 0) / s.length,
              );
            return edge.weight > 2 * mean && edge.weight > mean + 2 * sd;
          });
        });
        const label = range(n);
        for (let round = 0; round < n; round++)
          for (const e of kept)
            label[e.a] = label[e.b] = Math.min(label[e.a], label[e.b]);
        expect(
          partition(
            finish("Zahn MST Clustering", points, {
              ...params,
              alpha: 2,
              level,
            }).end.labels,
          ),
        ).toBe(partition(label));
      }
  });
  it("cuts a gap that is shorter than the edges kept inside the sparse group", () => {
    for (const seed of [42, 137]) {
      const points = spacing(120, seed),
        { end } = finish("Zahn MST Clustering", points, params);
      expect(new Set(end.labels).size).toBe(3);
      const longest = spanningTree(rowsOf(points))
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 2);
      // Cutting the K−1 longest edges would split off part of the sparse group.
      expect(longest.some((e) => end.labels[e.a] === end.labels[e.b])).toBe(
        true,
      );
    }
  });
  it("does not depend on the unit of length", () => {
    const points = preset("density", 60),
      big = points.map((p) => ({ x: p.x * 1000, y: p.y * 1000 }));
    expect(partition(finish("Zahn MST Clustering", big).end.labels)).toBe(
      partition(finish("Zahn MST Clustering", points).end.labels),
    );
  });
});

describe("Minimax Linkage", () => {
  const radius = (rows: number[][], members: number[]) =>
    Math.min(
      ...members.map((i) =>
        Math.max(...members.map((j) => euclid(rows[i], rows[j]))),
      ),
    );
  it("reproduces the worked example of the lesson", () => {
    const merges = minimaxTree([[0], [2], [3], [7]]);
    expect(merges.map((m) => m.height)).toEqual([1, 2, 4]);
    expect(merges[1].prototype).toBe(1);
    expect(merges[2].prototype).toBe(2);
  });
  it("equals brute force over all pairs at every merge, without inversions", () => {
    for (const seed of [1, 2, 3, 4]) {
      const rows = rowsOf(preset("overlap", 28, seed)),
        merges = minimaxTree(rows);
      let groups = rows.map((_, i) => [i]);
      merges.forEach((m, step) => {
        let low = Infinity,
          pick = [0, 1];
        for (let a = 0; a < groups.length; a++)
          for (let b = a + 1; b < groups.length; b++) {
            const r = radius(rows, [...groups[a], ...groups[b]]);
            if (r < low) {
              low = r;
              pick = [a, b];
            }
          }
        expect(m.height).toBeCloseTo(low, 12);
        const joined = [...groups[pick[0]], ...groups[pick[1]]];
        expect([...m.members].sort((a, b) => a - b)).toEqual(
          [...joined].sort((a, b) => a - b),
        );
        groups = [...groups.filter((_, i) => !pick.includes(i)), joined];
        if (step)
          expect(m.height).toBeGreaterThanOrEqual(merges[step - 1].height);
      });
    }
  });
  it("cutting at a height keeps every point within it of its prototype", () => {
    const points = preset("five", 90),
      { end } = finish("Minimax Linkage", points, {
        selection: "height",
        epsilon: 0.15,
      });
    points.forEach((p, i) => {
      const c = end.centers.find((v) => v.label === end.labels[i])!;
      expect(end.labels[c.id!]).toBe(end.labels[i]);
      expect(Math.hypot(p.x - c.x, p.y - c.y)).toBeLessThanOrEqual(0.15 + 1e-9);
    });
  });
});

describe("Bayesian Hierarchical Clustering", () => {
  const prior: Prior = { mean: [0], kappa: 1, nu: 3, scale: [1] };
  it("reproduces the worked example of the lesson", () => {
    expect(Math.exp(logMarginal(statsOf([1], prior), prior))).toBeCloseTo(
      0.2001,
      4,
    );
    const pair = (x: number) =>
      join(leaf([1], 0, prior, 1), leaf([x], 1, prior, 1), prior, 1);
    expect(
      Math.exp(
        logMarginal(pooled(statsOf([1], prior), statsOf([1], prior)), prior),
      ),
    ).toBeCloseTo(0.0769, 4);
    expect(posterior(pair(1))).toBeCloseTo(0.658, 3);
    expect(posterior(pair(-1))).toBeCloseTo(0.306, 3);
  });
  it("marginal likelihood equals numerical integration over mean and variance", () => {
    const xs = [0.4, -0.7, 1.3],
      p: Prior = { mean: [0.2], kappa: 0.5, nu: 3, scale: [0.8] };
    // Σ ~ IW(S0, ν0) in one dimension is an inverse gamma(ν0/2, S0/2); Γ(3/2) = √π/2.
    let total = 0;
    const du = 0.02;
    for (let u = -9; u < 9; u += du) {
      const v = Math.exp(u),
        density =
          ((0.4 ** 1.5 / (Math.sqrt(Math.PI) / 2)) * Math.exp(-0.4 / v)) /
          v ** 2.5,
        sd = Math.sqrt(v / 0.5),
        dm = sd / 40;
      let inner = 0;
      for (let m = 0.2 - 9 * sd; m < 0.2 + 9 * sd; m += dm) {
        let f =
          Math.exp((-0.5 * (m - 0.2) ** 2 * 0.5) / v) /
          Math.sqrt((2 * Math.PI * v) / 0.5);
        for (const x of xs)
          f *= Math.exp((-0.5 * (x - m) ** 2) / v) / Math.sqrt(2 * Math.PI * v);
        inner += f * dm;
      }
      total += density * inner * v * du;
    }
    const stats = xs.map((x) => statsOf([x], p)).reduce(pooled);
    expect(logMarginal(stats, p)).toBeCloseTo(Math.log(total), 3);
  });
  it("tree evidence equals the sum over all partitions the tree allows", () => {
    const rows = rowsOf(preset("blobs", 9)),
      own = priorOf(rows, 0.3),
      alpha = 0.7,
      merges = bhcMerges(rows, own, alpha);
    const partitions = (b: Branch): number[][][] =>
      b.left && b.right
        ? [
            [b.ids],
            ...partitions(b.left).flatMap((l) =>
              partitions(b.right!).map((r) => [...l, ...r]),
            ),
          ]
        : [[b.ids]];
    const factorial = (n: number): number => (n < 2 ? 1 : n * factorial(n - 1));
    for (const { branch } of merges) {
      const all = partitions(branch).map((blocks) => ({
          weight: blocks.reduce(
            (w, g) => w * alpha * factorial(g.length - 1),
            1,
          ),
          likelihood: blocks.reduce(
            (s, g) =>
              s +
              logMarginal(
                g.map((i) => statsOf(rows[i], own)).reduce(pooled),
                own,
              ),
            0,
          ),
        })),
        weight = all.reduce((s, v) => s + v.weight, 0),
        sum = all.reduce(
          (s, v) => s + (v.weight / weight) * Math.exp(v.likelihood),
          0,
        );
      expect(branch.evidence).toBeCloseTo(Math.log(sum), 8);
      expect(posterior(branch)).toBeCloseTo(
        ((all[0].weight / weight) * Math.exp(all[0].likelihood)) / sum,
        8,
      );
    }
  });
  it("always merges the pair with the largest posterior", () => {
    const rows = rowsOf(preset("anisotropic", 24)),
      own = priorOf(rows, 0.3),
      merges = bhcMerges(rows, own, 0.3);
    const alive = new Map(
      rows.map((row, i) => [i, leaf(row, i, own, 0.3)] as const),
    );
    for (const m of merges) {
      let high = -Infinity;
      const list = [...alive.values()];
      for (let a = 0; a < list.length; a++)
        for (let b = a + 1; b < list.length; b++)
          high = Math.max(high, join(list[a], list[b], own, 0.3).odds);
      expect(m.branch.odds).toBeCloseTo(high, 9);
      alive.delete(m.b);
      alive.set(m.a, m.branch);
    }
    const groups = believed(merges.at(-1)!.branch);
    expect(groups.flatMap((g) => g.ids).sort((a, b) => a - b)).toEqual(
      range(24),
    );
  });
  it("finds three tilted groups and leaves one normal cloud whole", () => {
    const tilted = finish(
      "Bayesian Hierarchical Clustering",
      preset("anisotropic", 120),
    );
    expect(partition(tilted.end.labels)).toBe(
      partition(range(120).map((i) => i % 3)),
    );
    expect(
      new Set(
        finish("Bayesian Hierarchical Clustering", preset("uniform", 120)).end
          .labels,
      ).size,
    ).toBe(1);
  });
});

describe("Convex Clustering", () => {
  const objective = (
    rows: number[][],
    u: number[][],
    links: { a: number; b: number; weight: number }[],
    gamma: number,
  ) =>
    rows.reduce((s, r, i) => s + euclid(r, u[i]) ** 2 / 2, 0) +
    gamma * links.reduce((s, l) => s + l.weight * euclid(u[l.a], u[l.b]), 0);
  const table = (u: Float64Array, d: number) =>
    range(u.length / d).map((i) => Array.from(u.subarray(i * d, i * d + d)));
  const cloud = rowsOf(preset("blobs", 24));
  it("reproduces the worked example of the lesson", () => {
    const at = (gamma: number) =>
      solve(
        [[0], [4]],
        [{ a: 0, b: 1, weight: 1 }],
        gamma,
        2000,
        undefined,
        1e-12,
      );
    const one = at(1);
    expect(one.u[0]).toBeCloseTo(1, 6);
    expect(one.u[1]).toBeCloseTo(3, 6);
    expect(one.primal).toBeCloseTo(3, 6);
    expect(one.fused).toHaveLength(0);
    for (const gamma of [2.01, 5]) {
      expect(at(gamma).u[0]).toBeCloseTo(2, 5);
      expect(at(gamma).fused).toHaveLength(1);
    }
    expect(at(1.99).fused).toHaveLength(0);
  });
  it("is optimal: a feasible dual point certifies the objective", () => {
    const links = neighborWeights(cloud, 5, 0.5);
    for (const gamma of [0.005, 0.02, 0.1]) {
      const s = solve(cloud, links, gamma, 20000, undefined, 1e-9),
        u = table(s.u, 2),
        primal = objective(cloud, u, links, gamma);
      let inner = 0;
      const pull = cloud.map(() => [0, 0]);
      links.forEach((l, e) => {
        const mu = [s.dual[2 * e], s.dual[2 * e + 1]];
        expect(Math.hypot(...mu)).toBeLessThanOrEqual(gamma * l.weight + 1e-12);
        mu.forEach((v, j) => {
          pull[l.a][j] += v;
          pull[l.b][j] -= v;
          inner += v * (cloud[l.a][j] - cloud[l.b][j]);
        });
      });
      const dual = -inner - pull.flat().reduce((t, v) => t + v * v, 0) / 2;
      expect(primal - dual).toBeGreaterThanOrEqual(-1e-10);
      expect(primal - dual).toBeLessThan(1e-7);
      // Nothing nearby does better.
      const rng = random(1);
      for (let t = 0; t < 40; t++)
        expect(
          objective(
            cloud,
            u.map((r) => r.map((v) => v + (rng() - 0.5) * 0.02)),
            links,
            gamma,
          ),
        ).toBeGreaterThan(primal);
    }
  });
  it("keeps the mean, and ends in it when the force is large", () => {
    const links = neighborWeights(cloud, 23, 0),
      mean = [0, 1].map((j) => cloud.reduce((s, r) => s + r[j], 0) / 24);
    for (const gamma of [0.001, 0.01, 10]) {
      const u = table(solve(cloud, links, gamma, 5000).u, 2);
      [0, 1].forEach((j) =>
        expect(u.reduce((s, r) => s + r[j], 0) / 24).toBeCloseTo(mean[j], 9),
      );
      if (gamma === 10)
        u.forEach((r) => expect(euclid(r, mean)).toBeLessThan(1e-3));
    }
  });
  it("moves one centre per point and fuses them into two moons", () => {
    const { trace, end } = finish("Convex Clustering", preset("moons", 120));
    const early = stateAt(trace, 4),
      late = stateAt(trace, trace.steps.length - 1);
    expect(early.centers).toHaveLength(120);
    expect(
      late.centers.some(
        (c, i) =>
          Math.hypot(c.x - early.centers[i].x, c.y - early.centers[i].y) > 0.1,
      ),
    ).toBe(true);
    expect(partition(end.labels)).toBe(partition(range(120).map((i) => i % 2)));
    expect(end.centers).toHaveLength(2);
  });
});

describe("Power Iteration Clustering", () => {
  it("reproduces the worked example of the lesson", () => {
    const w = [
        [0, 1, 1, 0, 0],
        [1, 0, 1, 0, 0],
        [1, 1, 0, 0, 0],
        [0, 0, 0, 0, 1],
        [0, 0, 0, 1, 0],
      ],
      degree = [2, 2, 2, 1, 1],
      v = degree.map((d) => d / 8);
    expect(powerStep(w, degree, v)).toEqual([0.25, 0.25, 0.25, 0.125, 0.125]);
    const triangle = powerStep(
      w.slice(0, 3).map((r) => r.slice(0, 3)),
      [2, 2, 2],
      [0.6, 0.3, 0.1],
    );
    [0.2, 0.35, 0.45].forEach((x, i) => expect(triangle[i]).toBeCloseTo(x, 12));
  });
  it("t steps equal the eigenvector expansion of W^t", () => {
    const w = affinity(rowsOf(preset("blobs", 30)), 0.15),
      degree = w.map((r) => r.reduce((a, b) => a + b, 0)),
      total = degree.reduce((a, b) => a + b, 0),
      root = degree.map(Math.sqrt),
      { values, vectors } = eigenSymmetric(
        w.map((r, i) => Array.from(r, (x, j) => x / root[i] / root[j])),
      );
    const start = degree.map((d) => d / total);
    let v = start;
    for (let t = 1; t <= 25; t++) {
      v = powerStep(w, degree, v);
      if (t % 5) continue;
      // W = D^-1/2 S D^1/2 with S symmetric.
      const out = start.map(() => 0);
      values.forEach((l, e) => {
        const c = start.reduce((s, x, i) => s + x * root[i] * vectors[e][i], 0);
        out.forEach(
          (_, i) => (out[i] += (l ** t * c * vectors[e][i]) / root[i]),
        );
      });
      const norm = out.reduce((s, x) => s + Math.abs(x), 0);
      out.forEach((x, i) => expect(v[i]).toBeCloseTo(x / norm, 10));
    }
  });
  it("stops early and separates the moons, which K-Means on x and y cannot", () => {
    const points = preset("moons", 120),
      truth = partition(range(120).map((i) => i % 2)),
      { end, trace } = finish("Power Iteration Clustering", points);
    expect(partition(end.labels)).toBe(truth);
    expect(trace.steps.at(-1)!.result!.stopped).toBe("early");
    const plain = run("K-Means", points, {
      ...algorithmDefaults("K-Means"),
      k: 2,
    });
    expect(partition(stateAt(plain, plain.steps.length).labels)).not.toBe(
      truth,
    );
  });
});

describe("Self-Tuning Spectral Clustering", () => {
  it("reproduces the worked example of the lesson", () => {
    const z = [
      [1, 1],
      [1, -1],
    ];
    expect(alignmentCost(z)).toBe(4);
    const turned = alignPass(z);
    expect(alignmentCost(turned)).toBeCloseTo(2, 9);
    expect(Math.abs(turned[0][0]) > 1).not.toBe(Math.abs(turned[1][0]) > 1);
  });
  it("undoes a known rotation of cluster indicators", () => {
    const rng = random(9);
    let z = range(40).map((i) =>
      range(4).map((j) => (i % 4 === j ? 1 + rng() : 0)),
    );
    for (const [a, b, angle] of [
      [0, 1, 0.7],
      [1, 2, 1.1],
      [2, 3, -0.4],
      [0, 3, 0.9],
    ])
      z = z.map((row) => {
        const r = [...row];
        r[a] = Math.cos(angle) * row[a] - Math.sin(angle) * row[b];
        r[b] = Math.sin(angle) * row[a] + Math.cos(angle) * row[b];
        return r;
      });
    let cost = alignmentCost(z);
    expect(cost).toBeGreaterThan(50);
    for (let pass = 0; pass < 30; pass++) {
      z = alignPass(z);
      expect(alignmentCost(z)).toBeLessThanOrEqual(cost + 1e-9);
      cost = alignmentCost(z);
    }
    expect(cost).toBeCloseTo(40, 5);
  });
  it("no angle of a fine grid beats the rotation found for two eigenvectors", () => {
    for (const id of ["moons", "blobs", "overlap"]) {
      const { w } = localAffinity(rowsOf(preset(id, 60)), 7),
        { vectors } = leading(symmetricNormalized(w), 2),
        rows = range(60).map((i) => [vectors[0][i], vectors[1][i]]),
        found = alignmentCost(alignPass(rows));
      let best = Infinity;
      for (let step = 0; step < 20000; step++) {
        const t = (step * Math.PI) / 2 / 20000,
          c = Math.cos(t),
          s = Math.sin(t);
        best = Math.min(
          best,
          alignmentCost(rows.map(([x, y]) => [c * x - s * y, s * x + c * y])),
        );
      }
      expect(found).toBeLessThanOrEqual(best + 1e-3);
    }
  });
  it("uses the distance to the given neighbour as each point's scale", () => {
    const { w, scale } = localAffinity([[0], [1], [3], [7]], 2);
    expect(scale).toEqual([3, 2, 3, 6]);
    expect(w[0][1]).toBeCloseTo(Math.exp(-1 / 6), 12);
    expect(w[2][3]).toBeCloseTo(Math.exp(-16 / 18), 12);
  });
  it("chooses K and the groups on data with two densities", () => {
    for (const seed of [42, 137]) {
      const points = spacing(120, seed),
        { end } = finish("Self-Tuning Spectral Clustering", points);
      expect(partition(end.labels)).toBe(
        partition(range(120).map((i) => (i < 51 ? 0 : i < 101 ? 1 : 2))),
      );
    }
  });
});

describe("SpecialK", () => {
  it("reproduces the worked example of the lesson", () => {
    const rows = (d: number) =>
        range(40).map((i) => Array(d).fill(i < 20 ? 0 : 1) as number[]),
      a = range(20),
      b = a.map((i) => i + 20);
    expect(zzTop(rows(40), a, b)).toBeCloseTo(
      Math.log(40) - (0.5 * 9.5 ** 2) / (0.5 + 9.5 / 3),
      10,
    );
    expect(zzTop(rows(40), a, b)).toBeCloseTo(-8.62, 2);
    expect(zzTop(rows(10), a, b)).toBe(0);
  });
  it("embedding rows rebuild the absolute graph matrix", () => {
    // |V||Λ||V|ᵀ has the diagonal Σ|λ|v², and bounds |W| elementwise.
    const w = knnGraph(rowsOf(preset("moons", 40)), 6),
      { rows } = embed(w, 40),
      { values, vectors } = eigenSymmetric(w);
    for (let i = 0; i < 40; i++)
      for (let j = 0; j < 40; j++) {
        const dot = rows[i].reduce((s, v, d) => s + v * rows[j][d], 0);
        expect(dot).toBeGreaterThanOrEqual(Math.abs(w[i][j]) - 1e-9);
        if (i === j)
          expect(dot).toBeCloseTo(
            values.reduce((s, l, e) => s + Math.abs(l) * vectors[e][i] ** 2, 0),
            9,
          );
      }
  });
  it("graphs are symmetric; the radius reaches enough neighbours for 99%", () => {
    const rows = rowsOf(preset("blobs", 100));
    for (const w of [knnGraph(rows, 10), radiusGraph(rows, 10)])
      w.forEach((row, i) =>
        row.forEach((v, j) => expect(v).toBeCloseTo(w[j][i], 12)),
      );
    const full = radiusGraph(rows, 10).filter(
      (row) => row.reduce((a, b) => a + b, 0) >= 10,
    ).length;
    expect(full).toBeGreaterThanOrEqual(99);
  });
  it("a random split of one sample is almost never accepted", () => {
    // The bound is a probability bound, so false alarms must be rarer than it says.
    let alarms = 0;
    for (let seed = 0; seed < 60; seed++) {
      const rng = random(seed),
        rows = range(60).map(() => range(40).map(() => rng()));
      if (
        zzTop(
          rows,
          range(30),
          range(30).map((i) => i + 30),
        ) < Math.log(0.05)
      )
        alarms++;
    }
    expect(alarms).toBeLessThanOrEqual(3);
  });
  it("finds three rings, two moons, and one cluster in structureless data", () => {
    const k = (id: string, count: number) =>
      new Set(finish("SpecialK", preset(id, count)).end.labels).size;
    expect(k("three-rings", 200)).toBe(3);
    expect(k("moons", 200)).toBe(2);
    expect(k("uniform", 200)).toBe(1);
  });
});
