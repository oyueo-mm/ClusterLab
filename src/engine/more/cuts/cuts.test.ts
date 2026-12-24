import { describe, expect, it } from "vitest";
import { generateRecommended } from "../../../data/recommendations";
import { displayPoints, type GraphDataset } from "../../dataset";
import { random } from "../../math";
import { Recorder, stateAt } from "../../trace";
import { algorithmDefaults, type Params, type Point } from "../../types";
import type { MoreId } from "../ids";
import { dist } from "../kit";
import { blur, moveEntropy } from "./blurring";
import { borderValues, firstReach } from "./borderpeeling";
import { minimumCut } from "./common";
import { bestMove, disagreement, pivot, signsOf } from "./correlation";
import { cutsEngines } from "./index";
import { gaussianWeights, secondVector, sweep } from "./ncut";
import {
  laplacianNorm,
  mutualGraph,
  objective,
  solveSystem,
  strength,
} from "./rcc";
import fixture from "./fixtures/cuts.json";

type Id = MoreId<"cuts">;
const line = (xs: number[]): Point[] => xs.map((x) => ({ x, y: 0 }));
const rowsOfData = (name: string) =>
  fixture.points[name as keyof typeof fixture.points];
const pointsOf = (rows: number[][]): Point[] =>
  rows.map(([x, y]) => ({ x, y }));
const run = (
  id: Id,
  points: Point[],
  params: Partial<Params> = {},
  input?: GraphDataset,
) => {
  const recorder = new Recorder(points.length, id);
  cutsEngines[id](
    points,
    { ...algorithmDefaults(id), ...params },
    recorder,
    input,
  );
  const { trace } = recorder;
  return { trace, end: stateAt(trace, trace.steps.length) };
};
/** Same partition whatever the label numbers are; noise stays noise. */
const partition = (labels: number[]) => {
  const ids = new Map<number, number>();
  return labels
    .map((l) => (l < 0 ? -1 : (ids.get(l) ?? ids.set(l, ids.size).size - 1)))
    .join();
};
const graph = (n: number, edges: number[][]): GraphDataset => ({
  kind: "graph",
  directed: false,
  nodes: Array.from({ length: n }, (_, i) => ({ id: `v${i}` })),
  edges: edges.map(([a, b, weight = 1]) => ({
    source: `v${a}`,
    target: `v${b}`,
    weight,
  })),
});
const onGraph = (id: Id, g: GraphDataset, params: Partial<Params> = {}) =>
  run(id, displayPoints(g), params, g);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** All partitions of n items as restricted growth strings. */
function* partitions(n: number, labels: number[] = []): Generator<number[]> {
  if (labels.length === n) {
    yield labels;
    return;
  }
  for (let l = 0; l <= Math.max(-1, ...labels) + 1; l++)
    yield* partitions(n, [...labels, l]);
}
function* permutations(items: number[]): Generator<number[]> {
  if (!items.length) yield [];
  for (const x of items)
    for (const rest of permutations(items.filter((y) => y !== x)))
      yield [x, ...rest];
}

describe("every engine of the group", () => {
  const ids = Object.keys(cutsEngines) as Id[];
  it.each(ids)("%s: two rows, duplicates and compact final labels", (id) => {
    const few = {
      ...(id === "Border-Peeling" || id === "Normalized Cut"
        ? { minSize: 1 }
        : {}),
    };
    for (const points of [
      line([0, 1]),
      line([0.5, 0.5, 0.5, 0.5]),
      line([0, 0, 0, 1, 1, 1, 1]),
      pointsOf(rowsOfData("blobs").slice(0, 40)),
    ]) {
      const { end } = run(id, points, few),
        used = [...new Set(end.labels.filter((l) => l >= 0))].sort(
          (a, b) => a - b,
        );
      expect(end.labels.every((l) => l >= -1)).toBe(true);
      expect(used).toEqual(range(used.length));
      for (const c of end.centers)
        expect(Number.isFinite(c.x + c.y)).toBe(true);
    }
  });
});

