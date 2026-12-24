import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { random } from "../../math";
import { algorithmDefaults, type Params, type Point } from "../../types";
import type { Dataset } from "../../dataset";
import type { MoreId } from "../ids";
import type { StepsAnalysis } from "../stepsTypes";
import { dataset, dataDefaults } from "../../../data/presets";
import { gridDatasets } from "../../../data/more/grid";
import { chiSquareTail, poissonTail } from "./common";
import { combine, type CellStatistics } from "./sting";
import { transform, transform2d } from "./wavecluster";
import { featureOf, leastSpread, unite } from "./orclus";
import { candidates, dbscanIn } from "./subclu";
import { preferences, weightedSquare } from "./predecon";
import { plan, quality } from "./doc";
import { coresOf, exceeds, markBins, signatures, type Interval } from "./p3c";
import reference from "./fixtures/reference.json";

const numeric = (values: number[][]): Dataset => ({ kind: "numeric", values });
function finish(
  id: MoreId<"grid">,
  source: Point[] | number[][],
  params: Partial<Params> = {},
) {
  const o = { ...algorithmDefaults(id), ...params };
  const trace = Array.isArray(source[0])
    ? run(id, [], o, numeric(source as number[][]))
    : run(id, source as Point[], o);
  const state = stateAt(trace, trace.steps.length);
  return { trace, state, analysis: state.analysis as StepsAnalysis };
}
const make = (id: string, count: number, seed = 42) => {
  const data = gridDatasets.find((d) => d.id === id)!.generate(seed, count, 0);
  if (data.kind !== "numeric") throw new Error("numeric expected");
  return data.values;
};
/** Pairs on which two labelings agree; -1 is a singleton of its own. */
function samePartition(a: number[], b: number[], only?: number[]) {
  const ids = only ?? a.map((_, i) => i);
  return ids.every((i) =>
    ids.every(
      (j) => (a[i] >= 0 && a[i] === a[j]) === (b[i] >= 0 && b[i] === b[j]),
    ),
  );
}
/** Share of rows of planted group g that carry the majority label of the group. */
function recovery(labels: number[], groups: number[]) {
  const used = new Set<number>();
  return Math.min(
    ...[...new Set(groups)]
      .filter((g) => g >= 0)
      .map((g) => {
        const ids = groups.flatMap((v, i) => (v === g ? [i] : []));
        const counts = new Map<number, number>();
        for (const i of ids)
          counts.set(labels[i], (counts.get(labels[i]) ?? 0) + 1);
        const [label, n] = [...counts].sort((p, q) => q[1] - p[1])[0];
        if (label < 0 || used.has(label)) return 0;
        used.add(label);
        return n / ids.length;
      }),
  );
}
const planted = (n: number, noiseEvery = 0) =>
  Array.from({ length: n }, (_, i) =>
    noiseEvery && i % noiseEvery === noiseEvery - 1 ? -1 : i % 3,
  );

describe("distribution tails", () => {
  it("match scipy", () => {
    for (const [x, k, p] of reference.chi2)
      expect(Math.abs(chiSquareTail(x, k) / p - 1)).toBeLessThan(1e-9);
    for (const [k, m, p] of reference.poisson)
      expect(Math.abs(poissonTail(k, m) / p - 1)).toBeLessThan(1e-9);
  });
});

