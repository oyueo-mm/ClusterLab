/**
 * Infomap: Rosvall & Bergstrom (2008), Maps of random walks on complex networks
 * reveal community structure. Undirected two-level map equation, minimised by local
 * moves and aggregation (Louvain order), then by turns single-node moves and moves of
 * whole submodules until neither shortens the code.
 * Left out of the published program: more than two levels, directed links with
 * teleportation, and node entropy corrections.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import {
  aggregateGraph,
  graphFromEdges,
  normalizedLabels,
  originalLabels,
  shuffled,
  type SparseGraph,
} from "../../algorithms/communityCommon";
import { graphIntro, openGraph, pacer, seedOf, xlogx } from "./common";

const plogp = (x: number) => xlogx(x) / Math.LN2;
/** Flow and exit probability of every module of an undirected network. */
export function moduleFlow(g: SparseGraph, labels: number[]) {
  const k = Math.max(...labels) + 1,
    flow = Array(k).fill(0) as number[],
    exit = Array(k).fill(0) as number[];
  if (g.total)
    g.adjacency.forEach((row, i) => {
      flow[labels[i]] += g.degrees[i] / g.total;
      row.forEach((w, j) => {
        if (labels[j] !== labels[i]) exit[labels[i]] += w / g.total;
      });
    });
  return { flow, exit };
}
/** The map equation from its definition: index codebook plus module codebooks, in bits. */
export function codeLength(g: SparseGraph, labels: number[]) {
  const { flow, exit } = moduleFlow(g, labels),
    q = exit.reduce((a, b) => a + b, 0);
  const index = plogp(q) - exit.reduce((s, x) => s + plogp(x), 0);
  let modules = 0;
  flow.forEach((p, m) => (modules += plogp(p + exit[m]) - plogp(exit[m])));
  g.degrees.forEach((d) => (modules -= g.total ? plogp(d / g.total) : 0));
  return { index, modules, total: index + modules };
}
interface Move {
  nodes: number[];
  labels: number[];
  gain: number;
}
/** One pass over every node; returns whether anything moved. */
function sweep(
  g: SparseGraph,
  labels: number[],
  rng: () => number,
  passes: number,
  emit?: (node: number, gain: number) => void,
) {
  const n = labels.length,
    { flow, exit } = moduleFlow(g, labels),
    size = flow.map(() => 0);
  labels.forEach((c) => size[c]++);
  const room = () => {
    let empty = size.indexOf(0);
    if (empty < 0) {
      empty = size.push(0) - 1;
      flow.push(0);
      exit.push(0);
    }
    return empty;
  };
  let q = exit.reduce((a, b) => a + b, 0),
    any = false;
  for (let pass = 0; pass < passes; pass++) {
    let moved = false;
    for (const i of shuffled(n, rng)) {
      const from = labels[i],
        p = g.degrees[i] / g.total,
        links = new Map<number, number>();
      let out = 0;
      g.adjacency[i].forEach((w, j) => {
        if (j === i) return;
        out += w / g.total;
        links.set(labels[j], (links.get(labels[j]) ?? 0) + w / g.total);
      });
      if (!out) continue;
      if (size[from] > 1) links.set(room(), 0);
      const exitFrom = exit[from] - out + 2 * (links.get(from) ?? 0),
        flowFrom = flow[from] - p;
      let best = from,
        bestGain = -1e-10;
      links.forEach((w, to) => {
        if (to === from) return;
        const exitTo = exit[to] + out - 2 * w,
          next = q + exitFrom - exit[from] + exitTo - exit[to];
        const change =
          plogp(next) -
          plogp(q) -
          2 *
            (plogp(exitFrom) -
              plogp(exit[from]) +
              plogp(exitTo) -
              plogp(exit[to])) +
          plogp(exitFrom + flowFrom) -
          plogp(exit[from] + flow[from]) +
          plogp(exitTo + flow[to] + p) -
          plogp(exit[to] + flow[to]);
        if (change < bestGain) {
          bestGain = change;
          best = to;
        }
      });
      if (best === from) continue;
      const exitTo = exit[best] + out - 2 * links.get(best)!;
      q += exitFrom - exit[from] + exitTo - exit[best];
      exit[from] = Math.max(0, exitFrom);
      exit[best] = exitTo;
      flow[from] = flowFrom;
      flow[best] += p;
      size[from]--;
      size[best]++;
      labels[i] = best;
      moved = any = true;
      emit?.(i, bestGain);
    }
    if (!moved) break;
  }
  return any;
}
interface Watch {
  move(move: Move): void;
  level(labels: number[], modules: number): void;
  tune(labels: number[], parts: number): void;
}
/** Each module searched on its own; the result splits modules into submodules. */
function submodules(
  g: SparseGraph,
  labels: number[],
  seed: number,
  passes: number,
) {
  const parts = Array(labels.length).fill(0) as number[];
  let next = 0;
  for (const module of new Set(labels)) {
    const ids = labels.flatMap((l, i) => (l === module ? [i] : [])),
      at = new Map(ids.map((i, a) => [i, a]));
    const own = graphFromEdges(
      ids.length,
      g.edges.flatMap(({ a, b, weight }) =>
        at.has(a) && at.has(b)
          ? [{ a: at.get(a)!, b: at.get(b)!, weight }]
          : [],
      ),
    );
    const inner = own.total
      ? search(own, seed, passes, undefined, true).labels
      : ids.map((_, a) => a);
    ids.forEach((i, a) => (parts[i] = next + inner[a]));
    next += Math.max(...inner) + 1;
  }
  return parts;
}
/** One full search from singletons. */
function search(
  g: SparseGraph,
  seed: number,
  passes: number,
  watch?: Watch,
  shallow = false,
): { labels: number[]; length: number } {
  const n = g.adjacency.length,
    rng = random(seed);
  let labels = Array.from({ length: n }, (_, i) => i),
    length = codeLength(g, labels).total,
    idle = 0;
  for (let round = 0; round < 2 * passes; round++) {
    // From the present modules: single nodes, then submodules, by turns.
    let level = g,
      partition = [...labels];
    if (round && round % 2 === 0) {
      if (shallow) break;
      const parts = submodules(g, labels, seed + round, passes);
      level = aggregateGraph(g, parts);
      partition = level.members.map((own) => labels[own[0]]);
    }
    if (round) watch?.tune(labels, level === g ? 0 : level.members.length);
    const first = level;
    while (true) {
      const here = level;
      const moved = sweep(level, partition, rng, passes, (node, gain) =>
        watch?.move({
          nodes: here.members[node],
          labels: originalLabels(here, partition, n),
          gain,
        }),
      );
      labels = originalLabels(level, partition, n);
      if (!moved && level !== first) break;
      const count = new Set(partition).size;
      watch?.level(labels, count);
      if (count === level.adjacency.length) break;
      level = aggregateGraph(level, partition);
      partition = level.members.map((_, i) => i);
    }
    const now = codeLength(g, labels).total;
    // Neither kind of move helped any more.
    idle = now > length - 1e-10 ? idle + 1 : 0;
    length = now;
    if (round && idle >= (shallow ? 1 : 2)) break;
  }
  labels = normalizedLabels(labels);
  return { labels, length: codeLength(g, labels).total };
}
export const infomap: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length;
  const describe = (labels: number[]) => {
    const compact = normalizedLabels(labels),
      { flow, exit } = moduleFlow(graph, compact),
      code = codeLength(graph, compact);
    return {
      facts: {
        "부호 길이(비트)": code.total,
        "모임 사이": code.index,
        "모임 안": code.modules,
        "모임 수": flow.length,
      },
      bars: {
        title: "모임마다 걷는 사람이 머무는 비율",
        values: flow,
        labels: flow.map((_, c) => c),
      },
      table: {
        title: "모임별 흐름",
        columns: ["모임", "머무는 비율", "나가는 비율"],
        rows: flow.map((p, c) => [c + 1, p, exit[c]]),
      },
    };
  };
  let labels = points.map((_, i) => i);
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  const start = codeLength(graph, labels).total;
  say(
    "walk",
    "singletons",
    `무작위로 걷는 사람의 길을 적습니다. 노드마다 따로 두면 한 걸음에 ${start.toFixed(3)}비트가 듭니다.`,
    { labels, metric: [start], metricName: "부호 길이" },
    describe(labels),
  );
  if (!graph.total) {
    say("finish", "done", "간선이 없어 노드가 모두 따로 남습니다.", { labels });
    return;
  }
  const results = Array.from({ length: o.runs }, (_, run) =>
    search(graph, seedOf(o.seed, run), o.iterations),
  );
  const best = results.reduce(
    (at, x, i) => (x.length < results[at].length - 1e-12 ? i : at),
    0,
  );
  if (o.runs > 1)
    say(
      "test",
      "trials",
      `순서를 바꿔 ${o.runs}번 찾았습니다. 가장 짧은 ${best + 1}번째 과정을 따라갑니다.`,
      {},
      {
        table: {
          title: "시도별 결과",
          columns: ["시도", "부호 길이", "모임 수"],
          rows: results.map((x, i) => [
            i + 1,
            x.length,
            new Set(x.labels).size,
          ]),
        },
      },
    );
  const show = pacer(n, 70);
  search(graph, seedOf(o.seed, best), o.iterations, {
    move(move) {
      if (!show()) return;
      labels = move.labels;
      const now = codeLength(graph, normalizedLabels(labels)).total;
      say(
        "move",
        "local-move",
        `${move.nodes.length > 1 ? `노드 ${move.nodes.length}개 묶음을` : `${move.nodes[0] + 1}번 노드를`} 이웃 모임으로 옮겨 ${(-move.gain).toFixed(4)}비트를 줄입니다.`,
        {
          labels,
          focus: move.nodes,
          metric: [...r.state.metric, now],
        },
        describe(labels),
      );
    },
    level(next, count) {
      labels = next;
      say(
        "aggregate",
        "level",
        `모임 ${count}개를 각각 한 노드로 접고 다시 옮겨 봅니다.`,
        { labels, focus: [] },
        describe(labels),
      );
    },
    tune(next, parts) {
      labels = next;
      say(
        "refine",
        parts ? "submodule" : "single-node",
        parts
          ? `모임을 더 작은 조각 ${parts}개로 나눠 조각째 다시 옮겨 봅니다.`
          : "모임을 그대로 두고 노드를 하나씩 다시 옮겨 봅니다.",
        { labels, focus: [] },
        describe(labels),
      );
    },
  });
  labels = results[best].labels;
  const code = results[best].length,
    count = new Set(labels).size;
  say(
    "finish",
    "done",
    `한 걸음을 ${code.toFixed(3)}비트로 적는 모임 ${count}개를 얻습니다.`,
    { labels, focus: [], metric: [...r.state.metric, code] },
    describe(labels),
    { codelength: code, modules: count },
  );
};
