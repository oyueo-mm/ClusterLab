import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type Params } from "../../types";
import { random } from "../../math";
import type { Dataset, GraphDataset } from "../../dataset";
import {
  graphFromEdges,
  normalizedLabels,
} from "../../algorithms/communityCommon";
import { generateRecommended } from "../../../data/recommendations";
import { shuffle } from "../kit";
import type { MoreId } from "../ids";
import { codeLength } from "./infomap";
import { likelihood, rowGradient, rowLikelihood } from "./bigclam";
import { blockLikelihood } from "./sbm";
import { bestRank, linkTail, minimumTail, orderTail } from "./oslom";
import { bipartiteCut } from "./cocluster";
import { normalizeTable } from "./biclustering";
import { fitLayer, layerSize } from "./plaid";
import reference from "./fixtures/infomap.json";
import sklearn from "./fixtures/sklearn.json";

type Id = MoreId<"graph">;
type Link = [number, number, number?];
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
function solve(id: Id, data: Dataset, o: Partial<Params> = {}) {
  const trace = run(id, [], { ...algorithmDefaults(id), ...o }, data);
  return {
    trace,
    end: stateAt(trace, trace.steps.length),
    result: trace.steps.at(-1)!.result!,
  };
}
const pairs = (labels: number[]) =>
  labels.flatMap((a, i) => labels.slice(i + 1).map((b) => a === b));
const same = (a: number[], b: number[]) => expect(pairs(a)).toEqual(pairs(b));
/** Rand agreement of two partitions. */
const agreement = (a: number[], b: number[]) => {
  const x = pairs(a),
    y = pairs(b);
  return x.filter((v, i) => v === y[i]).length / x.length;
};
const quarter = (i: number) => Math.floor(i / 12);
const planted = Array.from({ length: 48 }, (_, i) => quarter(i));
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
function randomLinks(n: number, p: number, seed: number): Link[] {
  const rng = random(seed),
    links: Link[] = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) if (rng() < p) links.push([i, j]);
  return links;
}
/** Every set partition as restricted growth strings, at most `k` groups. */
function* partitions(n: number, k: number): Generator<number[]> {
  const labels = Array(n).fill(0) as number[];
  function* place(i: number, used: number): Generator<number[]> {
    if (i === n) {
      yield [...labels];
      return;
    }
    for (let c = 0; c <= Math.min(used, k - 1); c++) {
      labels[i] = c;
      yield* place(i + 1, Math.max(used, c + 1));
    }
  }
  yield* place(0, 0);
}

describe("Chinese Whispers", () => {
  it("reproduces the worked example whatever the order", () => {
    const path = network(4, [
      [0, 1, 3],
      [1, 2, 1],
      [2, 3, 3],
    ]);
    for (let seed = 0; seed < 20; seed++)
      same(solve("Chinese Whispers", path, { seed }).end.labels, [0, 0, 1, 1]);
  });
  it("every recorded change takes a heaviest class, and a quiet pass is a fixed point", () => {
    const data = generateRecommended("graph-planted", {
      count: 48,
    }) as GraphDataset;
    const links = data.edges.map(
      (e) => [+e.source.slice(1), +e.target.slice(1)] as Link,
    );
    const g = sparse(48, links),
      { trace, end } = solve("Chinese Whispers", data);
    const support = (labels: number[], i: number) => {
      const sum = new Map<number, number>();
      g.adjacency[i].forEach((w, j) =>
        sum.set(labels[j], (sum.get(labels[j]) ?? 0) + w),
      );
      return sum;
    };
    let checked = 0;
    trace.steps.forEach((step, s) => {
      if (step.kind !== "assign") return;
      const before = stateAt(trace, s),
        after = stateAt(trace, s + 1),
        i = after.focus[0],
        sum = support(before.labels, i);
      expect(sum.get(after.labels[i])).toBe(Math.max(...sum.values()));
      expect(
        after.labels.filter((l, j) => l !== before.labels[j]),
      ).toHaveLength(1);
      checked++;
    });
    expect(checked).toBeGreaterThan(40);
    expect(trace.steps.at(-1)!.result!.settled).toBe("true");
    end.labels.forEach((l, i) => {
      const sum = support(end.labels, i);
      expect(sum.get(l)).toBe(Math.max(...sum.values()));
    });
    same(end.labels, planted);
  });
});

