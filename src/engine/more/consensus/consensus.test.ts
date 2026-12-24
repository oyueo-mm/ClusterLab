import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import {
  algorithmDefaults,
  type Algorithm,
  type Params,
  type Point,
} from "../../types";
import { random } from "../../math";
import { dataset, dataDefaults } from "../../../data/presets";
import { consensusDatasets } from "../../../data/more/consensus";
import { displayPoints, type NumericDataset } from "../../dataset";
import type { StepsAnalysis } from "../stepsTypes";
import { consensusIds } from "./ids";
import { agreement, hyperedges, matched, nmi } from "./common";
import { coassociation } from "./cspa";
import { associations, jaccard } from "./mcla";
import {
  capacityOf,
  graphNet,
  hyperNet,
  partition,
  type Net,
} from "./partition";
import { costOf, nrKMeans, startOf, type Moment } from "./nrkmeans";
import {
  embed,
  kmeans,
  quadratic,
  regularized,
  shared,
  similarityOf,
  topEigen,
} from "./coregularized";
import { eigenSymmetric } from "../centroid/common";
import fixture from "./fixtures/consensus.json";

const solve = (
  id: Algorithm,
  points: Point[],
  params: Partial<Params> = {},
  input?: NumericDataset,
) => {
  const trace = run(id, points, { ...algorithmDefaults(id), ...params }, input);
  return { trace, end: stateAt(trace, trace.steps.length) };
};
const make = (id: string, count = 120, seed = 42) => {
  const input = consensusDatasets
    .find((d) => d.id === id)!
    .generate(seed, count, 4) as NumericDataset;
  return { input, points: displayPoints(input) };
};
const same = (a: number[], b: number[]) =>
  expect(
    a.every((x, i) => a.every((y, j) => (x === y) === (b[i] === b[j]))),
  ).toBe(true);
const sizes = (part: number[]) =>
  [...new Set(part)].map((p) => part.filter((q) => q === p).length);
const noDiagonal = (s: Float64Array[]) =>
  s.map((row, i) => row.map((v, j) => (i === j ? 0 : v)));
const netOf = (bases: number[][]) =>
  hyperNet(
    hyperedges(bases).map((e) => e.ids),
    bases[0].map(() => 1),
  );
const metaOf = (bases: number[][]) => {
  const c = hyperedges(bases);
  return graphNet(
    c.map((a, i) =>
      Float64Array.from(c, (b, j) => (i === j ? 0 : jaccard(a.ids, b.ids))),
    ),
  );
};
/** The three base clusterings used in all three lessons. */
const worked = [
  [0, 0, 1, 1],
  [0, 0, 0, 1],
  [0, 0, 1, 1],
];
/** Smallest cut over every assignment that respects the capacity. */
function brute(net: Net, k: number, capacity: number) {
  const n = net.weights.length;
  let best = Infinity;
  for (let code = 0; code < k ** n; code++) {
    const part = Array.from(
      { length: n },
      (_, i) => Math.floor(code / k ** i) % k,
    );
    if (part[0] === 0 && Math.max(...sizes(part)) <= capacity)
      best = Math.min(best, net.cut(part));
  }
  return best;
}