describe("STING", () => {
  const example = [
    { x: 0, y: 0 },
    { x: 0.5, y: 0.5 },
    { x: 1.5, y: 0.5 },
    { x: 4, y: 4 },
  ];
  it("reproduces the worked example of the lesson", () => {
    const { state, trace } = finish("STING", example, {
      level: 2,
      densityThreshold: 2,
      minPts: 3,
    });
    expect(state.labels).toEqual([0, 0, 0, -1]);
    const seen = trace.steps
      .flatMap((s) => s.analysisDelta?.changes ?? [])
      .filter((c) => c.key === "facts")
      .map((c) => c.after as Record<string, number>)
      .find((f) => f["살피는 거리 d"])!;
    expect(seen["살피는 거리 d"]).toBeCloseTo(Math.sqrt(3 / (0.5 * Math.PI)));
    expect(seen["원 안 필요한 점"]).toBeCloseTo(2.5);
  });
  it("derives parent statistics that equal those of the raw points", () => {
    const p = dataset("overlap", { ...dataDefaults, count: 90 });
    const direct = (ids: Point[]): CellStatistics =>
      combine(
        ids.map((q) => ({
          n: 1,
          mean: [q.x, q.y],
          deviation: [0, 0],
          min: [q.x, q.y],
          max: [q.x, q.y],
        })),
      );
    const nested = combine([
      combine([direct(p.slice(0, 7)), direct(p.slice(7, 30))]),
      direct([]),
      direct(p.slice(30)),
    ]);
    const xs = p.map((q) => q.x),
      mean = xs.reduce((a, b) => a + b, 0) / 90;
    expect(nested.n).toBe(90);
    expect(nested.mean[0]).toBeCloseTo(mean, 12);
    expect(nested.deviation[0]).toBeCloseTo(
      Math.sqrt(xs.reduce((s, v) => s + (v - mean) ** 2, 0) / 90),
      12,
    );
    expect(nested.min[0]).toBe(Math.min(...xs));
    expect(nested.max[0]).toBe(Math.max(...xs));
  });
  it("equals density connection of cells computed without the hierarchy", () => {
    for (const id of ["outliers", "density", "moons"]) {
      const p = dataset(id, { ...dataDefaults, count: 150 }),
        m = 16,
        f = 4;
      const { state } = finish("STING", p, {
        level: 4,
        densityThreshold: 2,
        minPts: f,
      });
      const lo = (k: "x" | "y") => Math.min(...p.map((q) => q[k])),
        hi = (k: "x" | "y") => Math.max(...p.map((q) => q[k])),
        side = Math.max(hi("x") - lo("x"), hi("y") - lo("y")),
        ox = (lo("x") + hi("x") - side) / 2,
        oy = (lo("y") + hi("y") - side) / 2,
        l = side / m,
        c = (2 * 150) / side ** 2,
        d = Math.max(l, Math.sqrt(f / (c * Math.PI)));
      const cell = p.map((q) => [
        Math.max(0, Math.min(m - 1, Math.floor((q.x - ox) / l))),
        Math.max(0, Math.min(m - 1, Math.floor((q.y - oy) / l))),
      ]);
      const close = (a: number[], b: number[]) =>
        Math.hypot(a[0] - b[0], a[1] - b[1]) * l <= d + 1e-12;
      let disc = 0;
      for (let x = -m; x <= m; x++)
        for (let y = -m; y <= m; y++) if (close([x, y], [0, 0])) disc++;
      // A cell counts only when it is dense itself; its disc must be dense as well.
      const relevant = cell.map(
          (a) =>
            cell.filter((b) => a[0] === b[0] && a[1] === b[1]).length >=
            c * l * l - 1e-9,
        ),
        core = cell.map(
          (a, i) =>
            relevant[i] &&
            cell.filter((b) => close(a, b)).length >= c * l * l * disc - 1e-9,
        );
      const ids = core.flatMap((v, i) => (v ? [i] : []));
      const parent = p.map((_, i) => i);
      for (let pass = 0; pass < p.length; pass++)
        for (const i of ids)
          for (const j of ids)
            if (close(cell[i], cell[j]))
              parent[i] = parent[j] = Math.min(parent[i], parent[j]);
      expect(samePartition(state.labels, parent, ids)).toBe(true);
      cell.forEach((a, i) => {
        expect(state.labels[i] >= 0).toBe(
          relevant[i] && ids.some((j) => close(a, cell[j])),
        );
      });
    }
  });
});