describe("Infomap", () => {
  it("reproduces the worked example", () => {
    const g = sparse(6, barbell);
    expect(codeLength(g, Array(6).fill(0)).total).toBeCloseTo(2.557, 3);
    const two = codeLength(g, [0, 0, 0, 1, 1, 1]);
    expect(two.index).toBeCloseTo(0.143, 3);
    expect(two.modules).toBeCloseTo(2.178, 3);
    expect(two.total).toBeCloseTo(2.321, 3);
    const { end, result } = solve("Infomap", network(6, barbell));
    same(end.labels, [0, 0, 0, 1, 1, 1]);
    expect(result.codelength).toBeCloseTo(two.total, 12);
  });
  it("finds the shortest code over all partitions of small graphs", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const links = randomLinks(8, 0.35, seed),
        g = sparse(8, links);
      let best = Infinity;
      for (const labels of partitions(8, 8))
        best = Math.min(best, codeLength(g, labels).total);
      const { result } = solve("Infomap", network(8, links), { runs: 10 });
      expect(result.codelength).toBeCloseTo(best, 10);
    }
  });
  it("matches the official program", () => {
    for (const [key, ref] of Object.entries(reference.graphs)) {
      const [id, count] = key.split(":"),
        data =
          "edges" in ref
            ? network(ref.n, ref.edges as Link[])
            : (generateRecommended(id, { count: +count }) as GraphDataset);
      const g = sparse(
        data.nodes.length,
        data.edges.map((e) => [
          +e.source.slice(1),
          +e.target.slice(1),
          e.weight,
        ]),
      );
      // Same map equation on the official partition.
      expect(codeLength(g, normalizedLabels(ref.labels)).total).toBeCloseTo(
        ref.codelength,
        9,
      );
      const { end, result } = solve("Infomap", data, { runs: 10 });
      if (key === "weighted" || key.startsWith("graph-random"))
        // No clear modules: the reduced search may stop slightly above.
        expect(result.codelength as number).toBeLessThan(ref.codelength * 1.01);
      else {
        expect(result.codelength).toBeCloseTo(ref.codelength, 9);
        same(end.labels, ref.labels);
      }
    }
  });
  it("never lengthens the code while moving", () => {
    const { trace } = solve(
      "Infomap",
      generateRecommended("graph-hubs", { count: 48 }),
    );
    let last = Infinity;
    trace.steps.forEach((step, i) => {
      if (step.kind !== "move") return;
      const now = stateAt(trace, i + 1).metric.at(-1)!;
      expect(now).toBeLessThan(last);
      last = now;
    });
  });
});

