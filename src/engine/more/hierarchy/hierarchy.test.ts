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
import { hierarchyDatasets } from "../../../data/more/hierarchy";
import { displayPoints, type CategoricalDataset } from "../../dataset";
import type { StepsAnalysis } from "../stepsTypes";
import { dist } from "../kit";
import { relative } from "./chameleon";
import { bisect, knnGraph, type WeightedGraph } from "./graph";
import { categoryUtility, cobwebTree, type Concept } from "./cobweb";
import { buildPointers, pointerMerges } from "./pointer";
import { slinkUpdate } from "./slink";
import { clinkUpdate } from "./clink";
import { lifetimes } from "./evidence";
import reference from "./fixtures/linkage.json";

const line = (xs: number[]): Point[] => xs.map((x) => ({ x, y: 0 }));
const solve = (
  id: Algorithm,
  points: Point[],
  params: Partial<Params> = {},
  input?: CategoricalDataset,
) => {
  const trace = run(id, points, { ...algorithmDefaults(id), ...params }, input);
  return { trace, end: stateAt(trace, trace.steps.length) };
};
/** The partition as a set of sorted member lists. */
const partition = (labels: number[]) =>
  [...new Set(labels)]
    .map((l) => labels.flatMap((v, i) => (v === l ? [i] : [])).join(","))
    .sort();
const cloud = (n: number, seed: number) => {
  const rng = random(seed);
  return Array.from({ length: n }, () => [rng(), rng()]);
};
const asPoints = (rows: number[][]) => rows.map(([x, y]) => ({ x, y }));
const heights = (tree: { height: number; id: number }[], n: number) =>
  tree.filter((v) => v.id >= n).map((v) => v.height);

describe("CHAMELEON", () => {
  it("scores the worked example of the lesson", () => {
    const { ri, rc } = relative(
      { weight: 0.6, count: 2 },
      { size: 2, weight: 0.9, count: 1 },
      { size: 2, weight: 0.7, count: 1 },
    );
    expect(ri).toBeCloseTo(0.75);
    expect(rc).toBeCloseTo(0.375);
    expect(ri * rc ** 2).toBeCloseTo(0.10546875);
  });
  it("weighs the closeness of each part by its size", () => {
    const { rc } = relative(
      { weight: 0.5, count: 1 },
      { size: 30, weight: 2, count: 2 },
      { size: 10, weight: 0.2, count: 1 },
    );
    expect(rc).toBeCloseTo(0.5 / (0.75 * 1 + 0.25 * 0.2));
  });
  it("finds the balanced minimum cut that brute force finds", () => {
    let optimal = 0;
    for (let seed = 0; seed < 12; seed++) {
      const n = 10,
        g: WeightedGraph = knnGraph(cloud(n, seed), 3),
        ids = Array.from({ length: n }, (_, i) => i),
        found = bisect(g, ids, 0.25, seed);
      const weigh = (mask: number) => {
        let w = 0;
        g.neighbours.forEach((row, a) =>
          row.forEach((v, b) => {
            if (b > a && ((mask >> a) & 1) !== ((mask >> b) & 1)) w += v;
          }),
        );
        return w;
      };
      let best = Infinity;
      for (let mask = 0; mask < 1 << n; mask++) {
        const size = ids.filter((i) => (mask >> i) & 1).length;
        if (size >= 2 && size <= 8) best = Math.min(best, weigh(mask));
      }
      const mask = found.parts[1].reduce((m, i) => m | (1 << i), 0);
      expect(found.weight).toBeCloseTo(weigh(mask), 12);
      expect(Math.min(...found.parts.map((p) => p.length))).toBeGreaterThan(1);
      expect(found.weight).toBeGreaterThanOrEqual(best - 1e-12);
      if (found.weight <= best + 1e-9) optimal++;
    }
    // Fiduccia–Mattheyses is a local search: nearly always optimal at this size.
    expect(optimal).toBeGreaterThanOrEqual(11);
  });
  it("separates the two moons", () => {
    const points = dataset("moons", { ...dataDefaults, count: 120 }),
      { end } = solve("CHAMELEON", points);
    expect(partition(end.labels)).toEqual(
      partition(points.map((_, i) => i % 2)),
    );
  });
});

