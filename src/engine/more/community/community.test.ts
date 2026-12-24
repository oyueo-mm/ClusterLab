import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type Params } from "../../types";
import { random } from "../../math";
import { displayPoints, type GraphDataset } from "../../dataset";
import { validateDataset } from "../../datasetValidation";
import { graphFromEdges, modularity } from "../../algorithms/communityCommon";
import { cut } from "../hierarchy/common";
import { generateRecommended } from "../../../data/recommendations";
import { communityDatasets } from "../../../data/more/community";
import { communityIds } from "./ids";
import { communitySpecs } from "./specs";
import { heaviest, maximalGroups } from "./common";
import { structuralSimilarity } from "./scan";
import { memoryGroups, remembered } from "./slpa";
import { foldIn, localGroups } from "./demon";
import { energy, pull } from "./spinglass";
import { leadingEigenvector, modularityOperator } from "./eigenvector";
import { chainMerges } from "./paris";
import { connectedParts, propagate } from "./copra";
import { fitness, naturalCommunity } from "./lfm";
import { density, kCore, vertexWeight } from "./mcode";
import { linkDensity, linkLevels, linkPairs } from "./linkcommunities";
import fixture from "./fixtures/community.json";

type Id = (typeof communityIds)[number];
type Link = number[];
const network = (n: number, links: Link[]): GraphDataset => ({
  kind: "graph",
  directed: false,
  nodes: Array.from({ length: n }, (_, i) => ({ id: `v${i}` })),
  edges: links.map(([a, b, weight = 1]) => ({
    source: `v${a}`,
    target: `v${b}`,
    weight,
  })),
});
const sparse = (n: number, links: Link[]) =>
  graphFromEdges(
    n,
    links.map(([a, b, weight = 1]) => ({ a, b, weight })),
  );
function solve(id: Id, data: GraphDataset, o: Partial<Params> = {}) {
  const trace = run(id, [], { ...algorithmDefaults(id), ...o }, data);
  return {
    trace,
    end: stateAt(trace, trace.steps.length),
    result: trace.steps.at(-1)!.result!,
  };
}
const primary = (id: Id) =>
  generateRecommended(communitySpecs[id].recommend.primary, {
    count: 48,
  }) as GraphDataset;
const pairs = (labels: number[]) =>
  labels.flatMap((a, i) => labels.slice(i + 1).map((b) => a >= 0 && a === b));
const same = (a: number[], b: number[]) => expect(pairs(a)).toEqual(pairs(b));
/** Members of every group of an overlapping result, from the recorded shares. */
const groupsOf = (responsibilities: number[][]) => {
  const k = Math.max(0, ...responsibilities.map((row) => row.length));
  return Array.from({ length: k }, (_, c) =>
    responsibilities.flatMap((row, i) => (row[c] > 0 ? [i] : [])),
  );
};
const sorted = (groups: number[][]) =>
  groups.map((g) => [...g].sort((a, b) => a - b).join()).sort();
const near = (n: number, links: Link[]) => {
  const sets = Array.from({ length: n }, () => new Set<number>());
  links.forEach(([a, b]) => {
    sets[a].add(b);
    sets[b].add(a);
  });
  return sets;
};
/** Two triangles joined by one edge. */
const barbell: Link[] = [
  [0, 1],
  [0, 2],
  [1, 2],
  [2, 3],
  [3, 4],
  [3, 5],
  [4, 5],
];
/** Two triangles that share node 2. */
const bowtie: Link[] = [
  [0, 1],
  [0, 2],
  [1, 2],
  [2, 3],
  [2, 4],
  [3, 4],
];
/** Four nodes all linked to one another, and one more hanging from the last. */
const pendant: Link[] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
  [3, 4],
];
function randomLinks(n: number, p: number, seed: number): Link[] {
  const rng = random(seed),
    links: Link[] = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      if (rng() < p) links.push([i, j, 0.5 + 2 * rng()]);
  return links;
}
/** Highest modularity over every set partition. */
function bestModularity(n: number, links: Link[], gamma = 1) {
  const g = sparse(n, links),
    labels = Array(n).fill(0) as number[];
  let best = -Infinity;
  const place = (i: number, used: number) => {
    if (i === n) {
      best = Math.max(best, modularity(g, labels, gamma));
      return;
    }
    for (let c = 0; c <= used; c++) {
      labels[i] = c;
      place(i + 1, Math.max(used, c + 1));
    }
  };
  place(0, 0);
  return best;
}

