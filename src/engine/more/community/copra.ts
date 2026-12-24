/**
 * COPRA: Gregory (2010), Finding overlapping communities in networks by label
 * propagation. Nodes hold labels with belonging coefficients that sum to one. All
 * nodes update together: average the neighbours' pairs, delete pairs below 1/v, and
 * rescale; if nothing survives, one of the largest is kept at random.
 * The stopping rule compares the smallest community sizes seen since the set of labels
 * last changed. At the end nested communities go and disconnected ones are split.
 * Choices made here: averages use edge weights, `iterations` also ends the loop, and a
 * community of a single node is reported as unassigned.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { milestone } from "../kit";
import { graphIntro, openGraph, pacer } from "../graph/common";
import {
  cover,
  coverText,
  heaviest,
  maximalGroups,
  neighbourIds,
} from "./common";

export type Belonging = Map<number, number>;
/** The new pairs of one node, with the averages before the threshold was applied. */
export function propagate(
  around: { pairs: Belonging; weight: number }[],
  v: number,
  rng: () => number,
) {
  const raw: Belonging = new Map(),
    total = around.reduce((s, a) => s + a.weight, 0);
  for (const { pairs, weight } of around)
    pairs.forEach((b, label) =>
      raw.set(label, (raw.get(label) ?? 0) + (b * weight) / total),
    );
  const strong = [...raw].filter(([, b]) => b >= 1 / v - 1e-12);
  if (!strong.length) return { raw, next: new Map([[heaviest(raw, rng), 1]]) };
  const sum = strong.reduce((s, [, b]) => s + b, 0);
  return { raw, next: new Map(strong.map(([l, b]) => [l, b / sum])) };
}
/** Connected parts of one group. */
export function connectedParts(group: number[], near: number[][]) {
  const left = new Set(group),
    parts: number[][] = [];
  for (const first of group) {
    if (!left.delete(first)) continue;
    const part = [first];
    for (let q = 0; q < part.length; q++)
      for (const j of near[part[q]]) if (left.delete(j)) part.push(j);
    parts.push(part);
  }
  return parts;
}
export const copra: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    rng = random(o.seed),
    near = neighbourIds(graph),
    show = pacer(n, 40);
  let pairs: Belonging[] = points.map((_, i) => new Map([[i, 1]]));
  const top = points.map((_, i) => i);
  const count = () => {
    const size = new Map<number, number>();
    for (const own of pairs)
      for (const label of own.keys())
        size.set(label, (size.get(label) ?? 0) + 1);
    return size;
  };
  const lead = (own: Belonging, old: number) => {
    const best = Math.max(...own.values());
    if ((own.get(old) ?? 0) >= best - 1e-12) return old;
    return [...own].find(([, b]) => b === best)![0];
  };
  const several = () => pairs.filter((own) => own.size > 1).length;
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  say(
    "initialize",
    "own-label",
    "노드마다 자기 이름을 소속 계수 1로 가집니다.",
    { labels: top },
    { facts: { 회차: 0, "남은 이름": n, "이름이 둘 이상": 0 } },
  );
  let size = count(),
    low = new Map<number, number>(),
    settled = false;
  for (let t = 1; t <= o.iterations && !settled; t++) {
    let changed = 0;
    const next = pairs.map((own, i) => {
      if (!near[i].length) return own;
      const { raw, next } = propagate(
        near[i].map((j) => ({
          pairs: pairs[j],
          weight: graph.adjacency[i].get(j)!,
        })),
        o.level,
        rng,
      );
      const before = top[i];
      top[i] = lead(next, before);
      changed += +(top[i] !== before);
      if (t <= 3 && (t === 1 || top[i] !== before) && show())
        say(
          "assign",
          "average",
          `${i + 1}번 노드가 이웃의 이름 ${raw.size}가지를 평균 내고 1/${o.level}보다 작은 것을 지워 ${next.size}가지를 남깁니다.`,
          { labels: top, focus: [i, ...near[i]] },
          {
            facts: { 회차: t },
            table: {
              title: `${i + 1}번 노드의 소속 계수`,
              columns: ["이름", "이웃 평균", "남긴 값"],
              rows: [...raw]
                .sort((a, b) => b[1] - a[1] || a[0] - b[0])
                .slice(0, 8)
                .map(([l, b]) => [l + 1, b, next.get(l) ?? 0]),
            },
          },
        );
      return next;
    });
    pairs = next;
    const now = count(),
      same =
        now.size === size.size && [...now.keys()].every((l) => size.has(l));
    const least = new Map(
      [...now].map(([l, c]) => [l, same ? Math.min(low.get(l) ?? c, c) : c]),
    );
    settled =
      least.size === low.size && [...least].every(([l, c]) => low.get(l) === c);
    low = least;
    size = now;
    if (milestone(t, 12) || t % 10 === 0 || settled || t === o.iterations)
      say(
        "visit",
        "round",
        settled
          ? `${t}번째 회차에도 이름별 최소 크기가 그대로라 전파를 멈춥니다.`
          : `${t}번째 회차를 마칩니다. 이름이 ${now.size}가지 남았습니다.`,
        {
          labels: top,
          focus: [],
          metric: [...r.state.metric, now.size],
          metricName: "남은 이름 수",
        },
        {
          facts: {
            회차: t,
            "남은 이름": now.size,
            "이름이 둘 이상": several(),
            "대표 이름이 바뀐 노드": changed,
          },
        },
      );
  }
  const labels = [...size.keys()],
    named = labels.map((l) =>
      pairs.flatMap((own, i) => (own.has(l) ? [i] : [])),
    ),
    kept = new Set(maximalGroups(named)),
    parts = named.flatMap((g, c) =>
      kept.has(g)
        ? connectedParts(g, near)
            .filter((part) => part.length > 1)
            .map((part) => ({ part, label: labels[c] }))
        : [],
    ),
    result = cover(
      parts.map((p) => p.part),
      n,
      (i, c) => pairs[i].get(parts[c].label)!,
    );
  say(
    "prune",
    "clean",
    `다른 모임에 통째로 든 모임을 지우고 끊어진 모임은 나눕니다. 이름 ${labels.length}가지가 모임 ${parts.length}개가 됩니다.`,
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
    {
      communities: result.groups.length,
      overlapping: result.shared,
      settled: String(settled),
    },
  );
};