describe("partitioner", () => {
  const instance = (seed: number, n: number, runs: number, k: number) => {
    const rng = random(seed);
    return Array.from({ length: runs }, () =>
      Array.from({ length: n }, (_, i) =>
        rng() < 0.7 ? i % k : Math.floor(rng() * k),
      ),
    );
  };
  it("reaches the brute-force optimum on tiny graphs and hypergraphs", () => {
    for (const k of [2, 3])
      for (let seed = 0; seed < 12; seed++) {
        const bases = instance(seed, 9, 4, k),
          capacity = capacityOf(9, k, 0.05);
        for (const net of [
          graphNet(noDiagonal(coassociation(bases))),
          netOf(bases),
        ]) {
          const found = partition(net, k, 0.05, seed);
          expect(Math.max(...sizes(found.part))).toBeLessThanOrEqual(capacity);
          expect(found.cut).toBeCloseTo(net.cut(found.part), 9);
          expect(found.cut).toBeCloseTo(brute(net, k, capacity), 9);
        }
      }
  });
  it("keeps the cut when vertices are merged", () => {
    const bases = instance(5, 20, 5, 3),
      map = Int32Array.from({ length: 20 }, (_, i) => Math.floor(i / 2)),
      coarse = Array.from({ length: 10 }, (_, i) => i % 3),
      fine = [...map].map((c) => coarse[c]);
    for (const net of [graphNet(coassociation(bases)), netOf(bases)])
      expect(net.contract(map, 10).cut(coarse)).toBeCloseTo(net.cut(fine), 9);
  });
  it("predicts the change of the cut before every move", () => {
    const bases = instance(8, 12, 5, 3),
      rng = random(3);
    for (const net of [graphNet(coassociation(bases)), netOf(bases)]) {
      const part = Int32Array.from({ length: 12 }, (_, i) => i % 3),
        tracker = net.track(part, 3);
      for (let step = 0; step < 60; step++) {
        const v = Math.floor(rng() * 12),
          to = Math.floor(rng() * 3);
        if (to === part[v]) continue;
        const before = net.cut(part),
          gain = tracker.gain(v, to);
        tracker.move(v, to);
        expect(before - net.cut(part)).toBeCloseTo(gain, 9);
      }
    }
  });
  it("replays into exactly the returned partition", () => {
    const net = graphNet(coassociation(instance(2, 90, 6, 4))),
      found = partition(net, 4, 0.05, 1),
      part = Array(90).fill(-1);
    for (const s of found.stages)
      for (const c of s.changes) for (const i of c.ids) part[i] = c.to;
    expect(part).toEqual(found.part);
    expect(found.stages.some((s) => s.kind === "coarsen")).toBe(true);
  });
});

describe("cuts compared with METIS and KaHyPar", () => {
  fixture.ensembles.forEach(({ bases, k, cspa, hgpa, mcla }, at) => {
    const n = bases[0].length;
    const room = (largest: number, vertices: number) =>
      Math.max(0.05, (largest * k) / vertices - 1);
    it(`ensemble ${at + 1}: no larger than the libraries' cuts`, () => {
      const graph = graphNet(noDiagonal(coassociation(bases)));
      expect(
        partition(graph, k, room(cspa.largest, n), 1).cut,
      ).toBeLessThanOrEqual(cspa.cut + 1e-6);
      expect(
        partition(netOf(bases), k, room(hgpa.largest, n), 1).cut,
      ).toBeLessThanOrEqual(hgpa.cut);
      const meta = metaOf(bases);
      expect(
        partition(meta, k, room(mcla.largest, meta.weights.length), 1).cut,
      ).toBeLessThanOrEqual(mcla.cut + 1e-6);
    });
  });
});