describe("WaveCluster", () => {
  it("reproduces the worked example of the lesson", () => {
    const { low, high } = transform([0, 0, 4, 4, 0, 0, 0, 0]);
    expect(low).toEqual([-0.5, 4, 0.5, 0]);
    expect(high).toEqual([-2, 2, 0, 0]);
  });
  it("equals the lifting form of the CDF (2,2) transform", () => {
    const rng = random(3),
      x = Array.from({ length: 32 }, () => Math.floor(rng() * 9));
    const at = (i: number) => x[i] ?? 0,
      detail = (i: number) => at(2 * i + 1) - (at(2 * i) + at(2 * i + 2)) / 2;
    const { low, high } = transform(x);
    for (let i = 0; i < 16; i++) {
      expect(high[i]).toBeCloseTo(detail(i), 12);
      expect(low[i]).toBeCloseTo(
        at(2 * i) + (detail(i - 1) + detail(i)) / 4,
        12,
      );
    }
    const grid = Array.from({ length: 8 }, (_, y) => x.slice(y, y + 8)),
      turned = grid[0].map((_, j) => grid.map((row) => row[j])),
      a = transform2d(grid),
      b = transform2d(turned);
    a.LL.forEach((row, y) =>
      row.forEach((v, k) => expect(v).toBeCloseTo(b.LL[k][y], 12)),
    );
  });
  it("labels connected strong units and ignores the order of the points", () => {
    const p = dataset("moons", { ...dataDefaults, count: 240 }),
      a = finish("WaveCluster", p).state.labels,
      b = finish("WaveCluster", [...p].reverse()).state.labels.reverse();
    expect(samePartition(a, b)).toBe(true);
    expect(
      recovery(
        a,
        p.map((_, i) => i % 2),
      ),
    ).toBeGreaterThan(0.75);
  });
});

describe("BANG", () => {
  it("reproduces the worked example of the lesson", () => {
    const { state, analysis } = finish(
      "BANG",
      [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.5 },
        { x: 1, y: 1 },
        { x: 4, y: 4 },
      ],
      { minPts: 2, level: 4, densityThreshold: 1.2 },
    );
    expect(state.labels).toEqual([0, 0, -1, -1]);
    expect(analysis.bars!.values[0]).toBeCloseTo(1 / 0.25);
    expect(analysis.bars!.values[1]).toBeCloseTo(1 / 7 / 0.25);
  });
  it("keeps every block within capacity and matches a flood fill", () => {
    const p = dataset("density", { ...dataDefaults, count: 150 }),
      level = 10,
      m = 32,
      capacity = 5;
    const { state, analysis } = finish("BANG", p, {
      level,
      minPts: capacity,
      densityThreshold: 1,
    });
    const xs = p.map((q) => q.x),
      ys = p.map((q) => q.y),
      span = Math.max(
        Math.max(...xs) - Math.min(...xs),
        Math.max(...ys) - Math.min(...ys),
      ),
      ox = (Math.min(...xs) + Math.max(...xs) - span) / 2,
      oy = (Math.min(...ys) + Math.max(...ys) - span) / 2,
      unit = span / m;
    // Rebuild ownership from the drawn rectangles: the smallest one wins.
    const cells = analysis.cells!,
      owner = Array.from({ length: m * m }, (_, k) => {
        const x = ox + ((k % m) + 0.5) * unit,
          y = oy + (Math.floor(k / m) + 0.5) * unit;
        let best = -1;
        cells.forEach((c, i) => {
          if (
            x > c.x &&
            x < c.x + c.w &&
            y > c.y &&
            y < c.y + c.h &&
            (best < 0 || c.w * c.h <= cells[best].w * cells[best].h)
          )
            best = i;
        });
        return best;
      });
    const home = p.map(
      (q) =>
        owner[
          Math.min(m - 1, Math.floor((q.y - oy) / unit)) * m +
            Math.min(m - 1, Math.floor((q.x - ox) / unit))
        ],
    );
    const count = cells.map((_, i) => home.filter((h) => h === i).length),
      area = cells.map((_, i) => owner.filter((h) => h === i).length);
    count.forEach((c, i) => {
      if (area[i] > 1) expect(c).toBeLessThanOrEqual(capacity);
    });
    const strong = count.map(
      (c, i) => area[i] > 0 && c / area[i] >= 150 / m ** 2,
    );
    const tag = owner.map(() => -1);
    let next = 0;
    owner.forEach((_, start) => {
      if (tag[start] >= 0 || !strong[owner[start]]) return;
      const stack = [start];
      tag[start] = next;
      while (stack.length) {
        const k = stack.pop()!;
        for (const [q, ok] of [
          [k + 1, k % m < m - 1],
          [k - 1, k % m > 0],
          [k + m, k + m < m * m],
          [k - m, k >= m],
        ] as [number, boolean][])
          if (ok && tag[q] < 0 && strong[owner[q]]) {
            tag[q] = next;
            stack.push(q);
          }
      }
      next++;
    });
    const flood = home.map((h) => tag[owner.indexOf(h)]);
    expect(samePartition(state.labels, flood)).toBe(true);
    const roots = state.tree.filter((t) => t.parent === undefined);
    expect(roots.reduce((s, t) => s + t.size, 0)).toBe(150);
    for (const t of state.tree)
      if (t.parent !== undefined)
        expect(t.height).toBeLessThanOrEqual(
          state.tree[t.parent].height + 1e-12,
        );
  });
});

