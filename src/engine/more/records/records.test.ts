import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type Algorithm, type Params } from "../../types";
import { random } from "../../math";
import { displayPoints, type Dataset } from "../../dataset";
import type { StepsAnalysis } from "../stepsTypes";
import { datasetRegistry } from "../../../data/recommendations";
import { recordsDatasets } from "../../../data/more/records";
import { recordsSpecs } from "./specs";
import { disjoint, dist } from "../kit";
import { addRecord, similarity, summaryOf } from "./squeezer";
import {
  deltaAdd,
  emptyHistogram,
  itemsOf,
  profit,
  put,
  take,
  type Histogram,
} from "./clope";
import { expected, projections, regionExpected, summarise } from "./cactus";
import {
  bottleneck,
  featuresOf,
  FeatureTree,
  fuse,
  information,
  informationLoss,
} from "./limbo";
import { gainOf, localSearch, solutionOf, type Weighted } from "./stream";
import { centreOf, ClusTreeModel, single, type Entry } from "./clustree";
import { SharedDensityModel } from "./dbstream";
import { barycentreLoss, minimise, softDtw } from "./softdtw";
import streamReference from "./fixtures/dbstream.json";
import warpReference from "./fixtures/softdtw.json";

const solve = (id: Algorithm, input: Dataset, params: Partial<Params> = {}) => {
  const trace = run(
    id,
    displayPoints(input),
    { ...algorithmDefaults(id), ...params },
    input,
  );
  return { trace, end: stateAt(trace, trace.steps.length) };
};
const table = (values: string[][]): Dataset => ({
  kind: "categorical",
  values,
});
/** Rows of small random codes with a fixed seed. */
const randomRows = (n: number, m: number, v: number, seed: number) => {
  const rng = random(seed);
  return Array.from({ length: n }, () =>
    Array.from({ length: m }, () => String(Math.floor(rng() * v))),
  );
};
/** Share of rows whose cluster is mostly of their own kind, noise left out. */
const purity = (labels: number[], truth: (i: number) => number) => {
  const groups = new Map<number, Map<number, number>>();
  let total = 0;
  labels.forEach((l, i) => {
    if (l < 0 || truth(i) < 0) return;
    total++;
    const g = groups.get(l) ?? new Map<number, number>();
    g.set(truth(i), (g.get(truth(i)) ?? 0) + 1);
    groups.set(l, g);
  });
  let best = 0;
  for (const g of groups.values()) best += Math.max(...g.values());
  return best / total;
};
const count = (labels: number[]) => new Set(labels.filter((l) => l >= 0)).size;