describe("shared helpers", () => {
  it("keeps only maximal groups and the first of equal ones", () => {
    expect(
      maximalGroups([
        [1, 2],
        [3, 4],
        [2, 1, 5],
        [4, 3],
      ]),
    ).toEqual([
      [3, 4],
      [2, 1, 5],
    ]);
  });
  it("draws uniformly among ties", () => {
    const rng = random(1),
      count = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 2000; i++)
      count[
        heaviest<"a" | "b" | "c">(
          [
            ["a", 2],
            ["b", 1],
            ["c", 2],
          ],
          rng,
        )
      ]++;
    expect(count.b).toBe(0);
    expect(Math.abs(count.a - 1000)).toBeLessThan(120);
  });
});

describe("SCAN", () => {
  const id = "SCAN (Structural Clustering)";
  it("reproduces the worked example", () => {
    const closed = near(5, pendant).map((s, i) => new Set([...s, i]));
    expect(structuralSimilarity(closed, 0, 1)).toBe(1);
    expect(structuralSimilarity(closed, 0, 3)).toBeCloseTo(4 / Math.sqrt(20));
    expect(structuralSimilarity(closed, 3, 4)).toBeCloseTo(2 / Math.sqrt(10));
    const { end } = solve(id, network(5, pendant), { epsilon: 0.7, minPts: 3 });
    expect(end.labels).toEqual([0, 0, 0, 0, -1]);
    expect(end.roles[4]).toBe("outlier");
  });
  it("equals DBSCAN on 1 − similarity, run by scikit-learn", () => {
    for (const ref of fixture.scan) {
      const links =
          ref.graph === "karate" ? fixture.karate : fixture["community-roles"],
        { end } = solve(id, network(ref.labels.length, links), {
          epsilon: ref.epsilon,
          minPts: ref.mu,
        }),
        core = end.roles.flatMap((v, i) => (v === "core" ? [i] : []));
      expect(core).toEqual(ref.core);
      same(
        core.map((i) => end.labels[i]),
        core.map((i) => ref.labels[i]),
      );
      // Border nodes may differ only in which cluster they join.
      expect(end.labels.map((l) => l < 0)).toEqual(
        ref.labels.map((l) => l < 0),
      );
    }
  });
  it("calls a leftover node a hub exactly when it touches two clusters", () => {
    const data = primary(id),
      { end, result } = solve(id, data);
    expect(result).toEqual({ clusters: 3, hubs: 3, outliers: 6 });
    const sets = near(48, fixture["community-roles"]);
    end.labels.forEach((l, i) => {
      if (l >= 0) return;
      const touched = new Set([...sets[i]].map((j) => end.labels[j]));
      touched.delete(-1);
      expect(end.roles[i]).toBe(touched.size > 1 ? "hub" : "outlier");
    });
  });
});

describe("SLPA", () => {
  it("reproduces the worked example of the threshold", () => {
    const memory = new Map([
      [1, 6],
      [2, 3],
      [3, 1],
    ]);
    expect(remembered(memory, 0.2)).toEqual([1, 2]);
    expect(remembered(memory, 0.35)).toEqual([1]);
    expect(remembered(memory, 0.05)).toEqual([1, 2, 3]);
  });
  it("drops nested communities", () => {
    const m = (...labels: number[]) => new Map(labels.map((l) => [l, 1]));
    expect(memoryGroups([m(1, 2), m(1, 2), m(1), m(3)], 0.1)).toEqual([
      [1, [0, 1, 2]],
    ]);
  });
  it("finds two cliques and their shared node for most seeds", () => {
    const links: Link[] = [];
    for (const own of [
      [0, 1, 2, 3, 4, 5],
      [5, 6, 7, 8, 9, 10],
    ])
      own.forEach((a, x) =>
        own.slice(x + 1).forEach((b) => links.push([a, b])),
      );
    // cdlib's version finds both sides in about half of the runs; it settles ties by order.
    let both = 0;
    for (let seed = 0; seed < 100; seed++) {
      const { end } = solve("SLPA", network(11, links), { seed });
      expect(end.labels[0]).toBe(end.labels[4]);
      expect(end.labels[6]).toBe(end.labels[10]);
      both += +(end.responsibilities[5].filter((v) => v > 0).length === 2);
    }
    expect(both).toBeGreaterThan(50);
  });
  it("a round adds one memory to every linked node", () => {
    const { trace, end } = solve("SLPA", network(6, barbell), {
      iterations: 7,
      threshold: 0,
    });
    expect(trace.steps.filter((s) => s.kind === "visit")).toHaveLength(7);
    end.responsibilities.forEach((row) =>
      expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1),
    );
  });
});

