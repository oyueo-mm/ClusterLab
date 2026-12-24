/**
 * INSCY: Assent, Krieger, Müller & Seidl (2008), INSCY: Indexing Subspace Clusters with
 * In-Process-Removal of Redundancy, ICDM. Subspace regions are enumerated depth first, so
 * all subspaces that contain S are finished before S itself is clustered; a region mostly
 * covered by a cluster of such a larger subspace is skipped, as is a cluster of S.
 * A point is dense when its ε-neighbourhood in S holds at least max(F·α(S), μ) other
 * points, α(S) being the number expected if all points were spread evenly.
 *
 * The rectangular density measure and the order of steps follow the CPU version published
 * with Jørgensen, Scheel & Assent (2021), GPU-INSCY. Simplifications: a region is stored as
 * its list of points instead of a path in the SCY-tree, which gives the same regions but
 * without the shared counts that make the original fast; the number of grid cells, which
 * cannot change the result, is fixed by ε.
 */
import type { MoreEngine } from "../spec";
import { disjoint, narrator, projector, rowsOf } from "../kit";
import { axes as named } from "../grid/common";
import { range } from "../centroid/common";
import { colouring, finalLabels, regionCell, type Found } from "./common";

/** Volume of the unit ball: 2, π, 4π/3, … */
export const ball = (p: number): number =>
  p === 0 ? 1 : p === 1 ? 2 : ((2 * Math.PI) / p) * ball(p - 2);
export interface Rule {
  epsilon: number;
  minPts: number;
  factor: number;
  minSize: number;
  redundancy: number;
}
/** Number of neighbours a point needs in the attributes `dims`. */
export const needed = (
  n: number,
  spans: number[],
  dims: number[],
  rule: Rule,
) =>
  Math.max(
    rule.minPts,
    rule.factor *
      n *
      dims.reduce((v, j) => (v * rule.epsilon) / spans[j], ball(dims.length)),
  );
/** Neighbours of the points `ids` among themselves. */
const around = (
  rows: number[][],
  ids: number[],
  dims: number[],
  epsilon: number,
) => {
  const limit = epsilon * epsilon,
    near = ids.map(() => [] as number[]);
  for (let a = 0; a < ids.length; a++)
    for (let b = a + 1; b < ids.length; b++) {
      let s = 0;
      for (const j of dims) s += (rows[ids[a]][j] - rows[ids[b]][j]) ** 2;
      if (s <= limit) {
        near[a].push(b);
        near[b].push(a);
      }
    }
  return near;
};
/** Groups of dense points joined by steps of at most ε. */
export function denseGroups(ids: number[], near: number[][], least: number) {
  const dense = near.map((v) => v.length >= least),
    sets = disjoint(ids.length);
  near.forEach((v, a) => {
    if (dense[a]) for (const b of v) if (dense[b]) sets.union(a, b);
  });
  const groups = new Map<number, number[]>();
  ids.forEach((id, a) => {
    if (!dense[a]) return;
    const root = sets.find(a);
    groups.set(root, [...(groups.get(root) ?? []), id]);
  });
  return [...groups.values()];
}
const contains = (big: number[], small: number[]) =>
  big.length > small.length && small.every((j) => big.includes(j));