describe("recommended data", () => {
  const share = [0, 1, 0, 2, 1, 0, 3, 1, 0, 2];
  const cases: [
    keyof typeof recordsSpecs,
    (i: number, n: number) => number,
    number,
  ][] = [
    ["Squeezer", (i) => share[i % 10], 4],
    ["CACTUS", (i) => (i % 15 === 14 ? -1 : i % 4), 4],
    ["LIMBO", (i) => (i % 15 === 14 ? -1 : i % 3), 3],
    [
      "STREAM",
      (i, n) => [0.2, 0.5, 0.7, 1].findIndex((edge) => i / n < edge),
      4,
    ],
    ["ClusTree", (i) => i % 3, 3],
    ["DBSTREAM", (i) => (i % 25 === 24 ? -1 : i % 2), 2],
    ["Soft-DTW K-Means", (i) => i % 3, 3],
  ];
  for (const [id, truth, k] of cases)
    it(`${id} finds the planted groups under three seeds`, () => {
      const { recommend } = recordsSpecs[id],
        source = datasetRegistry[recommend.primary];
      for (const seed of [42, 137, 7]) {
        const { end } = solve(
          id,
          source.generate(seed, recommend.count, source.dimensions),
          recommend.params,
        );
        expect(count(end.labels)).toBe(k);
        expect(
          purity(end.labels, (i) => truth(i, recommend.count)),
        ).toBeGreaterThan(0.98);
      }
    });
  it("CLOPE keeps the three kinds of baskets apart, next to a few odd ones", () => {
    const { recommend } = recordsSpecs.CLOPE;
    for (const seed of [42, 137, 7]) {
      const { end } = solve(
        "CLOPE",
        datasetRegistry[recommend.primary].generate(seed, 96, 12),
        recommend.params,
      );
      expect(purity(end.labels, (i) => i % 3)).toBeGreaterThan(0.95);
      const sizes = [0, 1, 2, 3, 4, 5]
        .map((l) => end.labels.filter((v) => v === l).length)
        .sort((a, b) => b - a);
      expect(sizes[2]).toBeGreaterThan(25);
      expect(sizes[3]).toBeLessThan(10);
    }
  });
  it("returns the requested number of rows for any size", () => {
    for (const d of recordsDatasets)
      for (const n of [2, 7, 61]) {
        const data = d.generate(5, n, d.dimensions);
        expect(data).toEqual(d.generate(5, n, d.dimensions));
        expect(displayPoints(data)).toHaveLength(n);
      }
  });
  it("accepts two equal rows, more clusters than rows, and 600 rows", () => {
    for (const id of Object.keys(
      recordsSpecs,
    ) as (keyof typeof recordsSpecs)[]) {
      const source = datasetRegistry[recordsSpecs[id].recommend.primary],
        two = source.generate(1, 2, source.dimensions);
      if (two.kind === "categorical") two.values[1] = [...two.values[0]];
      if (two.kind === "stream") two.samples[1] = { ...two.samples[0] };
      if (two.kind === "timeseries")
        two.series[1] = { ...two.series[0], id: "copy" };
      const small = solve(id, two, { k: 7 });
      expect(small.end.labels.every((l) => l >= -1)).toBe(true);
      if (id === "Soft-DTW K-Means") continue;
      const start = performance.now(),
        { end } = solve(id, source.generate(1, 600, source.dimensions));
      expect(end.labels).toHaveLength(600);
      expect(performance.now() - start).toBeLessThan(15000);
    }
  }, 60000);
});

describe("Squeezer", () => {
  it("computes the worked example of the lesson", () => {
    const rows = [
        ["빨강", "원"],
        ["빨강", "네모"],
        ["파랑", "세모"],
        ["빨강", "원"],
      ],
      c = summaryOf(rows[0]);
    expect(similarity(c, rows[1])).toBe(1);
    addRecord(c, rows[1]);
    expect(similarity(c, rows[2])).toBe(0);
    expect(similarity(c, rows[3])).toBe(1.5);
    expect(solve("Squeezer", table(rows), { threshold: 1 }).end.labels).toEqual(
      [0, 0, 1, 0],
    );
  });
  it("makes the same decisions as counting the earlier members again", () => {
    const rows = randomRows(70, 4, 3, 11),
      s = 1.7,
      { labels } = solve("Squeezer", table(rows), { threshold: s }).end;
    const seen: number[] = [];
    rows.forEach((row, i) => {
      const k = count(seen),
        sims = Array.from({ length: k }, (_, c) => {
          const own = rows.filter((_, j) => j < i && seen[j] === c);
          return row.reduce(
            (t, v, a) => t + own.filter((r) => r[a] === v).length / own.length,
            0,
          );
        }),
        top = Math.max(-1, ...sims);
      if (top >= s) expect(sims[labels[i]]).toBeCloseTo(top, 10);
      else expect(labels[i]).toBe(k);
      seen.push(labels[i]);
    });
    expect(count(labels)).toBeGreaterThan(1);
  });
  it("splits into distinct rows at the highest threshold and keeps one at zero", () => {
    const rows = randomRows(40, 3, 3, 2);
    expect(
      count(solve("Squeezer", table(rows), { threshold: 3 }).end.labels),
    ).toBe(new Set(rows.map((r) => r.join())).size);
    expect(
      count(solve("Squeezer", table(rows), { threshold: 0 }).end.labels),
    ).toBe(1);
  });
});

