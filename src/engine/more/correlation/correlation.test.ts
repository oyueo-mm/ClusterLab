import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import {
  algorithmDefaults,
  type Algorithm,
  type Params,
  type Point,
} from "../../types";
import { displayPoints, type Dataset } from "../../dataset";
import { dataset, dataDefaults } from "../../../data/presets";
import { correlationGroup } from "../../../data/more/correlation";
import {
  generateForRecommendation,
  recommendationParams,
  recommendations,
} from "../../../data/recommendations";
import type { MoreId } from "../ids";
import { compactLabels } from "../kit";
import type { StepsAnalysis } from "../stepsTypes";
import { correlationDimension, pca } from "./common";
import { curveRange } from "./cash";
import { preference } from "./dish";
import { contains, spans } from "./eric";
import { runs } from "./hisc";
import { bestCut, minimumError, orthonormal } from "./lmclus";
import { both, free } from "./subspace";

const at = (rows: number[][]): Point[] => rows.map(([x, y]) => ({ x, y }));
const go = (
  algorithm: Algorithm,
  points: Point[],
  params: Partial<Params> = {},
  input?: Dataset,
) => {
  const trace = run(
    algorithm,
    points,
    { ...algorithmDefaults(algorithm), ...params },
    input,
  );
  const end = stateAt(trace, trace.steps.length);
  return { trace, end, analysis: end.analysis as StepsAnalysis };
};
const primary = (id: MoreId<"correlation">, index = 0) => {
  const entry = recommendations[id][index],
    data = generateForRecommendation(id, entry);
  const input = id === "ERiC" ? data : undefined;
  return {
    ...go(id, displayPoints(data), recommendationParams(id, entry), input),
    points: displayPoints(data),
    params: recommendationParams(id, entry),
    truth: displayPoints(data).map((_, i) =>
      correlationGroup(entry.datasetId.replace("-alternate", ""), i),
    ),
  };
};
/** Share of generated cluster rows whose own group is the majority of their label. */
const recovered = (labels: number[], truth: number[]) => {
  let right = 0,
    total = 0;
  for (const g of new Set(truth.filter((t) => t >= 0))) {
    const mine = labels.filter((_, i) => truth[i] === g);
    total += mine.length;
    const counts = new Map<number, number>();
    mine.forEach((l) => l >= 0 && counts.set(l, (counts.get(l) ?? 0) + 1));
    const [label, count] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [
      -1, 0,
    ];
    // A label may only count for the group that dominates it.
    const others = labels.filter((l, i) => l === label && truth[i] !== g);
    if (count > others.length) right += count;
  }
  return right / total;
};
const rotate = (points: Point[], angle: number): Point[] =>
  points.map(({ x, y }) => ({
    x: 0.5 + (x - 0.5) * Math.cos(angle) - (y - 0.5) * Math.sin(angle),
    y: 0.5 + (x - 0.5) * Math.sin(angle) + (y - 0.5) * Math.cos(angle),
  }));
const components = (n: number, linked: (i: number, j: number) => boolean) => {
  const label = Array<number>(n).fill(-1);
  for (let s = 0, c = 0; s < n; s++) {
    if (label[s] >= 0) continue;
    const stack = [s];
    label[s] = c;
    while (stack.length) {
      const i = stack.pop()!;
      for (let j = 0; j < n; j++)
        if (label[j] < 0 && linked(i, j)) {
          label[j] = c;
          stack.push(j);
        }
    }
    c++;
  }
  return label;
};

