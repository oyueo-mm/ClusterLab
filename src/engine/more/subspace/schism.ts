/**
 * SCHISM: Sequeira & Zaki (2004, ICDM; 2005, Int. J. Business Intelligence and Data Mining
 * 1). Every axis is cut into ξ equal intervals. A cell on p axes is interesting when its
 * share of the points exceeds
 *   thresh(p) = min(u, ξ^−p + sqrt(d·ln(1/τ) / (2np)))   for p < ⌈ln n / ln ξ⌉,
 *   thresh(p) = sqrt(ln(1/τ) / (2n))                      otherwise,
 * the Chernoff–Hoeffding bound for the share a uniform cell reaches with probability τ.
 * A depth-first search with backtracking collects the maximal interesting cells, similar
 * ones are merged, and points are assigned to the results.
 *
 * The threshold and the merging rule, a union when the share of common intervals exceeds
 * ρ, were read in the program of the authors (github.com/zakimjz/SCHISM); a test compares
 * the maximal cells with the output of the SCHISM class of OpenSubspace. Choices made here:
 * the bound is also used for single axes, as in OpenSubspace, where the authors ask for
 * 1/ξ; a cell joins the most similar result, not the first one similar enough; a point
 * belongs to a region when it lies in all its intervals, while the authors give it to the
 * region most similar to it; the authors' repeated refinement of the regions is left out.
 */
import type { MoreEngine } from "../spec";
import { narrator, projector, rowsOf } from "../kit";
import { axes as named } from "../grid/common";
import { range } from "../centroid/common";
import { colouring, finalLabels, regionCell } from "./common";

/** One interval on one axis: axis · ξ + interval. */
type Item = number;
export function thresholds(
  n: number,
  d: number,
  xi: number,
  tau: number,
  u: number,
) {
  const turn = Math.ceil(Math.log(n) / Math.log(xi)),
    spare = Math.log(1 / tau);
  return range(d).map((i) => {
    const p = i + 1;
    return p < turn
      ? Math.min(u, xi ** -p + Math.sqrt((d * spare) / (2 * n * p)))
      : Math.sqrt(spare / (2 * n));
  });
}
export function intervals(rows: number[][], xi: number) {
  return rows[0].map((_, j) => {
    const column = rows.map((row) => row[j]),
      low = Math.min(...column),
      size = Math.max(...column) - low;
    return {
      low,
      size,
      own: column.map((v) =>
        size > 0 ? Math.min(xi - 1, Math.floor(((v - low) / size) * xi)) : 0,
      ),
    };
  });
}
export interface CellSet {
  items: Item[];
  ids: number[];
}
/** All maximal interesting cells, depth first; `see` watches the search. */
export function maximalCells(
  grid: ReturnType<typeof intervals>,
  xi: number,
  limit: number[],
  see?: (event: "enter" | "found" | "inside", cell: CellSet) => void,
): CellSet[] {
  const n = grid[0].own.length,
    found: CellSet[] = [];
  let visited = 0;
  const columns = new Map<Item, number[]>();
  grid.forEach(({ own }, j) =>
    own.forEach((b, i) => {
      const item = j * xi + b;
      columns.set(item, [...(columns.get(item) ?? []), i]);
    }),
  );
  const first = [...columns.keys()]
    .sort((a, b) => a - b)
    .filter((item) => columns.get(item)!.length / n >= limit[0]);
  const search = (base: CellSet, tail: Item[]) => {
    tail.forEach((item, at) => {
      if (++visited > 200000)
        throw new Error(
          "살펴볼 칸이 너무 많습니다. 유의수준 τ를 낮추거나 구간 수를 바꾸세요.",
        );
      const inside = new Set(columns.get(item)),
        cell = {
          items: [...base.items, item],
          ids: base.items.length
            ? base.ids.filter((i) => inside.has(i))
            : [...inside],
        };
      const next = tail.slice(at + 1).filter((other) => {
        // Two intervals of one axis share no point.
        if (Math.floor(other / xi) === Math.floor(item / xi)) return false;
        const both = new Set(columns.get(other)),
          count = cell.ids.reduce((s, i) => s + +both.has(i), 0);
        return count / n >= limit[cell.items.length];
      });
      see?.("enter", cell);
      if (next.length) search(cell, next);
      else if (found.some((f) => cell.items.every((v) => f.items.includes(v))))
        see?.("inside", cell);
      else {
        found.push(cell);
        see?.("found", cell);
      }
    });
  };
  search({ items: [], ids: [] }, first);
  return found;
}