describe("CLOPE", () => {
  const cluster = (...sets: string[]) => {
    const c = emptyHistogram();
    for (const s of sets) put(c, [...s]);
    return c;
  };
  it("computes the worked example of the lesson", () => {
    const good = [cluster("ab", "abc", "acd"), cluster("de", "def")],
      bad = [cluster("ab", "abc"), cluster("acd", "de", "def")];
    expect([good[0].size, good[0].counts.size]).toEqual([8, 4]);
    expect(profit(good, 2)).toBeCloseTo(0.522, 3);
    expect(profit(bad, 2)).toBeCloseTo(0.414, 3);
  });
  it("adds exactly the growth of the profit sum, and taking away undoes it", () => {
    const c = cluster("ab", "abd"),
      whole = (h: Histogram) => (h.size / h.counts.size ** 1.7) * h.n,
      before = whole(c),
      gain = deltaAdd(c, ["a", "e"], 1.7);
    put(c, ["a", "e"]);
    expect(whole(c) - before).toBeCloseTo(gain, 12);
    take(c, ["a", "e"]);
    expect(c).toEqual(cluster("ab", "abd"));
  });
  it("stops where no single move raises the profit, which never fell", () => {
    const rows = randomRows(40, 4, 3, 5),
      r = 1.6,
      { trace, end } = solve("CLOPE", table(rows), {
        beta: r,
        iterations: 100,
      }),
      items = rows.map(itemsOf);
    expect(trace.steps.at(-1)!.result!.converged).toBe("true");
    const value = (labels: number[]) => {
      const groups = new Map<number, Histogram>();
      labels.forEach((l, i) => {
        if (!groups.has(l)) groups.set(l, emptyHistogram());
        put(groups.get(l)!, items[i]);
      });
      return profit([...groups.values()], r);
    };
    const best = value(end.labels),
      k = count(end.labels);
    rows.forEach((_, i) => {
      for (let c = 0; c <= k; c++)
        expect(
          value(end.labels.map((l, j) => (j === i ? c : l))),
        ).toBeLessThanOrEqual(best + 1e-9);
    });
    const moves = trace.steps.flatMap((s, i) =>
      s.kind === "move" ? [stateAt(trace, i + 1).metric.at(-1)!] : [],
    );
    expect(moves.length).toBeGreaterThan(0);
    moves.forEach(
      (v, i) => i && expect(v).toBeGreaterThanOrEqual(moves[i - 1]),
    );
  });
  it("does not count an absent item", () => {
    expect(itemsOf(["우유", "없음", "?", "빵"])).toEqual(["0=우유", "3=빵"]);
  });
});

describe("CACTUS", () => {
  const pairs = ["11", "12", "21", "22", "33", "34", "43", "44"].map((p) => [
    `a${p[0]}`,
    `b${p[1]}`,
  ]);
  it("computes the worked example of the lesson", () => {
    const s = summarise(pairs, 1.5);
    expect(expected(8, 4, 4)).toBe(0.5);
    expect(projections(s.strong[0][1])).toEqual([
      [0, 1],
      [2, 3],
    ]);
    expect(
      regionExpected(s, [
        [0, 1],
        [0, 1],
      ]),
    ).toBe(2);
    expect(solve("CACTUS", table(pairs), { alpha: 1.5 }).end.labels).toEqual([
      0, 0, 0, 0, 1, 1, 1, 1,
    ]);
  });
  it("agrees with trying every set of values", () => {
    const subsets = Array.from({ length: 63 }, (_, bits) =>
        [0, 1, 2, 3, 4, 5].filter((v) => ((bits + 1) >> v) & 1),
      ),
      within = (p: number[][], q: number[][]) =>
        p.every((set, j) => set.every((v) => q[j].includes(v)));
    let whole = 0,
      broken = 0;
    for (let seed = 1; seed <= 12; seed++) {
      // Three blocks over six values, plus a few records that belong nowhere.
      const rng = random(seed),
        rows = Array.from({ length: 240 }, (_, i) =>
          Array.from({ length: 3 }, () =>
            String(
              i % 20 === 19
                ? Math.floor(rng() * 6)
                : (i % 3) * 2 + Math.floor(rng() * 2),
            ),
          ),
        ),
        alpha = 1.7,
        s = summarise(rows, alpha);
      const joined = (i: number, j: number) =>
        subsets.map((a) =>
          subsets.map((b) =>
            a.every((x) => b.every((y) => s.strong[i][j][x][y])),
          ),
        );
      const j01 = joined(0, 1),
        j02 = joined(0, 2),
        j12 = joined(1, 2),
        all: number[][][] = [];
      subsets.forEach((a, x) =>
        subsets.forEach((b, y) => {
          if (!j01[x][y]) return;
          subsets.forEach((c, z) => {
            if (j02[x][z] && j12[y][z]) all.push([a, b, c]);
          });
        }),
      );
      const clusters = all
        .filter((p) => !all.some((q) => q !== p && within(p, q)))
        .filter(
          (p) =>
            s.codes.filter((code) => p.every((set, j) => set.includes(code[j])))
              .length >
            alpha * regionExpected(s, p),
        )
        .map((p) =>
          p.map((set, j) => set.map((v) => s.domains[j][v]).join("·")).join(),
        );
      const { end } = solve("CACTUS", table(rows), { alpha }),
        found = (end.analysis as StepsAnalysis).table!.rows.map((r) =>
          r.join(),
        );
      // One weak pair breaks the assumption that two values identify a set:
      // then a cluster can be missed, but never made up.
      const planted = s.strong.every((row, i) =>
        row.every(
          (t, j) =>
            i === j ||
            t.every((line, a) =>
              line.every((v, b) => v === (a >> 1 === b >> 1)),
            ),
        ),
      );
      if (planted) {
        whole++;
        expect(found.sort()).toEqual(clusters.sort());
        expect(found).toHaveLength(3);
      } else {
        broken++;
        for (const f of found) expect(clusters).toContain(f);
      }
    }
    expect(whole).toBeGreaterThan(1);
    expect(broken).toBeGreaterThan(1);
  });
  it("finds nothing among independent values", () => {
    const { end } = solve("CACTUS", table(randomRows(300, 3, 3, 4)), {
      alpha: 2,
    });
    expect(end.labels.every((l) => l === -1)).toBe(true);
  });
});

