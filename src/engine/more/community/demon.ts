/**
 * DEMON: Coscia, Rossetti, Giannotti & Pedreschi (2012), DEMON: a Local-First
 * Discovery Method for Overlapping Communities, following the flat merge of the
 * authors' reference code. Each node looks at its neighbours without itself, splits
 * them by label propagation, joins every local group again, and folds the group into
 * the first global community that shares at least ε of the smaller of the two.
 * Local propagation keeps every tied label, as the reference does.
 * Differences: a merged community keeps its place in the list (the reference leaves
 * the order open), nested communities are dropped at the end, and a local group needs
 * `minSize` nodes counting the ego itself.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { shuffle, UNSEEN } from "../kit";
import { graphIntro, openGraph, pacer } from "../graph/common";
import {
  cover,
  coverText,
  linksInto,
  maximalGroups,
  neighbourIds,
  strongest,
} from "./common";

/** Label propagation inside one ego network without the ego; every tied label is kept. */
export function localGroups(
  ego: number,
  near: Set<number>[],
  rounds: number,
  rng: () => number,
) {
  const nodes = [...near[ego]],
    inside = new Map(
      nodes.map((i) => [i, nodes.filter((j) => j !== i && near[i].has(j))]),
    ),
    names = new Map<number, number[]>();
  for (let t = 0; t <= rounds; t++) {
    let changed = false;
    for (const i of shuffle(nodes, rng)) {
      const around = inside.get(i)!;
      if (!around.length) continue;
      const votes = new Map<number, number>();
      for (const j of around)
        for (const l of names.get(j) ?? [j])
          votes.set(l, (votes.get(l) ?? 0) + 1);
      let next: number[];
      if (t === 0) next = [[...votes.keys()][Math.floor(rng() * votes.size)]];
      else {
        const top = Math.max(...votes.values());
        next = [...votes].flatMap(([l, c]) => (c === top ? [l] : []));
      }
      const old = names.get(i);
      if (old?.length !== next.length || next.some((l) => !old.includes(l))) {
        names.set(i, next);
        changed = true;
      }
    }
    if (t && !changed) break;
  }
  const groups = new Map<number, number[]>();
  for (const i of nodes)
    for (const l of names.get(i) ?? [i]) {
      const own = groups.get(l);
      if (own) own.push(i);
      else groups.set(l, [ego, i]);
    }
  return [...groups.values()];
}
/** Folds `group` into the first community sharing ε of the smaller side; returns its place. */
export function foldIn(all: number[][], group: number[], epsilon: number) {
  const own = new Set(group);
  for (let c = 0; c < all.length; c++) {
    const common = all[c].filter((i) => own.has(i)).length;
    if (
      common &&
      common >= epsilon * Math.min(all[c].length, group.length) - 1e-12
    ) {
      const before = all[c].length;
      all[c] = [...new Set([...all[c], ...group])];
      return { at: c, joined: true, added: all[c].length - before };
    }
  }
  all.push([...group]);
  return { at: all.length - 1, joined: false, added: group.length };
}
export const demon: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    rng = random(o.seed),
    near = neighbourIds(graph).map((row) => new Set(row)),
    all: number[][] = [],
    show = pacer(n, 60);
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  let local = 0;
  for (let ego = 0; ego < n; ego++) {
    const found = localGroups(ego, near, o.iterations, rng),
      groups = found.filter((g) => g.length >= o.minSize),
      visible = show();
    local += groups.length;
    const facts = () => ({
      "살펴본 노드": ego + 1,
      "동네 모임": local,
      "전체 모임": all.length,
    });
    if (visible)
      say(
        "neighbors",
        "ego",
        near[ego].size
          ? `${ego + 1}번 노드를 빼고 보니 이웃 ${near[ego].size}개가 ${found.length}무리로 나뉩니다.`
          : `${ego + 1}번 노드는 이웃이 없습니다.`,
        { focus: [ego, ...near[ego]] },
        { facts: facts() },
      );
    groups.forEach((group) => {
      const { at, joined, added } = foldIn(all, group, o.epsilon);
      if (visible && (added || !joined))
        say(
          "merge",
          joined ? "fold" : "new",
          joined
            ? `${group.length}개짜리 동네 모임이 ${at + 1}번 모임과 충분히 겹쳐 합칩니다. ${added}개가 새로 들어옵니다.`
            : `겹치는 모임이 없어 ${group.length}개짜리 동네 모임을 새 모임으로 둡니다.`,
          {
            labels: strongest(all, n, linksInto(graph, all), UNSEEN),
            focus: group,
          },
          { facts: facts() },
        );
    });
  }
  const groups = maximalGroups(all),
    result = cover(groups, n, linksInto(graph, groups));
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
