/**
 * MAFIA: Goil, Nagesh & Choudhary (1999), MAFIA: Efficient and Scalable Subspace Clustering
 * for Very Large Data Sets; Nagesh, Goil & Choudhary (2001), Adaptive Grids for Clustering
 * Massive Data Sets. Every axis is cut where its histogram changes, not at equal steps, and
 * dense units are joined bottom-up whenever they share all but one of their axes.
 *
 * Choices made here: a window is `FINE` equal histogram bins and carries their maximum, as
 * in the paper, but there are far fewer windows because there are hundreds of points, not
 * millions; an axis without structure is cut into five equal bins whose threshold is
 * raised by a half; the parallel data-reading part is left out. Written from the published
 * description, no reference program was available for comparison.
 */
import type { MoreEngine } from "../spec";
import { compactLabels, disjoint, narrator, projector, rowsOf } from "../kit";
import { axes as named } from "../grid/common";
import { range } from "../centroid/common";
import { colouring, finalLabels, regionCell, type Found } from "./common";

const FINE = 2,
  EVEN = 5,
  MARGIN = 1.5;
export interface Bin {
  /** Borders in units of the axis range, 0 to 1. */
  from: number;
  to: number;
  count: number;
  /** More points than this make the bin dense. */
  limit: number;
}
/** Merges neighbouring windows whose heights differ by at most the share `beta`. */
export function adaptiveBins(
  values: number[],
  windows: number,
  beta: number,
  alpha: number,
) {
  const low = Math.min(...values),
    size = Math.max(...values) - low,
    n = values.length,
    fine = windows * FINE,
    unit = values.map((v) => (size > 0 ? (v - low) / size : 0));
  const histogram = Array(fine).fill(0) as number[];
  for (const v of unit) histogram[Math.min(fine - 1, Math.floor(v * fine))]++;
  const heights = range(windows).map((w) =>
    Math.max(...histogram.slice(w * FINE, (w + 1) * FINE)),
  );
  const borders = [0];
  let height = heights[0];
  for (let w = 1; w < windows; w++) {
    const top = Math.max(height, heights[w]);
    if (Math.abs(height - heights[w]) <= beta * top) {
      height = top;
      continue;
    }
    borders.push(w / windows);
    height = heights[w];
  }
  borders.push(1);
  const flat = borders.length === 2,
    cuts = flat ? range(EVEN + 1).map((i) => i / EVEN) : borders;
  const bins: Bin[] = cuts.slice(1).map((to, i) => ({
    from: cuts[i],
    to,
    count: 0,
    limit: alpha * n * (to - cuts[i]) * (flat ? MARGIN : 1),
  }));
  const own = unit.map((v) => {
    const at = bins.findIndex((b) => v < b.to);
    const bin = at < 0 ? bins.length - 1 : at;
    bins[bin].count++;
    return bin;
  });
  return { bins, own, heights, flat, low, size };
}
/** One bin on each of some axes: [axis, bin] pairs ordered by axis. */
export interface Unit {
  bins: [number, number][];
  ids: number[];
}
export const unitKey = (bins: [number, number][]) =>
  bins.map((b) => b.join(":")).join();
/** Joins units that share all but one pair and differ in the axis of the last one. */
export function joinUnits(units: Unit[]): [number, number][][] {
  const out = new Map<string, [number, number][]>();
  units.forEach((a, i) => {
    for (const b of units.slice(i + 1)) {
      const own = new Set(a.bins.map(String)),
        extra = b.bins.filter((p) => !own.has(String(p)));
      if (extra.length !== 1 || a.bins.some((p) => p[0] === extra[0][0]))
        continue;
      const joined = [...a.bins, extra[0]].sort((p, q) => p[0] - q[0]);
      out.set(unitKey(joined), joined);
    }
  });
  return [...out.values()];
}
/** Units of the same axes that touch along one axis belong together. */
export function connected(units: Unit[]): Unit[][] {
  const sets = disjoint(units.length);
  units.forEach((a, i) =>
    units.slice(i + 1).forEach((b, j) => {
      let far = 0;
      for (let q = 0; q < a.bins.length; q++)
        far +=
          a.bins[q][0] === b.bins[q][0]
            ? Math.abs(a.bins[q][1] - b.bins[q][1])
            : Infinity;
      if (far === 1) sets.union(i, i + 1 + j);
    }),
  );
  const groups = new Map<number, Unit[]>();
  units.forEach((u, i) => {
    const root = sets.find(i);
    groups.set(root, [...(groups.get(root) ?? []), u]);
  });
  return [...groups.values()];
}