describe("Border-Peeling", () => {
  it("reproduces the worked example", () => {
    const rows = [[0], [1], [2], [3]],
      value = borderValues(rows, 2);
    expect(value[0]).toBeCloseTo(Math.exp(-1), 12);
    expect(value[1]).toBeCloseTo(Math.exp(-0.25) + 2 * Math.exp(-1), 12);
    expect(value[2]).toBeCloseTo(value[1], 12);
    expect(value[1]).toBeCloseTo(1.515, 3);
    expect(firstReach(rows, 2)).toBeCloseTo(1.683, 3);
    const { trace, end } = run("Border-Peeling", line([0, 1, 2, 3]), {
      neighbors: 2,
      minSize: 1,
    });
    const peel = trace.steps.findIndex((s) => s.kind === "prune");
    expect(stateAt(trace, peel + 1).edges).toEqual([
      { a: 0, b: 1 },
      { a: 3, b: 2 },
    ]);
    expect(end.labels).toEqual([0, 0, 0, 0]);
  });
  it.each(fixture.peeling)(
    "equals the authors' program on $data with k = $k",
    ({ data, k, reach, values, core, labels }) => {
      const rows = rowsOfData(data);
      expect(firstReach(rows, k)).toBeCloseTo(reach, 10);
      borderValues(rows, k).forEach((v, i) =>
        expect(v).toBeCloseTo(values[i], 7),
      );
      const { trace, end } = run("Border-Peeling", pointsOf(rows), {
        neighbors: k,
      });
      expect(partition(end.labels)).toBe(partition(labels));
      const before = trace.steps.findIndex((s) => s.kind === "core");
      expect(
        [...stateAt(trace, before + 1).focus].sort((a, b) => a - b),
      ).toEqual(core);
    },
  );
  it("links every peeled point once, to a point peeled later or never", () => {
    const { trace, end } = run(
      "Border-Peeling",
      pointsOf(rowsOfData("touching")),
    );
    const layer = new Map<number, number>();
    let round = 0;
    trace.steps.forEach((s, i) => {
      if (s.kind === "prune")
        for (const p of stateAt(trace, i + 1).focus) layer.set(p, round);
      if (s.kind === "prune") round++;
    });
    expect(end.edges.length).toBeGreaterThan(40);
    expect(new Set(end.edges.map((e) => e.a)).size).toBe(end.edges.length);
    for (const { a, b } of end.edges) {
      expect(layer.get(b) ?? Infinity).toBeGreaterThan(layer.get(a)!);
      expect(end.labels[a]).toBe(end.labels[b]);
    }
  });
  it("finds the three touching groups for every seed", () => {
    for (const seed of [42, 137, 1, 2, 3]) {
      const points = displayPoints(
          generateRecommended("cuts-touching", { seed, count: 150 }),
        ),
        { end } = run("Border-Peeling", points),
        wrong = range(3).map((g) => {
          const own = end.labels.filter((_, i) => i % 3 === g),
            top = Math.max(
              ...range(3).map((l) => own.filter((v) => v === l).length),
            );
          return own.length - top;
        });
      expect(new Set(end.labels.filter((l) => l >= 0)).size).toBe(3);
      expect(wrong.reduce((a, b) => a + b, 0)).toBeLessThan(10);
    }
  });
});