describe("DEMON", () => {
  it("reproduces the worked example", () => {
    const sets = near(5, bowtie);
    expect(sorted(localGroups(2, sets, 10, random(1)))).toEqual([
      "0,1,2",
      "2,3,4",
    ]);
    for (let seed = 0; seed < 10; seed++) {
      const { end } = solve("DEMON", network(5, bowtie), {
        epsilon: 0.5,
        minSize: 3,
        seed,
      });
      expect(sorted(groupsOf(end.responsibilities))).toEqual([
        "0,1,2",
        "2,3,4",
      ]);
      expect(end.responsibilities[2]).toEqual([0.5, 0.5]);
    }
  });
  it("merges only from ε of the smaller group", () => {
    const all = [[0, 1, 2, 3]];
    expect(foldIn(all, [3, 4, 5], 0.34).joined).toBe(false);
    expect(foldIn(all, [2, 3, 6], 0.66)).toEqual({
      at: 0,
      joined: true,
      added: 1,
    });
    expect(sorted(all)).toEqual(["0,1,2,3,6", "3,4,5"]);
  });
  it("matches the authors' code where their answer does not depend on the seed", () => {
    const { edges, communities } = fixture.demon;
    for (let seed = 0; seed < 10; seed++)
      expect(
        sorted(
          groupsOf(
            solve("DEMON", network(20, edges), {
              epsilon: 0.5,
              minSize: 4,
              seed,
            }).end.responsibilities,
          ),
        ),
      ).toEqual(sorted(communities));
  });
});

describe("Spinglass", () => {
  it("reproduces the worked example, and H = −mQ − γΣk²/4m", () => {
    const g = sparse(6, barbell);
    expect(energy(g, [0, 0, 0, 1, 1, 1], 1)).toBeCloseTo(-3.714, 3);
    expect(energy(g, [0, 0, 0, 0, 0, 0], 1)).toBeCloseTo(-1.214, 3);
    const rng = random(3),
      w = sparse(9, randomLinks(9, 0.5, 3)),
      squares = w.degrees.reduce((s, k) => s + k * k, 0);
    for (let t = 0; t < 20; t++) {
      const spins = w.degrees.map(() => Math.floor(rng() * 4));
      expect(energy(w, spins, 1.3)).toBeCloseTo(
        (-w.total / 2) * modularity(w, spins, 1.3) -
          (1.3 * squares) / (2 * w.total),
        10,
      );
    }
  });
  it("local energy differences equal full recomputation", () => {
    const w = sparse(9, randomLinks(9, 0.5, 5)),
      spins = [0, 1, 2, 0, 1, 2, 0, 1, 2],
      mass = [0, 1, 2].map((s) =>
        spins.reduce((m, v, i) => m + (v === s ? w.degrees[i] : 0), 0),
      ),
      gain = pull(w, spins, mass, 0.8, 4),
      before = energy(w, spins, 0.8);
    for (const s of [0, 2]) {
      const next = spins.map((v, i) => (i === 4 ? s : v));
      expect(energy(w, next, 0.8) - before).toBeCloseTo(gain[1] - gain[s], 10);
    }
  });
  it("reaches the exhaustive optimum on small random graphs", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const links = randomLinks(8, 0.45, seed),
        g = sparse(8, links),
        best = bestModularity(8, links);
      const reached = Math.max(
        ...[1, 2, 3].map(
          (s) =>
            solve("Spinglass", network(8, links), { seed: s }).result
              .modularity as number,
        ),
      );
      expect(reached).toBeLessThanOrEqual(best + 1e-12);
      expect(reached).toBeCloseTo(best, 10);
      expect(g.total).toBeGreaterThan(0);
    }
  });
  it("reaches the exact optimum igraph proves for the karate club", () => {
    const best = Math.max(
      ...[1, 2, 3, 4, 5].map(
        (seed) =>
          solve("Spinglass", network(34, fixture.karate), { seed }).result
            .modularity as number,
      ),
    );
    expect(best).toBeCloseTo(fixture.optimum.karate, 9);
  });
  it("merges triangles at γ = 1 and separates them at a higher resolution", () => {
    const data = generateRecommended("community-triangles", {
      count: 48,
    }) as GraphDataset;
    expect(solve("Spinglass", data).result.clusters).toBeLessThan(12);
    expect(
      solve("Spinglass", data, { resolution: 3, maxClusters: 20 }).result
        .clusters,
    ).toBe(16);
  });
});

