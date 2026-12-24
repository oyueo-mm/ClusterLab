/**
 * DeLiClu: Achtert, Böhm & Kröger (2006), DeLiClu: Boosting Robustness, Completeness,
 * Usability, and Efficiency of Hierarchical Clustering by a Closest Pair Ranking.
 * The ordering needs MinPts only. A priority queue ranks pairs (tree node with handled
 * points, tree node with waiting points); node pairs opened earlier are reinserted for
 * each newly handled point.
 * Reduced: the R-tree is bulk-loaded in memory instead of the paper's disk-based R*-tree,
 * and core distances come from a brute-force k-NN search instead of the k-NN join.
 * The cut that colours the points is an addition for reading the ordering.
 */
import type { MoreEngine } from "../spec";
import type { Edge, TreeNode } from "../../types";
import { dist, NOISE, narrator, projector, rowsOf, UNSEEN } from "../kit";
import { fixed, heap, pacer, positive, whole } from "./common";

const CAPACITY = 6;
interface Node {
  id: number;
  lo: number[];
  hi: number[];
  kids: Node[];
  /** Row ids; only leaves have them. */
  rows: number[];
  parent?: Node;
  handled: number;
  size: number;
}
/** Sort-tile-recursive packing: every leaf lies at the same depth. */
export function bulkLoad(rows: number[][], capacity = CAPACITY): Node {
  let ids = 0;
  const d = rows[0].length;
  const make = (kids: Node[], members: number[]): Node => {
    const lo = Array(d).fill(Infinity) as number[],
      hi = Array(d).fill(-Infinity) as number[];
    for (const b of kids.length
      ? kids
      : members.map((i) => ({ lo: rows[i], hi: rows[i] })))
      for (let j = 0; j < d; j++) {
        lo[j] = Math.min(lo[j], b.lo[j]);
        hi[j] = Math.max(hi[j], b.hi[j]);
      }
    const node: Node = {
      id: ids++,
      lo,
      hi,
      kids,
      rows: members,
      handled: 0,
      size: members.length + kids.reduce((s, k) => s + k.size, 0),
    };
    kids.forEach((k) => (k.parent = node));
    return node;
  };
  const pack = <T>(items: T[], at: (v: T, j: number) => number): T[][] => {
    const tile = (part: T[], j: number): T[][] => {
      const pages = Math.ceil(part.length / capacity);
      if (pages <= 1) return [part];
      const sorted = [...part].sort((a, b) => at(a, j) - at(b, j));
      const slices =
          j === d - 1 ? pages : Math.ceil(pages ** (1 / Math.max(1, d - j))),
        size = j === d - 1 ? capacity : capacity * Math.ceil(pages / slices);
      const out: T[][] = [];
      for (let i = 0; i < sorted.length; i += size) {
        const slice = sorted.slice(i, i + size);
        out.push(...(j === d - 1 ? [slice] : tile(slice, j + 1)));
      }
      return out;
    };
    return tile(items, 0);
  };
  let level = pack(
    rows.map((_, i) => i),
    (i, j) => rows[i][j],
  ).map((m) => make([], m));
  while (level.length > 1)
    level = pack(level, (v, j) => v.lo[j] + v.hi[j]).map((m) => make(m, []));
  return level[0];
}
const gap = (a: Node, b: Node) => {
  let s = 0;
  for (let j = 0; j < a.lo.length; j++)
    s += Math.max(0, a.lo[j] - b.hi[j], b.lo[j] - a.hi[j]) ** 2;
  return Math.sqrt(s);
};
export const deliclu: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    minPts = whole(o.minPts, 1, "MinPts"),
    cut = positive(o.threshold, "절단 높이"),
    project = projector(points, rows),
    say = narrator(r);
  const core = rows.map((row) =>
    n < minPts
      ? Infinity
      : rows.map((v) => dist(row, v)).sort((a, b) => a - b)[minPts - 1],
  );
  const labels = rows.map(() => UNSEEN);
  say("initialize", "seed", "점을 가까운 것끼리 상자에 담아 나무로 묶습니다.", {
    labels: [...labels],
  });
  const root = bulkLoad(rows),
    leaf: Node[] = [];
  const box = (v: Node, weight: number) => {
    const a = project(v.lo),
      b = project(v.hi);
    return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y, weight };
  };
  const leaves: Node[] = [];
  const walk = (v: Node) => {
    if (!v.kids.length) {
      leaves.push(v);
      v.rows.forEach((i) => (leaf[i] = v));
    }
    v.kids.forEach(walk);
  };
  walk(root);
  const page = () =>
    leaves.map((v) => box(v, (0.2 * v.handled) / Math.max(1, v.size)));
  say(
    "grid",
    "tree",
    `점 ${CAPACITY}개까지 담는 상자 ${leaves.length}개를 만듭니다.`,
    {},
    { cells: page() },
  );
  say(
    "core",
    "core",
    `점마다 자신을 포함해 ${minPts}개를 품는 반경, 곧 핵심 거리를 잽니다.`,
    { core },
  );

  type Pair =
    { a: Node; b: Node } | { from: number; to: number; reach: number };
  const queue = heap<Pair>(),
    opened = new Map<string, boolean>(),
    done = rows.map(() => false);
  const reach = rows.map(() => Infinity),
    before = rows.map(() => -1),
    order: number[] = [],
    edges: Edge[] = [];
  let measured = 0,
    pairs = 0;
  const offer = (from: number, to: number) => {
    measured++;
    const value = Math.max(core[from], dist(rows[from], rows[to]));
    queue.push(value, { from, to, reach: value });
  };
  const enqueue = (a: Node, b: Node) => {
    opened.set(`${a.id}:${b.id}`, false);
    queue.push(gap(a, b), { a, b });
  };
  /** Makes a newly handled point visible to every node pair opened before it. */
  const reinsert = (a: Node, b: Node, p: number, path: Node[]) => {
    if (b.handled === b.size) return;
    const state = opened.get(`${a.id}:${b.id}`);
    if (state === undefined) enqueue(a, b);
    else if (state) {
      if (!a.kids.length) {
        for (const q of b.rows) if (!done[q]) offer(p, q);
      } else {
        const child = path[path.indexOf(a) + 1];
        for (const kid of b.kids) reinsert(child, kid, p, path);
      }
    }
  };
  const open = (a: Node, b: Node) => {
    opened.set(`${a.id}:${b.id}`, true);
    pairs++;
    if (!a.kids.length) {
      for (const p of a.rows)
        if (done[p]) for (const q of b.rows) if (!done[q]) offer(p, q);
    } else
      for (const x of a.kids)
        if (x.handled)
          for (const y of b.kids) if (y.handled < y.size) enqueue(x, y);
  };
  let cluster = -1,
    current = NOISE;
  const visited = pacer(n, 170, 8),
    joined = pacer(n, 40, 3);
  const handle = (p: number, value: number, from: number) => {
    done[p] = true;
    reach[p] = value;
    before[p] = from;
    order.push(p);
    const path: Node[] = [];
    for (let v: Node | undefined = leaf[p]; v; v = v.parent) {
      v.handled++;
      path.unshift(v);
    }
    // Reading the ordering at the cut, as OPTICS extraction does.
    if (value > cut) current = core[p] <= cut ? ++cluster : NOISE;
    labels[p] = current;
    if (from >= 0) edges.push({ a: from, b: p, weight: value });
    if (visited(order.length - 1))
      say(
        "visit",
        from < 0 ? "start" : value > cut ? "jump" : "near",
        from < 0
          ? `점 ${p + 1}에서 시작합니다.`
          : `지금까지 이은 점에 가장 가까운 점 ${p + 1}을 잇습니다. 도달 거리 ${fixed(value)}`,
        {
          labels: [...labels],
          order: [...order],
          reach: [...reach],
          focus: from < 0 ? [p] : [p, from],
          radius: Number.isFinite(core[p]) ? core[p] : 0,
          ...(joined(order.length - 1) ? { edges: [...edges] } : {}),
        },
        {
          cells: page(),
          bars: {
            title: "순서대로 본 도달 거리",
            values: order.map((i) => reach[i]),
            labels: order.map((i) => labels[i]),
            threshold: cut,
          },
          facts: {
            "이은 점": order.length,
            "연 상자 쌍": pairs,
            "잰 거리": measured,
          },
        },
      );
    reinsert(root, root, p, path);
  };
  handle(0, Infinity, -1);
  const watch = pacer(300, 12, 6);
  while (queue.size && order.length < n) {
    const { value } = queue.pop();
    if ("to" in value) {
      if (!done[value.to]) handle(value.to, value.reach, value.from);
      continue;
    }
    const { a, b } = value;
    if (b.handled === b.size) {
      // Nothing waits there now, but the pair must stay open for bookkeeping.
      opened.set(`${a.id}:${b.id}`, true);
      continue;
    }
    open(a, b);
    if (pairs < 300 && !a.kids.length && watch(pairs))
      say(
        "expand",
        "pair",
        "가장 가까운 상자 쌍을 열어 안쪽 점 사이의 거리를 잽니다.",
        { focus: b.rows.filter((q) => !done[q]), radius: 0 },
        { cells: [...page(), box(a, 0.5), box(b, 0.5)] },
      );
  }
  const finite = edges.every((e) => Number.isFinite(e.weight));
  say(
    "extract",
    "cut",
    `도달 거리 ${cut}에서 자르면 골짜기 ${cluster + 1}개가 군집이 됩니다.`,
    {
      labels: [...labels],
      order: [...order],
      reach: [...reach],
      edges: edges.filter((e) => e.weight! <= cut),
      focus: [],
      radius: 0,
      ...(n <= 150 && finite ? { tree: dendrogram(n, edges) } : {}),
    },
    { cells: [] },
  );
  say(
    "finish",
    "done",
    `군집 ${cluster + 1}개와 노이즈 ${labels.filter((l) => l < 0).length}개를 읽었습니다.`,
    {},
    {},
    { clusters: cluster + 1, distances: measured },
  );
};
/** Density-link dendrogram: the ordering's links merged from the shortest up. */
function dendrogram(n: number, edges: Edge[]): TreeNode[] {
  const nodes: TreeNode[] = Array.from({ length: n }, (_, id) => ({
    id,
    size: 1,
    height: 0,
  }));
  const find = (i: number): number => {
    while (nodes[i].parent !== undefined) i = nodes[i].parent!;
    return i;
  };
  for (const e of [...edges].sort((a, b) => a.weight! - b.weight!)) {
    const a = find(e.a),
      b = find(e.b),
      id = nodes.length;
    nodes.push({
      id,
      size: nodes[a].size + nodes[b].size,
      height: e.weight!,
    });
    nodes[a].parent = nodes[b].parent = id;
  }
  return nodes;
}