describe("consensus functions", () => {
  it("CSPA: worked example", () => {
    const s = coassociation(worked);
    expect([s[0][1], s[2][3], s[0][2], s[1][2], s[0][3]]).toEqual([
      3, 2, 1, 1, 0,
    ]);
    const net = graphNet(noDiagonal(s));
    expect(net.cut([0, 0, 1, 1]) / 3).toBeCloseTo(2 / 3);
    expect(net.cut([0, 1, 0, 1]) / 3).toBeCloseTo(2);
    expect(net.cut([0, 1, 1, 0]) / 3).toBeCloseTo(2);
    same(partition(net, 2, 0.05, 1).part, [0, 0, 1, 1]);
  });
  it("HGPA: worked example", () => {
    const net = netOf(worked);
    expect(hyperedges(worked)).toHaveLength(6);
    expect(net.cut([0, 0, 1, 1])).toBe(1);
    expect(net.cut([0, 1, 0, 1])).toBe(5);
    same(partition(net, 2, 0.05, 1).part, [0, 0, 1, 1]);
  });
  it("MCLA: worked example", () => {
    const c = hyperedges(worked).map((e) => e.ids);
    expect(jaccard([0, 1], [0, 1, 2])).toBeCloseTo(2 / 3);
    expect(jaccard([2, 3], [3])).toBeCloseTo(1 / 2);
    expect(jaccard([2, 3], [0, 1, 2])).toBeCloseTo(1 / 4);
    const found = partition(metaOf(worked), 2, 0.05, 1);
    expect(found.cut).toBeCloseTo(0.5);
    const share = associations(c, found.part, 2, 4),
      first = found.part[0];
    expect(share[2][first]).toBeCloseTo(1 / 3);
    expect(share[2][1 - first]).toBeCloseTo(2 / 3);
  });
  it("MCLA: same rows per cluster as ClusterEnsembles with METIS", () => {
    // Tied optima may differ, so only ensembles with an equal cut are compared.
    let compared = 0;
    for (const { bases, k, mcla } of fixture.ensembles) {
      const net = metaOf(bases),
        slack = Math.max(0.05, (mcla.largest * k) / net.weights.length - 1),
        found = partition(net, k, slack, 1);
      if (Math.abs(found.cut - mcla.cut) > 1e-6) continue;
      const labels = associations(
        hyperedges(bases).map((e) => e.ids),
        found.part,
        k,
        bases[0].length,
      ).map((row) => row.indexOf(Math.max(...row)));
      expect(nmi(labels, mcla.labels)).toBeCloseTo(1, 9);
      compared++;
    }
    expect(compared).toBeGreaterThanOrEqual(2);
  });
  it("measures NMI by hand and ignores label names", () => {
    expect(nmi([0, 0, 1, 1], [5, 5, 2, 2])).toBeCloseTo(1);
    expect(nmi([0, 0, 1, 1], [0, 1, 0, 1])).toBeCloseTo(0);
    // Sizes 2+2 and 3+1; the joint counts are 2, 1 and 1.
    const ha = Math.log(2),
      hb = -0.75 * Math.log(0.75) - 0.25 * Math.log(0.25),
      joint = 1.5 * Math.log(2);
    expect(nmi([0, 0, 1, 1], [0, 0, 0, 1])).toBeCloseTo(
      (ha + hb - joint) / Math.sqrt(ha * hb),
    );
  });
  it("recolours without changing groups", () => {
    const next = [2, 2, 0, 0, 1],
      out = matched(next, [0, 0, 1, 1, 1]);
    same(out, next);
    expect(out).toEqual([0, 0, 1, 1, 2]);
  });
  it("recovers both moons although every base clustering breaks them", () => {
    const points = dataset("moons", { ...dataDefaults, count: 120 }),
      truth = points.map((_, i) => i % 2);
    for (const id of ["CSPA", "HGPA"] as const) {
      const { trace, end } = solve(id, points, { k: 2, maxClusters: 10 });
      same(end.labels, truth);
      const shown = trace.steps
        .map((s, i) => ({ s, i }))
        .filter(({ s }) => s.kind === "assign");
      expect(shown).toHaveLength(12);
      for (const { i } of shown)
        expect(nmi(stateAt(trace, i + 1).labels, truth)).toBeLessThan(0.7);
    }
  });
  it("MCLA keeps unequal groups where the balanced CSPA cannot", () => {
    const points = dataset("unequal", { ...dataDefaults, count: 120 });
    const at = [0, 1, 2].map((g) => (g * 2 * Math.PI) / 3 - 0.4),
      truth = points.map((p) => {
        const d = at.map((a) =>
          Math.hypot(
            p.x - 0.5 - 0.25 * Math.cos(a),
            p.y - 0.5 - 0.25 * Math.sin(a),
          ),
        );
        return d.indexOf(Math.min(...d));
      }),
      o = { k: 3, maxClusters: 3 };
    expect(nmi(solve("MCLA", points, o).end.labels, truth)).toBeGreaterThan(
      0.9,
    );
    expect(nmi(solve("CSPA", points, o).end.labels, truth)).toBeLessThan(0.7);
  });
  it("agrees with every base clustering when they are all equal", () => {
    expect(agreement([worked[0], worked[0]], [1, 1, 0, 0]).mean).toBeCloseTo(1);
  });
});

