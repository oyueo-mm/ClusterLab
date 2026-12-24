/**
 * Stochastic block model: Karrer & Newman (2011), Stochastic blockmodels and
 * community structure in networks. Maximises the profile likelihood of the
 * degree-corrected (or the plain Poisson) model with their vertex-moving heuristic:
 * each sweep moves every vertex once, always the move that helps most or hurts least,
 * then returns to the best partition met on the way; sweeps repeat until no gain,
 * from several random starts. The number of blocks is given, not inferred.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import type { SparseGraph } from "../../algorithms/communityCommon";
import { compactLabels, wholeK } from "../kit";
import { graphIntro, openGraph, pacer, seedOf, xlogx } from "./common";

/** m[r][s]: edge ends between blocks, internal edges counted twice. */
export function blockEnds(g: SparseGraph, labels: number[], k: number) {
  const m = Array.from({ length: k }, () => Array(k).fill(0) as number[]);
  g.adjacency.forEach((row, i) =>
    row.forEach((w, j) => (m[labels[i]][labels[j]] += w)),
  );
  return m;
}
/** Unnormalised profile log-likelihood, from its definition. */
export function blockLikelihood(
  g: SparseGraph,
  labels: number[],
  k: number,
  corrected: boolean,
) {
  const m = blockEnds(g, labels, k),
    ends = m.map((row) => row.reduce((a, b) => a + b, 0)),
    size = m.map((_, r) => labels.filter((l) => l === r).length);
  let value = 0;
  m.forEach((row, r) =>
    row.forEach((v, s) => {
      if (v > 0)
        value +=
          v * Math.log(v / (corrected ? ends[r] * ends[s] : size[r] * size[s]));
    }),
  );
  return value;
}
interface Watch {
  start(labels: number[], value: number): void;
  move(labels: number[], node: number, gain: number, value: number): void;
  back(labels: number[], value: number, undone: number): void;
}
function fit(
  g: SparseGraph,
  k: number,
  corrected: boolean,
  seed: number,
  sweeps: number,
  watch?: Watch,
) {
  const n = g.adjacency.length,
    rng = random(seed),
    active = g.degrees.flatMap((d, i) => (d > 0 ? [i] : []));
  let labels = Array.from({ length: n }, () => Math.floor(rng() * k));
  let value = blockLikelihood(g, labels, k, corrected);
  watch?.start(labels, value);
  for (let sweep = 0; sweep < sweeps && k > 1; sweep++) {
    const now = [...labels],
      m = blockEnds(g, now, k),
      ends = m.map((row) => row.reduce((a, b) => a + b, 0)),
      size = m.map((_, r) => now.filter((l) => l === r).length),
      links = now.map((_, i) => {
        const row = Array(k).fill(0) as number[];
        g.adjacency[i].forEach((w, j) => {
          if (j !== i) row[now[j]] += w;
        });
        return row;
      }),
      loops = now.map((_, i) => g.adjacency[i].get(i) ?? 0);
    const change = (i: number, s: number) => {
      const r = now[i],
        own = links[i],
        d = g.degrees[i];
      let gain = 0;
      for (let t = 0; t < k; t++) {
        if (t === r || t === s || !own[t]) continue;
        gain +=
          2 *
          (xlogx(m[r][t] - own[t]) -
            xlogx(m[r][t]) +
            xlogx(m[s][t] + own[t]) -
            xlogx(m[s][t]));
      }
      gain +=
        xlogx(m[r][r] - 2 * own[r] - loops[i]) -
        xlogx(m[r][r]) +
        xlogx(m[s][s] + 2 * own[s] + loops[i]) -
        xlogx(m[s][s]) +
        2 * (xlogx(m[r][s] + own[r] - own[s]) - xlogx(m[r][s]));
      if (corrected)
        gain -=
          2 *
          (xlogx(ends[r] - d) -
            xlogx(ends[r]) +
            xlogx(ends[s] + d) -
            xlogx(ends[s]));
      else {
        const part = (e: number, c: number) =>
          e > 1e-12 && c > 0 ? e * Math.log(c) : 0;
        gain -=
          2 *
          (part(ends[r] - d, size[r] - 1) -
            part(ends[r], size[r]) +
            part(ends[s] + d, size[s] + 1) -
            part(ends[s], size[s]));
      }
      return gain;
    };
    const left = new Set(active);
    let running = value,
      bestValue = value,
      best = labels,
      moves = 0,
      bestMoves = 0;
    while (left.size) {
      let node = -1,
        to = 0,
        gain = -Infinity;
      for (const i of left)
        for (let s = 0; s < k; s++) {
          if (s === now[i]) continue;
          const c = change(i, s);
          if (c > gain + 1e-12) {
            gain = c;
            node = i;
            to = s;
          }
        }
      const from = now[node],
        own = links[node];
      for (let t = 0; t < k; t++) {
        if (t === from || t === to) continue;
        m[from][t] -= own[t];
        m[t][from] = m[from][t];
        m[to][t] += own[t];
        m[t][to] = m[to][t];
      }
      m[from][from] -= 2 * own[from] + loops[node];
      m[to][to] += 2 * own[to] + loops[node];
      m[from][to] += own[from] - own[to];
      m[to][from] = m[from][to];
      ends[from] -= g.degrees[node];
      ends[to] += g.degrees[node];
      size[from]--;
      size[to]++;
      now[node] = to;
      g.adjacency[node].forEach((w, j) => {
        if (j === node) return;
        links[j][from] -= w;
        links[j][to] += w;
      });
      left.delete(node);
      running += gain;
      moves++;
      if (running > bestValue + 1e-9) {
        bestValue = running;
        best = [...now];
        bestMoves = moves;
      }
      watch?.move(now, node, gain, running);
    }
    const improved = bestValue > value + 1e-9;
    labels = best;
    value = bestValue;
    watch?.back(labels, value, moves - bestMoves);
    if (!improved) break;
  }
  return { labels, value: blockLikelihood(g, labels, k, corrected) };
}
export const sbm: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    k = wholeK(o, n),
    corrected = o.selection !== "plain",
    alone = graph.degrees.map((d) => d <= 0);
  const shown = (labels: number[]) => labels.map((l, i) => (alone[i] ? -1 : l));
  const describe = (labels: number[], value: number) => ({
    facts: { 로그우도: value },
    matrix: {
      title: "블록 사이 연결 수(안쪽은 두 번 셈)",
      values: blockEnds(graph, labels, k),
    },
  });
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  if (!graph.total) {
    say("finish", "done", "간선이 없어 블록을 가릴 수 없습니다.", {
      labels: Array(n).fill(-1),
    });
    return;
  }
  const results = Array.from({ length: o.runs }, (_, run) =>
    fit(graph, k, corrected, seedOf(o.seed, run), o.iterations),
  );
  const best = results.reduce(
    (at, x, i) => (x.value > results[at].value + 1e-9 ? i : at),
    0,
  );
  if (o.runs > 1)
    say(
      "test",
      "trials",
      `무작위 배정 ${o.runs}가지에서 따로 시작했습니다. 로그우도가 가장 높은 ${best + 1}번째 과정을 따라갑니다.`,
      {},
      {
        table: {
          title: "시작별 결과",
          columns: ["시작", "로그우도"],
          rows: results.map((x, i) => [i + 1, x.value]),
        },
      },
    );
  let count = 0,
    sweep = 1;
  const show = pacer(n, 24);
  fit(graph, k, corrected, seedOf(o.seed, best), o.iterations, {
    start(labels, value) {
      say(
        "initialize",
        "random",
        `노드를 블록 ${k}개에 무작위로 나눕니다.`,
        { labels: shown(labels), metric: [value], metricName: "로그우도" },
        describe(labels, value),
      );
    },
    move(labels, node, gain, value) {
      count++;
      if (!show()) return;
      say(
        "move",
        gain >= 0 ? "move-up" : "move-down",
        gain >= 0
          ? `${node + 1}번 노드를 ${labels[node] + 1}번 블록으로 옮기면 로그우도가 가장 크게 오릅니다. +${gain.toFixed(2)}`
          : `오르는 이동이 없어 가장 덜 내려가는 ${node + 1}번 노드를 옮깁니다. ${gain.toFixed(2)}`,
        {
          labels: shown(labels),
          focus: [node],
          metric: [...r.state.metric, value],
        },
        describe(labels, value),
      );
    },
    back(labels, value, undone) {
      say(
        "extract",
        "best-state",
        undone
          ? `${sweep}번째 회차를 마치고 로그우도가 가장 높던 때로 되돌립니다. 이동 ${undone}개를 무릅니다.`
          : `${sweep}번째 회차의 마지막 상태가 가장 좋습니다.`,
        {
          labels: shown(labels),
          focus: [],
          metric: [...r.state.metric, value],
        },
        describe(labels, value),
      );
      sweep++;
    },
  });
  const labels = compactLabels(shown(results[best].labels)),
    found = new Set(labels.filter((l) => l >= 0)).size,
    order = Array.from({ length: found }, (_, c) => labels.indexOf(c)).map(
      (i) => results[best].labels[i],
    ),
    ends = blockEnds(graph, results[best].labels, k);
  say(
    "finish",
    "done",
    `연결 습관이 비슷한 블록 ${found}개를 얻습니다.`,
    { labels, focus: [] },
    {
      facts: { 로그우도: results[best].value },
      matrix: {
        title: "블록 사이 연결 수(안쪽은 두 번 셈)",
        values: order.map((a) => order.map((b) => ends[a][b])),
      },
    },
    { logLikelihood: results[best].value, blocks: found, moves: count },
  );
};
