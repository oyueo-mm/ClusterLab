import { describe, expect, it } from "vitest";
import fixture from "./fixtures/density.json";
import { densityEngines } from ".";
import { densitySpecs } from "./specs";
import { kernelDensity } from "./denclue";
import { bulkLoad } from "./deliclu";
import { contour, heap, keepNumbers } from "./common";
import { DStreamModel } from "./dstream";
import { centre, CluStreamModel, deviation, weightedKMeans } from "./clustream";
import { Buckets, coreset, weightedPlusPlus, type Weighted } from "./streamkm";
import { sphere } from "./svc";
import { rectangleGap } from "./gdbscan";
import { sqDist } from "../kit";
import { random } from "../../math";
import { Recorder, stateAt } from "../../trace";
import { algorithmDefaults, type Params, type Point } from "../../types";
import { displayPoints, type Dataset } from "../../dataset";
import type { MoreId } from "../ids";
import { dataset, dataDefaults } from "../../../data/presets";
import { generateRecommended } from "../../../data/recommendations";

type Id = MoreId<"density">;
const line = (xs: number[]) => xs.map((x) => ({ x, y: 0 }));
const xy = (rows: number[][]) => rows.map(([x, y]) => ({ x, y }));
function solve(
  id: Id,
  points: Point[],
  params: Partial<Params> = {},
  input?: Dataset,
) {
  const r = new Recorder(points.length, id);
  densityEngines[id](points, { ...algorithmDefaults(id), ...params }, r, input);
  const end = stateAt(r.trace, r.trace.steps.length);
  if (end.analysis?.kind !== "steps") throw new Error("steps analysis missing");
  return { trace: r.trace, end, analysis: end.analysis };
}
const native = (id: Id, data: Dataset, params: Partial<Params> = {}) =>
  solve(id, displayPoints(data), params, data);
/** Same grouping of the chosen items, whatever the numbers are. */
function sameGroups(a: number[], b: number[], ids = a.map((_, i) => i)) {
  const name = (l: number[]) => {
    const seen = new Map<number, number>();
    return ids.map((i) => {
      if (l[i] < 0) return -1;
      if (!seen.has(l[i])) seen.set(l[i], seen.size);
      return seen.get(l[i])!;
    });
  };
  expect(name(a)).toEqual(name(b));
}
const coreIds = (roles: string[]) =>
  roles.flatMap((v, i) => (v === "core" ? [i] : []));
const varied = xy(fixture.varied),
  moons = xy(fixture.moons);