describe("LIMBO", () => {
  it("computes the worked example of the lesson", () => {
    const f = featuresOf([
      ["김", "액션"],
      ["김", "범죄"],
      ["이", "멜로"],
    ]);
    expect(informationLoss(f[0], f[1])).toBeCloseTo(1 / 3, 12);
    expect(informationLoss(f[0], f[2])).toBeCloseTo(2 / 3, 12);
    expect(information(f)).toBeCloseTo(1.2516, 4);
    expect(information([fuse(f[0], f[1]), f[2]])).toBeCloseTo(0.9183, 4);
  });
  it("loses exactly the drop in mutual information, always at the cheapest pair", () => {
    const start = featuresOf(randomRows(14, 4, 3, 9));
    let parts = start;
    bottleneck(start, 1, ({ loss }, now) => {
      const every = parts.flatMap((a, i) =>
        parts.slice(i + 1).map((b) => informationLoss(a, b)),
      );
      expect(loss).toBeCloseTo(Math.min(...every), 12);
      expect(information(parts) - information(now)).toBeCloseTo(loss, 10);
      parts = now;
    });
    expect(parts).toHaveLength(1);
  });
  it("joins only equal rows at zero and stays balanced otherwise", () => {
    const rows = randomRows(80, 3, 3, 6),
      exact = new FeatureTree(3, 0);
    for (const f of featuresOf(rows)) exact.insert(f);
    // A row may pass another branch than its twin, so equal rows can stay apart.
    for (const leaf of exact.leaves())
      expect(new Set(leaf.ids.map((i) => rows[i].join())).size).toBe(1);
    const tree = new FeatureTree(3, 0.012);
    for (const f of featuresOf(rows)) tree.insert(f);
    const leaves = tree.leaves(),
      depths = new Set<number>();
    const walk = (list: FeatureTree["top"], depth: number) => {
      expect(list.length).toBeLessThanOrEqual(3);
      for (const b of list) {
        if (!b.children) depths.add(depth);
        else {
          const whole = b.children.map((c) => c.feature).reduce(fuse);
          expect(b.feature.weight).toBeCloseTo(whole.weight, 12);
          b.feature.spread.forEach((p, v) =>
            expect(p).toBeCloseTo(whole.spread[v], 12),
          );
          walk(b.children, depth + 1);
        }
      }
    };
    walk(tree.top, 0);
    expect(depths.size).toBe(1);
    expect(leaves.length).toBeLessThan(exact.leaves().length);
    expect(leaves.flatMap((l) => l.ids).sort((a, b) => a - b)).toEqual(
      rows.map((_, i) => i),
    );
  });
});