describe("Blurring Mean Shift", () => {
  it("reproduces the worked example: a pair closes in as a·tanh(a²/h²)", () => {
    let rows = [[0], [2]],
      a = 1;
    const seen: number[] = [];
    for (let turn = 0; turn < 4; turn++) {
      rows = blur(rows, 1);
      a *= Math.tanh(a * a);
      expect(rows[1][0] - 1).toBeCloseTo(a, 12);
      expect(1 - rows[0][0]).toBeCloseTo(a, 12);
      seen.push(a);
    }
    [0.762, 0.398, 0.0626].forEach((v, i) => expect(seen[i]).toBeCloseTo(v, 3));
    expect(seen[3]).toBeCloseTo(0.00024, 5);
  });
  it("shrinks a normal sample as s³/(h² + s²)", () => {
    // Equal-probability quantiles of N(0, s²) stand in for a very large sample.
    const n = 1200,
      s = 0.8,
      h = 1;
    const quantile = (p: number) => {
      let lo = -8,
        hi = 8;
      const cdf = (x: number) => {
        let sum = 0;
        for (let i = 0; i < 400; i++) {
          const t = -8 + ((x + 8) * (i + 0.5)) / 400;
          sum += Math.exp((-t * t) / 2);
        }
        return (sum * (x + 8)) / 400 / Math.sqrt(2 * Math.PI);
      };
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (cdf(mid) < p) lo = mid;
        else hi = mid;
      }
      return lo;
    };
    const rows = range(n).map((i) => [s * quantile((i + 0.5) / n)]),
      spread = (r: number[][]) =>
        Math.sqrt(r.reduce((t, [x]) => t + x * x, 0) / n);
    const next = blur(rows, h);
    expect(spread(next) / (s ** 3 / (h * h + s * s))).toBeCloseTo(1, 1);
    expect(next[900][0] / rows[900][0]).toBeCloseTo(
      (s * s) / (h * h + s * s),
      2,
    );
  }, 20000);
  it("uses the moved points, unlike mean shift", () => {
    const rows = [[0], [1], [3]],
      once = blur(rows, 1),
      twice = blur(once, 1),
      weight = (x: number, y: number) => Math.exp(-((x - y) ** 2) / 2),
      climb = (x: number, data: number[][]) =>
        data.reduce((s, [y]) => s + y * weight(x, y), 0) /
        data.reduce((s, [y]) => s + weight(x, y), 0);
    expect(once[0][0]).toBeCloseTo(climb(0, rows), 12);
    expect(twice[0][0]).toBeCloseTo(climb(once[0][0], once), 12);
    expect(Math.abs(twice[0][0] - climb(once[0][0], rows))).toBeGreaterThan(
      0.05,
    );
  });
  it("never leaves the hull and collapses every cluster to one place", () => {
    expect(moveEntropy([1, 1, 1, 1])).toBe(0);
    expect(moveEntropy([0, 0, 1, 1])).toBeCloseTo(Math.log(2), 12);
    const points = pointsOf(rowsOfData("blobs")),
      { trace, end } = run("Blurring Mean Shift", points),
      merged = trace.steps.findIndex((s) => s.kind === "merge"),
      { centers } = stateAt(trace, merged + 1);
    expect(centers).toHaveLength(points.length);
    const xs = points.map((p) => p.x);
    for (const c of centers) {
      expect(c.x).toBeGreaterThanOrEqual(Math.min(...xs));
      expect(c.x).toBeLessThanOrEqual(Math.max(...xs));
      for (const d of centers)
        if (end.labels[c.id!] === end.labels[d.id!])
          expect(Math.hypot(c.x - d.x, c.y - d.y)).toBeLessThan(1e-3);
    }
  });
});