describe("recommended data", () => {
  const share: Record<MoreId<"correlation">, number> = {
    DiSH: 0.9,
    HiSC: 0.9,
    "4C": 0.95,
    CASH: 0.9,
    LMCLUS: 0.95,
    COPAC: 0.95,
    ERiC: 0.75,
  };
  for (const [id, least] of Object.entries(share) as [
    MoreId<"correlation">,
    number,
  ][])
    it(`${id}: finds the three generated groups for both seeds`, () => {
      for (const index of [0, 2]) {
        const { end, truth } = primary(id, index);
        expect(new Set(end.labels.filter((l) => l >= 0)).size).toBe(3);
        expect(recovered(end.labels, truth)).toBeGreaterThanOrEqual(least);
        const noise = end.labels.filter((_, i) => truth[i] < 0);
        expect(
          noise.filter((l) => l < 0).length / noise.length,
        ).toBeGreaterThan(0.6);
      }
    });
  it("handles duplicates, two points and collinear points", () => {
    const same = at([
      [0.2, 0.2],
      [0.2, 0.2],
      [0.2, 0.2],
      [0.2, 0.2],
    ]);
    const line = at([0, 1, 2, 3, 4].map((v) => [v / 5, v / 5]));
    for (const id of Object.keys(share) as Algorithm[])
      for (const points of [same, same.slice(0, 2), line]) {
        const { end } = go(id, points, { minPts: 2, minSize: 2 });
        expect(end.labels.every((l) => l >= -1)).toBe(true);
        const used = [...new Set(end.labels.filter((l) => l >= 0))];
        expect(used.sort((a, b) => a - b)).toEqual(used.map((_, i) => i));
      }
  });
  it("matches the closed form of a 2x2 covariance", () => {
    const rows = [
      [0, 0],
      [2, 1],
      [4, 1],
      [6, 4],
    ];
    // var x = 5, var y = 2.25, cov = 3
    const half = Math.sqrt((5 - 2.25) ** 2 / 4 + 9);
    const model = pca(rows, [0, 1, 2, 3]);
    expect(model.values[0]).toBeCloseTo(3.625 + half, 10);
    expect(model.values[1]).toBeCloseTo(3.625 - half, 10);
    expect(Math.abs(model.axes[0][1] / model.axes[0][0])).toBeCloseTo(
      (model.values[0] - 5) / 3,
      8,
    );
    expect(correlationDimension([0.85, 0.15], 0.85)).toBe(1);
    expect(correlationDimension([0.84, 0.16], 0.85)).toBe(2);
    expect(correlationDimension([0, 0], 0.85)).toBe(0);
  });
});

describe("4C", () => {
  const params = {
    epsilon: 1,
    scaleCoefficient: 50,
    delta: 0.1,
    minPts: 3,
    level: 1,
  };
  it("reproduces the worked example of the lesson", () => {
    const rows = [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
      [2, 0.5],
    ];
    const model = pca(rows, [1, 2, 3, 5]);
    expect(model.values[0]).toBeCloseTo(0.5);
    expect(model.values[1]).toBeCloseTo(0.046875);
    expect(go("4C", at(rows), params).end.labels).toEqual([0, 0, 0, 0, 0, -1]);
  });
  it("is DBSCAN when no direction is stretched or refused", () => {
    for (const id of ["moons", "outliers", "bridge"]) {
      const points = dataset(id, { ...dataDefaults, count: 90 }),
        shared = { epsilon: 0.07, minPts: 5 };
      const mine = go("4C", points, {
        ...shared,
        scaleCoefficient: 1,
        level: 2,
      });
      const other = go("DBSCAN", points, shared);
      expect(mine.end.labels).toEqual(other.end.labels);
      expect(new Set(mine.end.labels).size).toBeGreaterThan(1);
    }
  });
});