describe("FINCH", () => {
  it("reproduces the worked example of the lesson", () => {
    const { end, trace } = solve("FINCH", line([0, 1, 3, 10, 11]), {
      level: 1,
    });
    expect(partition(end.labels)).toEqual(["0,1,2", "3,4"]);
    expect(trace.steps.at(-1)!.result).toEqual({ clusters: 2, levels: 2 });
  });
  it("equals the transitive closure of Equation 1 and nests its levels", () => {
    for (let seed = 0; seed < 6; seed++) {
      const rows = cloud(30, seed),
        first = rows.map((r, i) =>
          rows.reduce(
            (b, q, j) =>
              j !== i && (b < 0 || dist(r, q) < dist(r, rows[b])) ? j : b,
            -1,
          ),
        );
      const reach = rows.map((_, i) =>
        rows.map(
          (_, j) =>
            i === j ||
            first[i] === j ||
            first[j] === i ||
            first[i] === first[j],
        ),
      );
      for (let m = 0; m < 30; m++)
        for (let i = 0; i < 30; i++)
          for (let j = 0; j < 30; j++)
            if (reach[i][m] && reach[m][j]) reach[i][j] = true;
      const one = solve("FINCH", asPoints(rows), { level: 1 }).end.labels,
        two = solve("FINCH", asPoints(rows), { level: 2 }).end.labels;
      rows.forEach((_, i) =>
        rows.forEach((_, j) => {
          expect(one[i] === one[j]).toBe(reach[i][j]);
          if (one[i] === one[j]) expect(two[i]).toBe(two[j]);
        }),
      );
    }
  });
  it("refines to exactly K clusters", () => {
    for (const k of [1, 2, 4, 7])
      expect(
        new Set(
          solve("FINCH", asPoints(cloud(40, 3)), { selection: "k", k }).end
            .labels,
        ).size,
      ).toBe(k);
  });
});

describe("HACAM", () => {
  it("reproduces the worked example of the lesson", () => {
    const tree = (linkage: string) =>
      heights(solve("HACAM", line([0, 1, 5]), { k: 1, linkage }).end.tree, 3);
    expect(tree("increase")).toEqual([1, 4]);
    expect(tree("sum")).toEqual([1, 5]);
    expect(tree("medoid")).toEqual([1, 5]);
    const { end } = solve("HACAM", line([0, 1, 5]), { k: 1 });
    expect(end.centers.map((c) => c.id)).toEqual([1]);
  });
  // The sizes ELKI's own unit tests expect on its two sample files were also
  // reproduced outside this suite; those files are not copied here because of their licence.
  it("follows the greedy definition recomputed from scratch", () => {
    for (const linkage of ["increase", "sum", "medoid"]) {
      const rows = cloud(16, 5),
        inner = (ids: number[]) => {
          const cost = ids.map((i) =>
            ids.reduce((s, j) => s + dist(rows[i], rows[j]), 0),
          );
          return {
            cost: Math.min(...cost),
            id: ids[cost.indexOf(Math.min(...cost))],
          };
        };
      let groups = rows.map((_, i) => [i]);
      const expected: number[] = [];
      while (groups.length > 1) {
        let best = { value: Infinity, a: 0, b: 0 };
        groups.forEach((A, a) =>
          groups.slice(0, a).forEach((B, b) => {
            const union = inner([...B, ...A]).cost,
              value =
                linkage === "sum"
                  ? union
                  : linkage === "increase"
                    ? union - inner(A).cost - inner(B).cost
                    : dist(rows[inner(A).id], rows[inner(B).id]);
            if (value < best.value - 1e-13) best = { value, a, b };
          }),
        );
        expected.push(best.value);
        groups = [
          ...groups.filter((_, i) => i !== best.a && i !== best.b),
          [...groups[best.b], ...groups[best.a]],
        ];
      }
      const { end } = solve("HACAM", asPoints(rows), { k: 1, linkage }),
        actual = heights(end.tree, 16);
      // Two-point clusters have two equally good medoids, so the medoid linkage may
      // legitimately part ways later; its first merges are still determined.
      const checked = linkage === "medoid" ? 3 : 15;
      for (let i = 0; i < checked; i++)
        expect(actual[i]).toBeCloseTo(expected[i], 10);
    }
  });
});

