/**
 * MCODE: Bader & Hogue (2003), An automated method for finding molecular complexes in
 * large protein interaction networks. A node weighs k times the density of the highest
 * k-core in its neighbourhood; from the heaviest unused node, neighbours weighing more
 * than (1 − cutoff) of the seed join; complexes without a 2-core are dropped, and
 * optional haircut and fluff steps finish them.
 * Choices made here: the neighbourhood includes the node itself, density counts no self
 * loops, edge weights are ignored, and fluff compares a neighbour's own neighbourhood
 * density with its threshold, once and without marking the added nodes as used.
 */
import type { MoreEngine } from "../spec";
import { NOISE, UNSEEN } from "../kit";
import { graphIntro, openGraph, pacer } from "../graph/common";
import { cover, neighbourIds } from "./common";

/** What is left of `nodes` after repeatedly removing those with fewer than k links inside. */
export function kCore(nodes: number[], near: Set<number>[], k: number) {
  const left = new Set(nodes);
  for (let again = true; again;) {
    again = false;
    for (const i of left) {
      let links = 0;
      for (const j of near[i]) links += +left.has(j);
      if (links < k) {
        left.delete(i);
        again = true;
      }
    }
  }
  return [...left];
}
export function density(nodes: number[], near: Set<number>[]) {
  const inside = new Set(nodes);
  let twice = 0;
  for (const i of nodes) for (const j of near[i]) twice += +inside.has(j);
  return nodes.length > 1 ? twice / (nodes.length * (nodes.length - 1)) : 0;
}
/** Highest k-core of the closed neighbourhood, and k times its density. */
export function vertexWeight(i: number, near: Set<number>[]) {
  let core = [i, ...near[i]],
    k = 0;
  for (;;) {
    const next = kCore(core, near, k + 1);
    if (!next.length) break;
    core = next;
    k++;
  }
  const d = k ? density(core, near) : 0;
  return { core, k, density: d, weight: k * d };
}
export const mcode: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    near = neighbourIds(graph).map((row) => new Set(row)),
    haircut = o.selection === "haircut" || o.selection === "both",
    fluff = o.selection === "fluff" || o.selection === "both",
    show = pacer(n, 40),
    grow = pacer(n, 60);
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  const weights = Array(n).fill(0) as number[];
  for (let i = 0; i < n; i++) {
    const found = vertexWeight(i, near);
    weights[i] = found.weight;
    if (show() || i === n - 1)
      say(
        "density",
        "weight",
        found.k
          ? `${i + 1}번 노드 둘레의 가장 촘촘한 ${found.k}-코어는 밀도 ${found.density.toFixed(2)}입니다. 점수 ${found.weight.toFixed(2)}`
          : `${i + 1}번 노드는 이웃이 없어 점수가 0입니다.`,
        { focus: found.core },
        {
          bars: { title: "노드 점수", values: weights },
          facts: {
            "코어 k": found.k,
            "코어 밀도": found.density,
            점수: found.weight,
          },
        },
      );
  }
  const order = weights
      .map((_, i) => i)
      .sort((a, b) => weights[b] - weights[a] || a - b),
    labels = Array(n).fill(UNSEEN) as number[],
    complexes: { seed: number; members: number[] }[] = [],
    used = new Set<number>();
  for (const seed of order) {
    if (used.has(seed)) continue;
    const limit = weights[seed] * (1 - o.fraction),
      members = [seed],
      c = complexes.length;
    used.add(seed);
    for (let q = 0; q < members.length; q++) {
      const fresh = [...near[members[q]]].filter(
        (j) => !used.has(j) && weights[j] > limit,
      );
      for (const j of fresh) {
        used.add(j);
        members.push(j);
      }
      if (fresh.length && (q === 0 || grow())) {
        members.forEach((i) => (labels[i] = c));
        say(
          q ? "expand" : "core",
          q ? "expand" : "seed",
          q
            ? `점수가 ${limit.toFixed(2)}보다 큰 이웃 ${fresh.length}개를 더 넣습니다.`
            : `점수가 가장 높은 ${seed + 1}번 노드에서 시작해 점수가 ${limit.toFixed(2)}보다 큰 이웃 ${fresh.length}개를 넣습니다.`,
          { labels, focus: [members[q], ...fresh] },
          {
            bars: {
              title: "노드 점수",
              values: weights,
              threshold: limit,
            },
            facts: { 복합체: c + 1, "지금 크기": members.length },
          },
        );
      }
    }
    const inner = kCore(members, near, 2);
    if (!inner.length) {
      members.forEach((i) => (labels[i] = NOISE));
      if (grow())
        say(
          "prune",
          "drop",
          `${seed + 1}번 노드에서 자란 ${members.length}개는 서로 두 번 이상 이어진 부분이 없어 버립니다.`,
          { labels, focus: members },
          { facts: { 복합체: c, "지금 크기": members.length } },
        );
      continue;
    }
    const kept = haircut ? inner : members;
    labels.forEach((l, i) => {
      if (l === c && !kept.includes(i)) labels[i] = NOISE;
    });
    kept.forEach((i) => (labels[i] = c));
    complexes.push({ seed, members: kept });
    say(
      "extract",
      "complex",
      `${c + 1}번째 복합체는 노드 ${kept.length}개입니다.${
        members.length > kept.length
          ? ` 한 줄로만 매달린 ${members.length - kept.length}개는 잘라 냅니다.`
          : ""
      }`,
      { labels, focus: kept },
      { facts: { 복합체: c + 1, "지금 크기": kept.length } },
    );
  }
  if (fluff) {
    const around = near.map((row, i) => density([i, ...row], near));
    let added = 0;
    for (const complex of complexes) {
      const own = new Set(complex.members);
      for (const i of complex.members)
        for (const j of near[i]) if (around[j] > o.densityThreshold) own.add(j);
      added += own.size - complex.members.length;
      complex.members = [...own];
    }
    complexes.forEach(({ members }, c) =>
      members.forEach((i) => {
        if (labels[i] < 0) labels[i] = c;
      }),
    );
    say(
      "refine",
      "fluff",
      `둘레 밀도가 ${o.densityThreshold}보다 큰 이웃을 복합체에 덧붙입니다. 모두 ${added}번 붙였습니다.`,
      { labels, focus: [] },
    );
  }
  const score = complexes.map(
      ({ members }) => density(members, near) * members.length,
    ),
    rank = score.map((_, c) => c).sort((a, b) => score[b] - score[a] || a - b),
    groups = rank.map((c) => complexes[c].members),
    // A node in several complexes takes the colour of the one it has most links with.
    result = cover(groups, n, (i, c) => {
      let s = 0;
      for (const j of groups[c]) s += +near[i].has(j);
      return s;
    }),
    seeds = new Set(complexes.map((c) => c.seed));
  say(
    "finish",
    "done",
    `밀도에 크기를 곱한 점수로 줄을 세웁니다. 복합체 ${groups.length}개, 어디에도 속하지 않은 노드 ${result.outside}개입니다.`,
    {
      labels: result.labels,
      ...(result.shared ? { responsibilities: result.responsibilities } : {}),
      roles: points.map((_, i) =>
        seeds.has(i) ? "core" : result.labels[i] < 0 ? "noise" : "border",
      ),
      focus: [],
    },
    {
      facts: {
        복합체: groups.length,
        "두 복합체 이상": result.shared,
        미소속: result.outside,
      },
      table: {
        title: "복합체 순위",
        columns: ["순위", "점수", "노드 수", "시작 노드"],
        rows: rank.map((c, i) => [
          i + 1,
          score[c],
          complexes[c].members.length,
          complexes[c].seed + 1,
        ]),
      },
    },
    { complexes: groups.length, outside: result.outside },
  );
};