describe("Robust Continuous Clustering", () => {
  const pair = [{ a: 0, b: 1, weight: 1 }];
  it("reproduces the worked example", () => {
    const x = [[0], [2]];
    expect(strength(2, 4)).toBe(0.25);
    expect(objective(x, x, pair, 1, 4)).toBeCloseTo(1, 12);
    const u = solveSystem(x, x, pair, [0.25], 1);
    expect(u[0][0]).toBeCloseTo(1 / 3, 10);
    expect(u[1][0]).toBeCloseTo(5 / 3, 10);
    expect(objective(x, u, pair, 1, 4)).toBeCloseTo(0.7265, 4);
    const l = strength(u[1][0] - u[0][0], 4),
      v = solveSystem(x, u, pair, [l], 1);
    expect(l).toBeCloseTo(0.479, 3);
    expect(v[1][0] - v[0][0]).toBeCloseTo(1.021, 3);
  });
  it("joins mutual neighbours only and solves the system it states", () => {
    const rows = rowsOfData("density").slice(0, 60),
      links = mutualGraph(rows, 6),
      closest = (i: number) =>
        range(60)
          .filter((j) => j !== i)
          .sort((a, b) => dist(rows[i], rows[a]) - dist(rows[i], rows[b]))
          .slice(0, 6);
    let expected = 0;
    for (let i = 0; i < 60; i++)
      for (let j = 0; j < i; j++)
        if (closest(i).includes(j) && closest(j).includes(i)) expected++;
    expect(links).toHaveLength(expected);
    const pull = links.map((l) => l.weight),
      u = solveSystem(rows, rows, links, pull, 3);
    for (let c = 0; c < 2; c++)
      for (let i = 0; i < 60; i++) {
        let left = u[i][c];
        links.forEach((l, e) => {
          if (l.a === i) left += 3 * pull[e] * (u[i][c] - u[l.b][c]);
          if (l.b === i) left += 3 * pull[e] * (u[i][c] - u[l.a][c]);
        });
        expect(left).toBeCloseTo(rows[i][c], 8);
      }
    // The complete graph on n nodes has largest Laplacian eigenvalue n.
    const all = range(5).flatMap((a) =>
      range(a).map((b) => ({ a, b, weight: 1 })),
    );
    expect(
      laplacianNorm(
        5,
        all,
        all.map(() => 1),
      ),
    ).toBeCloseTo(5, 6);
  });
  it("never raises the objective while μ and λ stay", () => {
    const { trace } = run(
      "Robust Continuous Clustering",
      pointsOf(rowsOfData("density")),
    );
    let last = Infinity,
      compared = 0;
    trace.steps.forEach((s, i) => {
      if (s.kind === "refine") last = Infinity;
      if (s.kind !== "move") return;
      const value = stateAt(trace, i + 1).metric.at(-1)!;
      if (last < Infinity) compared++;
      expect(value).toBeLessThanOrEqual(last * (1 + 1e-9));
      last = value;
    });
    expect(compared).toBeGreaterThan(5);
  });
  it("does not depend on origin and unit of the data", () => {
    const rows = rowsOfData("density"),
      a = run("Robust Continuous Clustering", pointsOf(rows)),
      b = run(
        "Robust Continuous Clustering",
        pointsOf(rows.map(([x, y]) => [40 * x + 7, 40 * y - 90])),
      );
    expect(partition(b.end.labels)).toBe(partition(a.end.labels));
    expect(new Set(a.end.labels).size).toBe(3);
  });
});

describe("Normalized Cut", () => {
  const example = [
    [1, 1, 0, 0],
    [1, 1, 0.1, 0],
    [0, 0.1, 1, 1],
    [0, 0, 1, 1],
  ];
  /** Ncut straight from the definition. */
  const direct = (w: ArrayLike<number>[], side: boolean[]) => {
    let cut = 0,
      a = 0,
      b = 0;
    side.forEach((s, i) =>
      side.forEach((t, j) => {
        if (s) a += w[i][j];
        else b += w[i][j];
        if (s && !t) cut += w[i][j];
      }),
    );
    return cut / a + cut / b;
  };
  it("reproduces the worked example", () => {
    const ids = range(4),
      { value, y, degree } = secondVector(example, ids),
      order = [...ids].sort((a, b) => y[a] - y[b]),
      ncut = sweep(example, ids, degree, order);
    expect(degree.map((d) => +d.toFixed(9))).toEqual([2, 2.1, 2.1, 2]);
    expect([
      [0, 1, 2, 3],
      [3, 2, 1, 0],
    ]).toContainEqual(order);
    expect(ncut[1]).toBeCloseTo(0.2 / 4.1, 12);
    expect(ncut[0]).toBeCloseTo(1 / 2 + 1 / 6.2, 12);
    expect(value).toBeLessThanOrEqual(ncut[1]);
  });
  it("sweeps true Ncut values, bounded below by the second eigenvalue", () => {
    const rows = rowsOfData("moons").slice(0, 10),
      w = gaussianWeights(rows, 0.15),
      ids = range(10),
      { value, y, degree } = secondVector(w, ids),
      order = [...ids].sort((a, b) => y[a] - y[b]),
      ncut = sweep(w, ids, degree, order);
    ncut.forEach((v, c) =>
      expect(v).toBeCloseTo(
        direct(
          w,
          ids.map((i) => order.indexOf(i) <= c),
        ),
        10,
      ),
    );
    let best = Infinity;
    for (let mask = 1; mask < 2 ** 9; mask++)
      best = Math.min(
        best,
        direct(
          w,
          ids.map((i) => !!((mask >> i) & 1)),
        ),
      );
    expect(value).toBeLessThanOrEqual(best + 1e-12);
    expect(Math.min(...ncut)).toBeGreaterThanOrEqual(best - 1e-12);
  });
  it.each(fixture.ncut)(
    "equals a SciPy version on $data, width $width",
    ({ data, width, limit, eigenvalue, best, labels }) => {
      const rows = rowsOfData(data),
        w = gaussianWeights(rows, width),
        ids = range(rows.length),
        { value, y, degree } = secondVector(w, ids),
        ncut = sweep(
          w,
          ids,
          degree,
          [...ids].sort((a, b) => y[a] - y[b]),
        );
      expect(value).toBeCloseTo(eigenvalue, 9);
      expect(Math.min(...ncut.slice(4, -4))).toBeCloseTo(best, 9);
      const { end } = run("Normalized Cut", pointsOf(rows), {
        bandwidth: width,
        threshold: limit,
      });
      expect(partition(end.labels)).toBe(partition(labels));
    },
  );
});