describe("COBWEB", () => {
  const animals = [
    ["털", "네 방"],
    ["털", "네 방"],
    ["비늘", "두 방"],
    ["비늘", "두 방"],
  ];
  const measure = (rows: string[][], ids: number[]) => ({
    size: ids.length,
    counts: rows[0].map((_, j) => {
      const m = new Map<string, number>();
      ids.forEach((i) => m.set(rows[i][j], (m.get(rows[i][j]) ?? 0) + 1));
      return m;
    }),
  });
  const utility = (rows: string[][], parts: number[][]) =>
    categoryUtility(
      measure(rows, parts.flat()),
      parts.map((p) => measure(rows, p)),
    );
  it("reproduces the worked example of the lesson", () => {
    expect(
      utility(animals, [
        [0, 1],
        [2, 3],
      ]),
    ).toBeCloseTo(0.5);
    expect(utility(animals, [[0, 1], [2], [3]])).toBeCloseTo(1 / 3);
    const input: CategoricalDataset = { kind: "categorical", values: animals },
      { end } = solve("COBWEB", displayPoints(input), {}, input);
    expect(partition(end.labels)).toEqual(["0,1", "2,3"]);
  });
  it("reaches the partition of maximum utility on clean groups", () => {
    const rows = [0, 1, 2, 0, 1, 2, 0].map((g) => [`a${g}`, `b${g}`, `c${g}`]);
    let best = -Infinity,
      winner: number[][] = [];
    const split = (i: number, parts: number[][]) => {
      if (i === rows.length) {
        const value = parts.length > 1 ? utility(rows, parts) : 0;
        if (value > best) {
          best = value;
          winner = parts.map((p) => [...p]);
        }
        return;
      }
      parts.forEach((p) => {
        p.push(i);
        split(i + 1, parts);
        p.pop();
      });
      split(i + 1, [...parts, [i]]);
    };
    split(0, []);
    const tree = cobwebTree(rows);
    rows.forEach((_, i) => tree.add(i));
    expect(
      tree
        .root()
        .children.map((c) => [...c.ids].sort())
        .sort(),
    ).toEqual(winner.sort());
  });
  it("keeps exact counts through every operator and uses all four", () => {
    const seen = new Set<string>();
    for (const [seed, sorted] of [
      [42, 0],
      [5, 1],
      [9, 1],
    ]) {
      const data = hierarchyDatasets[sorted].generate(
          seed,
          60,
          6,
        ) as CategoricalDataset,
        tree = cobwebTree(data.values);
      data.values.forEach((_, i) => tree.add(i, (op) => seen.add(op)));
      const visit = (c: Concept) => {
        expect(c.counts).toEqual(measure(data.values, c.ids).counts);
        if (!c.children.length) return;
        expect(c.children.length).toBeGreaterThan(1);
        expect(c.children.flatMap((k) => k.ids).sort()).toEqual(
          [...c.ids].sort(),
        );
        c.children.forEach(visit);
      };
      visit(tree.root());
      expect(tree.root().ids).toHaveLength(60);
    }
    expect([...seen].sort()).toEqual([
      "create",
      "insert",
      "leaf",
      "merge",
      "split",
    ]);
  });
  it("rejects bare coordinates", () => {
    expect(() => solve("COBWEB", line([0, 1, 2]))).toThrow("범주형");
  });
});