describe("BigCLAM", () => {
  it("reproduces the worked example", () => {
    const f = [[1], [1], [0.5]];
    expect(likelihood(f, [[1], [0], []], 0)).toBeCloseTo(-1.459, 3);
    expect(rowGradient(f[0], [f[1]], [1.5], 0)[0]).toBeCloseTo(0.082, 3);
  });
  it("uses the true gradient of the likelihood", () => {
    const rng = random(3),
      row = [0.4, 1.2, 0.7],
      others = Array.from({ length: 6 }, () => [rng(), rng(), rng()]),
      linked = others.slice(0, 3),
      rest = [0, 1, 2].map((c) => others.reduce((s, x) => s + x[c], 0)),
      gradient = rowGradient(row, linked, rest, 0.05);
    row.forEach((_, c) => {
      const at = (d: number) =>
        rowLikelihood(
          row.map((v, j) => (j === c ? v + d : v)),
          linked,
          rest,
          0.05,
        );
      expect((at(1e-5) - at(-1e-5)) / 2e-5).toBeCloseTo(gradient[c], 6);
    });
  });
  it("climbs the full likelihood and finds the shared nodes", () => {
    const data = generateRecommended("graph-overlapping", {
        count: 48,
      }) as GraphDataset,
      { end, trace } = solve("BigCLAM", data);
    end.metric.slice(1).forEach((v, i) => {
      expect(v).toBeGreaterThanOrEqual(end.metric[i] - 1e-9);
    });
    const near = Array.from({ length: 48 }, () => [] as number[]);
    data.edges.forEach((e) => {
      const a = +e.source.slice(1),
        b = +e.target.slice(1);
      near[a].push(b);
      near[b].push(a);
    });
    const a = end.analysis!;
    if (a.kind !== "steps") throw new Error("steps");
    // The running value equals the double sum over all pairs.
    expect(trace.steps.at(-1)!.result!.logLikelihood).toBeCloseTo(
      likelihood(a.matrix!.values, near, -Math.log1p(-1 / 48)),
      6,
    );
    const several = end.responsibilities.map(
      (row) => row.filter((v) => v > 0).length > 1,
    );
    // The first three nodes of every twelve were generated in two communities.
    const truth = several.map((_, i) => i % 12 < 3);
    expect(several.filter((v, i) => v && truth[i]).length).toBeGreaterThan(8);
    expect(several.filter((v, i) => v && !truth[i]).length).toBeLessThan(6);
    const pure = end.labels.flatMap((l, i) => (l >= 0 && !truth[i] ? [i] : []));
    expect(pure.length).toBeGreaterThan(30);
    expect(
      agreement(
        pure.map((i) => end.labels[i]),
        pure.map(quarter),
      ),
    ).toBeGreaterThan(0.95);
  });
});

describe("Stochastic Block Model", () => {
  it("reproduces the worked example", () => {
    const g = sparse(6, barbell);
    expect(blockLikelihood(g, [0, 0, 0, 1, 1, 1], 2, true)).toBeCloseTo(
      -32.98,
      1,
    );
    expect(blockLikelihood(g, Array(6).fill(0), 1, true)).toBeCloseTo(
      -36.95,
      2,
    );
    same(
      solve("Stochastic Block Model", network(6, barbell)).end.labels,
      [0, 0, 0, 1, 1, 1],
    );
  });
  it("reaches the best likelihood found by brute force, for both models", () => {
    for (let seed = 1; seed <= 4; seed++) {
      const links = randomLinks(9, 0.4, seed),
        g = sparse(9, links);
      for (const selection of ["corrected", "plain"])
        for (const k of [2, 3]) {
          let best = -Infinity;
          for (const labels of partitions(9, k))
            best = Math.max(
              best,
              blockLikelihood(g, labels, k, selection === "corrected"),
            );
          const { result } = solve(
            "Stochastic Block Model",
            network(9, links),
            { k, selection, runs: 20 },
          );
          expect(result.logLikelihood).toBeCloseTo(best, 8);
        }
    }
  });
  it("separates the karate club only when degrees are corrected", () => {
    const { n, edges, club } = reference.graphs.karate,
      data = network(n, edges as Link[]),
      fit = (selection: string) =>
        solve("Stochastic Block Model", data, { selection, runs: 10 }).end
          .labels;
    expect(agreement(fit("corrected"), club)).toBeGreaterThan(0.85);
    expect(agreement(fit("plain"), club)).toBeLessThan(0.6);
  });
  it("tracks the likelihood through every move", () => {
    const data = generateRecommended("graph-bipartite", {
        count: 24,
      }) as GraphDataset,
      { trace, end } = solve("Stochastic Block Model", data);
    const g = sparse(
      24,
      data.edges.map((e) => [+e.source.slice(1), +e.target.slice(1)]),
    );
    trace.steps.forEach((step, i) => {
      if (step.kind !== "move") return;
      const s = stateAt(trace, i + 1);
      expect(s.metric.at(-1)).toBeCloseTo(
        blockLikelihood(g, s.labels, 2, true),
        8,
      );
    });
    // Groups that link to each other rather than inside.
    expect(
      agreement(
        end.labels,
        Array.from({ length: 24 }, (_, i) => +(i >= 12)),
      ),
    ).toBeGreaterThan(0.8);
  });
});