describe("Correlation Clustering", () => {
  // Nodes 1, 2, 3, 4 of the lesson are 0, 1, 2, 3 here.
  const path = graph(4, [
    [0, 1],
    [0, 2],
    [2, 3],
  ]);
  const signs = (g: GraphDataset) =>
    signsOf(displayPoints(g), { epsilon: 1 }, g);
  it("reproduces the worked example", () => {
    const w = signs(path),
      costs = range(4).map((first) =>
        disagreement(
          w,
          pivot(w, [first, ...range(4).filter((i) => i !== first)]),
        ),
      );
    expect(w[1][2]).toBe(-1);
    expect(costs).toEqual([2, 1, 2, 1]);
    expect(bestMove(w, [0, 0, 0, 1], 2)).toEqual({ to: 1, gain: 1 });
    for (let seed = 0; seed < 6; seed++) {
      const { trace } = onGraph("Correlation Clustering", path, {
        runs: 1,
        seed,
      });
      expect(trace.steps.at(-1)!.result!.disagreement).toBe(1);
    }
  });
  const random6 = (seed: number) => {
    const rng = random(seed);
    return graph(
      6,
      range(6).flatMap((a) =>
        range(a).map((b) => [a, b, rng() < 0.5 ? 1 : -1]),
      ),
    );
  };
  it("Pivot costs on average at most three times the optimum", () => {
    let above = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const w = signs(random6(seed));
      let best = Infinity,
        sum = 0,
        count = 0;
      for (const p of partitions(6)) best = Math.min(best, disagreement(w, p));
      for (const order of permutations(range(6))) {
        sum += disagreement(w, pivot(w, order));
        count++;
      }
      expect(count).toBe(720);
      expect(sum / count).toBeLessThanOrEqual(3 * best + 1e-9);
      if (sum / count > best) above++;
    }
    expect(above).toBeGreaterThan(5);
  });
  it("ends where no single node can improve, never below the brute-force optimum", () => {
    let exact = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const g = random6(seed),
        w = signs(g),
        { trace, end } = onGraph("Correlation Clustering", g);
      let best = Infinity;
      for (const p of partitions(6)) best = Math.min(best, disagreement(w, p));
      const cost = disagreement(w, end.labels);
      expect(trace.steps.at(-1)!.result!.disagreement).toBe(cost);
      expect(end.metric.at(-1)).toBeCloseTo(cost, 9);
      expect(cost).toBeGreaterThanOrEqual(best);
      if (cost === best) exact++;
      for (let i = 0; i < 6; i++)
        for (let to = 0; to <= 6; to++) {
          const moved = [...end.labels];
          moved[i] = to;
          expect(disagreement(w, moved)).toBeGreaterThanOrEqual(cost);
        }
    }
    expect(exact).toBeGreaterThan(15);
  });
  it("charges missing pairs only when no edge is negative", () => {
    const w = signs(
      graph(3, [
        [0, 1, 2],
        [1, 2, -3],
      ]),
    );
    expect([w[0][1], w[1][2], w[0][2]]).toEqual([2, -3, 0]);
    expect(disagreement(w, [0, 0, 0])).toBe(3);
    expect(disagreement(w, [0, 1, 1])).toBe(5);
  });
  it("never costs more than the planted groups and finds the triangles of a ring", () => {
    // 36 nodes in runs of 12, 10, 8 and 6. Wrong verdicts can make another grouping cheaper.
    const planted = [12, 10, 8, 6].flatMap((size, g) =>
      Array<number>(size).fill(g),
    );
    for (const seed of [42, 137, 1, 2, 3]) {
      const g = generateRecommended("cuts-verdicts", {
          seed,
          count: 36,
        }) as GraphDataset,
        { end } = onGraph("Correlation Clustering", g),
        w = signs(g);
      expect(disagreement(w, end.labels)).toBeLessThanOrEqual(
        disagreement(w, planted),
      );
    }
    const ring = generateRecommended("community-triangles", {
      count: 48,
    }) as GraphDataset;
    const found = onGraph("Correlation Clustering", ring).end.labels;
    range(48).forEach((i) =>
      expect(found[i]).toBe(found[3 * Math.floor(i / 3)]),
    );
    expect(new Set(found).size).toBe(16);
  });
});