describe("STREAM", () => {
  const line = (xs: number[]): Weighted[] =>
    xs.map((x) => ({ row: [x], weight: 1 }));
  it("computes the worked example of the lesson", () => {
    const items = line([0, 1, 10, 11]),
      s = solutionOf(items, [0]);
    expect(s.cost).toBe(22);
    expect(gainOf(items, s, 2, 5)).toEqual({
      gain: 15,
      closed: [],
      switching: [2, 3],
    });
    expect(solutionOf(items, [0, 2]).cost).toBe(2);
  });
  it("predicts the change of the total cost when a point is opened", () => {
    const rng = random(3),
      items = Array.from({ length: 20 }, () => ({
        row: [rng(), rng()],
        weight: 1 + Math.floor(rng() * 4),
      })),
      z = 1.1;
    let closings = 0;
    for (let x = 0; x < 20; x++) {
      const s = solutionOf(items, [2, 7, 11, 15]),
        { gain, closed, switching } = gainOf(items, s, x, z);
      closings += closed.length;
      const owner = s.owner.map((c, i) =>
          switching.includes(i) || closed.includes(c) ? x : c,
        ),
        total = (own: number[], medians: number) =>
          own.reduce(
            (t, c, i) => t + items[i].weight * dist(items[i].row, items[c].row),
            0,
          ) +
          z * medians,
        medians = new Set([...s.open.filter((c) => !closed.includes(c)), x]);
      expect(total(s.owner, 4) - total(owner, medians.size)).toBeCloseTo(
        gain,
        10,
      );
    }
    expect(closings).toBeGreaterThan(0);
  });
  it("never beats the best K medians found by trying all, and is mostly close", () => {
    const ratios = Array.from({ length: 60 }, (_, seed) => {
      const rng = random(seed),
        items = Array.from({ length: 13 }, () => ({
          row: [rng(), rng()],
          weight: 1 + Math.floor(rng() * 3),
        }));
      let best = Infinity;
      for (let a = 0; a < 13; a++)
        for (let b = a + 1; b < 13; b++)
          for (let c = b + 1; c < 13; c++)
            best = Math.min(best, solutionOf(items, [a, b, c]).cost);
      const s = localSearch(items, 3, 3, random(seed + 50));
      expect(s.open.length).toBeLessThanOrEqual(3);
      return s.cost / best;
    }).sort((a, b) => a - b);
    expect(ratios[0]).toBeGreaterThan(1 - 1e-9);
    // Medians come from a small sample here, so single runs can be far off.
    expect(ratios[30]).toBeLessThan(1.15);
    expect(ratios[59]).toBeLessThan(5);
  });
  it("keeps few medians, and a group that came first and never returned", () => {
    const { end, trace } = solve(
      "STREAM",
      datasetRegistry["records-stream-turns"].generate(42, 600, 2),
      { batchSize: 20 },
    );
    const facts = (end.analysis as StepsAnalysis).facts!;
    expect(facts["층"]).toBeGreaterThan(1);
    expect(facts["보관한 중앙점"]).toBeLessThan(60);
    expect(new Set(end.labels.slice(0, 120)).size).toBe(1);
    expect(trace.steps.at(-1)!.result!.clusters).toBe(4);
  });
  it("asks for a chunk larger than twice K", () => {
    expect(() =>
      solve(
        "STREAM",
        datasetRegistry["records-stream-turns"].generate(1, 30, 2),
        {
          k: 5,
          batchSize: 10,
        },
      ),
    ).toThrow("묶음 크기");
  });
});