describe("OSLOM", () => {
  it("reproduces the worked example", () => {
    const tail = linkTail(2, 2, 2);
    expect(tail[1] - tail[2]).toBeCloseTo(0.8, 12);
    expect(tail[2]).toBeCloseTo(0.2, 12);
    expect(orderTail(4, 1, 0.02)).toBeCloseTo(0.078, 3);
  });
  it("counts stub matchings exactly like full enumeration", () => {
    for (const [degree, open, rest] of [
      [2, 2, 2],
      [3, 2, 3],
      [2, 4, 4],
      [3, 3, 4],
      [1, 2, 5],
    ]) {
      // 0: the node, 1: the group, 2: everything else.
      const side = [
          ...Array(degree).fill(0),
          ...Array(open).fill(1),
          ...Array(rest).fill(2),
        ] as number[],
        count = Array(Math.min(degree, open) + 1).fill(0) as number[];
      const match = (free: number[], met: number) => {
        if (!free.length) {
          count[met]++;
          return;
        }
        const [a, ...others] = free;
        others.forEach((b) => {
          // Links inside the group or from the node to itself are fixed, not redrawn.
          if (side[a] === side[b] && side[a] < 2) return;
          match(
            others.filter((x) => x !== b),
            met + +(side[a] === 0 && side[b] === 1),
          );
        });
      };
      match(
        side.map((_, i) => i),
        0,
      );
      const total = count.reduce((x, y) => x + y, 0),
        tail = linkTail(degree, open, rest);
      count.forEach((_, k) =>
        expect(tail[k]).toBeCloseTo(
          count.slice(k).reduce((x, y) => x + y, 0) / total,
          12,
        ),
      );
    }
  });
  it("knows the null distribution of the best rank", () => {
    for (const c of [0.001, 0.05, 0.4]) {
      expect(minimumTail(1, c)).toBeCloseTo(c, 10);
      const first = 1 - Math.sqrt(1 - c),
        second = Math.sqrt(c);
      expect(minimumTail(2, c)).toBeCloseTo(
        1 - ((1 - first) ** 2 - (second - first) ** 2),
        10,
      );
    }
    const rng = random(11);
    for (const [n, c] of [
      [12, 0.03],
      [80, 0.01],
    ]) {
      let hits = 0;
      for (let t = 0; t < 8000; t++)
        hits += +(
          bestRank(Array.from({ length: n }, rng).sort((a, b) => a - b)).score <
          c
        );
      expect(Math.abs(hits / 8000 - minimumTail(n, c))).toBeLessThan(0.015);
    }
  });
  it("finds planted groups and almost nothing in random graphs", () => {
    for (const seed of [42, 137]) {
      const { end } = solve(
        "OSLOM",
        generateRecommended("graph-planted", { count: 48, seed }),
      );
      expect(agreement(end.labels, planted)).toBeGreaterThan(0.95);
    }
    let assigned = 0;
    for (let seed = 1; seed <= 4; seed++)
      assigned += solve(
        "OSLOM",
        generateRecommended("graph-random", { count: 48, seed }),
      ).end.labels.filter((l) => l >= 0).length;
    expect(assigned / (4 * 48)).toBeLessThan(0.15);
  }, 30000);
});

const matrix = (values: number[][]): Dataset => ({ kind: "matrix", values });
/** Column groups read back from the reported biclusters. */
function columnsOf(end: ReturnType<typeof solve>["end"], m: number) {
  if (end.analysis?.kind !== "biclustering") throw new Error("biclustering");
  const sets = end.analysis.biclusters.map((b) => b.columns),
    names = [...new Set(sets.map(String))];
  return Array.from({ length: m }, (_, j) =>
    names.findIndex((name) => name.split(",").map(Number).includes(j)),
  );
}

