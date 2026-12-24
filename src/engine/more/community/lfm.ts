/**
 * LFM: Lancichinetti, Fortunato & Kertész (2009), Detecting the overlapping and
 * hierarchical community structure in complex networks. From a node without a
 * community, the group grows by the neighbour that raises k_in/(k_in+k_out)^α most;
 * after each addition, members whose removal raises the fitness leave. Nodes already
 * used by other communities may join again, which gives the overlap.
 * Choices made here: the first member with a negative contribution leaves, one at a
 * time; a repeated community is not listed twice; a seed whose own group dropped it is
 * not tried again; a community of a single node is reported as unassigned.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import type { SparseGraph } from "../../algorithms/communityCommon";
import { shuffled } from "../../algorithms/communityCommon";
import { graphIntro, openGraph, pacer } from "../graph/common";
import { cover, coverText, linksInto, strongest } from "./common";
import { UNSEEN } from "../kit";

export const fitness = (inner: number, degree: number, alpha: number) =>
  degree > 0 ? inner / degree ** alpha : 0;
export interface Growth {
  members: number[];
  node: number;
  added: boolean;
  before: number;
  after: number;
}
/** The natural community of `seed`; every accepted change is reported. */
export function naturalCommunity(
  g: SparseGraph,
  seed: number,
  alpha: number,
  onChange?: (change: Growth) => void,
) {
  const own = new Set<number>(),
    /** Links from any touched node into the group, self loops left out. */
    into = new Map<number, number>();
  let inner = 0,
    degree = 0;
  const loop = (i: number) => g.adjacency[i].get(i) ?? 0;
  const now = () => fitness(inner, degree, alpha);
  const moved = (i: number, sign: 1 | -1) =>
    fitness(
      inner + sign * (2 * (into.get(i) ?? 0) + loop(i)),
      degree + sign * g.degrees[i],
      alpha,
    );
  const change = (i: number, sign: 1 | -1) => {
    const before = now();
    inner += sign * (2 * (into.get(i) ?? 0) + loop(i));
    degree += sign * g.degrees[i];
    if (sign > 0) own.add(i);
    else own.delete(i);
    if (!own.size) inner = degree = 0;
    g.adjacency[i].forEach((w, j) => {
      if (j !== i) into.set(j, (into.get(j) ?? 0) + sign * w);
    });
    onChange?.({
      members: [...own],
      node: i,
      added: sign > 0,
      before,
      after: now(),
    });
  };
  change(seed, 1);
  // Fitness rises with every accepted change, so the budget is only a safeguard.
  for (let budget = 20 * g.adjacency.length + 100; budget > 0; budget--) {
    const touching = new Set<number>();
    for (const i of own)
      for (const j of g.adjacency[i].keys()) if (!own.has(j)) touching.add(j);
    let pick = -1,
      best = -Infinity;
    for (const j of [...touching].sort((a, b) => a - b)) {
      const f = moved(j, 1);
      if (f > best + 1e-12) {
        best = f;
        pick = j;
      }
    }
    if (pick < 0 || best <= now() + 1e-12) break;
    change(pick, 1);
    for (;;) {
      const leaver = [...own]
        .sort((a, b) => a - b)
        .find((i) => own.size > 1 && moved(i, -1) > now() + 1e-12);
      if (leaver === undefined) break;
      change(leaver, -1);
    }
  }
  return [...own].sort((a, b) => a - b);
}
export const lfm: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    rng = random(o.seed),
    groups: number[][] = [],
    covered = new Set<number>(),
    show = pacer(n, 90);
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  let labels = Array(n).fill(UNSEEN) as number[];
  for (const seed of shuffled(n, rng)) {
    if (covered.has(seed)) continue;
    const c = groups.length,
      facts = () => ({ 모임: groups.length, "모임을 찾은 노드": covered.size });
    const found = naturalCommunity(
      graph,
      seed,
      o.alpha,
      ({ members, node, added, before, after }) => {
        const first = members.length === 1 && added;
        if (!first && !show()) return;
        const view = [...labels];
        members.forEach((i) => (view[i] = c));
        say(
          first ? "initialize" : added ? "expand" : "prune",
          first ? "seed" : added ? "grow" : "leave",
          first
            ? `아직 모임이 없는 ${seed + 1}번 노드에서 새 모임을 시작합니다.`
            : added
              ? `적합도를 가장 많이 올리는 ${node + 1}번 노드를 넣습니다. ${before.toFixed(3)} → ${after.toFixed(3)}`
              : `빼는 편이 나은 ${node + 1}번 노드를 내보냅니다. ${before.toFixed(3)} → ${after.toFixed(3)}`,
          { labels: view, focus: members },
          { facts: { ...facts(), 적합도: after, "모임 크기": members.length } },
        );
      },
    );
    covered.add(seed);
    const key = found.join();
    const known = groups.some((g) => g.join() === key);
    if (!known && found.length > 1) groups.push(found);
    if (found.length > 1) found.forEach((i) => covered.add(i));
    labels = strongest(groups, n, linksInto(graph, groups), UNSEEN);
    const shared = found.filter(
      (i) => groups.filter((g) => g.includes(i)).length > 1,
    ).length;
    say(
      "extract",
      "natural",
      found.length < 2
        ? `${seed + 1}번 노드는 이어진 이웃이 없어 모임을 만들지 못합니다.`
        : known
          ? "이미 찾은 모임과 같아 목록에 넣지 않습니다."
          : `더 넣거나 뺄 노드가 없습니다. ${found.length}개짜리 ${groups.length}번째 모임이며 ${shared}개는 다른 모임과 겹칩니다.`,
      { labels, focus: found },
      { facts: facts() },
    );
  }
  const result = cover(groups, n, linksInto(graph, groups));
  say(
    "finish",
    "done",
    coverText(result),
    {
      labels: result.labels,
      responsibilities: result.responsibilities,
      focus: [],
    },
    {
      table: result.table,
      facts: {
        모임: groups.length,
        "두 모임 이상": result.shared,
        미소속: result.outside,
      },
    },
    { communities: groups.length, overlapping: result.shared },
  );
};