describe("ClusTree", () => {
  it("computes the worked example of the lesson", () => {
    const tree = new ClusTreeModel(1, 1);
    [1, 3, 20, 40].forEach((x, i) => tree.insert(single([x], i), 0, 9));
    expect(tree.root).toHaveLength(3);
    expect([tree.root[0].data.n, centreOf(tree.root[0].data)]).toEqual([
      2,
      [2],
    ]);
    tree.insert(single([5], 4), 1, 9);
    const first = tree.root.find((e) => e.data.ids.includes(4))!;
    expect(first.data.n).toBe(2);
    expect(centreOf(first.data)).toEqual([3.5]);
    expect(first.data.ids.sort()).toEqual([0, 1, 4]);
  });
  const check = (tree: ClusTreeModel, time: number, lambda: number) => {
    const depths = new Set<number>(),
      weight = (e: Entry) => e.data.n * 2 ** (-lambda * (time - e.seen));
    const walk = (node: Entry[], depth: number) => {
      expect(node.length).toBeLessThanOrEqual(3);
      for (const e of node)
        if (e.child) {
          const inside = e.child.reduce((s, c) => s + weight(c), 0),
            waiting = (e.buffer?.n ?? 0) * 2 ** (-lambda * (time - e.seen));
          expect(inside + waiting).toBeCloseTo(weight(e), 8);
          walk(e.child, depth + 1);
        } else depths.add(depth);
    };
    walk(tree.root, 1);
    expect(depths.size).toBe(1);
    expect(tree.height).toBe([...depths][0]);
  };
  it("stays balanced, and every entry equals what lies below it", () => {
    for (const lambda of [0, 0.02]) {
      const rng = random(4),
        tree = new ClusTreeModel(lambda, 4),
        kinds = new Set<string>();
      for (let i = 0; i < 300; i++) {
        kinds.add(
          tree.insert(single([rng(), rng()], i), i, Math.floor(rng() * 5)).kind,
        );
        if (i % 25 === 24) check(tree, i, lambda);
      }
      expect(tree.height).toBe(4);
      for (const kind of ["insert", "wait", "merge", "split", "grow"])
        expect(kinds).toContain(kind);
      const { leaves, waiting } = tree.summary(299),
        total = [...leaves, ...waiting].reduce((s, f) => s + f.n, 0);
      if (!lambda) {
        expect(total).toBeCloseTo(300, 8);
        expect(
          [...leaves, ...waiting].flatMap((f) => f.ids).sort((a, b) => a - b),
        ).toEqual(Array.from({ length: 300 }, (_, i) => i));
      } else {
        const whole = Array.from({ length: 300 }, (_, i) => 2 ** (-lambda * i));
        expect(total).toBeLessThanOrEqual(whole.reduce((a, b) => a + b) + 1e-8);
        expect(total).toBeGreaterThan(0.95 * whole.reduce((a, b) => a + b));
      }
    }
  });
  it("takes waiting points along with a later point", () => {
    const tree = new ClusTreeModel(0, 3);
    [0, 0.1, 9, 9.1].forEach((x, i) => tree.insert(single([x], i), i, 9));
    expect(tree.height).toBe(2);
    expect(tree.insert(single([0.05], 4), 4, 0).kind).toBe("wait");
    expect(tree.summary(4).waiting[0].ids).toEqual([4]);
    const next = tree.insert(single([0.2], 5), 5, 9);
    expect([next.carried, next.depth]).toEqual([1, 1]);
    expect(tree.summary(5).waiting).toEqual([]);
  });
});

