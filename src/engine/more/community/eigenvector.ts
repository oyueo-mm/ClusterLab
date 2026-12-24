/**
 * Leading Eigenvector: Newman (2006), Finding community structure in networks using
 * the eigenvectors of matrices. A group is halved by the signs of the leading
 * eigenvector of its modularity matrix B(g), as long as modularity rises; the optional
 * fine-tuning moves single nodes in the manner of Kernighan and Lin.
 * Choices made here: the eigenvector comes from Lanczos iterations with full
 * reorthogonalisation instead of the power method, a resolution γ scales the null
 * model, and linkless nodes stay outside.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { symmetricEigen } from "../../linalg";
import { modularity, type SparseGraph } from "../../algorithms/communityCommon";
import { compactLabels, NOISE } from "../kit";
import { graphIntro, openGraph } from "../graph/common";

/** x → B(g)x, where every row of B(g) sums to zero over the group. */
export function modularityOperator(
  g: SparseGraph,
  group: number[],
  gamma: number,
) {
  const place = new Map(group.map((i, a) => [i, a])),
    degree = group.map((i) => g.degrees[i]),
    volume = degree.reduce((a, b) => a + b, 0);
  const links = group.map((i) =>
    [...g.adjacency[i]].flatMap(([j, w]) => {
      const at = place.get(j);
      return at === undefined ? [] : [[at, w] as const];
    }),
  );
  const correction = links.map(
    (row, a) =>
      row.reduce((s, [, w]) => s + w, 0) -
      (gamma * degree[a] * volume) / g.total,
  );
  return (x: number[]) => {
    const along = x.reduce((s, v, a) => s + v * degree[a], 0);
    return links.map((row, a) => {
      let s = (-gamma * degree[a] * along) / g.total - correction[a] * x[a];
      for (const [b, w] of row) s += w * x[b];
      return s;
    });
  };
}
const dot = (a: number[], b: number[]) =>
  a.reduce((s, v, i) => s + v * b[i], 0);