describe("Leading Eigenvector", () => {
  it("reproduces the worked example", () => {
    const { end, result } = solve("Leading Eigenvector", network(6, barbell), {
      selection: "plain",
    });
    same(end.labels, [0, 0, 0, 1, 1, 1]);
    expect(result.modularity).toBeCloseTo(10 / 28, 10);
  });
  it("finds the largest eigenvalue of an explicitly built B(g)", () => {
    const links = randomLinks(14, 0.4, 8),
      g = sparse(14, links),
      group = [0, 2, 3, 5, 6, 8, 9, 11, 13],
      apply = modularityOperator(g, group, 1);
    const b = group.map((i) =>
      group.map(
        (j) =>
          (g.adjacency[i].get(j) ?? 0) -
          (g.degrees[i] * g.degrees[j]) / g.total,
      ),
    );
    b.forEach((row, i) => (row[i] -= row.reduce((s, v) => s + v, 0)));
    const { value, vector } = leadingEigenvector(apply, 9, random(1));
    b.forEach((row, i) =>
      expect(row.reduce((s, v, j) => s + v * vector[j], 0)).toBeCloseTo(
        value * vector[i],
        7,
      ),
    );
    // No random direction beats it, and a shifted matrix has no larger value.
    const rng = random(9);
    for (let t = 0; t < 500; t++) {
      const x = group.map(() => rng() - 0.5),
        y = apply(x),
        size = x.reduce((s, v) => s + v * v, 0);
      expect(x.reduce((s, v, i) => s + v * y[i], 0) / size).toBeLessThanOrEqual(
        value + 1e-9,
      );
    }
  });
  it("splits by sign exactly like igraph", () => {
    for (const [name, n, links] of [
      ["karate", 34, fixture.karate],
      ["weighted", 36, fixture.weighted],
    ] as const) {
      const { end, result } = solve("Leading Eigenvector", network(n, links), {
        selection: "plain",
      });
      same(end.labels, fixture.leading[name].labels);
      expect(result.modularity).toBeCloseTo(
        fixture.leading[name].modularity,
        9,
      );
    }
  });
  it("fine-tuning raises modularity but never beats the exact optimum", () => {
    for (const [name, n, links] of [
      ["karate", 34, fixture.karate],
      ["weighted", 36, fixture.weighted],
    ] as const) {
      const { end, result } = solve("Leading Eigenvector", network(n, links), {
        selection: "tuned",
      });
      for (let i = 1; i < end.metric.length; i++)
        expect(end.metric[i]).toBeGreaterThan(end.metric[i - 1]);
      expect(result.modularity).toBeGreaterThan(
        fixture.leading[name].modularity,
      );
      expect(result.modularity).toBeLessThanOrEqual(
        fixture.optimum[name] + 1e-9,
      );
    }
  });
});

describe("Paris", () => {
  const path: Link[] = [
    [0, 1, 3],
    [1, 2, 1],
    [2, 3, 3],
  ];
  const merges = (n: number, links: Link[]) =>
    [...chainMerges(sparse(n, links))]
      .filter((e) => e.kind === "merge")
      .map(({ a, b, distance }) => ({ a, b, height: distance }))
      .sort((x, y) => x.height - y.height);
  it("reproduces the worked example", () => {
    const heights = merges(4, path).map((m) => m.height);
    expect(heights[0]).toBeCloseTo(2 / 7);
    expect(heights[1]).toBeCloseTo(2 / 7);
    expect(heights[2]).toBeCloseTo(3.5);
    same(solve("Paris", network(4, path), { k: 2 }).end.labels, [0, 0, 1, 1]);
  });
  it("has the heights and cuts of scikit-network", () => {
    const found = merges(36, fixture.weighted);
    expect(found).toHaveLength(35);
    found.forEach((m, i) =>
      expect(m.height).toBeCloseTo(fixture.paris.heights[i], 6),
    );
    for (const [k, labels] of Object.entries(fixture.paris.cuts)) {
      same(
        solve("Paris", network(36, fixture.weighted), { k: +k }).end.labels,
        labels,
      );
      expect(cut(36, found, +k)).toHaveLength(+k);
    }
  });
  it("two clusters are worth merging for modularity exactly below 1/γ", () => {
    const links = randomLinks(10, 0.5, 4),
      g = sparse(10, links),
      [first] = merges(10, links),
      apart = g.degrees.map((_, i) => i),
      joined = apart.map((v) => (v === first.b ? first.a : v));
    for (const factor of [0.9, 1.1]) {
      const gamma = factor / first.height;
      expect(modularity(g, joined, gamma) > modularity(g, apart, gamma)).toBe(
        factor < 1,
      );
    }
  });
  it("never joins parts without a link, and the nested groups appear at 6 and 3", () => {
    const two: Link[] = [
      [0, 1],
      [1, 2],
      [3, 4],
    ];
    same(
      solve("Paris", network(6, two), { k: 1 }).end.labels,
      [0, 0, 0, 1, 1, 2],
    );
    const data = primary("Paris");
    same(
      solve("Paris", data, { k: 3 }).end.labels,
      Array.from({ length: 48 }, (_, i) => Math.floor(i / 16)),
    );
  });
});