describe("ORCLUS", () => {
  const origin = [0, 0];
  it("reproduces the worked example of the lesson", () => {
    const a = featureOf(
        [
          [0, 0],
          [2, 2],
        ],
        origin,
      ),
      b = featureOf(
        [
          [1, 1],
          [3, 3],
        ],
        origin,
      ),
      c = featureOf(
        [
          [0, 2],
          [2, 0],
        ],
        origin,
      );
    const along = leastSpread(unite(a, b), 1);
    expect(along.energy).toBeCloseTo(0);
    expect(along.values[1]).toBeCloseTo(2.5);
    expect(leastSpread(unite(a, c), 1).energy).toBeCloseTo(1);
  });
  it("finds the direction of least projected energy", () => {
    const rows = make("grid-oriented", 60).map((v) => v.slice(0, 2)),
      s = leastSpread(featureOf(rows, origin), 1);
    const energy = (angle: number) => {
      const e = [Math.cos(angle), Math.sin(angle)],
        t = rows.map((v) => v[0] * e[0] + v[1] * e[1]),
        mean = t.reduce((x, y) => x + y, 0) / t.length;
      return t.reduce((x, y) => x + (y - mean) ** 2, 0) / t.length;
    };
    expect(energy(Math.atan2(s.basis[0][1], s.basis[0][0]))).toBeCloseTo(
      s.energy,
      12,
    );
    const scan = Array.from({ length: 1800 }, (_, i) =>
      energy((i * Math.PI) / 1800),
    );
    expect(s.energy).toBeLessThanOrEqual(Math.min(...scan) + 1e-12);
    expect(s.energy).toBeCloseTo(Math.min(...scan), 6);
  });
  it("recovers crossing rods and assigns by projected distance", () => {
    const rows = make("grid-oriented", 150);
    const { state } = finish("ORCLUS", rows);
    expect(recovery(state.labels, planted(150))).toBeGreaterThan(0.95);
    // Ordinary distance (l = d) cuts the crossing rods.
    expect(
      recovery(
        finish("ORCLUS", rows, { subspaceDimensions: 3 }).state.labels,
        planted(150),
      ),
    ).toBeLessThan(0.9);
    // With l = d every direction counts, so points go to the nearest seed centroid.
    const full = finish("ORCLUS", rows, {
      k: 3,
      samplingFactor: 1,
      subspaceDimensions: 3,
    });
    const first = full.trace.steps[0].patch.centers!;
    const seeds = first.map((c) =>
      rows.reduce((best, v, i) => {
        const x = c;
        const p = [v[0], v[1]],
          span = [0, 1].map((j) => {
            const col = rows.map((r) => r[j]);
            return [Math.min(...col), Math.max(...col)];
          });
        const at = p.map(
          (t, j) => 0.1 + (0.8 * (t - span[j][0])) / (span[j][1] - span[j][0]),
        );
        return Math.hypot(at[0] - x.x, at[1] - x.y) < 1e-9 ? i : best;
      }, -1),
    );
    expect(seeds.every((i) => i >= 0)).toBe(true);
    const nearest = rows.map((v) => {
      const d = seeds.map((i) =>
        Math.hypot(...rows[i].map((t, j) => t - v[j])),
      );
      return d.indexOf(Math.min(...d));
    });
    expect(samePartition(full.state.labels, nearest)).toBe(true);
  });
});

