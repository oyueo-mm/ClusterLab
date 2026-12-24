/**
 * BANG-clustering: Schikuta & Erhart (1997), The BANG-Clustering System: Grid-Based
 * Data Analysis, on the balanced and nested grid file of Freeston (1987).
 * Blocks are split by binary halving, may be nested in one another, and are merged
 * with adjacent clusters in decreasing order of density.
 * Simplifications: the block structure is built in bulk from all points instead of
 * by one insertion at a time, there is no disk directory, and two blocks count as
 * neighbours when they share an edge (not only a corner).
 */
import type { MoreEngine } from "../spec";
import type { TreeNode } from "../../types";
import { compactLabels, narrator } from "../kit";
import { cellIndex, square, type Cell } from "./common";

export interface Block {
  /** Rectangle in raster cells. */
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
  ids: number[];
  /** Raster cells left after removing the blocks nested inside. */
  area: number;
}
type Region = Pick<Block, "x" | "y" | "w" | "h" | "depth">;
export function halves(b: Region): [Region, Region] {
  const depth = b.depth + 1;
  if (b.w >= b.h)
    return [
      { ...b, w: b.w / 2, depth },
      { ...b, x: b.x + b.w / 2, w: b.w / 2, depth },
    ];
  return [
    { ...b, h: b.h / 2, depth },
    { ...b, y: b.y + b.h / 2, h: b.h / 2, depth },
  ];
}
export const bang: MoreEngine = (points, o, r) => {
  const n = points.length,
    maximum = Math.max(1, Math.min(14, o.level)),
    m = 2 ** Math.ceil(maximum / 2),
    capacity = Math.max(1, o.minPts),
    box = square(points),
    unit = box.side / m,
    say = narrator(r);
  const home = points.map((p) => [
    cellIndex(p.x, box.x, box.side, m),
    cellIndex(p.y, box.y, box.side, m),
  ]);
  const holds = (b: Region, i: number) =>
    home[i][0] >= b.x &&
    home[i][0] < b.x + b.w &&
    home[i][1] >= b.y &&
    home[i][1] < b.y + b.h;
  const blocks: Block[] = [
    {
      x: 0,
      y: 0,
      w: m,
      h: m,
      depth: 0,
      ids: points.map((_, i) => i),
      area: m * m,
    },
  ];
  /** Smallest enclosing block of every raster cell. */
  const owner = Array(m * m).fill(0) as number[];
  let labels = points.map(() => -2);
  const cells = (label?: (i: number) => number, weight?: number[]): Cell[] => {
    const most = Math.max(1, ...blocks.map((b) => b.ids.length / b.area));
    return blocks
      .map((b, i) => ({ b, i }))
      .sort((p, q) => p.b.depth - q.b.depth)
      .map(({ b, i }) => ({
        x: box.x + b.x * unit,
        y: box.y + b.y * unit,
        w: b.w * unit,
        h: b.h * unit,
        weight: weight?.[i] ?? b.ids.length / b.area / most,
        ...(label && label(i) >= 0 ? { label: label(i) } : {}),
      }));
  };
  say(
    "initialize",
    "start",
    `공간 전체를 블록 하나로 봅니다. 점 ${n}개가 들어 있습니다.`,
    { labels },
    { cells: cells(), facts: { 블록: 1, "블록 용량": capacity } },
  );
  const waiting = [0];
  while (waiting.length) {
    waiting.sort(
      (a, b) => blocks[b].ids.length - blocks[a].ids.length || a - b,
    );
    const index = waiting.shift()!,
      block = blocks[index];
    if (block.ids.length <= capacity) continue;
    // Keep halving towards the fuller side; take the most balanced cut on the way.
    let region: Region = block,
      ids = block.ids,
      best: { region: Region; ids: number[] } | undefined,
      balance = Infinity;
    while (region.depth < maximum) {
      const [a, b] = halves(region),
        inA = ids.filter((i) => holds(a, i)),
        inB = ids.filter((i) => holds(b, i));
      [region, ids] = inA.length >= inB.length ? [a, inA] : [b, inB];
      const rest = block.ids.length - ids.length,
        gap = Math.abs(ids.length - rest);
      if (rest > 0 && gap < balance) {
        balance = gap;
        best = { region, ids };
      }
      if (ids.length <= rest) break;
    }
    if (!best) continue;
    const inside = new Set(best.ids),
      child: Block = { ...best.region, ids: best.ids, area: 0 },
      id = blocks.push(child) - 1;
    block.ids = block.ids.filter((i) => !inside.has(i));
    for (let y = child.y; y < child.y + child.h; y++)
      for (let x = child.x; x < child.x + child.w; x++)
        if (owner[y * m + x] === index) {
          owner[y * m + x] = id;
          child.area++;
          block.area--;
        }
    waiting.push(index, id);
    say(
      "split",
      "blocks",
      `점이 ${child.ids.length + block.ids.length}개인 블록을 반씩 잘라 ${child.ids.length}개와 ${block.ids.length}개로 나눕니다.`,
      { focus: child.ids },
      { cells: cells(), facts: { 블록: blocks.length, "블록 용량": capacity } },
    );
  }
  const density = blocks.map((b) => (b.area ? b.ids.length / b.area : 0));
  const order = blocks
    .map((_, i) => i)
    .filter((i) => blocks[i].ids.length)
    .sort((a, b) => density[b] - density[a] || a - b);
  const cut = (o.densityThreshold * n) / (m * m),
    top = density[order[0]],
    shade = density.map((v) => v / top);
  const neighbours = blocks.map(() => new Set<number>());
  for (let y = 0; y < m; y++)
    for (let x = 0; x < m; x++) {
      const a = owner[y * m + x];
      for (const b of [
        x + 1 < m ? owner[y * m + x + 1] : a,
        y + 1 < m ? owner[(y + 1) * m + x] : a,
      ])
        if (a !== b) {
          neighbours[a].add(b);
          neighbours[b].add(a);
        }
    }
  const cluster = blocks.map(() => -1);
  const bars = () => ({
    title: "밀도 지수가 높은 순서의 블록",
    values: order.map((i) => density[i] / (n / (m * m))),
    threshold: o.densityThreshold,
    labels: order.map((i) => cluster[i]),
  });
  say(
    "rank",
    "density",
    "블록마다 점 수를 넓이로 나누고, 촘촘한 블록부터 줄을 세웁니다.",
    { focus: [] },
    {
      cells: cells(undefined, shade),
      bars: bars(),
      facts: { 블록: blocks.length, "최고 밀도 배수": top / (n / (m * m)) },
    },
  );
  const tree: TreeNode[] = order.map((i, id) => ({
    id,
    size: blocks[i].ids.length,
    height: 0,
  }));
  const root = new Map<number, number>();
  let started = 0,
    ended = false;
  const paint = () =>
    blocks.forEach((b, i) => {
      if (cluster[i] >= 0) for (const p of b.ids) labels[p] = cluster[i];
    });
  order.forEach((index, rank) => {
    if (density[index] < cut && !ended) {
      ended = true;
      labels = labels.map((l) => Math.max(l, -1));
      say(
        "prune",
        "cut",
        `남은 ${order.length - rank}개 블록은 기준 밀도보다 성겨서 노이즈로 둡니다.`,
        { labels, focus: [] },
      );
    }
    const touched = [
      ...new Set(
        [...neighbours[index]].map((b) => cluster[b]).filter((c) => c >= 0),
      ),
    ].sort((a, b) => a - b);
    const id = touched[0] ?? started++;
    cluster.forEach((c, i) => {
      if (touched.includes(c)) cluster[i] = id;
    });
    cluster[index] = id;
    if (!touched.length) root.set(id, rank);
    else {
      const parent = tree.length,
        children = [...touched.map((c) => root.get(c)!), rank];
      let size = 0;
      for (const c of children) {
        tree[c].parent = parent;
        size += tree[c].size;
      }
      tree.push({ id: parent, size, height: 1 - density[index] / top });
      touched.forEach((c) => root.delete(c));
      root.set(id, parent);
    }
    if (ended) return;
    labels = [...labels];
    paint();
    say(
      touched.length ? "merge" : "insert",
      "merge",
      touched.length > 1
        ? `이 블록이 군집 ${touched.length}개와 맞닿아 하나로 합칩니다.`
        : touched.length
          ? "맞닿은 군집이 있어 그 군집에 이 블록을 더합니다."
          : "맞닿은 군집이 없어 이 블록에서 새 군집을 시작합니다.",
      { labels, focus: blocks[index].ids, tree: [...tree] },
      { cells: cells((i) => cluster[i], shade), bars: bars() },
    );
  });
  labels = compactLabels(labels.map((l) => Math.max(l, -1)));
  const count = new Set(labels.filter((l) => l >= 0)).size;
  say(
    "finish",
    "done",
    `군집 ${count}개를 찾았습니다. 계통도에는 성긴 블록까지 합친 순서가 남습니다.`,
    { labels, tree, focus: [] },
    { cells: cells((i) => labels[blocks[i].ids[0]] ?? -1, shade) },
    { clusters: count },
  );
};