/** Largest eigenvalue and its vector by restarted Lanczos. */
export function leadingEigenvector(
  apply: (x: number[]) => number[],
  n: number,
  rng: () => number,
) {
  let start = Array.from({ length: n }, () => rng() - 0.5),
    value = 0;
  for (let restart = 0; restart < 30; restart++) {
    const basis: number[][] = [],
      alpha: number[] = [],
      beta: number[] = [];
    let scale = Math.sqrt(dot(start, start)) || 1,
      v = start.map((x) => x / scale);
    for (let m = 0; m < Math.min(n, 80); m++) {
      basis.push(v);
      let w = apply(v);
      alpha.push(dot(w, v));
      // Twice is enough to keep the basis orthogonal to rounding error.
      for (let pass = 0; pass < 2; pass++)
        for (const u of basis) {
          const c = dot(w, u);
          w = w.map((x, i) => x - c * u[i]);
        }
      scale = Math.sqrt(dot(w, w));
      beta.push(scale);
      if (scale < 1e-10) break;
      v = w.map((x) => x / scale);
    }
    const m = basis.length,
      small = symmetricEigen(
        alpha.map((a, i) =>
          alpha.map((_, j) =>
            i === j ? a : Math.abs(i - j) === 1 ? beta[Math.min(i, j)] : 0,
          ),
        ),
      );
    const at = small.values.indexOf(Math.max(...small.values));
    value = small.values[at];
    start = Array(n).fill(0) as number[];
    basis.forEach((u, a) =>
      u.forEach((x, i) => (start[i] += x * small.vectors[a][at])),
    );
    if (
      Math.abs(beta[m - 1] * small.vectors[m - 1][at]) <=
      1e-9 * Math.max(1, Math.abs(value))
    )
      break;
  }
  // One sign convention, so that a seed cannot swap the two halves.
  const lead = start.find((x) => Math.abs(x) > 1e-9) ?? 1;
  return { value, vector: lead < 0 ? start.map((x) => -x) : start };
}
/** Kernighan–Lin sweeps: every node changes side once, the best moment is kept. */
export function fineTune(sides: number[], apply: (x: number[]) => number[]) {
  const n = sides.length;
  let s: number[] = [...sides],
    flips = 0;
  const self = sides.map((_, i) => {
    const e = Array(n).fill(0) as number[];
    e[i] = 1;
    return apply(e);
  });
  for (let pass = 0; pass < 50; pass++) {
    const trial = [...s],
      field = apply(trial),
      free = new Set(s.keys()),
      order: number[] = [];
    let gain = 0,
      best = 1e-9,
      keep = 0;
    while (free.size) {
      let pick = -1,
        most = -Infinity;
      for (const i of free) {
        // Change of sᵀBs when node i crosses over.
        const change = 4 * (self[i][i] - trial[i] * field[i]);
        if (change > most + 1e-12) {
          most = change;
          pick = i;
        }
      }
      free.delete(pick);
      order.push(pick);
      for (let j = 0; j < n; j++) field[j] -= 2 * trial[pick] * self[pick][j];
      trial[pick] *= -1;
      gain += most;
      if (gain > best) {
        best = gain;
        keep = order.length;
      }
    }
    if (!keep) break;
    s = [...s];
    order.slice(0, keep).forEach((i) => (s[i] *= -1));
    flips += keep;
  }
  return { sides: s, flips };
}
export const leadingEigen: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    rng = random(o.seed),
    linked = points.flatMap((_, i) => (graph.degrees[i] > 0 ? [i] : [])),
    labels: number[] = graph.degrees.map((d) => (d > 0 ? 0 : NOISE));
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  if (!linked.length) {
    say("finish", "done", "간선이 없어 모임을 만들 수 없습니다.", { labels });
    return;
  }
  // Linkless nodes add nothing to modularity whatever label they carry.
  const quality = () => modularity(graph, labels, o.resolution);
  let clusters = 1;
  say(
    "initialize",
    "whole",
    "이어진 노드 전체를 한 군집으로 두고 시작합니다.",
    { labels, metric: [quality()], metricName: "모듈성 Q" },
    { facts: { 군집: 1, 모듈성: quality() } },
  );
  const queue = [linked];
  for (let q = 0; q < queue.length; q++) {
    const group = queue[q],
      label = labels[group[0]];
    if (group.length < 2) continue;
    const apply = modularityOperator(graph, group, o.resolution),
      { value, vector } = leadingEigenvector(apply, group.length, rng),
      order = vector.map((_, i) => i).sort((a, b) => vector[b] - vector[a]);
    const bars = {
      title: "부호로 나눌 고유벡터 성분",
      values: order.map((i) => vector[i]),
    };
    const facts = (gain: number) => ({
      "가장 큰 고윳값": value,
      "모듈성 증가": gain,
      군집: clusters,
      모듈성: quality(),
    });
    say(
      "eigen",
      "eigenvector",
      value > 1e-8
        ? `${label + 1}번 군집(${group.length}개)의 모듈성 행렬에서 가장 큰 고윳값 ${value.toFixed(2)}의 벡터를 구합니다.`
        : `${label + 1}번 군집에는 양의 고윳값이 없어 더 나눌 수 없습니다.`,
      { focus: group },
      { bars, facts: facts(0) },
    );
    if (value <= 1e-8) continue;
    const signs: number[] = vector.map((x) => (x < -1e-8 ? -1 : 1)),
      tuned = o.selection === "tuned" ? fineTune(signs, apply) : undefined,
      sides = tuned?.sides ?? signs,
      gainOf = (s: number[]) => dot(s, apply(s)) / (2 * graph.total),
      gain = gainOf(sides);
    const halves = (s: number[]) =>
      [1, -1].map((side) => group.filter((_, a) => s[a] === side));
    const [first, second] = halves(sides);
    if (!first.length || !second.length || gain <= 1e-10) {
      say(
        "test",
        "keep",
        `부호대로 나누면 모듈성이 오르지 않습니다. ${label + 1}번 군집을 그대로 둡니다.`,
        {},
        { facts: facts(gainOf(signs)) },
      );
      continue;
    }
    const other = clusters++;
    const paint = (s: number[]) => {
      group.forEach((i, a) => (labels[i] = s[a] < 0 ? other : label));
      return {
        ...bars,
        labels: order.map((a) => (s[a] < 0 ? other : label)),
      };
    };
    const byside = halves(signs),
      signBars = paint(signs);
    say(
      "split",
      "split",
      `성분의 부호에 따라 ${byside[0].length}개와 ${byside[1].length}개로 나눕니다. 모듈성 변화 ${gainOf(signs).toFixed(3)}.`,
      { labels, metric: [...r.state.metric, quality()] },
      { bars: signBars, facts: facts(gainOf(signs)) },
    );
    if (tuned?.flips) {
      const tunedBars = paint(sides);
      say(
        "refine",
        "tune",
        `노드를 건너편으로 ${tuned.flips}번 옮겨 다듬습니다. 나누기 전보다 모듈성이 ${gain.toFixed(3)} 오릅니다.`,
        { labels, metric: [...r.state.metric, quality()] },
        { bars: tunedBars, facts: facts(gain) },
      );
    }
    queue.push(first, second);
  }
  say(
    "finish",
    "done",
    `더 나눌 군집이 없습니다. 군집 ${clusters}개, 모듈성 ${quality().toFixed(3)}입니다.`,
    { labels: compactLabels(labels), focus: [] },
    {},
    { clusters, modularity: quality() },
  );
};