describe("SUBCLU", () => {
  it("reproduces the worked example of the lesson", () => {
    const { state, analysis } = finish(
      "SUBCLU",
      [
        [0, 0],
        [0.1, 0.1],
        [0.2, 0],
        [0.1, 0.9],
        [0.9, 0.1],
      ],
      { epsilon: 0.15, minPts: 3, subspaceDimensions: 2 },
    );
    expect(state.labels).toEqual([0, 0, 0, -1, -1]);
    expect(analysis.table!.rows.map((v) => v.slice(0, 2))).toEqual([
      ["축 1·2", 3],
      ["축 1", 4],
      ["축 2", 4],
    ]);
  });
  it("joins and prunes candidates like Apriori", () => {
    expect(
      candidates([
        [0, 1],
        [0, 2],
        [1, 2],
        [1, 3],
      ]),
    ).toEqual([[0, 1, 2]]);
  });
  it("finds the same core partitions as DBSCAN on every subspace", () => {
    const rows = make("grid-subspace", 90),
      all = rows.map((_, i) => i),
      epsilon = 0.13,
      minPts = 5;
    const { trace } = finish("SUBCLU", rows, {
      epsilon,
      minPts,
      subspaceDimensions: 5,
    });
    const found = new Map<string, number[]>();
    const last = stateAt(trace, trace.steps.length).analysis as StepsAnalysis;
    for (const [name, size] of last.table!.rows)
      found.set(String(name), [
        ...(found.get(String(name)) ?? []),
        Number(size),
      ]);
    let total = 0;
    for (let mask = 1; mask < 32; mask++) {
      const dims = [0, 1, 2, 3, 4].filter((j) => mask & (1 << j)),
        name = `축 ${dims.map((j) => j + 1).join("·")}`;
      const near = (a: number, b: number) =>
        dims.reduce((s, j) => s + (rows[a][j] - rows[b][j]) ** 2, 0) <=
        epsilon ** 2;
      const core = all.filter(
          (a) => all.filter((b) => near(a, b)).length >= minPts,
        ),
        parent = [...all];
      for (let changed = true; changed;) {
        changed = false;
        for (const a of core)
          for (const b of core)
            if (near(a, b) && parent[a] !== parent[b]) {
              parent[a] = parent[b] = Math.min(parent[a], parent[b]);
              changed = true;
            }
      }
      const roots = [...new Set(core.map((i) => parent[i]))],
        sizes = roots.map(
          (root) =>
            all.filter((a) =>
              core.some((b) => parent[b] === root && near(a, b)),
            ).length,
        );
      total += roots.length;
      const order = (v: number[]) => [...v].sort((a, b) => a - b);
      expect([name, order(found.get(name) ?? [])]).toEqual([
        name,
        order(sizes),
      ]);
      const direct = dbscanIn(rows, all, dims, epsilon, minPts);
      expect(direct.cores).toEqual(core);
    }
    expect(total).toBeGreaterThan(8);
  });
  it("recovers the planted subspace clusters", () => {
    const { state, analysis } = finish("SUBCLU", make("grid-subspace", 150));
    expect(recovery(state.labels, planted(150, 10))).toBeGreaterThan(0.95);
    expect(
      analysis.table!.rows.filter((v) => v[2] === "표시").map((v) => v[0]),
    ).toEqual(["축 1·2·3", "축 1·2·4", "축 2·4·5"]);
  });
});