export const schism: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    xi = Math.floor(o.gridBins),
    project = projector(points, rows),
    say = narrator(r);
  if (!(xi >= 2)) throw new Error("구간 수 ξ는 2 이상이어야 합니다.");
  if (!(o.significance > 0 && o.significance < 1))
    throw new Error("유의수준 τ는 0과 1 사이여야 합니다.");
  const grid = intervals(rows, xi),
    limit = thresholds(n, d, xi, o.significance, o.densityThreshold);
  const axisOf = (item: Item) => Math.floor(item / xi),
    dimsOf = (items: Item[]) =>
      [...new Set(items.map(axisOf))].sort((a, b) => a - b);
  const low = grid.map((g) => g.low),
    high = grid.map((g) => g.low + g.size);
  /** One rectangle for a set of intervals; a gap between intervals is not drawn. */
  const picture = (items: Item[], label?: number) => {
    const bounds = new Map<number, [number, number]>();
    for (const item of items) {
      const j = axisOf(item),
        b = item - j * xi,
        from = low[j] + (b / xi) * grid[j].size,
        to = low[j] + ((b + 1) / xi) * grid[j].size,
        old = bounds.get(j);
      bounds.set(j, [
        Math.min(old?.[0] ?? from, from),
        Math.max(old?.[1] ?? to, to),
      ]);
    }
    return regionCell(points, project, low, high, bounds, label) ?? [];
  };
  say(
    "initialize",
    "start",
    `축마다 같은 폭의 구간 ${xi}개로 나누고 점을 구간 번호로 바꿉니다.`,
    { labels: rows.map(() => -2) },
    {
      bars: {
        title: "축을 1개, 2개, … 쓸 때 필요한 점의 비율",
        values: limit,
      },
      facts: { "축 하나의 기준": limit[0], [`축 ${d}개의 기준`]: limit[d - 1] },
    },
  );
  let clusters: { items: Item[]; dims: number[]; ids: number[] }[] = [];
  const table = (shown: number[]) => ({
    title: "흥미로운 영역",
    columns: ["축", "점", "비율", "기준", "화면 색"],
    rows: clusters.map((c, i) => [
      named(c.dims),
      c.ids.length,
      c.ids.length / n,
      limit[c.dims.length - 1],
      shown.includes(i) ? "표시" : "겹침",
    ]),
  });
  let steps = 0;
  const cells = maximalCells(grid, xi, limit, (event, cell) => {
    if (event === "inside") return;
    const dims = dimsOf(cell.items);
    if (event === "enter") {
      if (++steps > 150) return;
      say(
        "visit",
        "search",
        `${named(dims)}의 칸에 점 ${cell.ids.length}개가 있습니다. 기준은 ${(limit[dims.length - 1] * n).toFixed(1)}개입니다.`,
        { focus: cell.ids },
        { cells: [picture(cell.items)].flat() },
      );
      return;
    }
    clusters.push({ ...cell, dims });
    const { labels, shown } = colouring(n, clusters);
    if (clusters.length <= 100)
      say(
        "extract",
        "maximal",
        `축을 더 늘리면 기준에 못 미칩니다. ${named(dims)}의 이 칸을 결과에 넣습니다.`,
        { labels, focus: cell.ids },
        {
          cells: shown.flatMap((c) => picture(clusters[c].items, c)),
          table: table(shown),
        },
      );
  });
  // Merging: a cell joins the most similar result when they share enough intervals.
  const merged: Item[][] = [];
  const belongs = (items: Item[]) =>
    range(n).filter((i) =>
      dimsOf(items).every((j) => items.includes(j * xi + grid[j].own[i])),
    );
  cells.forEach(({ items }, at) => {
    let best = -1,
      common = 0;
    merged.forEach((other, m) => {
      const shared = items.filter((v) => other.includes(v)).length;
      if (shared > common) {
        common = shared;
        best = m;
      }
    });
    if (
      best < 0 ||
      common <= o.beta * Math.min(items.length, merged[best].length)
    ) {
      merged.push([...items]);
      return;
    }
    merged[best] = [...new Set([...merged[best], ...items])].sort(
      (a, b) => a - b,
    );
    clusters = [...merged, ...cells.slice(at + 1).map((c) => c.items)].map(
      (set) => ({ items: set, dims: dimsOf(set), ids: belongs(set) }),
    );
    const { labels, shown } = colouring(n, clusters);
    if (merged.length <= 100)
      say(
        "merge",
        "merge",
        `구간 ${common}개가 같은 두 영역을 합칩니다. 이제 ${named(dimsOf(merged[best]))}의 영역에 점 ${belongs(merged[best]).length}개가 있습니다.`,
        { labels, focus: belongs(merged[best]) },
        {
          cells: shown.flatMap((c) => picture(clusters[c].items, c)),
          table: table(shown),
        },
      );
  });
  clusters = merged.map((items) => ({
    items,
    dims: dimsOf(items),
    ids: belongs(items),
  }));
  const { labels: raw, shown } = colouring(n, clusters),
    labels = finalLabels(n, clusters),
    number = new Map(raw.map((l, i) => [l, labels[i]]));
  say(
    "finish",
    "done",
    clusters.length
      ? `영역 ${clusters.length}개를 찾았습니다. 어느 영역에도 들지 않는 점은 노이즈입니다.`
      : "기준을 넘는 칸이 없어 모든 점이 노이즈입니다.",
    { labels, focus: [] },
    {
      cells: shown.flatMap((c) =>
        picture(clusters[c].items, number.get(c) ?? -1),
      ),
      table: table(shown),
    },
    { subspaceClusters: clusters.length },
  );
};