/** A cluster of a larger subspace that holds the share r of these points. */
export const covering = (
  found: Found[],
  dims: number[],
  ids: number[],
  share: number,
) => {
  const own = new Set(ids);
  return found.find(
    (c) =>
      contains(c.dims, dims) &&
      c.ids.reduce((s, i) => s + +own.has(i), 0) >= share * ids.length,
  );
};
export interface Region {
  dims: number[];
  /** Points that may still become dense. */
  ids: number[];
  /** These and their neighbours, which count for the density of others. */
  pool: number[];
  /** Interval on every restricted axis. */
  bounds: Map<number, [number, number]>;
}
export type Watch = (
  event: "enter" | "covered" | "cluster" | "redundant" | "empty",
  region: Region,
  detail: { ids?: number[]; by?: Found; least: number; found: Found[] },
) => void;
export function mineRegions(
  rows: number[][],
  rule: Rule,
  watch?: Watch,
): Found[] {
  const n = rows.length,
    d = rows[0].length,
    low = range(d).map((j) => Math.min(...rows.map((v) => v[j]))),
    spans = range(d).map(
      (j) => Math.max(...rows.map((v) => v[j])) - low[j] || 1,
    ),
    found: Found[] = [];
  // The smallest number any subspace asks for: a point below it is hopeless everywhere.
  const least = Math.min(
    ...range(d).map((p) => {
      // Expected counts shrink with every axis only if ε is small against its range.
      const sorted = [...spans].sort((a, b) => b - a).slice(0, p + 1);
      return needed(
        n,
        sorted,
        sorted.map((_, q) => q),
        rule,
      );
    }),
  );
  let visited = 0;
  /** Cells of width ≥ ε along one axis, joined where points lie within ε of a border. */
  const split = (ids: number[], j: number): number[][] => {
    const cells = Math.max(1, Math.min(8, Math.floor(spans[j] / rule.epsilon))),
      width = spans[j] / cells,
      where = (v: number) =>
        Math.min(cells - 1, Math.floor((v - low[j]) / width));
    const parts = range(cells).map(() => [] as number[]),
      bridge = Array(cells).fill(false) as boolean[];
    for (const i of ids) {
      const c = where(rows[i][j]);
      parts[c].push(i);
      if (
        c + 1 < cells &&
        low[j] + (c + 1) * width - rows[i][j] <= rule.epsilon
      )
        bridge[c] = true;
    }
    const joined: number[][] = [];
    let open: number[] = [];
    parts.forEach((part, c) => {
      open = [...open, ...part];
      if (bridge[c]) return;
      if (open.length) joined.push(open);
      open = [];
    });
    return joined;
  };
  const search = (region: Region, from: number) => {
    for (let j = from; j < d; j++)
      for (const part of split(region.pool, j)) {
        if (part.length < rule.minSize) continue;
        if (++visited > 20000)
          throw new Error(
            "살펴볼 영역이 너무 많습니다. 밀도 배수를 높이거나 이웃 반경을 줄이세요.",
          );
        const dims = [...region.dims, j],
          near = around(rows, part, dims, rule.epsilon),
          alive = range(part.length).filter((a) => near[a].length >= least),
          ids = alive.map((a) => part[a]).sort((a, b) => a - b);
        if (ids.length < rule.minSize) continue;
        const pool = [...new Set(alive.flatMap((a) => [a, ...near[a]]))].map(
          (a) => part[a],
        );
        const values = ids.map((i) => rows[i][j]),
          next: Region = {
            dims,
            ids,
            pool,
            bounds: new Map(region.bounds).set(j, [
              Math.min(...values),
              Math.max(...values),
            ]),
          },
          bar = needed(n, spans, dims, rule);
        watch?.("enter", next, { least: bar, found });
        search(next, j + 1);
        const by = covering(found, dims, ids, rule.redundancy);
        if (by) {
          watch?.("covered", next, { by, least: bar, found });
          continue;
        }
        const groups = denseGroups(part, near, bar).filter(
          (g) => g.length >= rule.minSize,
        );
        if (!groups.length) watch?.("empty", next, { least: bar, found });
        for (const group of groups) {
          group.sort((a, b) => a - b);
          const twin = covering(found, dims, group, rule.redundancy);
          if (!twin) found.push({ dims, ids: group });
          watch?.(twin ? "redundant" : "cluster", next, {
            ids: group,
            by: twin,
            least: bar,
            found,
          });
        }
      }
  };
  search({ dims: [], ids: range(n), pool: range(n), bounds: new Map() }, 0);
  return found;
}