describe("DBSTREAM", () => {
  it("matches the C++ code of the R package on micro-clusters and shared density", () => {
    for (const ref of streamReference.runs) {
      const model = new SharedDensityModel(
        ref.radius,
        ref.decay,
        ref.gap,
        ref.alpha,
      );
      const owner = streamReference.points.map((row, i) => {
        model.clean(i + 1);
        return model.insert(row, i + 1).id;
      });
      const end = streamReference.points.length;
      expect(owner).toEqual(ref.owner);
      expect(model.micros.map((m) => m.id)).toEqual(
        ref.micros.map((m) => m[0]),
      );
      model.micros.forEach((m, i) => {
        expect(model.weightAt(m, end)).toBeCloseTo(ref.micros[i][1], 7);
        expect(m.centre[0]).toBeCloseTo(ref.micros[i][2], 7);
        expect(m.centre[1]).toBeCloseTo(ref.micros[i][3], 7);
      });
      expect(model.shared.size).toBe(ref.shared.length);
      for (const [a, b, w] of ref.shared)
        expect(model.weightAt(model.shared.get(`${a}:${b}`)!, end)).toBeCloseTo(
          w,
          7,
        );
    }
  });
  it("computes the worked example of the lesson", () => {
    const micro = (id: number, weight: number) => ({
        id,
        weight,
        centre: [id],
        seen: 0,
      }),
      groups = (shared: number) => {
        const model = new SharedDensityModel(1, 0, 10, 0.3);
        model.micros = [micro(1, 6), micro(2, 4)];
        model.shared.set("1:2", { a: 1, b: 2, weight: shared, seen: 0 });
        return model.macro(0, 3).group;
      };
    expect(groups(1)).toEqual([0, 1]);
    expect(groups(2)).toEqual([0, 0]);
  });
  it("separates two banks that plain reachability would join", () => {
    const { recommend } = recordsSpecs.DBSTREAM,
      data = datasetRegistry[recommend.primary].generate(42, 500, 2),
      { epsilon, alpha, decayRate, maxAge, minWeight } = {
        ...algorithmDefaults("DBSTREAM"),
        ...recommend.params,
      };
    if (data.kind !== "stream") throw new Error("stream expected");
    const model = new SharedDensityModel(epsilon, decayRate, maxAge, alpha);
    data.samples.forEach((s, i) => {
      model.clean(i + 1);
      model.insert(s.values, i + 1);
    });
    const { live, group } = model.macro(500, minWeight),
      sets = disjoint(live.length);
    // The package without shared density joins centres closer than 2r − αr.
    live.forEach((a, i) =>
      live.forEach((b, j) => {
        if (dist(a.centre, b.centre) / epsilon - 1 <= 1 - alpha)
          sets.union(i, j);
      }),
    );
    expect(new Set(live.map((_, i) => sets.find(i))).size).toBe(1);
    expect(new Set(group).size).toBe(2);
  });
});

describe("Soft-DTW K-Means", () => {
  it("computes the worked example of the lesson", () => {
    const { value, alignment } = softDtw([0, 1], [0, 1], 1, true);
    expect(value).toBeCloseTo(-0.5514, 4);
    expect(alignment[0][0]).toBeCloseTo(1, 12);
    expect(alignment[0][1]).toBeCloseTo(0.2119, 4);
    expect(alignment[1][0]).toBeCloseTo(0.2119, 4);
    expect(alignment[1][1]).toBe(1);
  });
  const { series, pairs, barycentres } = warpReference;
  it("matches the values and alignments of tslearn, also for unequal lengths", () => {
    for (const p of pairs) {
      const own = softDtw(series[p.a], series[p.b], p.gamma, true);
      expect(own.value).toBeCloseTo(p.value, 6);
      own.alignment.forEach((row, i) =>
        row.forEach((v, j) => expect(v).toBeCloseTo(p.alignment[i][j], 6)),
      );
    }
  });
  it("has the gradient that finite differences give", () => {
    const f = barycentreLoss(series.slice(1), 0.7),
      { gradient } = f(series[0]);
    gradient.forEach((g, i) => {
      const at = (h: number) =>
        f(series[0].map((v, j) => (i === j ? v + h : v))).value;
      expect((at(1e-5) - at(-1e-5)) / 2e-5).toBeCloseTo(g, 5);
    });
  });
  it("finds barycentres as good as those of tslearn", () => {
    for (const b of barycentres) {
      const values: number[] = [],
        found = minimise(
          barycentreLoss(series.slice(0, 4), b.gamma),
          series[0],
          300,
          (_, v) => values.push(v),
        );
      expect(found.value).toBeLessThan(b.value + 0.01);
      values.forEach(
        (v, i) => i && expect(v).toBeLessThanOrEqual(values[i - 1]),
      );
    }
  });
  it("lowers the sum of soft-DTW values from one assignment to the next", () => {
    const { end } = solve(
      "Soft-DTW K-Means",
      datasetRegistry["timeseries-ambiguous"].generate(42, 24, 4),
      { k: 3 },
    );
    expect(end.metric.length).toBeGreaterThan(1);
    end.metric.forEach(
      (v, i) => i && expect(v).toBeLessThanOrEqual(end.metric[i - 1] + 1e-9),
    );
  });
});