describe("shared pieces", () => {
  it("the heap sorts and keeps the order of equal keys", () => {
    const q = heap<number>(),
      rng = random(3),
      keys = Array.from({ length: 300 }, () => Math.floor(rng() * 40));
    keys.forEach((k, i) => q.push(k, i));
    const out = keys.map(() => q.pop());
    expect(out.map((v) => [v.key, v.value])).toEqual(
      keys.map((k, i) => [k, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    );
  });
  it("marching squares closes a circle of the right length", () => {
    const lines = contour(
      (x, y) => 1 - Math.hypot(x, y),
      { x: -2, y: -2, w: 4, h: 4 },
      0.5,
      80,
    );
    expect(lines).toHaveLength(1);
    expect(lines[0][0]).toEqual(lines[0].at(-1));
    const length = lines[0]
      .slice(1)
      .reduce(
        (s, p, i) => s + Math.hypot(p.x - lines[0][i].x, p.y - lines[0][i].y),
        0,
      );
    expect(length).toBeCloseTo(Math.PI, 2);
  });
  it("groups keep the number most of their members had", () => {
    expect(
      keepNumbers([
        [2, 2, 0],
        [0, 0],
        [-1, -1],
      ]),
    ).toEqual([2, 0, 1]);
  });
  it("every engine runs on two points, copies and K above n", () => {
    const copies = Array.from({ length: 7 }, () => ({ x: 0.4, y: 0.6 }));
    for (const id of Object.keys(densityEngines) as Id[]) {
      if (id === "ST-DBSCAN") continue;
      for (const points of [
        line([0, 1]),
        copies,
        [...copies, { x: 0.9, y: 0.1 }],
      ]) {
        const { end, trace } = solve(id, points, { k: 12 });
        expect(end.labels.every((l) => l >= -1)).toBe(true);
        expect(trace.steps.length).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it("final labels are compact on all recommended datasets", () => {
    for (const [id, spec] of Object.entries(densitySpecs) as [
      Id,
      (typeof densitySpecs)[Id],
    ][]) {
      const r = spec.recommend;
      for (const [name, extra] of [
        [r.primary, {}],
        [r.extra, r.extraParams],
        [r.limit, r.limitParams],
      ] as const) {
        const data = generateRecommended(name, { count: r.count }),
          { end, trace } = solve(
            id,
            displayPoints(data),
            { ...r.params, ...extra },
            spec.inputs.includes(data.kind) ? data : undefined,
          );
        const used = [...new Set(end.labels.filter((l) => l >= 0))].sort(
          (a, b) => a - b,
        );
        expect(used, `${id} ${name}`).toEqual(used.map((_, i) => i));
        expect(trace.steps.length).toBeLessThanOrEqual(400);
      }
    }
  });
});

describe("SNN Clustering", () => {
  it("reproduces the worked example of the lesson", () => {
    const { end, trace } = solve(
      "SNN Clustering",
      line([0, 1, 2, 5, 10, 11, 12]),
      { neighbors: 2, epsilon: 1, minPts: 2 },
    );
    expect(end.labels).toEqual([0, 0, 0, -1, 1, 1, 1]);
    const graph = trace.steps.find((s) => s.kind === "graph")!.patch.edges!;
    expect(graph).toHaveLength(6);
    expect(graph.every((e) => e.weight === 1)).toBe(true);
  });
  it("matches scikit-learn's DBSCAN on the shared-neighbour matrix", () => {
    const [neighbors, epsilon, minPts] = fixture.snn.params,
      { end } = solve("SNN Clustering", varied, { neighbors, epsilon, minPts });
    expect(coreIds(end.roles)).toEqual(fixture.snn.core);
    sameGroups(end.labels, fixture.snn.labels, fixture.snn.core);
    expect(end.labels.map((l) => l < 0)).toEqual(
      fixture.snn.labels.map((l) => l < 0),
    );
  });
});

describe("DENCLUE", () => {
  it("reproduces the worked example of the lesson", () => {
    const f = kernelDensity(
      [
        [0, 0],
        [1, 0],
      ],
      1,
    );
    expect(f.climb([0, 0])[0]).toBeCloseTo(0.3775, 4);
    expect(f.at([0.5, 0])).toBeCloseTo(0.1405, 4);
    const run = (densityThreshold: number) =>
      solve("DENCLUE", line([0, 1]), { bandwidth: 1, densityThreshold }).end;
    expect(run(0.1).labels).toEqual([0, 0]);
    expect(run(0.1).centers[0].x).toBeCloseTo(0.5, 2);
    expect(run(0.2).labels).toEqual([-1, -1]);
  });
  it("never goes down while climbing and stops at a flat place", () => {
    const f = kernelDensity(fixture.moons, 0.04);
    for (const start of fixture.moons.slice(0, 30)) {
      let x = start,
        before = f.at(x);
      for (let i = 0; i < 400; i++) {
        x = f.climb(x);
        const now = f.at(x);
        expect(now).toBeGreaterThanOrEqual(before - 1e-10);
        before = now;
      }
      expect(Math.sqrt(sqDist(f.climb(x), x))).toBeLessThan(1e-4);
    }
  });
  it("matches scikit-learn's density and the regions above ξ found on a fine grid", () => {
    const { h, xi, values, region } = fixture.density,
      f = kernelDensity(fixture.varied, h);
    fixture.varied.forEach((row, i) =>
      expect(f.at(row)).toBeCloseTo(values[i], 6),
    );
    const { end } = solve("DENCLUE", varied, {
        bandwidth: h,
        densityThreshold: xi,
      }),
      inside = region.flatMap((v, i) => (v ? [i] : []));
    expect(inside.length).toBeGreaterThan(80);
    sameGroups(end.labels, region, inside);
  });
});

describe("LSDBC", () => {
  it("reproduces the worked example of the lesson", () => {
    const wide = solve("LSDBC", line([0, 1, 2, 3, 8]), {
      neighbors: 2,
      alpha: 2,
    }).end;
    expect(wide.labels).toEqual([0, 0, 0, 0, -1]);
    expect(wide.roles).toEqual(["core", "core", "core", "core", "noise"]);
    const narrow = solve("LSDBC", line([0, 1, 2, 3, 8]), {
      neighbors: 2,
      alpha: 1,
    }).end;
    expect(narrow.roles).toEqual(["border", "core", "core", "border", "noise"]);
  });
  it("matches the sets reached from each density peak in scipy's graph search", () => {
    const [neighbors, alpha] = fixture.lsdbc.params;
    expect(solve("LSDBC", varied, { neighbors, alpha }).end.labels).toEqual(
      fixture.lsdbc.labels,
    );
  });
});

describe("DeLiClu", () => {
  it("reproduces the worked example of the lesson", () => {
    const { end } = solve("DeLiClu", line([0, 1, 3, 10]), {
      minPts: 2,
      threshold: 3,
    });
    expect(end.core).toEqual([1, 1, 2, 7]);
    expect(end.order).toEqual([0, 1, 2, 3]);
    expect(end.reach).toEqual([Infinity, 1, 2, 7]);
    expect(end.labels).toEqual([0, 0, 0, -1]);
  });
  it("always takes the point with the least reachability, by exhaustive check", () => {
    const { end, analysis } = solve("DeLiClu", varied, { minPts: 5 }),
      rows = fixture.varied;
    end.core.forEach((v, i) =>
      expect(v).toBeCloseTo(fixture.optics.core[i], 8),
    );
    expect([...end.order].sort((a, b) => a - b)).toEqual(
      varied.map((_, i) => i),
    );
    // Many points tie at a core distance, so any order that is greedy at each step is valid.
    end.order.forEach((p, step) => {
      if (!step) return;
      const before = end.order.slice(0, step),
        reach = (q: number) =>
          Math.min(
            ...before.map((b) =>
              Math.max(end.core[b], Math.sqrt(sqDist(rows[b], rows[q]))),
            ),
          );
      expect(end.reach[p]).toBeCloseTo(reach(p), 10);
      expect(end.reach[p]).toBeCloseTo(
        Math.min(...end.order.slice(step).map(reach)),
        10,
      );
    });
    // The closest-pair ranking must save work over measuring every ordered pair.
    expect(analysis.facts!["잰 거리"]).toBeLessThan(rows.length ** 2 / 2);
    expect(
      end.tree.filter((v) => v.parent === undefined).map((v) => v.size),
    ).toEqual([115]);
  });
  it("cut at any height, keeps the cores of scikit-learn's DBSCAN together", () => {
    for (const { cut, labels, core } of fixture.optics.cuts)
      sameGroups(
        solve("DeLiClu", varied, { minPts: 5, threshold: cut }).end.labels,
        labels,
        core,
      );
  });
  it("packs every row into one leaf of equal depth", () => {
    const depths = new Set<number>(),
      seen: number[] = [];
    const walk = (v: ReturnType<typeof bulkLoad>, depth: number) => {
      if (!v.kids.length) {
        depths.add(depth);
        seen.push(...v.rows);
        expect(v.rows.length).toBeLessThanOrEqual(6);
      }
      v.kids.forEach((k) => {
        k.lo.forEach((x, j) => expect(x).toBeGreaterThanOrEqual(v.lo[j]));
        k.hi.forEach((x, j) => expect(x).toBeLessThanOrEqual(v.hi[j]));
        walk(k, depth + 1);
      });
    };
    walk(bulkLoad(fixture.varied), 0);
    expect(depths.size).toBe(1);
    expect(seen.sort((a, b) => a - b)).toEqual(varied.map((_, i) => i));
  });
});

describe("Generalized DBSCAN", () => {
  it("reproduces the worked example of the lesson", () => {
    const values = [
      [0, 0, 4, 4],
      [4, 0, 2, 2],
      [9, 0, 1, 1],
    ];
    expect(rectangleGap(values[0], values[1])).toBe(1);
    expect(rectangleGap(values[1], values[2])).toBe(3.5);
    const run = (selection: string, minWeight: number) =>
      native(
        "Generalized DBSCAN",
        { kind: "numeric", values },
        { epsilon: 1, selection, minWeight },
      ).end.labels;
    expect(run("area", 2)).toEqual([0, 0, -1]);
    expect(run("count", 3)).toEqual([-1, -1, -1]);
  });
  it("matches scikit-learn's weighted DBSCAN on the gaps between rectangles", () => {
    const { rows, eps, min, labels, core } = fixture.rectangles,
      { end } = native(
        "Generalized DBSCAN",
        { kind: "numeric", values: rows },
        { epsilon: eps, minWeight: min, selection: "area" },
      );
    expect(coreIds(end.roles)).toEqual(core);
    sameGroups(end.labels, labels, core);
    expect(end.labels.map((l) => l < 0)).toEqual(labels.map((l) => l < 0));
  });
  it("becomes plain DBSCAN for points that each weigh one", () => {
    const { eps, labels, core } = fixture.variedDbscan,
      { end } = solve("Generalized DBSCAN", varied, {
        epsilon: eps,
        minWeight: 4,
      });
    expect(coreIds(end.roles)).toEqual(core);
    sameGroups(end.labels, labels, core);
  });
});

describe("GriDBSCAN", () => {
  it("reproduces the worked example of the lesson", () => {
    const { end, analysis, trace } = solve("GriDBSCAN", line([0, 1, 2, 3]), {
      epsilon: 1,
      minPts: 2,
      gridBins: 2,
    });
    expect(end.labels).toEqual([0, 0, 0, 0]);
    expect(analysis.facts!["잰 거리"]).toBe(18);
    expect(trace.steps.filter((s) => s.kind === "merge")).toHaveLength(1);
  });
  it("keeps scikit-learn's DBSCAN cores, core partition and noise for any grid", () => {
    for (const [points, expected] of [
      [moons, fixture.moonsDbscan],
      [varied, fixture.variedDbscan],
    ] as const)
      for (const gridBins of [1, 2, 3, 5, 9, 16]) {
        const { end } = solve("GriDBSCAN", points, {
          epsilon: expected.eps,
          minPts: 4,
          gridBins,
        });
        expect(coreIds(end.roles)).toEqual(expected.core);
        sameGroups(end.labels, expected.labels, expected.core);
        expect(end.labels.map((l) => l < 0)).toEqual(
          expected.labels.map((l) => l < 0),
        );
      }
  });
  it("keeps the partition when points lie exactly ε apart across cells", () => {
    const points = dataset("grid", { ...dataDefaults, count: 100, noise: 0 }),
      labels = (gridBins: number) =>
        solve("GriDBSCAN", points, {
          epsilon: 0.84 / 9 + 1e-12,
          minPts: 3,
          gridBins,
        }).end.labels;
    for (const bins of [2, 3, 7]) sameGroups(labels(bins), labels(1));
  });
});

describe("ST-DBSCAN", () => {
  const events: Dataset = {
    kind: "numeric",
    values: [
      [0, 0, 0, 10],
      [0.5, 0, 1, 11],
      [1, 0, 2, 14],
      [1.5, 0, 30, 14],
    ],
  };
  it("reproduces the worked example of the lesson", () => {
    const base = { epsilon: 0.6, epsilon2: 5, maxAge: 5, minPts: 2 };
    expect(
      native("ST-DBSCAN", events, { ...base, delta: 3 }).end.labels,
    ).toEqual([0, 0, 1, -1]);
    expect(
      native("ST-DBSCAN", events, { ...base, delta: 5 }).end.labels,
    ).toEqual([0, 0, 0, -1]);
  });
  it("without the cluster-mean rule equals scikit-learn's DBSCAN over the joint limits", () => {
    const { rows, labels, core } = fixture.events,
      { end } = native(
        "ST-DBSCAN",
        { kind: "numeric", values: rows },
        { epsilon: 0.12, epsilon2: 4, maxAge: 8, minPts: 4, delta: 1e9 },
      );
    expect(coreIds(end.roles)).toEqual(core);
    sameGroups(end.labels, labels, core);
    expect(end.labels.map((l) => l < 0)).toEqual(labels.map((l) => l < 0));
  });
  it("splits the two crossing tracks that a purely spatial radius joins", () => {
    const data = generateRecommended("density-crossing", { count: 160 }),
      track = (i: number) => (i % 8 < 3 ? 0 : i % 8 < 6 ? 1 : -1),
      ids = Array.from({ length: 160 }, (_, i) => i).filter(
        (i) => track(i) >= 0,
      );
    const split = native("ST-DBSCAN", data).end.labels,
      joined = native("ST-DBSCAN", data, {
        maxAge: 1000,
        epsilon2: 1000,
        delta: 1000,
      }).end.labels;
    sameGroups(
      split,
      split.map((_, i) => track(i)),
      ids,
    );
    expect(new Set(ids.map((i) => joined[i])).size).toBe(1);
  });
  it("refuses data without a time column", () => {
    expect(() => solve("ST-DBSCAN", line([0, 1, 2]))).toThrow(/시각/);
  });
});

describe("D-Stream", () => {
  it("reproduces the worked example of the lesson", () => {
    const m = new DStreamModel(4, 2, 0.5, 3, 0.8);
    expect([m.dense, m.sparse, m.gap]).toEqual([0.375, 0.1, 1]);
    m.insert([0, 0], 1);
    expect(m.insert([0, 0], 3).density).toBe(1.25);
    expect(m.densityAt(m.grids.get("0,0")!, 5)).toBeCloseTo(0.3125);
  });
  it("keeps exactly the faded count of the arrivals in every cell", () => {
    const fade = 0.9,
      m = new DStreamModel(5, 2, fade, 3, 0.8),
      rng = random(4),
      seen: { key: string; time: number }[] = [];
    let time = 0;
    for (let i = 0; i < 200; i++) {
      time += Math.floor(rng() * 3);
      const index = [Math.floor(rng() * 5), Math.floor(rng() * 5)];
      m.insert(index, time);
      seen.push({ key: index.join(","), time });
    }
    for (const g of m.grids.values())
      expect(m.densityAt(g, time)).toBeCloseTo(
        seen
          .filter((v) => v.key === g.key)
          .reduce((s, v) => s + fade ** (time - v.time), 0),
        9,
      );
  });
  it("removes a silent cell only at the inspection after its mark", () => {
    const m = new DStreamModel(4, 2, 0.8, 3, 0.8);
    m.insert([0, 0], 1);
    const events: string[] = [];
    for (let t = 2; t < 40 && m.grids.size; t++) {
      const marked = m.grids.get("0,0")!.sporadic,
        gone = m.inspect(t);
      if (gone.length) events.push(marked ? "removed after mark" : "too early");
    }
    expect(events).toEqual(["removed after mark"]);
  });
  it("final clusters are the connected dense cells found by flood fill", () => {
    const data = generateRecommended("density-stream-shift", { count: 300 });
    if (data.kind !== "stream") throw new Error("stream expected");
    const p = algorithmDefaults("D-Stream"),
      rows = data.samples.map((s) => s.values),
      lo = [0, 1].map((j) => Math.min(...rows.map((v) => v[j]))),
      hi = [0, 1].map((j) => Math.max(...rows.map((v) => v[j])));
    const cell = rows.map((v) =>
      v.map((x, j) =>
        Math.min(
          p.gridBins - 1,
          Math.floor((p.gridBins * (x - lo[j])) / (hi[j] - lo[j])),
        ),
      ),
    );
    const density = Array.from({ length: p.gridBins }, () =>
      Array(p.gridBins).fill(0),
    ) as number[][];
    cell.forEach(([a, b], i) => (density[a][b] += p.damping ** (299 - i)));
    const limit = p.upperThreshold / (p.gridBins ** 2 * (1 - p.damping)),
      group = density.map((row) => row.map(() => -1));
    let count = 0;
    const fill = (a: number, b: number) => {
      if (!(density[a]?.[b] >= limit) || group[a][b] >= 0) return;
      group[a][b] = count;
      for (const [x, y] of [
        [a + 1, b],
        [a - 1, b],
        [a, b + 1],
        [a, b - 1],
      ])
        fill(x, y);
    };
    density.forEach((row, a) =>
      row.forEach((v, b) => {
        if (v >= limit && group[a][b] < 0) {
          fill(a, b);
          count++;
        }
      }),
    );
    const { end } = native("D-Stream", data),
      expected = cell.map(([a, b]) => group[a][b]),
      dense = expected.flatMap((v, i) => (v >= 0 ? [i] : []));
    expect(count).toBe(3);
    sameGroups(end.labels, expected, dense);
    expect(new Set(end.labels.filter((l) => l >= 0)).size).toBe(count);
  });
});

describe("CluStream", () => {
  it("reproduces the worked example of the lesson", () => {
    const fresh = () => {
      const m = new CluStreamModel(3, 2, 100);
      m.start([[0], [2], [4], [40]], [1, 2, 3, 3], [0, 0, 0, 1]);
      return m;
    };
    const m = fresh();
    expect(m.micros[0]).toMatchObject({
      n: 3,
      linear: [6],
      square: [20],
      time: 6,
      timeSquare: 14,
    });
    expect(centre(m.micros[0])).toEqual([2]);
    expect(deviation(m.micros[0])).toBeCloseTo(1.633, 3);
    expect(m.insert([5], 4).kind).toBe("absorb");
    expect(fresh().insert([6], 4).kind).toBe("create");
  });
  it("sums stay exact and a past snapshot subtracts to exactly the later points", () => {
    const rng = random(9),
      m = new CluStreamModel(8, 2, 1e9),
      rows = Array.from({ length: 200 }, () => [rng(), rng()]);
    m.start(
      rows.slice(0, 16),
      rows.slice(0, 16).map((_, i) => i + 1),
      rows.slice(0, 16).map((_, i) => i % 8),
    );
    for (let i = 16; i < 200; i++) {
      m.insert(rows[i], i + 1);
      m.store(i + 1);
      expect(m.micros.length).toBeLessThanOrEqual(8);
    }
    const total = (list: typeof m.micros) => ({
      n: list.reduce((s, v) => s + v.n, 0),
      x: list.reduce((s, v) => s + v.linear[0], 0),
      yy: list.reduce((s, v) => s + v.square[1], 0),
    });
    const check = (list: typeof m.micros, from: number) => {
      const t = total(list),
        part = rows.slice(from);
      expect(t.n).toBe(part.length);
      expect(t.x).toBeCloseTo(
        part.reduce((s, v) => s + v[0], 0),
        8,
      );
      expect(t.yy).toBeCloseTo(
        part.reduce((s, v) => s + v[1] ** 2, 0),
        8,
      );
    };
    check(m.micros, 0);
    const past = m.since(200 - 40);
    expect(past.from).toBeLessThanOrEqual(160);
    expect(past.from).toBeGreaterThan(80);
    check(past.micros, past.from);
    // Pyramid: far fewer snapshots than ticks.
    expect(m.stored).toBeLessThanOrEqual(5 * 8);
  });
  it("k-means on weights equals k-means on repeated rows", () => {
    const rows = [[0], [1], [10], [12]],
      best = weightedKMeans(rows, [3, 1, 1, 1], 2, random(1));
    expect(best.centers.flat().sort((a, b) => a - b)).toEqual([0.25, 11]);
    expect(best.cost).toBeCloseTo(3 * 0.0625 + 0.5625 + 2);
  });
  it("finds the three groups that are alive in the horizon", () => {
    const { end } = native(
      "CluStream",
      generateRecommended("density-stream-shift", { count: 300 }),
    );
    const recent = Array.from({ length: 140 }, (_, i) => 160 + i).filter(
      (i) => i % 17 !== 16,
    );
    sameGroups(
      end.labels,
      end.labels.map((_, i) => i % 3),
      recent,
    );
  });
});

describe("StreamKM++", () => {
  it("reproduces the worked example of the lesson", () => {
    const rows = [[0], [1], [10], [11]],
      draws = [0, 0.99];
    const small = coreset(
      rows,
      rows.map((_, i) => ({ i, w: 1 })),
      2,
      () => draws.shift()!,
    );
    expect(small).toEqual([
      { i: 0, w: 2 },
      { i: 3, w: 2 },
    ]);
  });
  it("buckets follow binary counting and no weight is lost", () => {
    const rows = fixture.blobs.rows,
      m = 10,
      b = new Buckets(m),
      rng = random(2);
    for (let i = 0; i < 300; i++) {
      b.full[0].push({ i, w: 1 });
      b.carry((items) => coreset(rows, items, m, rng));
      expect(b.items.reduce((s, v) => s + v.w, 0)).toBe(i + 1);
      const blocks = Math.floor((i + 1) / m);
      b.full.slice(1).forEach((v, level) => {
        expect(v.length).toBe((blocks >> level) & 1 ? m : 0);
      });
    }
  });
  it("the coreset estimates the k-means cost of any centres", () => {
    const rows = fixture.blobs.rows,
      all: Weighted[] = rows.map((_, i) => ({ i, w: 1 })),
      small = coreset(rows, all, 60, random(5)),
      rng = random(6);
    const cost = (items: Weighted[], centers: number[][]) =>
      items.reduce(
        (s, v) =>
          s + v.w * Math.min(...centers.map((c) => sqDist(rows[v.i], c))),
        0,
      );
    for (let t = 0; t < 20; t++) {
      const centers = Array.from({ length: 4 }, () => [rng(), rng()]);
      const ratio = cost(small, centers) / cost(all, centers);
      expect(ratio).toBeGreaterThan(0.8);
      expect(ratio).toBeLessThan(1.2);
    }
    expect(weightedPlusPlus(rows, all, 4, random(1), 20).cost).toBeCloseTo(
      fixture.blobs.inertia,
      3,
    );
  });
  it("stays close to scikit-learn's best k-means on the full data", () => {
    for (let seed = 0; seed < 6; seed++) {
      const { trace } = solve("StreamKM++", xy(fixture.blobs.rows), {
        k: 4,
        sampleSize: 40,
        seed,
      });
      const cost = trace.steps.at(-1)!.result!.cost as number;
      expect(cost).toBeGreaterThanOrEqual(fixture.blobs.inertia - 1e-6);
      expect(cost).toBeLessThan(1.25 * fixture.blobs.inertia);
    }
  });
});

describe("Support Vector Clustering", () => {
  it("reproduces the worked example of the lesson", () => {
    const rows = [
      [0, 0],
      [1, 0],
    ];
    const near = sphere(rows, 1, 1);
    expect(near.beta).toEqual([0.5, 0.5]);
    expect(near.model.radius).toBeCloseTo((1 - Math.exp(-1)) / 2, 8);
    expect(near.model.level).toBeCloseTo(0.684, 3);
    expect(near.model.cross([0.5, 0])).toBeCloseTo(0.7788, 4);
    const run = (gamma: number) =>
      solve("Support Vector Clustering", line([0, 1]), { gamma, fraction: 0 })
        .end.labels;
    expect(run(1)).toEqual([0, 0]);
    expect(run(4)).toEqual([0, 1]);
  });
  it("solves the same dual as scikit-learn's OneClassSVM", () => {
    const { nu, gamma, beta, decision } = fixture.oneClass,
      rows = fixture.moons,
      cap = 1 / (nu * rows.length),
      mine = sphere(rows, gamma, cap);
    mine.beta.forEach((b, i) => expect(b).toBeCloseTo(beta[i], 4));
    rows.forEach((x, i) =>
      expect(mine.model.cross(x) - mine.model.level).toBeCloseTo(
        decision[i],
        4,
      ),
    );
    expect(mine.beta.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });
  it("leaves at most the allowed share outside and separates the moons", () => {
    const points = dataset("moons", { ...dataDefaults, count: 120 }),
      { end } = solve("Support Vector Clustering", points, { fraction: 0.05 });
    expect(end.labels.filter((l) => l < 0).length).toBeLessThanOrEqual(6);
    const inside = end.labels.flatMap((l, i) => (l >= 0 ? [i] : []));
    sameGroups(
      end.labels,
      end.labels.map((_, i) => i % 2),
      inside,
    );
  });
});