describe("COPRA", () => {
  const all = (...labels: number[][]) =>
    labels.map((own) => ({
      pairs: new Map(own.map((l) => [l, 1 / own.length])),
      weight: 1,
    }));
  it("reproduces the worked example", () => {
    const { raw, next } = propagate(all([1], [1], [1, 2], [3]), 3, random(1));
    expect([...raw]).toEqual([
      [1, 0.625],
      [2, 0.125],
      [3, 0.25],
    ]);
    expect([...next]).toEqual([[1, 1]]);
    expect([...propagate(all([1], [2]), 2, random(1)).next]).toEqual([
      [1, 0.5],
      [2, 0.5],
    ]);
    // Nothing reaches 1/2: one of the largest survives alone.
    const alone = propagate(all([1], [2], [3]), 2, random(1)).next;
    expect([...alone.values()]).toEqual([1]);
  });
  it("splits groups that fell apart", () => {
    const sets = near(6, [
      [0, 1],
      [2, 3],
      [3, 4],
    ]).map((s) => [...s]);
    expect(connectedParts([0, 1, 2, 3, 4], sets)).toEqual([
      [0, 1],
      [2, 3, 4],
    ]);
  });
  it("follows the same iteration written with matrices in NumPy", () => {
    for (const [v, ref] of Object.entries(fixture.copra)) {
      const { trace, end } = solve("COPRA", network(36, fixture.weighted), {
        level: +v,
      });
      const last = trace.steps.filter((s) => s.kind === "visit").at(-1)!;
      expect(last.description).toMatch(new RegExp(`^${ref.rounds}번째`));
      const names = [...new Set(ref.belonging.flatMap((b) => Object.keys(b)))],
        sets = near(36, fixture.weighted).map((s) => [...s]),
        expected = maximalGroups(
          names.map((l) =>
            ref.belonging.flatMap((b, i) => (l in b ? [i] : [])),
          ),
        )
          .flatMap((g) => connectedParts(g, sets))
          // One node alone is not reported as a community here.
          .filter((g) => g.length > 1);
      expect(sorted(groupsOf(end.responsibilities))).toEqual(sorted(expected));
    }
  });
  it("finds every shared node of the recommended network", () => {
    const { end } = solve("COPRA", primary("COPRA"));
    expect(
      end.responsibilities.flatMap((row, i) =>
        row.filter((v) => v > 0).length > 1 ? [i] : [],
      ),
    ).toEqual([10, 11, 22, 23, 34, 35, 46, 47]);
  });
});