describe("Spectral Co-Clustering", () => {
  it("reproduces the worked example and attains the spectral bound", () => {
    const values = [
        [3, 1],
        [1, 3],
      ],
      { end, trace, result } = solve("Spectral Co-Clustering", matrix(values), {
        k: 2,
      });
    expect(end.labels[0]).not.toBe(end.labels[1]);
    expect(columnsOf(end, 2)).toEqual(end.labels);
    expect(
      trace.steps.find((s) => s.kind === "eigen")!.result!.singularValue,
    ).toBeCloseTo(0.5, 10);
    expect(result.normalizedCut).toBeCloseTo(0.5, 12);
  });
  it("matches scikit-learn on a shuffled table", () => {
    const { values, rows, columns, singular } = sklearn.cocluster,
      { end, trace } = solve("Spectral Co-Clustering", matrix(values), {
        k: 3,
      });
    same(
      [...end.labels, ...columnsOf(end, values[0].length)],
      [...rows, ...columns],
    );
    trace.steps
      .filter((s) => s.kind === "eigen")
      .forEach((s, i) =>
        expect(s.result!.singularValue).toBeCloseTo(singular[i + 1], 9),
      );
  });
  it("finds the smallest normalised cut of a small table", () => {
    const values = [
      [5, 4, 1, 0],
      [4, 6, 0, 1],
      [1, 0, 5, 5],
      [0, 1, 4, 6],
      [1, 1, 6, 4],
    ];
    const { trace, result } = solve("Spectral Co-Clustering", matrix(values), {
      k: 2,
    });
    let best = Infinity;
    for (let mask = 1; mask < 2 ** 9 - 1; mask++) {
      const side = Array.from({ length: 9 }, (_, i) => (mask >> i) & 1);
      best = Math.min(
        best,
        bipartiteCut(values, side.slice(0, 5), side.slice(5), 2),
      );
    }
    expect(result.normalizedCut).toBeCloseTo(best, 12);
    const second = trace.steps.find((s) => s.kind === "eigen")!.result!
      .singularValue as number;
    expect(best).toBeGreaterThanOrEqual(1 - second - 1e-12);
  });
  it("leaves empty rows out and refuses negative cells", () => {
    const { end } = solve(
      "Spectral Co-Clustering",
      matrix([
        [4, 0, 0],
        [0, 0, 0],
        [0, 3, 5],
      ]),
      { k: 2 },
    );
    expect(end.labels[1]).toBe(-1);
    expect(() =>
      solve(
        "Spectral Co-Clustering",
        matrix([
          [1, -1],
          [2, 3],
        ]),
      ),
    ).toThrow("0 이상");
  });
});

describe("Spectral Biclustering", () => {
  it("reproduces the worked example", () => {
    const values = [
      [4, 1],
      [8, 2],
      [1, 4],
      [2, 8],
    ];
    const { table } = normalizeTable(values, "log");
    [
      [1, -1],
      [1, -1],
      [-1, 1],
      [-1, 1],
    ].forEach((row, i) =>
      row.forEach((v, j) => expect(table[i][j] / Math.LN2).toBeCloseTo(v, 12)),
    );
    const { end } = solve("Spectral Biclustering", matrix(values), {
      k: 2,
      biclusterCount: 2,
      laplacian: "log",
    });
    same(end.labels, [0, 0, 1, 1]);
  });
  it("matches scikit-learn's normalisation and partitions", () => {
    const ref = sklearn.checkerboard;
    for (const [method, expected] of [
      ["bistochastic", ref.bistochasticTable],
      ["log", ref.logTable],
    ] as const) {
      const { table } = normalizeTable(ref.values, method);
      expected.forEach((row, i) =>
        row.forEach((v, j) => expect(table[i][j]).toBeCloseTo(v, 9)),
      );
    }
    for (const laplacian of ["bistochastic", "scale", "log"] as const) {
      const { end } = solve("Spectral Biclustering", matrix(ref.values), {
        k: 3,
        biclusterCount: 2,
        laplacian,
      });
      same(end.labels, ref[laplacian].rows);
      same(columnsOf(end, ref.values[0].length), ref[laplacian].columns);
    }
  });
  it("covers every cell exactly once", () => {
    const { end } = solve(
      "Spectral Biclustering",
      generateRecommended("graph-checkerboard", { count: 24 }),
    );
    if (end.analysis?.kind !== "biclustering") throw new Error("biclustering");
    const seen = Array.from(
      { length: 24 },
      () => Array(12).fill(0) as number[],
    );
    end.analysis.biclusters.forEach((b) =>
      b.rows.forEach((i) => b.columns.forEach((j) => seen[i][j]++)),
    );
    expect(seen.flat().every((v) => v === 1)).toBe(true);
    expect(end.analysis.biclusters).toHaveLength(6);
  });
});

