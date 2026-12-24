/**
 * Link Communities: Ahn, Bagrow & Lehmann (2010), Link communities reveal multiscale
 * complexity in networks. Two links sharing a node are as similar as the closed
 * neighbourhoods of their other ends (Jaccard); single linkage joins links from the
 * most similar pair down, and the cut with the highest partition density wins. A node
 * belongs to every community that holds one of its links.
 * Choices made here: edge weights are ignored, links with equal similarity join
 * together before the density is read, a tie keeps the coarser cut as in the authors'
 * code, and a community of one link counts as none.
 */
import type { MoreEngine } from "../spec";
import type { Edge, Point } from "../../types";
import { disjoint, NOISE, UNSEEN } from "../kit";
import { groupsOf, steadyLabels, thinned } from "../hierarchy/common";
import { graphIntro, openGraph } from "../graph/common";
import { cover, coverText, neighbourIds, strongest } from "./common";

const PALETTE = 8;
/** m links over c nodes: how far they are from a tree towards a clique, times m. */
export const linkDensity = (m: number, c: number) =>
  c > 2 ? (m * (m - c + 1)) / ((c - 2) * (c - 1)) : 0;
export interface LinkPair {
  e: number;
  f: number;
  similarity: number;
}
/** Every pair of links that share a node, most similar first. */
export function linkPairs(n: number, edges: Edge[]): LinkPair[] {
  const at = Array.from({ length: n }, () => [] as [number, number][]);
  edges.forEach(({ a, b }, e) => {
    at[a].push([b, e]);
    at[b].push([a, e]);
  });
  const total = at.reduce(
    (s, own) => s + (own.length * (own.length - 1)) / 2,
    0,
  );
  if (total > 3_000_000)
    throw new Error(
      "한 노드에 이어진 간선이 너무 많아 간선 쌍을 모두 비교할 수 없습니다.",
    );
  const closed = at.map((own, i) => new Set([i, ...own.map(([j]) => j)]));
  const pairs: LinkPair[] = [];
  for (const own of at)
    for (let x = 0; x < own.length; x++)
      for (let y = x + 1; y < own.length; y++) {
        const [i, e] = own[x],
          [j, f] = own[y];
        let common = 0;
        for (const v of closed[i]) common += +closed[j].has(v);
        pairs.push({
          e: Math.min(e, f),
          f: Math.max(e, f),
          similarity: common / (closed[i].size + closed[j].size - common),
        });
      }
  return pairs.sort(
    (p, q) => q.similarity - p.similarity || p.e - q.e || p.f - q.f,
  );
}
export interface Level {
  similarity: number;
  density: number;
  /** Community of every link: the lowest link id in it. */
  community: () => number[];
}
/** One level per distinct similarity, from all links apart to the last join. */
export function linkLevels(n: number, edges: Edge[]) {
  const pairs = linkPairs(n, edges),
    joins: { e: number; f: number }[] = [],
    sets = disjoint(edges.length),
    nodes = edges.map(({ a, b }) => new Set([a, b])),
    links = edges.map(() => 1),
    levels: Level[] = [];
  let sum = 0;
  const level = (similarity: number) => {
    const upTo = joins.length;
    levels.push({
      similarity,
      density: edges.length ? (2 * sum) / edges.length : 0,
      community: () => {
        const again = disjoint(edges.length);
        for (const { e, f } of joins.slice(0, upTo)) again.union(e, f);
        return edges.map((_, e) => again.find(e));
      },
    });
  };
  level(1);
  for (let p = 0; p < pairs.length;) {
    const { similarity } = pairs[p],
      before = joins.length;
    for (; p < pairs.length && pairs[p].similarity === similarity; p++) {
      const x = sets.find(pairs[p].e),
        y = sets.find(pairs[p].f);
      if (x === y) continue;
      const [to, from] = x < y ? [x, y] : [y, x];
      sum -=
        linkDensity(links[x], nodes[x].size) +
        linkDensity(links[y], nodes[y].size);
      sets.union(x, y);
      links[to] += links[from];
      if (nodes[to].size < nodes[from].size)
        [nodes[to], nodes[from]] = [nodes[from], nodes[to]];
      nodes[from].forEach((i) => nodes[to].add(i));
      nodes[from].clear();
      sum += linkDensity(links[to], nodes[to].size);
      joins.push({ e: x, f: y });
    }
    if (joins.length > before) level(similarity);
  }
  let best = 0;
  levels.forEach((l, i) => {
    if (l.density >= levels[best].density - 1e-12) best = i;
  });
  return { levels, best };
}
/** A link drawn short of its two nodes, so that their colours stay visible. */
const drawn = (p: Point, q: Point): Point[] => {
  const length = Math.hypot(q.x - p.x, q.y - p.y),
    t = length > 0.05 ? 0.014 / length : 0;
  return [
    { x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) },
    { x: q.x + t * (p.x - q.x), y: q.y + t * (p.y - q.y) },
  ];
};
export const linkCommunities: MoreEngine = (points, o, r, input) => {
  const { edges, say, made, graph } = openGraph(points, o, r, input),
    n = points.length;
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  const { levels, best } = linkLevels(n, edges);
  /** Link communities of at least two links, as lists of link ids. */
  const real = (community: number[]) =>
    groupsOf(community).filter((g) => g.length > 1);
  const nodesOf = (links: number[]) => [
    ...new Set(links.flatMap((e) => [edges[e].a, edges[e].b])),
  ];
  const degree = neighbourIds(graph).map((row) => row.length);
  const share = (groups: number[][]) => {
    const count = groups.map((links) => {
      const own = new Map<number, number>();
      for (const e of links)
        for (const i of [edges[e].a, edges[e].b])
          own.set(i, (own.get(i) ?? 0) + 1);
      return own;
    });
    return (i: number, c: number) => (count[c].get(i) ?? 0) / degree[i];
  };
  const final = real(levels[best].community()),
    result = cover(final.map(nodesOf), n, share(final)),
    // Links are painted only while every community can have a colour of its own.
    paint = final.length <= PALETTE;
  const curves = (label: number[]) =>
    paint
      ? edges.flatMap(({ a, b }, e) =>
          label[e] >= 0
            ? [{ points: drawn(points[a], points[b]), label: label[e] }]
            : [],
        )
      : [];
  let colour = edges.map(() => UNSEEN);
  // Painted links are heavy to store: fewer moments for bigger graphs.
  const moments = Math.min(
      50,
      Math.max(6, Math.floor(30000 / Math.max(1, edges.length))),
    ),
    shown = thinned(levels.length, moments);
  const values = levels.map((l) => l.density);
  levels.forEach((l, i) => {
    if (i && i !== best && !shown(i) && i > 3) return;
    const all = l.community(),
      groups = real(all);
    colour = steadyLabels(groups, colour).map((c) =>
      paint && c >= PALETTE ? UNSEEN : c,
    );
    const visible: number[][] = [];
    colour.forEach((c, e) => {
      if (c >= 0) (visible[c] ??= []).push(e);
    });
    for (let c = 0; c < visible.length; c++) visible[c] ??= [];
    const labels = strongest(visible.map(nodesOf), n, share(visible), UNSEEN);
    say(
      i ? "merge" : "initialize",
      i ? "join" : "links",
      i
        ? `유사도 ${l.similarity.toFixed(3)}까지 간선을 묶으니 간선 둘 이상인 묶음이 ${groups.length}개입니다. 분할 밀도 ${l.density.toFixed(3)}`
        : "노드가 아니라 간선 하나하나를 따로 떨어진 묶음으로 둡니다.",
      { labels, metric: values.slice(0, i + 1), metricName: "분할 밀도 D" },
      {
        curves: curves(colour),
        facts: {
          유사도: l.similarity,
          "간선 묶음": new Set(all).size,
          "분할 밀도": l.density,
        },
      },
    );
  });
  const last = edges.map(() => NOISE);
  result.order.forEach((from, c) => final[from].forEach((e) => (last[e] = c)));
  say(
    "extract",
    "best-cut",
    `분할 밀도가 가장 높은 ${levels[best].density.toFixed(3)}에서 자릅니다. 유사도 ${levels[best].similarity.toFixed(3)}`,
    {
      labels: result.labels,
      responsibilities: result.responsibilities,
      focus: [],
    },
    {
      curves: curves(last),
      bars: { title: "단계별 분할 밀도", values },
      table: result.table,
      facts: {
        유사도: levels[best].similarity,
        "간선 묶음": final.length,
        "분할 밀도": levels[best].density,
      },
    },
  );
  say(
    "finish",
    "done",
    coverText(result),
    {},
    {
      facts: {
        모임: final.length,
        "두 모임 이상": result.shared,
        미소속: result.outside,
      },
    },
    {
      communities: final.length,
      overlapping: result.shared,
      density: levels[best].density,
    },
  );
};