describe("NR-Kmeans", () => {
  it("splits the axes of the worked example", () => {
    const rows = [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ];
    const seen: Moment[] = [];
    const out = nrKMeans(
      rows,
      {
        // Tilted a little so that the first assignment is not a tie.
        rotation: [
          [Math.cos(0.3), -Math.sin(0.3)],
          [Math.sin(0.3), Math.cos(0.3)],
        ],
        axes: [[0], [1]],
        centers: [
          [
            [1, 0],
            [-1, 0],
          ],
          [
            [0, 1],
            [0, -1],
          ],
        ],
      },
      20,
      (m) => seen.push(m),
    );
    same(out.groupings[0].labels, [0, 0, 1, 1]);
    same(out.groupings[1].labels, [0, 1, 0, 1]);
    expect(out.groupings[0].scatter).toEqual([
      [0, 0],
      [0, 4],
    ]);
    expect(out.groupings[1].scatter).toEqual([
      [4, 0],
      [0, 0],
    ]);
    const turn = seen.find((m) => m.phase === "rotate")!;
    expect(turn.eigenvalues![0]).toBeCloseTo(-4);
    expect(turn.eigenvalues![1]).toBeCloseTo(4);
    expect(out.cost).toBeCloseTo(0);
    const swapped = [
      { ...out.groupings[0], axes: out.groupings[1].axes },
      { ...out.groupings[1], axes: out.groupings[0].axes },
    ];
    expect(costOf(out.rotation, swapped)).toBeCloseTo(8);
  });
  fixture.nrkmeans.forEach((f, at) =>
    it(`case ${at + 1}: labels, dimensions and cost of ClustPy`, () => {
      const out = nrKMeans(f.rows, f, 300);
      out.groupings.forEach((g, i) => expect(g.labels).toEqual(f.labels[i]));
      expect(out.groupings.map((g) => g.axes.length)).toEqual(f.dims);
      expect(out.cost).toBeCloseTo(f.cost, 6);
      expect(out.rounds).toBe(f.iterations);
    }),
  );
  it("never increases the cost and keeps the rotation orthogonal", () => {
    const { input } = make("consensus-turned-groupings");
    for (let seed = 0; seed < 5; seed++) {
      let last = Infinity;
      nrKMeans(
        input.values,
        startOf(input.values, [3, 4, 1], seed),
        50,
        (m) => {
          // The scatter of a grouping is meaningful once it has been assigned.
          if (m.round === 1 && m.phase === "assign") return;
          expect(m.cost).toBeLessThanOrEqual(last + 1e-8);
          last = m.cost;
          const v = m.rotation;
          v.forEach((_, a) =>
            v.forEach((_, b) =>
              expect(v.reduce((s, row) => s + row[a] * row[b], 0)).toBeCloseTo(
                +(a === b),
                9,
              ),
            ),
          );
        },
      );
    }
  });
  it("finds both hidden groupings, also after the axes are mixed", () => {
    for (const id of ["consensus-two-groupings", "consensus-turned-groupings"])
      for (const seed of [42, 43]) {
        const { input, points } = make(id, 120, seed),
          { trace, end } = solve("NR-Kmeans", points, {}, input);
        same(
          end.labels,
          points.map((_, i) => i % 3),
        );
        const before = stateAt(trace, trace.steps.length - 1);
        same(
          before.labels,
          points.map((_, i) => Math.floor(i / 3) % 4),
        );
      }
  });
});