export const mafia: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    project = projector(points, rows),
    say = narrator(r),
    windows = Math.floor(o.gridBins);
  if (!(windows >= 2)) throw new Error("창의 수는 2 이상이어야 합니다.");
  if (!(o.alpha > 0) || !(o.beta >= 0 && o.beta < 1))
    throw new Error("밀도 배수는 0보다 크고, 합침 비율은 0 이상 1 미만입니다.");
  const low = range(d).map((j) => Math.min(...rows.map((v) => v[j]))),
    high = range(d).map((j) => Math.max(...rows.map((v) => v[j])));
  const at = (j: number, share: number) => low[j] + share * (high[j] - low[j]);
  const cell = (
    unit: [number, number][],
    grids: { bins: Bin[] }[],
    label?: number,
  ) =>
    regionCell(
      points,
      project,
      low,
      high,
      new Map(
        unit.map(([j, b]) => [
          j,
          [at(j, grids[j].bins[b].from), at(j, grids[j].bins[b].to)],
        ]),
      ),
      label,
    );
  say(
    "initialize",
    "start",
    `축마다 값의 범위를 좁은 창 ${windows}개로 나눠 점을 셉니다.`,
    { labels: rows.map(() => -2) },
    { facts: { 창: windows } },
  );
  const grids: ReturnType<typeof adaptiveBins>[] = [],
    lines: { points: { x: number; y: number }[] }[] = [];
  let level: Unit[] = [];
  for (let j = 0; j < d; j++) {
    const grid = adaptiveBins(
      rows.map((row) => row[j]),
      windows,
      o.beta,
      o.alpha,
    );
    grids.push(grid);
    if (j < 2)
      for (const b of grid.bins.slice(1)) {
        const from = [...low],
          to = [...high];
        from[j] = to[j] = at(j, b.from);
        lines.push({ points: [project(from), project(to)] });
      }
    say(
      "grid",
      "bins",
      grid.flat
        ? `축 ${j + 1}은 고르게 퍼져 있어 같은 폭 ${EVEN}칸으로 나누고 기준을 높입니다.`
        : `축 ${j + 1}에서 높이가 비슷한 이웃 창을 합쳐 폭이 다른 ${grid.bins.length}칸을 만듭니다.`,
      { focus: [] },
      {
        curves: [...lines],
        bars: { title: `축 ${j + 1}의 창 높이`, values: grid.heights },
        table: {
          title: `축 ${j + 1}의 칸`,
          columns: ["칸", "폭", "점", "기준"],
          rows: grid.bins.map((b, i) => [
            i + 1,
            b.to - b.from,
            b.count,
            b.limit,
          ]),
        },
      },
    );
    const dense = grid.bins.flatMap((b, i): Unit[] =>
      b.count > b.limit
        ? [
            {
              bins: [[j, i]],
              ids: range(n).filter((p) => grid.own[p] === i),
            },
          ]
        : [],
    );
    level.push(...dense);
    say(
      "density",
      "dense",
      dense.length
        ? `축 ${j + 1}의 칸 ${dense.length}개에 고르게 퍼졌을 때의 ${o.alpha}배보다 많은 점이 있습니다.`
        : `축 ${j + 1}에는 촘촘한 칸이 없습니다.`,
      { focus: dense.flatMap((u) => u.ids) },
      {
        cells: level.flatMap((u) => cell(u.bins, grids) ?? []),
      },
    );
  }
  /** Units that no denser unit with one more axis contains. */
  const open: Unit[] = [];
  const clusters = (units: Unit[]) => {
    const byAxes = new Map<string, Unit[]>();
    for (const u of units) {
      const key = u.bins.map((b) => b[0]).join();
      byAxes.set(key, [...(byAxes.get(key) ?? []), u]);
    }
    return [...byAxes.values()].flatMap(connected).map((group) => ({
      dims: group[0].bins.map((b) => b[0]),
      ids: [...new Set(group.flatMap((u) => u.ids))].sort((a, b) => a - b),
      units: group,
    }));
  };
  const table = (found: (Found & { units: Unit[] })[], shown: number[]) => ({
    title: "찾은 군집",
    columns: ["축", "점", "이어진 칸", "화면 색"],
    rows: found.map((c, i) => [
      named(c.dims),
      c.ids.length,
      c.units.length,
      shown.includes(i) ? "표시" : "겹침",
    ]),
  });
  const show = (units: Unit[]) => {
    const found = clusters(units),
      { labels, shown } = colouring(n, found);
    return {
      labels,
      found,
      shown,
      cells: shown.flatMap((c) =>
        found[c].units.flatMap((u) => cell(u.bins, grids, c) ?? []),
      ),
    };
  };
  {
    const { labels, cells } = show(level);
    say(
      "connect",
      "axis-clusters",
      `촘촘한 칸 ${level.length}개를 이웃끼리 잇습니다. 아직 축 하나씩만 본 결과입니다.`,
      { labels, focus: [] },
      { cells },
    );
  }
  for (let size = 2; size <= d && level.length > 1; size++) {
    const candidates = joinUnits(level);
    if (!candidates.length) break;
    if (candidates.length > 20000)
      throw new Error(
        "후보 칸이 너무 많습니다. 밀도 배수를 높이거나 창의 수를 줄이세요.",
      );
    say(
      "dimension",
      "candidates",
      `축 하나만 다른 촘촘한 칸끼리 겹쳐 ${size}차원 후보 ${candidates.length}개를 만듭니다.`,
      {},
      { cells: candidates.flatMap((c) => cell(c, grids) ?? []) },
    );
    const known = new Map(level.map((u) => [unitKey(u.bins), u])),
      up: Unit[] = [],
      kept = new Set<string>();
    candidates.forEach((bins, at) => {
      const ids = range(n).filter((i) =>
          bins.every(([j, b]) => grids[j].own[i] === b),
        ),
        limit = Math.max(...bins.map(([j, b]) => grids[j].bins[b].limit)),
        dense = ids.length > limit;
      if (dense) {
        up.push({ bins, ids });
        bins.forEach((_, q) =>
          kept.add(unitKey(bins.filter((_, i) => i !== q))),
        );
      }
      if (at >= 60) return;
      const cells = up.flatMap((u) => cell(u.bins, grids) ?? []),
        own = cell(bins, grids);
      say(
        "density",
        "count",
        dense
          ? `${named(bins.map((b) => b[0]))}의 이 칸에는 점이 ${ids.length}개로 기준 ${limit.toFixed(1)}보다 많습니다.`
          : `${named(bins.map((b) => b[0]))}의 이 칸에는 점이 ${ids.length}개뿐이라 버립니다.`,
        { focus: ids },
        { cells: own && !dense ? [...cells, { ...own, weight: 0.1 }] : cells },
      );
    });
    open.push(
      ...[...known].filter(([key]) => !kept.has(key)).map(([, u]) => u),
    );
    level = up;
    const { labels, cells } = show([...open, ...level]);
    say(
      "connect",
      "clusters",
      `${size}차원의 촘촘한 칸을 이웃끼리 잇고, 여기에 들지 못한 낮은 차원의 칸은 그대로 둡니다.`,
      { labels, focus: [] },
      { cells },
    );
  }
  const { found, cells, shown } = show([...open, ...level]),
    labels = finalLabels(n, found);
  // The picture and the points use the same compact numbers.
  const raw = colouring(n, found).labels,
    number = new Map(raw.map((l, i) => [l, labels[i]]));
  say(
    "finish",
    "done",
    found.length
      ? `폭이 제각각인 칸으로 군집 ${new Set(labels.filter((l) => l >= 0)).size}개를 찾았습니다.`
      : "기준보다 촘촘한 칸이 없어 모든 점이 노이즈입니다.",
    { labels: compactLabels(labels), focus: [] },
    {
      cells: cells.map((c) => ({ ...c, label: number.get(c.label!) })),
      table: table(found, shown),
      facts: { 창: windows, 군집: found.length },
    },
    { clusters: found.length },
  );
};