describe("COPAC", () => {
  it("reproduces the worked example of the lesson", () => {
    const points = at([
      ...[0, 1, 2, 20, 21, 22].map((x) => [x, 0]),
      ...[0, 1, 2].map((x) => [x, 5]),
    ]);
    const { end } = go("COPAC", points, {
      neighbors: 3,
      epsilon: 1,
      minPts: 3,
    });
    expect(end.labels).toEqual([0, 0, 0, 0, 0, 0, 1, 1, 1]);
  });
  it("agrees with an independent 2D formulation on core points", () => {
    const { points, params, end } = primary("COPAC", 3);
    const n = points.length;
    const local = points.map((p) => {
      const near = points
        .map((q, j) => ({ j, d: Math.hypot(p.x - q.x, p.y - q.y) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, params.neighbors)
        .map(({ j }) => points[j]);
      const mx = near.reduce((s, q) => s + q.x, 0) / near.length,
        my = near.reduce((s, q) => s + q.y, 0) / near.length;
      let a = 0,
        b = 0,
        c = 0;
      near.forEach((q) => {
        a += (q.x - mx) ** 2;
        b += (q.x - mx) * (q.y - my);
        c += (q.y - my) ** 2;
      });
      const angle = Math.atan2(2 * b, a - c) / 2;
      const share = 0.5 + Math.sqrt((a - c) ** 2 / 4 + b * b) / (a + c);
      return {
        line: share >= params.alpha,
        nx: -Math.sin(angle),
        ny: Math.cos(angle),
      };
    });
    const linked = (i: number, j: number) => {
      const dx = points[j].x - points[i].x,
        dy = points[j].y - points[i].y;
      return (
        local[i].line &&
        local[j].line &&
        [local[i], local[j]].every(
          (m) => Math.abs(dx * m.nx + dy * m.ny) <= params.epsilon,
        )
      );
    };
    const core = points.map(
      (_, i) => points.filter((_, j) => linked(i, j)).length >= params.minPts,
    );
    const expected = components(
      n,
      (i, j) => core[i] && core[j] && linked(i, j),
    );
    const ids = points.flatMap((_, i) => (core[i] ? [i] : []));
    expect(ids.length).toBeGreaterThan(50);
    expect(compactLabels(ids.map((i) => end.labels[i]))).toEqual(
      compactLabels(ids.map((i) => expected[i])),
    );
    points.forEach((_, i) => {
      if (!core[i] && !points.some((_, j) => core[j] && linked(i, j)))
        expect(end.labels[i]).toBe(-1);
    });
  });
  it("does not depend on the orientation of the data", () => {
    const { points, params, end } = primary("COPAC");
    for (const id of ["COPAC", "4C", "ERiC"] as const) {
      const own = id === "COPAC" ? params : algorithmDefaults(id);
      const before = id === "COPAC" ? end : go(id, points, own).end;
      const after = go(id, rotate(points, 0.7), own).end;
      expect(after.labels).toEqual(before.labels);
    }
  });
});

describe("ERiC", () => {
  const flat = (axes: number[][], center = [0, 0, 0]) => ({ center, axes });
  it("reproduces the worked example of the lesson", () => {
    const turned = (degrees: number) => {
      const a = (degrees * Math.PI) / 180;
      return flat([[Math.cos(a), Math.sin(a), 0]]);
    };
    expect(spans(turned(0), turned(10), 0.35)).toBe(true);
    expect(spans(turned(0), turned(30), 0.35)).toBe(false);
    expect(spans(turned(0), turned(30), 0.51)).toBe(true);
    const plane = flat([
      [1, 0, 0],
      [0, 1, 0],
    ]);
    expect(contains(plane, turned(0), 0.35, 0.04)).toBe(true);
    expect(contains(plane, flat([[1, 0, 0]], [0, 0, 0.1]), 0.35, 0.04)).toBe(
      false,
    );
    expect(contains(turned(0), plane, 0.35, 0.04)).toBe(false);
  });
  it("puts only the line inside the plane below the plane", () => {
    for (const index of [0, 2]) {
      const { end, truth, analysis } = primary("ERiC", index);
      const label = (g: number) => {
        const mine = end.labels.filter((l, i) => truth[i] === g && l >= 0);
        return [...new Set(mine)].sort(
          (a, b) =>
            mine.filter((l) => l === b).length -
            mine.filter((l) => l === a).length,
        )[0];
      };
      const [plane, inner, outer] = [0, 1, 2].map(label);
      const row = (l: number) =>
        analysis.table!.rows.find((r) => r[0] === l + 1)!;
      expect(row(plane)[1]).toBe(2);
      expect(row(inner)[1]).toBe(1);
      expect(row(inner)[3]).toBe(String(plane + 1));
      expect(row(outer)[3]).toBe("없음");
      expect(end.tree.find((t) => t.id === inner)!.parent).toBe(plane);
    }
  });
  it("separates crossing lines that COPAC merges", () => {
    const { points, truth } = primary("COPAC", 3);
    const shared = { neighbors: 8, alpha: 0.8, epsilon: 0.04 };
    const eric = go("ERiC", points, { ...shared, minPts: 6 }).end.labels,
      copac = go("COPAC", points, { ...shared, minPts: 4 }).end.labels;
    expect(new Set(eric.filter((l) => l >= 0)).size).toBe(3);
    expect(new Set(copac.filter((l) => l >= 0)).size).toBeLessThan(3);
    expect(recovered(eric, truth)).toBeGreaterThan(0.75);
  });
});

describe("CASH", () => {
  it("reproduces the worked example of the lesson", () => {
    const rows = [
      [1, 0],
      [0, 1],
      [0.5, 0.5],
      [0, 0],
    ];
    const values = rows.map((p) => curveRange(p, Math.PI / 4, Math.PI / 4)[0]);
    [Math.SQRT1_2, Math.SQRT1_2, Math.SQRT1_2, 0].forEach((v, i) =>
      expect(values[i]).toBeCloseTo(v, 12),
    );
    const { end } = go("CASH", at(rows), {
      minPts: 3,
      level: 6,
      epsilon: 0.05,
    });
    expect(end.labels).toEqual([0, 0, 0, -1]);
  });
  it("bounds every curve exactly", () => {
    for (const p of [
      [1, 0],
      [-0.4, 0.3],
      [0.2, -0.9],
      [-0.5, -0.5],
    ])
      for (const [from, to] of [
        [0, Math.PI],
        [0.3, 0.9],
        [1.5, 3],
        [2.4, 2.6],
      ]) {
        const [low, high] = curveRange(p, from, to);
        const sampled = Array.from({ length: 4001 }, (_, i) => {
          const a = from + ((to - from) * i) / 4000;
          return p[0] * Math.cos(a) + p[1] * Math.sin(a);
        });
        expect(low).toBeCloseTo(Math.min(...sampled), 5);
        expect(high).toBeCloseTo(Math.max(...sampled), 5);
        expect(low).toBeLessThanOrEqual(Math.min(...sampled) + 1e-12);
        expect(high).toBeGreaterThanOrEqual(Math.max(...sampled) - 1e-12);
      }
  });
  it("first finds the fullest interval of the whole parameter space", () => {
    const { trace, points, params } = primary("CASH");
    const rows = points.map((p) => [p.x, p.y]);
    const size = (r: number[], from: number, to: number) =>
      curveRange(r, from, to);
    const all = rows.map((r) => size(r, 0, Math.PI));
    const low = Math.min(...all.map((v) => v[0])),
      high = Math.max(...all.map((v) => v[1]));
    const slices = Math.ceil((high - low) / params.epsilon),
      cells = 2 ** params.level;
    let most = 0;
    for (let a = 0; a < cells; a++) {
      const bounds = rows.map((r) =>
        size(r, (a * Math.PI) / cells, ((a + 1) * Math.PI) / cells),
      );
      for (let s = 0; s < slices; s++) {
        const from = low + (s * (high - low)) / slices,
          to = low + ((s + 1) * (high - low)) / slices;
        most = Math.max(
          most,
          bounds.filter(([l, h]) => l <= to && h >= from).length,
        );
      }
    }
    const first = trace.steps.findIndex((s) => s.kind === "density");
    expect(stateAt(trace, first + 1).focus).toHaveLength(most);
  });
  it("refuses data that is not two-dimensional", () => {
    expect(() =>
      go(
        "CASH",
        at([
          [0, 0],
          [1, 1],
        ]),
        {},
        {
          kind: "numeric",
          values: [
            [0, 0, 0],
            [1, 1, 1],
          ],
        },
      ),
    ).toThrow();
  });
});

describe("LMCLUS", () => {
  it("reproduces the worked example of the lesson", () => {
    const histogram = [4, 4, 0, 0, 4, 4],
      j = minimumError(histogram);
    expect(j[1].value).toBeCloseTo(1 + Math.log(1 / 3) + 2 * Math.log(2), 12);
    expect(j[1].value).toBeCloseTo(1.288, 3);
    expect(j[0].value).toBeCloseTo(2.32, 3);
    expect(j[1].discriminability).toBeCloseTo(24, 10);
    const cut = bestCut(histogram);
    expect(cut.bin).toBe(1);
    expect(cut.goodness).toBeCloseTo(24.8, 1);
  });
  it("cuts between two well separated heaps and nowhere in a flat histogram", () => {
    const cut = bestCut([3, 9, 4, 0, 0, 0, 2, 7, 11, 6, 2]);
    expect(cut.bin).toBeGreaterThanOrEqual(2);
    expect(cut.bin).toBeLessThanOrEqual(5);
    expect(bestCut(Array(12).fill(5)).goodness).toBeLessThan(cut.goodness / 10);
  });
  it("builds orthonormal bases and rejects dependent vectors", () => {
    const basis = orthonormal([
      [1, 2, 3],
      [0, 1, -1],
    ])!;
    const dot = (a: number[], b: number[]) =>
      a.reduce((s, v, j) => s + v * b[j], 0);
    expect(dot(basis[0], basis[0])).toBeCloseTo(1);
    expect(dot(basis[1], basis[1])).toBeCloseTo(1);
    expect(dot(basis[0], basis[1])).toBeCloseTo(0);
    expect(
      orthonormal([
        [1, 2],
        [2, 4],
      ]),
    ).toBeNull();
    expect(orthonormal([[0, 0]])).toBeNull();
  });
  it("gives the same clusters for shifted and enlarged data", () => {
    const { points, params, end } = primary("LMCLUS");
    const moved = points.map((p) => ({ x: 8 * p.x + 2, y: 8 * p.y - 1 }));
    expect(go("LMCLUS", moved, params).end.labels).toEqual(end.labels);
  });
});

describe("HiSC", () => {
  it("reproduces the worked example of the lesson", () => {
    const order = [0, 1, 2, 3, 4, 5],
      dims = [Infinity, 1, 0, 0, 1, 2];
    expect(runs(order, dims, 1)).toEqual([[0, 1, 2, 3, 4], [5]]);
    expect(runs(order, dims, 0)).toEqual([[0], [1, 2, 3], [4], [5]]);
  });
  it("splits the order into the components of every dimension level", () => {
    const { points, params, end } = primary("HiSC");
    const rows = points.map((p) => [p.x, p.y]);
    const tight = rows.map((p) => {
      const near = [...rows]
        .sort(
          (a, b) =>
            Math.hypot(a[0] - p[0], a[1] - p[1]) -
            Math.hypot(b[0] - p[0], b[1] - p[1]),
        )
        .slice(0, params.neighbors);
      return [0, 1].map(
        (j) =>
          near.reduce((s, q) => s + (q[j] - p[j]) ** 2, 0) / near.length <=
          params.alpha,
      );
    });
    const gap = (i: number, j: number, w: boolean[]) =>
      Math.hypot(...[0, 1].map((a) => (w[a] ? rows[i][a] - rows[j][a] : 0)));
    const dimension = (i: number, j: number) =>
      [0, 1].filter((a) => !(tight[i][a] && tight[j][a])).length +
      (Math.max(gap(i, j, tight[i]), gap(i, j, tight[j])) > params.epsilon
        ? 1
        : 0);
    const dims = end.order.map((i) => end.reach[i]);
    for (const level of [0, 1]) {
      const expected = components(
        rows.length,
        (i, j) => dimension(i, j) <= level,
      );
      const found = Array<number>(rows.length).fill(-1);
      runs(end.order, dims, level).forEach((ids, r) =>
        ids.forEach((i) => (found[i] = r)),
      );
      expect(compactLabels(found)).toEqual(compactLabels(expected));
      expect(new Set(expected).size).toBeGreaterThan(2);
    }
  });
});

describe("DiSH", () => {
  const rows = [
    [1, 0],
    [2, 0],
    [3, 0],
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 0],
    [0, 0],
    [0, 0],
  ];
  it("reproduces the worked example of the lesson", () => {
    const w = rows.map((_, i) => preference(rows, i, 0.1, 3));
    expect(w[6]).toEqual([true, true]);
    expect(w[0]).toEqual([false, true]);
    expect(w[3]).toEqual([true, false]);
    expect(free(both(w[6], w[0]))).toBe(1);
    expect(free(both(w[0], w[3]))).toBe(2);
    const { end, analysis } = go("DiSH", at(rows), { epsilon: 0.1, minPts: 3 });
    expect(end.labels).toEqual([0, 0, 0, 1, 1, 1, 2, 2, 2]);
    expect(analysis.table!.rows).toEqual([
      [3, 0, "1번·2번 축", 3, "1, 2"],
      [1, 1, "2번 축", 3, "없음"],
      [2, 1, "1번 축", 3, "없음"],
    ]);
  });
  it("gives the shared blob two parents where HiSC chains both lines", () => {
    const { analysis, points, end } = primary("DiSH");
    const blob = analysis.table!.rows.find((r) => r[1] === 0)!;
    expect(String(blob[4]).split(", ")).toHaveLength(2);
    const chained = go("HiSC", points).end;
    // Points at the far ends of the two lines.
    const left = points.reduce(
      (b, p, i) => (p.x < points[b].x && end.labels[i] >= 0 ? i : b),
      0,
    );
    const top = points.reduce(
      (b, p, i) => (p.y > points[b].y && end.labels[i] >= 0 ? i : b),
      0,
    );
    expect(end.labels[left]).not.toBe(end.labels[top]);
    expect(chained.labels[left]).toBe(chained.labels[top]);
  });
  it("does not depend on the order of the axes", () => {
    const { points, params, end } = primary("DiSH", 1);
    const swapped = go(
      "DiSH",
      points.map((p) => ({ x: p.y, y: p.x })),
      params,
    );
    expect(swapped.end.labels).toEqual(end.labels);
  });
});