describe("LFM", () => {
  it("reproduces the worked example", () => {
    const seen: number[] = [],
      own = naturalCommunity(sparse(6, barbell), 0, 1, (c) =>
        seen.push(c.after),
      );
    expect(own).toEqual([0, 1, 2]);
    expect(seen[1]).toBeCloseTo(0.5);
    expect(seen[2]).toBeCloseTo(6 / 7);
    expect(fitness(8, 10, 1)).toBeLessThan(6 / 7);
  });
  it("grows the same community as cdlib from every node", () => {
    const g = sparse(36, fixture.weighted);
    for (const [alpha, all] of Object.entries(fixture.lfm))
      all.forEach((own, seed) =>
        expect(naturalCommunity(g, seed, +alpha)).toEqual(own),
      );
  });
  it("ends where no single node can be added or removed with gain", () => {
    for (let s = 1; s <= 5; s++) {
      const g = sparse(20, randomLinks(20, 0.25, s));
      const value = (own: Set<number>) => {
        let inner = 0,
          degree = 0;
        for (const i of own) {
          degree += g.degrees[i];
          g.adjacency[i].forEach((w, j) => (inner += own.has(j) ? w : 0));
        }
        return fitness(inner, degree, 1);
      };
      for (let seed = 0; seed < 20; seed++) {
        if (!g.degrees[seed]) continue;
        const own = new Set(naturalCommunity(g, seed, 1)),
          here = value(own);
        for (let i = 0; i < 20; i++) {
          const other = new Set(own);
          if (!other.delete(i)) other.add(i);
          if (other.size) expect(value(other)).toBeLessThanOrEqual(here + 1e-9);
        }
      }
    }
  });
  it("finds every shared node of the recommended network", () => {
    const { end } = solve("LFM", primary("LFM"));
    expect(
      end.responsibilities.flatMap((row, i) =>
        row.filter((v) => v > 0).length > 1 ? [i] : [],
      ),
    ).toEqual([10, 11, 22, 23, 34, 35, 46, 47]);
  });
});

describe("MCODE", () => {
  it("reproduces the worked example", () => {
    const sets = near(5, pendant);
    expect([0, 1, 2, 3, 4].map((i) => vertexWeight(i, sets).weight)).toEqual([
      3, 3, 3, 3, 1,
    ]);
    const { end, result } = solve("MCODE", network(5, pendant));
    expect(end.labels).toEqual([0, 0, 0, 0, -1]);
    expect(result).toEqual({ complexes: 1, outside: 1 });
    expect(4 * density([0, 1, 2, 3], sets)).toBe(4);
  });
  it("k-core and density agree with exhaustive search over subsets", () => {
    const links = randomLinks(9, 0.45, 6),
      sets = near(9, links);
    for (let k = 1; k <= 4; k++) {
      let largest: number[] = [];
      for (let mask = 1; mask < 512; mask++) {
        const own = [...Array(9).keys()].filter((i) => mask & (1 << i));
        if (
          own.length > largest.length &&
          own.every((i) => own.filter((j) => sets[i].has(j)).length >= k)
        )
          largest = own;
      }
      expect(kCore([...Array(9).keys()], sets, k)).toEqual(largest);
    }
  });
  it("has the scores and complexes computed with NetworkX", () => {
    for (const [name, ref] of Object.entries(fixture.mcode)) {
      const links =
          name === "karate" ? fixture.karate : fixture["community-complexes"],
        n = ref.weights.length,
        sets = near(n, links);
      ref.weights.forEach((w, i) =>
        expect(vertexWeight(i, sets).weight).toBeCloseTo(w, 10),
      );
      const { end } = solve("MCODE", network(n, links)),
        found = Array.from({ length: Math.max(...end.labels) + 1 }, (_, c) =>
          end.labels.flatMap((l, i) => (l === c ? [i] : [])),
        );
      expect(sorted(found)).toEqual(sorted(ref.complexes));
    }
  });
  it("fluff may put one node into two complexes", () => {
    const links: Link[] = [
      ...pendant,
      ...pendant.map(([a, b]) => [a + 5, b + 5]),
      [4, 9],
      [2, 4],
      [7, 9],
      [4, 8],
      [3, 9],
    ];
    const plain = solve("MCODE", network(10, links)),
      fluffy = solve("MCODE", network(10, links), {
        selection: "both",
        densityThreshold: 0.3,
      });
    const count = (labels: number[]) => labels.filter((l) => l >= 0).length;
    expect(count(fluffy.end.labels)).toBeGreaterThanOrEqual(
      count(plain.end.labels),
    );
    expect(
      fluffy.end.responsibilities.some(
        (row) => row.filter((v) => v > 0).length > 1,
      ),
    ).toBe(true);
  });
});