describe("HCS", () => {
  const triangles = [
    [0, 1],
    [1, 2],
    [0, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [3, 5],
  ];
  const weights = (n: number, edges: number[][]) => {
    const w = range(n).map(() => Array(n).fill(0) as number[]);
    for (const [a, b, v = 1] of edges) w[a][b] = w[b][a] = v;
    return w;
  };
  const crossing = (w: number[][], side: number[]) => {
    const inside = new Set(side);
    let sum = 0;
    w.forEach((row, i) =>
      row.forEach((v, j) => {
        if (inside.has(i) && !inside.has(j)) sum += v;
      }),
    );
    return sum;
  };
  it("reproduces the worked example", () => {
    const cut = minimumCut(weights(6, triangles));
    expect(cut.weight).toBe(1);
    expect([
      [0, 1, 2],
      [3, 4, 5],
    ]).toContainEqual([...cut.side].sort());
    const { trace, end } = onGraph("HCS", graph(6, triangles));
    expect(partition(end.labels)).toBe("0,0,0,1,1,1");
    expect(trace.steps.map((s) => s.kind)).toEqual([
      "graph",
      "split",
      "core",
      "core",
      "finish",
    ]);
  });
  it.each(fixture.mincut)(
    "finds NetworkX's minimum cut $weight on $n nodes",
    ({ n, edges, weight }) => {
      const w = weights(n, edges),
        cut = minimumCut(w);
      expect(cut.weight).toBeCloseTo(weight, 9);
      expect(cut.side.length).toBeGreaterThan(0);
      expect(cut.side.length).toBeLessThan(n);
      expect(crossing(w, cut.side)).toBeCloseTo(weight, 9);
    },
  );
  it("keeps exactly the pieces that need more than half their size to split", () => {
    let kept = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const rng = random(seed),
        n = 9,
        edges = range(n).flatMap((a) =>
          range(a)
            .filter((b) => rng() < (a % 2 === b % 2 ? 0.9 : 0.2))
            .map((b) => [a, b]),
        ),
        w = weights(n, edges),
        { end } = onGraph("HCS", graph(n, edges));
      for (const l of new Set(end.labels.filter((v) => v >= 0))) {
        const own = range(n).filter((i) => end.labels[i] === l),
          inner = own.map((i) => own.map((j) => w[i][j]));
        let least = Infinity;
        for (let mask = 1; mask < 2 ** (own.length - 1); mask++)
          least = Math.min(
            least,
            crossing(
              inner,
              range(own.length).filter((i) => (mask >> i) & 1),
            ),
          );
        expect(least).toBeGreaterThan(own.length / 2);
        kept++;
        // Every two members are at most two steps apart.
        for (const i of own)
          for (const j of own)
            if (i !== j && !w[i][j])
              expect(own.some((q) => w[i][q] && w[q][j])).toBe(true);
      }
    }
    expect(kept).toBeGreaterThan(15);
  });
  it("adopts single nodes only when asked", () => {
    const g = generateRecommended("graph-planted", {
        seed: 42,
        count: 48,
      }) as GraphDataset,
      alone = (labels: number[]) => labels.filter((l) => l < 0).length,
      strict = onGraph("HCS", g).end.labels,
      open = onGraph("HCS", g, { selection: "adopt" }).end.labels;
    expect(alone(strict)).toBeGreaterThan(5);
    expect(alone(open)).toBeLessThan(alone(strict));
    strict.forEach((l, i) => {
      if (l >= 0) expect(open[i]).toBeGreaterThanOrEqual(0);
    });
  });
});