describe("SLINK", () => {
  it("reproduces the worked example of the lesson", () => {
    expect(buildPointers([[0], [3]], slinkUpdate)).toEqual({
      pi: [1, 1],
      lambda: [3, Infinity],
    });
    expect(buildPointers([[0], [3], [1]], slinkUpdate)).toEqual({
      pi: [2, 2, 2],
      lambda: [1, 2, Infinity],
    });
  });
  it("matches SciPy heights and scikit-learn labels", () => {
    const merges = pointerMerges(buildPointers(reference.points, slinkUpdate));
    merges.forEach((m, i) =>
      expect(m.height).toBeCloseTo(reference.methods.single.heights[i], 8),
    );
    for (const k of [3, 5] as const)
      expect(
        partition(solve("SLINK", asPoints(reference.points), { k }).end.labels),
      ).toEqual(partition(reference.methods.single.labels[k]));
  });
});

describe("CLINK", () => {
  /** Pairwise height at which two points first share a cluster. */
  const cophenetic = (
    n: number,
    merges: { a: number; b: number; height: number }[],
  ) => {
    const u = Array.from({ length: n }, () => Array(n).fill(0) as number[]),
      where = Array.from({ length: n }, (_, i) => [i]);
    for (const m of merges) {
      const A = where[m.a],
        B = where[m.b];
      for (const i of A) for (const j of B) u[i][j] = u[j][i] = m.height;
      const both = [...A, ...B];
      both.forEach((i) => (where[i] = both));
    }
    return u;
  };
  it("reproduces the worked example of the lesson", () => {
    expect(buildPointers([[0], [3], [1]], clinkUpdate)).toEqual({
      pi: [2, 2, 2],
      lambda: [1, 3, Infinity],
    });
  });
  it("returns a minimal ultrametric above the distances (all trees of 5 points)", () => {
    const n = 5;
    for (let seed = 0; seed < 25; seed++) {
      const rows = cloud(n, seed),
        diameter = (ids: number[]) =>
          Math.max(
            ...ids.flatMap((i) => ids.map((j) => dist(rows[i], rows[j]))),
          ),
        all: number[][][] = [];
      // Every binary tree; the lowest legal height of a node is its diameter.
      const grow = (
        groups: number[][],
        merges: { a: number; b: number; height: number }[],
      ) => {
        if (groups.length === 1) {
          all.push(cophenetic(n, merges));
          return;
        }
        groups.forEach((A, a) =>
          groups
            .slice(0, a)
            .forEach((B, b) =>
              grow(
                [...groups.filter((_, i) => i !== a && i !== b), [...A, ...B]],
                [
                  ...merges,
                  { a: A[0], b: B[0], height: diameter([...A, ...B]) },
                ],
              ),
            ),
        );
      };
      grow(
        rows.map((_, i) => [i]),
        [],
      );
      const u = cophenetic(n, pointerMerges(buildPointers(rows, clinkUpdate))),
        cells = u.flatMap((row, i) => row.map((_, j) => [i, j]));
      for (const [i, j] of cells)
        expect(u[i][j]).toBeGreaterThanOrEqual(dist(rows[i], rows[j]) - 1e-12);
      const lower = all.filter(
        (v) =>
          cells.every(([i, j]) => v[i][j] <= u[i][j] + 1e-12) &&
          cells.some(([i, j]) => v[i][j] < u[i][j] - 1e-9),
      );
      expect(lower).toHaveLength(0);
    }
  });
  it("depends on input order: two islands survive one order and not the other", () => {
    const sizes = (index: number) => {
      const data = hierarchyDatasets[index].generate(42, 120, 2),
        { labels } = solve("CLINK", displayPoints(data)).end;
      return [0, 1].map((l) => labels.filter((v) => v === l).length).sort();
    };
    expect(sizes(2)).toEqual([60, 60]);
    expect(Math.min(...sizes(3))).toBeLessThan(10);
  });
});