describe("PreDeCon", () => {
  const example = [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1],
  ];
  it("reproduces the worked example of the lesson", () => {
    const b = preferences(example, 1, 1, 0.3);
    expect(b.variance).toEqual([0.5, 0.25]);
    expect(b.dims).toEqual([1]);
    expect(Math.sqrt(weightedSquare(example[1], example[3], b.dims))).toBe(10);
    const { state } = finish("PreDeCon", example, {
      epsilon: 1,
      delta: 0.3,
      minPts: 3,
      lambda: 1,
    });
    expect(state.labels).toEqual([0, 0, 0, -1]);
  });
  it("matches scikit-learn DBSCAN on the preference distance", () => {
    const { rows, cases } = reference.predecon;
    for (const c of cases) {
      const { state } = finish("PreDeCon", rows, {
        epsilon: c.epsilon,
        minPts: c.minPts,
        delta: c.delta,
        lambda: 3,
      });
      expect(state.core).toEqual(c.core);
      expect(state.labels).toEqual(c.labels);
    }
  });
  it("separates the rods and drops points that prefer too many axes", () => {
    const rows = make("grid-rods-noisy", 200);
    expect(
      recovery(finish("PreDeCon", rows).state.labels, planted(200, 5)),
    ).toBeGreaterThan(0.95);
    // Without preferences the same radius joins two rods.
    expect(
      recovery(
        finish("PreDeCon", rows, { delta: 0 }).state.labels,
        planted(200, 5),
      ),
    ).toBe(0);
    expect(
      finish("PreDeCon", rows, { lambda: 1 }).state.labels.filter((l) => l >= 0)
        .length,
    ).toBeLessThan(20);
  });
});

describe("DOC", () => {
  it("reproduces the worked example of the lesson", () => {
    const p = plan(0.2, 0.25, 5);
    expect([p.r, p.outer, p.wanted]).toEqual([4, 10, 13863]);
    expect(quality(45, 3, 0.25)).toBe(2880);
    expect(quality(90, 1, 0.25)).toBe(360);
  });
  it("reaches the best box of an exhaustive search in most runs", () => {
    const rows = make("grid-subspace", 40),
      w = 0.09,
      alpha = 0.2,
      beta = 0.25;
    let best = 0;
    for (const p of rows)
      for (let mask = 1; mask < 32; mask++) {
        const dims = [0, 1, 2, 3, 4].filter((j) => mask & (1 << j)),
          size = rows.filter((q) =>
            dims.every((j) => Math.abs(q[j] - p[j]) <= w),
          ).length;
        if (size >= alpha * 40)
          best = Math.max(best, quality(size, dims.length, beta));
      }
    let reached = 0;
    for (let seed = 0; seed < 6; seed++) {
      const { analysis } = finish("DOC", rows, {
        bandwidth: w,
        alpha,
        beta,
        k: 1,
        seed,
      });
      const value = Number(analysis.table!.rows[0][3]);
      expect(value).toBeLessThanOrEqual(best);
      if (value === best) reached++;
    }
    expect(best).toBeGreaterThan(0);
    // The guarantee is a constant factor with probability 1/2.
    expect(reached).toBeGreaterThanOrEqual(3);
  });
  it("binds the planted attributes and respects the box width", () => {
    const rows = make("grid-subspace", 150),
      { state, analysis } = finish("DOC", rows);
    expect(recovery(state.labels, planted(150, 10))).toBeGreaterThan(0.9);
    expect(analysis.table!.rows.map((v) => v[2]).sort()).toEqual([
      "축 1·2·3",
      "축 1·2·4",
      "축 2·4·5",
    ]);
    analysis.table!.rows.forEach((row, c) => {
      const ids = state.labels.flatMap((l, i) => (l === c ? [i] : []));
      expect(ids.length).toBeGreaterThanOrEqual(0.15 * 150);
      for (const j of String(row[2])
        .match(/\d+/g)!
        .map((v) => +v - 1)) {
        const v = ids.map((i) => rows[i][j]);
        expect(Math.max(...v) - Math.min(...v)).toBeLessThanOrEqual(
          0.18 + 1e-12,
        );
      }
    });
  });
});

