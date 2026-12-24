/**
 * Spinglass: Reichardt & Bornholdt (2006), Statistical mechanics of community
 * detection. Nodes are Potts spins with energy H = −Σ_{i<j}(A_ij − γ k_i k_j / 2m) δ(s_i, s_j);
 * simulated annealing with heat-bath moves looks for the ground state.
 * The schedule follows igraph: warm up until 95 % of the possible spin changes happen,
 * cool geometrically, stop near T = 0.01 or when changes become rare.
 * Choices made here: temperatures are measured in average edge weights, a last pass at
 * temperature zero settles every spin in its best state, linkless nodes stay outside,
 * and only the configuration null model without negative weights is offered.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { modularity, type SparseGraph } from "../../algorithms/communityCommon";
import { compactLabels, NOISE } from "../kit";
import { graphIntro, openGraph } from "../graph/common";

/** Energy over pairs i < j. Equals −m·Q − γ Σk²/4m, so the lowest H has the highest Q. */
export function energy(g: SparseGraph, spins: number[], gamma: number) {
  let value = 0;
  for (let i = 0; i < spins.length; i++)
    for (let j = i + 1; j < spins.length; j++)
      if (spins[i] === spins[j])
        value -=
          (g.adjacency[i].get(j) ?? 0) -
          (gamma * g.degrees[i] * g.degrees[j]) / g.total;
  return value;
}
/** How much each state lowers the energy of node i, all other spins fixed. */
export function pull(
  g: SparseGraph,
  spins: number[],
  mass: number[],
  gamma: number,
  i: number,
) {
  const k = g.degrees[i],
    gain = mass.map(
      (m, s) => (-gamma * k * (m - (s === spins[i] ? k : 0))) / g.total,
    );
  g.adjacency[i].forEach((w, j) => {
    if (j !== i) gain[spins[j]] += w;
  });
  return gain;
}
export const spinglass: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    q = o.maxClusters,
    rng = random(o.seed),
    linked = points.flatMap((_, i) => (graph.degrees[i] > 0 ? [i] : []));
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  if (!linked.length) {
    say("finish", "done", "간선이 없어 모임을 만들 수 없습니다.", {
      labels: Array(n).fill(NOISE),
    });
    return;
  }
  const spins = points.map(() => Math.floor(rng() * q)),
    mass = Array(q).fill(0) as number[],
    unit = graph.total / 2 / Math.max(1, graph.edges.length);
  spins.forEach((s, i) => (mass[s] += graph.degrees[i]));
  const labels = () => spins.map((s, i) => (graph.degrees[i] > 0 ? s : NOISE)),
    used = () => new Set(linked.map((i) => spins[i])).size,
    quality = () => modularity(graph, spins, o.resolution),
    sizes = () => {
      const count = Array(q).fill(0) as number[];
      linked.forEach((i) => count[spins[i]]++);
      return {
        title: "상태별 노드 수",
        values: count,
        labels: count.map((_, s) => s),
      };
    };
  const set = (i: number, s: number) => {
    mass[spins[i]] -= graph.degrees[i];
    mass[s] += graph.degrees[i];
    spins[i] = s;
  };
  /** Random picks, n a sweep; returns the share of picks that changed state. */
  const heatBath = (temperature: number, sweeps: number) => {
    const picks = sweeps * linked.length;
    let changed = 0;
    for (let p = 0; p < picks; p++) {
      const i = linked[Math.floor(rng() * linked.length)],
        gain = pull(graph, spins, mass, o.resolution, i),
        top = Math.max(...gain),
        weight = gain.map((g) => Math.exp((g - top) / (temperature * unit)));
      let left = rng() * weight.reduce((a, b) => a + b, 0),
        s = 0;
      while (s < q - 1 && (left -= weight[s]) >= 0) s++;
      if (s !== spins[i]) {
        set(i, s);
        changed++;
      }
    }
    return changed / picks;
  };
  say(
    "initialize",
    "random",
    `노드마다 ${q}가지 상태 가운데 하나를 무작위로 줍니다.`,
    { labels: labels(), metric: [quality()], metricName: "모듈성 Q" },
    { bars: sizes(), facts: { 상태: used(), 모듈성: quality() } },
  );
  const free = 1 - 1 / q;
  let temperature = 1,
    share = heatBath(temperature, o.iterations);
  for (let t = 0; t < 120 && share < 0.95 * free; t++) {
    temperature *= 1.1;
    share = heatBath(temperature, o.iterations);
  }
  const report = () => ({
    온도: temperature,
    "바뀐 비율": share,
    상태: used(),
    모듈성: quality(),
  });
  say(
    "distance",
    "warm-up",
    `상태가 거의 마음대로 바뀌는 온도 ${temperature.toFixed(2)}에서 시작합니다.`,
    { labels: labels() },
    { bars: sizes(), facts: report() },
  );
  while (temperature > 0.01) {
    temperature *= o.damping;
    share = heatBath(temperature, o.iterations);
    const frozen = share < 0.01 * free;
    say(
      "move",
      "cool",
      frozen
        ? `온도 ${temperature.toFixed(3)}에서 바뀌는 노드가 거의 없어 식히기를 멈춥니다.`
        : `온도를 ${temperature.toFixed(3)}까지 식힙니다. 고른 노드의 ${(100 * share).toFixed(0)}%가 상태를 바꿨습니다.`,
      { labels: labels(), metric: [...r.state.metric, quality()] },
      { bars: sizes(), facts: report() },
    );
    if (frozen) break;
  }
  // Zero temperature: only moves that lower the energy, until none is left.
  let settled = 0;
  for (let moved = true; moved;) {
    moved = false;
    for (const i of linked) {
      const gain = pull(graph, spins, mass, o.resolution, i),
        best = gain.indexOf(Math.max(...gain));
      if (gain[best] > gain[spins[i]] + 1e-9 * unit) {
        set(i, best);
        settled++;
        moved = true;
      }
    }
  }
  temperature = 0;
  share = 0;
  say(
    "refine",
    "quench",
    settled
      ? `온도를 0으로 내리고 에너지가 낮아지는 이동만 ${settled}번 합니다.`
      : "온도를 0으로 내려도 더 낮출 수 있는 노드가 없습니다.",
    { labels: labels(), metric: [...r.state.metric, quality()] },
    { bars: sizes(), facts: report() },
  );
  const final = compactLabels(labels());
  say(
    "finish",
    "done",
    `쓰인 상태 ${used()}개가 군집이 됩니다. 모듈성은 ${quality().toFixed(3)}입니다.`,
    { labels: final },
    {},
    {
      clusters: used(),
      modularity: quality(),
      energy: energy(graph, spins, o.resolution),
    },
  );
};