describe("NN-Chain HAC", () => {
  it("reproduces the worked example of the lesson", () => {
    const { end } = solve("NN-Chain HAC", line([0, 1, 5, 7]), {
      k: 2,
      linkage: "average",
    });
    expect(heights(end.tree, 4)).toEqual([1, 2, 5.5]);
    expect(partition(end.labels)).toEqual(["0,1", "2,3"]);
  });
  it("matches SciPy heights and scikit-learn labels for every linkage", () => {
    for (const linkage of ["single", "complete", "average", "ward"] as const)
      for (const k of [3, 5] as const) {
        const { end } = solve("NN-Chain HAC", asPoints(reference.points), {
          k,
          linkage,
        });
        end.metric.forEach((h, i) =>
          expect(h).toBeCloseTo(reference.methods[linkage].heights[i], 8),
        );
        expect(end.metric).toHaveLength(35);
        expect(partition(end.labels)).toEqual(
          partition(reference.methods[linkage].labels[k]),
        );
      }
  });
});

describe("Evidence Accumulation Clustering", () => {
  it("reproduces the lifetimes of the lesson", () => {
    const life = lifetimes([0, 0.2, 0.9]);
    [0.1, 0.7, 0.2, 0].forEach((v, i) => expect(life[i]).toBeCloseTo(v));
  });
  it("cuts the co-association of its own recorded runs", () => {
    const points = dataset("moons", { ...dataDefaults, count: 40 }),
      runs = 30,
      { trace, end } = solve("Evidence Accumulation Clustering", points, {
        runs,
        maxClusters: 10,
        selection: "k",
        k: 4,
      });
    const votes = points.map(() => points.map(() => 0));
    let counted = 0;
    trace.steps.forEach((s, at) => {
      if (s.kind !== "assign") return;
      counted++;
      const { labels } = stateAt(trace, at + 1);
      labels.forEach((a, i) =>
        labels.forEach((b, j) => (votes[i][j] += +(a === b))),
      );
    });
    expect(counted).toBe(runs);
    // Single link at K=4: connected components of C ≥ t for some threshold t.
    const partitions = Array.from({ length: runs }, (_, t) => {
      const seen = points.map(() => -1);
      points.forEach((_, s) => {
        if (seen[s] >= 0) return;
        const queue = [s];
        seen[s] = s;
        for (const q of queue)
          votes[q].forEach((v, j) => {
            if (v > t && seen[j] < 0) {
              seen[j] = s;
              queue.push(j);
            }
          });
      });
      return partition(seen);
    });
    // Ties can jump over 4; then the cut must sit between two neighbouring levels.
    const own = partition(end.labels),
      finer = partitions.find((p) => p.length >= 4)!,
      coarser = partitions.findLast((p) => p.length <= 4)!,
      within = (small: string[], big: string[]) =>
        small.every((s) =>
          big.some((b) => {
            const members = new Set(b.split(","));
            return s.split(",").every((i) => members.has(i));
          }),
        );
    expect(own).toHaveLength(4);
    expect(within(finer, own)).toBe(true);
    expect(within(own, coarser)).toBe(true);
  });
  it("finds the moons that K-Means cannot separate", () => {
    const points = dataset("moons", { ...dataDefaults, count: 160 });
    expect(
      partition(solve("Evidence Accumulation Clustering", points).end.labels),
    ).toEqual(partition(points.map((_, i) => i % 2)));
  });
});