describe("P3C", () => {
  it("reproduces the worked example of the lesson", () => {
    expect(markBins([5, 5, 25, 5])).toEqual([false, false, true, false]);
    expect(chiSquareTail(30, 3)).toBeCloseTo(1.38e-6, 8);
    expect(poissonTail(25, 10)).toBeCloseTo(4.695e-5, 8);
    expect(exceeds(25, 40, 0.25, 1e-4)).toBe(true);
    expect(exceeds(25, 40, 0.25, 1e-5)).toBe(false);
  });
  it("grows exactly the cores given by their definition", () => {
    const rows = make("grid-subspace", 120),
      level = 1e-3;
    const intervals: Interval[] = [0, 1, 2, 3, 4].flatMap((dim) =>
      [0, 1, 2, 3, 4].map((b) => ({
        dim,
        from: b,
        to: b,
        width: 1 / 5,
        ids: rows.flatMap((v, i) =>
          Math.max(0, Math.min(4, Math.floor(v[dim] * 5))) === b ? [i] : [],
        ),
      })),
    );
    const cache = new Map<string, number>();
    const support = (parts: number[]) => {
      const key = [...parts].sort((a, b) => a - b).join();
      if (!cache.has(key))
        cache.set(
          key,
          rows.filter((_, i) =>
            parts.every((p) => intervals[p].ids.includes(i)),
          ).length,
        );
      return cache.get(key)!;
    };
    const valid = (parts: number[]): boolean =>
      parts.length === 1 ||
      parts.every((p) => {
        const rest = parts.filter((q) => q !== p);
        return (
          valid(rest) &&
          exceeds(support(parts), support(rest), intervals[p].width, level)
        );
      });
    const expected: string[] = [];
    const visit = (parts: number[], dim: number) => {
      if (dim === 5) {
        if (!parts.length || !valid(parts)) return;
        const open = intervals.flatMap((v, i) =>
          parts.some((p) => intervals[p].dim === v.dim) ? [] : [i],
        );
        if (
          !open.some((i) =>
            exceeds(
              support([...parts, i]),
              support(parts),
              intervals[i].width,
              level,
            ),
          )
        )
          expected.push(parts.join());
        return;
      }
      visit(parts, dim + 1);
      for (let b = 0; b < 5; b++) visit([...parts, dim * 5 + b], dim + 1);
    };
    visit([], 0);
    const cores = coresOf(signatures(intervals, level), intervals, level);
    expect(cores.map((c) => c.parts.join()).sort()).toEqual(expected.sort());
    expect(cores.some((c) => c.parts.length === 3)).toBe(true);
  });
  it("finds the planted clusters and raises the likelihood", () => {
    const { state } = finish("P3C", make("grid-subspace", 200));
    expect(recovery(state.labels, planted(200, 10))).toBeGreaterThan(0.95);
    state.metric.forEach((v, i) => {
      if (i) expect(v).toBeGreaterThanOrEqual(state.metric[i - 1] - 1e-6);
    });
  });
  it("reports noise only when every attribute is uniform", () => {
    const rng = random(5),
      rows = Array.from({ length: 200 }, () => [rng(), rng(), rng()]);
    expect(finish("P3C", rows).state.labels.every((l) => l === -1)).toBe(true);
  });
});

describe("edge cases", () => {
  const ids = Object.keys({
    STING: 1,
    WaveCluster: 1,
    BANG: 1,
    ORCLUS: 1,
    SUBCLU: 1,
    PreDeCon: 1,
    DOC: 1,
    P3C: 1,
  } satisfies Record<MoreId<"grid">, 1>) as MoreId<"grid">[];
  for (const id of ids)
    it(`${id}: two rows, duplicates, one column and large K`, () => {
      const cases: Point[][] = [
        [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
        Array.from({ length: 12 }, () => ({ x: 0.3, y: 0.3 })),
        Array.from({ length: 5 }, (_, i) => ({ x: i, y: 7 })),
      ];
      for (const p of cases) {
        const { state } = finish(id, p, { k: 12 });
        const used = [...new Set(state.labels.filter((l) => l >= 0))].sort(
          (a, b) => a - b,
        );
        expect(state.labels.every((l) => l >= -1)).toBe(true);
        expect(used).toEqual(used.map((_, i) => i));
      }
    });
});