describe("Link Communities", () => {
  it("reproduces the worked example", () => {
    const edges = bowtie.map(([a, b]) => ({ a, b })),
      by = linkPairs(5, edges).map((p) => p.similarity);
    expect(by.slice(0, 2)).toEqual([1, 1]);
    expect(by.filter((s) => Math.abs(s - 0.6) < 1e-12)).toHaveLength(4);
    expect(by.filter((s) => Math.abs(s - 0.2) < 1e-12)).toHaveLength(4);
    expect(linkDensity(3, 3)).toBe(1.5);
    const { levels, best } = linkLevels(5, edges);
    expect(levels[best].density).toBeCloseTo(1);
    const { end } = solve("Link Communities", network(5, bowtie));
    expect(sorted(groupsOf(end.responsibilities))).toEqual(["0,1,2", "2,3,4"]);
    expect(end.responsibilities[2]).toEqual([0.5, 0.5]);
  });
  it("cuts where the authors' own program does", () => {
    for (const [name, ref] of Object.entries(fixture.link)) {
      const links =
          name === "karate" ? fixture.karate : fixture["community-cliques"],
        edges = links.map(([a, b]) => ({
          a: Math.min(a, b),
          b: Math.max(a, b),
        })),
        { levels, best } = linkLevels(name === "karate" ? 34 : 48, edges);
      expect(levels[best].density).toBeCloseTo(ref.density, 10);
      // Their program reports the similarity that would have been joined next.
      expect(levels[best + 1].similarity).toBeCloseTo(ref.similarity, 10);
      const groups = new Map<number, string[]>();
      levels[best].community().forEach((c, e) => {
        const own = groups.get(c) ?? [];
        own.push(`${edges[e].a}-${edges[e].b}`);
        groups.set(c, own);
      });
      expect([...groups.values()].map((g) => g.sort().join()).sort()).toEqual(
        ref.communities
          .map((g) =>
            g
              .map(([a, b]) => `${a}-${b}`)
              .sort()
              .join(),
          )
          .sort(),
      );
    }
  });
  it("the running partition density equals its definition at every level", () => {
    const edges = randomLinks(16, 0.3, 2).map(([a, b]) => ({ a, b }));
    for (const l of linkLevels(16, edges).levels) {
      const groups = new Map<number, number[]>();
      l.community().forEach((c, e) =>
        groups.set(c, [...(groups.get(c) ?? []), e]),
      );
      let sum = 0;
      for (const own of groups.values()) {
        const nodes = new Set(own.flatMap((e) => [edges[e].a, edges[e].b]))
          .size;
        if (nodes > 2)
          sum +=
            (own.length * (own.length - nodes + 1)) /
            ((nodes - 2) * (nodes - 1));
      }
      expect(l.density).toBeCloseTo((2 * sum) / edges.length, 10);
    }
  });
  it("recovers the six cliques and their six shared nodes", () => {
    const { result } = solve("Link Communities", primary("Link Communities"));
    expect(result.communities).toBe(6);
    expect(result.overlapping).toBe(6);
  });
});

describe("community inputs", () => {
  it("datasets have the requested size and stay valid", () => {
    for (const d of communityDatasets)
      for (const count of [2, 3, 5, 7, 16, 48, 101]) {
        const data = generateRecommended(d.id, { count }) as GraphDataset;
        validateDataset(data);
        expect(data.nodes).toHaveLength(count);
        for (const p of displayPoints(data)) {
          expect(p.x).toBeGreaterThan(0);
          expect(p.x).toBeLessThan(1);
          expect(p.y).toBeGreaterThan(0);
          expect(p.y).toBeLessThan(1);
        }
      }
  });
  for (const id of communityIds)
    it(`${id}: tiny, linkless, broken and plain point inputs end with compact labels`, () => {
      const check = (labels: number[], n: number) => {
        expect(labels).toHaveLength(n);
        const used = [...new Set(labels.filter((l) => l >= 0))].sort(
          (a, b) => a - b,
        );
        expect(used).toEqual(used.map((_, i) => i));
        expect(labels.every((l) => l >= -1)).toBe(true);
      };
      const cases: GraphDataset[] = [
        network(2, []),
        network(2, [[0, 1]]),
        network(5, [[0, 1]]),
        network(7, [...barbell.slice(0, 3), [4, 5, 2]]),
      ];
      for (const data of cases)
        check(solve(id, data, { k: 9 }).end.labels, data.nodes.length);
      const twins = [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
          { x: 0, y: 0 },
          { x: 1, y: 1 },
          { x: 1, y: 1 },
          { x: 1, y: 1 },
        ],
        trace = run(id, twins, {
          ...algorithmDefaults(id),
          neighbors: 2,
          k: 2,
        });
      check(stateAt(trace, trace.steps.length).labels, 6);
    });
});