describe("Leader", () => {
  it("reproduces the worked example of the lesson", () => {
    const at = (selection: string) =>
      solve("Leader", line([0, 2, 5, 3]), { threshold: 3, selection }).end
        .labels;
    expect(at("first")).toEqual([0, 0, 1, 0]);
    expect(at("nearest")).toEqual([0, 0, 1, 1]);
  });
  it("covers every point and keeps leaders apart", () => {
    const rows = cloud(80, 11),
      threshold = 0.2,
      { end } = solve("Leader", asPoints(rows), { threshold }),
      leaders = end.centers.map((c) => c.id!);
    rows.forEach((row, i) => {
      expect(dist(row, rows[leaders[end.labels[i]]])).toBeLessThanOrEqual(
        threshold,
      );
      // First match: every earlier leader that existed then was out of reach.
      leaders
        .slice(0, end.labels[i])
        .forEach((l) => expect(dist(row, rows[l])).toBeGreaterThan(threshold));
    });
    leaders.forEach((a, i) =>
      leaders
        .slice(0, i)
        .forEach((b) =>
          expect(dist(rows[a], rows[b])).toBeGreaterThan(threshold),
        ),
    );
  });
});

describe("Canopy", () => {
  it("reproduces the worked example of the lesson", () => {
    const wanted = Array.from({ length: 60 }, (_, seed) =>
      solve("Canopy", line([0, 1, 3, 4]), {
        upperThreshold: 3.5,
        threshold: 1.5,
        seed,
      }),
    ).find(({ end }) => end.centers.map((c) => c.id).join() === "0,3")!;
    const table = (wanted.end.analysis as StepsAnalysis).table!;
    expect(table.rows).toEqual([
      [1, 3, 2],
      [2, 3, 2],
    ]);
    expect(wanted.end.labels).toEqual([0, 0, 1, 1]);
  });
  it("covers every point, separates centres and counts overlaps", () => {
    const rows = cloud(70, 4),
      T1 = 0.3,
      T2 = 0.2;
    for (let seed = 0; seed < 5; seed++) {
      const { end, trace } = solve("Canopy", asPoints(rows), {
          upperThreshold: T1,
          threshold: T2,
          seed,
        }),
        centers = end.centers.map((c) => c.id!);
      centers.forEach((a, i) =>
        centers
          .slice(0, i)
          .forEach((b) => expect(dist(rows[a], rows[b])).toBeGreaterThan(T2)),
      );
      let overlap = 0;
      rows.forEach((row, i) => {
        const d = centers.map((c) => dist(row, rows[c]));
        expect(Math.min(...d)).toBeLessThanOrEqual(T2);
        expect(end.labels[i]).toBe(d.indexOf(Math.min(...d)));
        overlap += +(d.filter((v) => v <= T1).length > 1);
      });
      expect(trace.steps.at(-1)!.result).toEqual({
        canopies: centers.length,
        overlap,
      });
    }
  });
  it("refuses T1 that is not larger than T2", () => {
    expect(() =>
      solve("Canopy", line([0, 1]), { upperThreshold: 0.1, threshold: 0.2 }),
    ).toThrow("T1");
  });
});

it("survives two rows, duplicates and K above n", () => {
  const ids = [
    "CHAMELEON",
    "FINCH",
    "HACAM",
    "SLINK",
    "CLINK",
    "NN-Chain HAC",
    "Evidence Accumulation Clustering",
    "Leader",
    "Canopy",
  ] as const;
  for (const id of ids)
    for (const points of [
      line([0, 1]),
      line([0.5, 0.5]),
      line([1, 1, 1, 1, 1, 2, 2]),
    ])
      for (const selection of [algorithmDefaults(id).selection, "k"]) {
        if (selection === "k" && (id === "Leader" || id === "Canopy")) continue;
        const { end, trace } = solve(id, points, { k: 9, selection });
        const found = [...new Set(end.labels)].sort((a, b) => a - b);
        expect(found).toEqual(found.map((_, i) => i));
        expect(trace.steps.length).toBeGreaterThanOrEqual(2);
      }
});