describe("Plaid Model", () => {
  it("reproduces the worked example", () => {
    const layer = fitLayer(
      [
        [5, 7],
        [3, 5],
      ],
      [0, 1],
      [0, 1],
      "additive",
    );
    expect(layer).toMatchObject({ mu: 5, alpha: [1, -1], beta: [-1, 1] });
    expect(layerSize(layer)).toBe(108);
  });
  it("fits a layer by least squares", () => {
    const rng = random(4),
      z = Array.from({ length: 5 }, () => Array.from({ length: 4 }, rng)),
      rows = [0, 2, 4],
      columns = [1, 2, 3],
      l = fitLayer(z, rows, columns, "additive");
    const left = rows.map((i, a) =>
      columns.map((j, b) => z[i][j] - l.mu - l.alpha[a] - l.beta[b]),
    );
    // Normal equations: the remainder sums to zero over every row and column.
    left.forEach((row) =>
      expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 12),
    );
    columns.forEach((_, b) =>
      expect(left.reduce((s, row) => s + row[b], 0)).toBeCloseTo(0, 12),
    );
  });
  it("recovers two overlapping layers from a shuffled table", () => {
    for (const seed of [42, 137, 5]) {
      const data = generateRecommended("graph-layers", { count: 24, seed });
      if (data.kind !== "matrix") throw new Error("matrix");
      const rng = random(seed + 1),
        rowOrder = shuffle(
          data.values.map((_, i) => i),
          rng,
        ),
        columnOrder = shuffle(
          data.values[0].map((_, j) => j),
          rng,
        );
      const { end, result } = solve(
        "Plaid Model",
        matrix(rowOrder.map((i) => columnOrder.map((j) => data.values[i][j]))),
      );
      if (end.analysis?.kind !== "biclustering")
        throw new Error("biclustering");
      const back = (ids: number[], order: number[]) =>
        ids.map((i) => order[i]).sort((a, b) => a - b);
      const range = (from: number, to: number) =>
        Array.from({ length: to - from + 1 }, (_, i) => from + i);
      const found = end.analysis.biclusters
        .map((b) => ({
          rows: back(b.rows, rowOrder),
          columns: back(b.columns, columnOrder),
        }))
        .sort((a, b) => a.rows[0] - b.rows[0]);
      expect(found).toEqual([
        { rows: range(1, 10), columns: range(0, 5) },
        { rows: range(9, 18), columns: range(5, 11) },
      ]);
      expect(result.background as number).toBeCloseTo(1, 0);
      end.metric.slice(1).forEach((v, i) => {
        expect(v).toBeLessThanOrEqual(end.metric[i] + 1e-9);
      });
    }
  });
  it("keeps no layer in most noise tables", () => {
    let layers = 0;
    for (let seed = 1; seed <= 10; seed++)
      layers += solve(
        "Plaid Model",
        generateRecommended("graph-noise", { count: 24, seed }),
      ).result.layers as number;
    expect(layers).toBeLessThanOrEqual(3);
  });
});