export const inscy: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    project = projector(points, rows),
    say = narrator(r);
  if (!(o.epsilon > 0)) throw new Error("이웃 반경 ε은 0보다 커야 합니다.");
  if (!(o.alpha > 0 && o.alpha <= 1))
    throw new Error("중복 비율 r은 0보다 크고 1 이하여야 합니다.");
  const low = range(d).map((j) => Math.min(...rows.map((v) => v[j]))),
    high = range(d).map((j) => Math.max(...rows.map((v) => v[j])));
  say(
    "initialize",
    "start",
    `축을 하나씩 더하며 깊이 들어갔다가, 돌아오면서 군집을 찾습니다. 축은 ${d}개입니다.`,
    { labels: rows.map(() => -2) },
  );
  let regions = 0,
    skipped = 0,
    told = 0,
    shown: number[] = [];
  const facts = (found: Found[]) => ({
    "살펴본 영역": regions,
    "겹쳐서 건너뜀": skipped,
    "찾은 군집": found.length,
  });
  const table = (found: Found[]) => ({
    title: "부분공간 군집",
    columns: ["축", "점", "화면 색"],
    rows: found.map((c, i) => [
      named(c.dims),
      c.ids.length,
      shown.includes(i) ? "표시" : "겹침",
    ]),
  });
  const found = mineRegions(
    rows,
    {
      epsilon: o.epsilon,
      minPts: Math.max(1, o.minPts),
      factor: o.densityThreshold,
      minSize: Math.max(1, o.minSize),
      redundancy: o.alpha,
    },
    (event, region, { ids, by, least, found }) => {
      if (event === "enter") regions++;
      if (event === "covered" || event === "redundant") skipped++;
      // Later regions are only counted; every new cluster is shown.
      if (event !== "cluster" && ++told > 220) return;
      const cell = regionCell(
        points,
        project,
        low,
        high,
        region.bounds,
        event === "cluster" ? found.length - 1 : undefined,
      );
      const where = named(region.dims),
        extra = { facts: facts(found), cells: cell ? [cell] : [] };
      if (event === "enter")
        say(
          "dimension",
          "restrict",
          `${where}에서 이어진 구역으로 들어갑니다. 가망 있는 점은 ${region.ids.length}개입니다.`,
          { focus: region.ids },
          extra,
        );
      else if (event === "covered")
        say(
          "prune",
          "covered",
          `이 구역의 점은 이미 ${named(by!.dims)}의 군집에 들어 있어 ${where}에서는 찾지 않습니다.`,
          { focus: region.ids },
          extra,
        );
      else if (event === "empty")
        say(
          "density",
          "sparse",
          `${where}에서는 이웃이 ${Math.ceil(least)}개 이상인 점이 모자랍니다.`,
          { focus: [] },
          extra,
        );
      else if (event === "redundant")
        say(
          "prune",
          "redundant",
          `${where}의 군집 ${ids!.length}개 점은 ${named(by!.dims)}의 군집과 겹쳐 버립니다.`,
          { focus: ids! },
          extra,
        );
      else {
        const coloured = colouring(n, found);
        shown = coloured.shown;
        say(
          "expand",
          "cluster",
          `${where}에서 이웃이 ${Math.ceil(least)}개 이상인 점을 이어 ${ids!.length}개짜리 군집을 찾았습니다.`,
          { labels: coloured.labels, focus: ids! },
          { ...extra, table: table(found) },
        );
      }
    },
  );
  shown = colouring(n, found).shown;
  say(
    "finish",
    "done",
    found.length
      ? `겹치지 않는 부분공간 군집 ${found.length}개를 남겼습니다.`
      : "이웃이 충분한 점이 없어 모든 점이 노이즈입니다.",
    { labels: finalLabels(n, found), focus: [] },
    { facts: facts(found), cells: [], table: table(found) },
    { subspaceClusters: found.length, skipped },
  );
};