describe("Co-regularized spectral clustering", () => {
  it("raises the agreement as in the worked example", () => {
    const l = [
        [0.6, 0],
        [0, 0.5],
      ],
      partner = [[Math.SQRT1_2, Math.SQRT1_2]],
      alone = topEigen(l, 1).vectors;
    expect(shared(alone, partner)).toBeCloseTo(0.5);
    const { values, vectors } = topEigen(regularized(l, partner, 1), 1);
    expect(values[0]).toBeCloseTo(1.05 + Math.sqrt(0.05 ** 2 + 0.25), 9);
    expect(vectors[0].map(Math.abs)[0]).toBeCloseTo(0.741, 3);
    expect(vectors[0].map(Math.abs)[1]).toBeCloseTo(0.671, 3);
    expect(shared(vectors, partner)).toBeCloseTo(0.9975, 4);
  });
  it("finds the same leading pairs by the large-matrix method", () => {
    const { input } = make("consensus-quarters", 240),
      l = similarityOf(
        input.values.map((r) => r.slice(0, 2)),
        0.5,
      ).normalized,
      quick = topEigen(l, 5),
      { values, vectors } = eigenSymmetric(l);
    quick.values.forEach((v, i) => expect(v).toBeCloseTo(values[239 - i], 9));
    expect(shared(quick.vectors, vectors.slice(-5))).toBeCloseTo(5, 7);
  });
  it("matches mvlearn: objective, embedding and labels", () => {
    const { rows, k, sigma, runs } = fixture.coreg,
      views = [rows.map((r) => r.slice(0, 2)), rows.map((r) => r.slice(2))],
      l = views.map((v, i) => {
        const own = similarityOf(v, 1).sigma;
        return similarityOf(v, sigma[i] / own).normalized;
      });
    for (const expected of runs) {
      const lambda = expected.lambda;
      let u = l.map((m) => topEigen(m, k).vectors);
      const value: number[] = [0, 0];
      for (let round = 0; round < expected.updates; round++)
        for (const v of [1, 0]) {
          const top = topEigen(regularized(l[v], u[1 - v], lambda), k);
          u = u.with(v, top.vectors);
          value[v] = top.values.reduce((a, b) => a + b, 0);
        }
      expected.objective.forEach((x, v) => expect(value[v]).toBeCloseTo(x, 6));
      const space = embed(u[0], u[1]);
      expected.gram.forEach((row, i) =>
        row.forEach((x, j) =>
          expect(
            space[i].reduce((s, a, c) => s + a * space[j][c], 0),
          ).toBeCloseTo(x, 5),
        ),
      );
      same(kmeans(space, k, 1).labels, expected.labels);
    }
  });
  it("never lowers the joint objective", () => {
    const { input } = make("consensus-two-groupings", 60),
      l = [0, 2].map(
        (from) =>
          similarityOf(
            input.values.map((r) => r.slice(from, from + 2)),
            1,
          ).normalized,
      );
    let u = l.map((m) => topEigen(m, 3).vectors),
      last = -Infinity;
    for (let round = 0; round < 8; round++)
      for (const v of [1, 0]) {
        u = u.with(v, topEigen(regularized(l[v], u[1 - v], 0.5), 3).vectors);
        const now =
          quadratic(l[0], u[0]) +
          quadratic(l[1], u[1]) +
          0.5 * shared(u[0], u[1]);
        expect(now).toBeGreaterThanOrEqual(last - 1e-9);
        last = now;
      }
  });
  it("needs both views, and needs them coupled", () => {
    for (const [count, seed] of [
      [120, 42],
      [120, 43],
      [48, 42],
    ]) {
      const { input, points } = make("consensus-quarters", count, seed),
        truth = points.map((_, i) => i % 4),
        id = "Co-Regularized Spectral Clustering",
        { trace, end } = solve(id, points, {}, input);
      same(end.labels, truth);
      trace.steps.forEach((s, i) => {
        if (s.kind === "eigen")
          expect(nmi(stateAt(trace, i + 1).labels, truth)).toBeLessThan(0.75);
      });
      const apart = solve(id, points, { lambda: 0 }, input).end.labels;
      expect(nmi(apart, truth)).toBeLessThan(0.8);
    }
  });
});

describe("robustness", () => {
  for (const id of consensusIds)
    it(`${id}: tiny, repeated and oversized K`, () => {
      const pair = [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
        equal = Array.from({ length: 7 }, () => ({ x: 0.4, y: 0.4 })),
        few = [...pair, { x: 0.2, y: 0.7 }];
      for (const points of [pair, equal, few])
        for (const k of [1, 2, 9]) {
          const { trace, end } = solve(id, points, { k });
          expect(trace.steps.length).toBeGreaterThanOrEqual(4);
          const used = [...new Set(end.labels)].sort((a, b) => a - b);
          expect(used).toEqual(used.map((_, i) => i));
          expect((end.analysis as StepsAnalysis).facts !== undefined).toBe(
            true,
          );
        }
    });
  it("asks for two features where two spaces or views are needed", () => {
    const input: NumericDataset = { kind: "numeric", values: [[1], [2], [3]] };
    for (const id of [
      "NR-Kmeans",
      "Co-Regularized Spectral Clustering",
    ] as const)
      expect(() => solve(id, displayPoints(input), {}, input)).toThrow(
        /특성이 2개/,
      );
  });
});
