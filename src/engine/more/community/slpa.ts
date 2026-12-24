/**
 * SLPA: Xie, Szymanski & Liu (2011), SLPA: Uncovering Overlapping Communities in
 * Social Networks via a Speaker-listener Interaction Dynamic Process. Every node keeps
 * a memory of labels. A listener collects one label from each neighbour, drawn with the
 * frequency it has in that neighbour's memory, and remembers the most popular one.
 * Labels rarer than r are forgotten at the end; nested communities are dropped.
 * Choices made here: each neighbour's voice counts with its edge weight, and a
 * community of a single node is reported as unassigned.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { shuffled } from "../../algorithms/communityCommon";
import { milestone } from "../kit";
import { graphIntro, openGraph, pacer } from "../graph/common";
import { cover, coverText, heaviest, maximalGroups } from "./common";

export type Memory = Map<number, number>;
const amount = (m: Memory) => {
  let s = 0;
  for (const v of m.values()) s += v;
  return s;
};
/** Labels whose share of the memory reaches r. */
export const remembered = (m: Memory, r: number) => {
  const total = amount(m);
  return [...m].flatMap(([label, c]) =>
    c / total >= r - 1e-12 ? [label] : [],
  );
};
/** Groups of nodes that still remember the same label, without nested ones. */
export function memoryGroups(memory: Memory[], r: number) {
  const groups = new Map<number, number[]>();
  memory.forEach((m, i) => {
    for (const label of remembered(m, r)) {
      const own = groups.get(label);
      if (own) own.push(i);
      else groups.set(label, [i]);
    }
  });
  const entries = [...groups].filter(([, g]) => g.length > 1),
    kept = new Set(maximalGroups(entries.map(([, g]) => g)));
  return entries.filter(([, g]) => kept.has(g));
}
export const slpa: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    rng = random(o.seed),
    memory: Memory[] = points.map((_, i) => new Map([[i, 1]])),
    top = points.map((_, i) => i),
    show = pacer(n, 40);
  const names = () => new Set(top).size;
  // Share of the memory that the leading label holds, averaged over nodes.
  const certainty = () =>
    memory.reduce((s, m, i) => s + m.get(top[i])! / amount(m), 0) / n;
  const recall = (i: number) => {
    const total = amount(memory[i]);
    return {
      title: `${i + 1}번 노드의 기억`,
      columns: ["이름", "횟수", "비율"],
      rows: [...memory[i]]
        .sort((a, b) => b[1] - a[1] || a[0] - b[0])
        .slice(0, 8)
        .map(([l, c]) => [l + 1, c, c / total]),
    };
  };
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  say(
    "initialize",
    "own-label",
    "노드마다 자기 이름 하나를 기억에 넣습니다.",
    { labels: top },
    { facts: { 회차: 0, "대표 이름": n } },
  );
  const speak = (m: Memory) => {
    let left = rng() * amount(m),
      last = -1;
    for (const [label, count] of m) {
      last = label;
      if ((left -= count) < 0) break;
    }
    return last;
  };
  for (let t = 1; t <= o.iterations; t++) {
    for (const i of shuffled(n, rng)) {
      const heard = new Map<number, number>();
      graph.adjacency[i].forEach((w, j) => {
        if (j === i) return;
        const label = speak(memory[j]);
        heard.set(label, (heard.get(label) ?? 0) + w);
      });
      if (!heard.size) continue;
      const pick = heaviest(heard, rng),
        own = memory[i];
      own.set(pick, (own.get(pick) ?? 0) + 1);
      // The shown label changes only when another one overtakes it.
      const lead = Math.max(...own.values());
      const before = top[i];
      if (own.get(before)! < lead || (t === 1 && pick !== i)) top[i] = pick;
      if (t <= 3 && (t === 1 || top[i] !== before) && show())
        say(
          "messages",
          "listen",
          `${i + 1}번 노드가 이웃에게 이름 ${heard.size}가지를 듣고 가장 많이 들린 ${pick + 1}번을 기억합니다.`,
          { labels: top, focus: [i, ...graph.adjacency[i].keys()] },
          { table: recall(i), facts: { 회차: t, "대표 이름": names() } },
        );
    }
    if (milestone(t, 10) || t % 10 === 0 || t === o.iterations)
      say(
        "visit",
        "round",
        `${t}번째 회차를 마칩니다. 노드마다 가장 많이 기억한 이름은 모두 ${names()}가지입니다.`,
        {
          labels: top,
          focus: [],
          metric: [...r.state.metric, certainty()],
          metricName: "가장 많은 이름의 평균 비율",
        },
        { facts: { 회차: t, "대표 이름": names() } },
      );
  }
  const groups = memoryGroups(memory, o.threshold),
    result = cover(
      groups.map(([, g]) => g),
      n,
      (i, c) => memory[i].get(groups[c][0])! / amount(memory[i]),
    ),
    forgotten = memory.reduce(
      (s, m) => s + m.size - remembered(m, o.threshold).length,
      0,
    );
  say(
    "prune",
    "forget",
    `비율이 ${o.threshold}보다 작은 이름 ${forgotten}개를 잊습니다. 둘 이상 남은 노드는 색이 섞입니다.`,
    { labels: result.labels, responsibilities: result.responsibilities },
    { table: result.table },
  );
  say(
    "finish",
    "done",
    coverText(result),
    {},
    {
      facts: {
        모임: result.groups.length,
        "두 모임 이상": result.shared,
        미소속: result.outside,
      },
    },
    { communities: result.groups.length, overlapping: result.shared },
  );
};
