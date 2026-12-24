/**
 * Correlation clustering: Bansal, Blum & Chawla (2004), Machine Learning 56, minimising
 * disagreements: a "+" pair in different clusters or a "−" pair in one cluster costs its weight.
 * Solved with the randomised Pivot of Ailon, Charikar & Newman (STOC 2005, JACM 2008): a random
 * unclustered node takes all its unclustered "+" neighbours; at most three times the optimum in
 * expectation when every pair is judged ±1. Several runs are made, the cheapest one is kept and
 * then improved by single-node moves until none helps. The local search is not part of either
 * paper; it can only lower the cost, so the bound stays valid.
 * Signs: a positive edge is "+", a negative one "−". If a graph has no negative edge, every
 * missing pair counts as "−1" (the complete ± graph of the paper); if it has, missing pairs are
 * unjudged and cost nothing, and the bound of three no longer applies. Numeric rows: "+" when
 * within ε, "−" otherwise.
 */
import type { Dataset } from "../../dataset";
import type { MoreEngine } from "../spec";
import type { Params, Point } from "../../types";
import { random } from "../../math";
import { dist, rowsOf, shuffle, UNSEEN } from "../kit";
import {
  groupsOf,
  pacer,
  positive,
  range,
  steadyLabels,
  teller,
  whole,
} from "./common";

export type Signs = Float64Array[];
/** Symmetric matrix of judgements; 0 on the diagonal and for unjudged pairs. */
export function signsOf(
  points: Point[],
  o: Pick<Params, "epsilon">,
  input?: Dataset,
): Signs {
  const n = points.length,
    w = range(n).map(() => new Float64Array(n));
  if (input?.kind !== "graph") {
    const rows = rowsOf(points, input),
      reach = positive(o.epsilon, "같다고 볼 거리");
    for (let i = 0; i < n; i++)
      for (let j = 0; j < i; j++)
        w[i][j] = w[j][i] = dist(rows[i], rows[j]) <= reach ? 1 : -1;
    return w;
  }
  if (input.directed) throw new Error("방향이 없는 그래프가 필요합니다.");
  const at = new Map(input.nodes.map((v, i) => [v.id, i]));
  if (at.size !== n || input.nodes.length !== n)
    throw new Error("그래프의 노드 이름은 서로 달라야 합니다.");
  let judged = false;
  for (const e of input.edges) {
    const a = at.get(e.source),
      b = at.get(e.target);
    if (a === undefined || b === undefined || !Number.isFinite(e.weight))
      throw new Error("간선의 노드와 가중치를 확인하세요.");
    if (a === b) continue;
    w[a][b] += e.weight;
    if (a !== b) w[b][a] = w[a][b];
    judged ||= e.weight < 0;
  }
  if (!judged)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) if (i !== j && w[i][j] === 0) w[i][j] = -1;
  return w;
}
export function disagreement(w: Signs, labels: number[]) {
  let cost = 0;
  for (let i = 0; i < w.length; i++)
    for (let j = 0; j < i; j++)
      cost +=
        labels[i] === labels[j] ? Math.max(0, -w[i][j]) : Math.max(0, w[i][j]);
  return cost;
}
/** Pivot with a given visiting order; `seen` hears about every new cluster. */
export function pivot(
  w: Signs,
  order: number[],
  seen?: (labels: number[], center: number, members: number[]) => void,
) {
  const labels = w.map(() => UNSEEN);
  let count = 0;
  for (const i of order) {
    if (labels[i] >= 0) continue;
    const members = range(w.length).filter(
      (j) => j === i || (labels[j] < 0 && w[i][j] > 0),
    );
    for (const j of members) labels[j] = count;
    count++;
    seen?.(labels, i, members);
  }
  return labels;
}
/** Best single move: to another cluster, or out into a new one (label −1). */
export function bestMove(w: Signs, labels: number[], i: number) {
  const inside = new Map<number, number>();
  labels.forEach((l, j) => {
    if (j !== i) inside.set(l, (inside.get(l) ?? 0) + w[i][j]);
  });
  const own = inside.get(labels[i]) ?? 0;
  let to = -1,
    top = 0;
  for (const [l, s] of inside) if (s > top + 1e-12) [to, top] = [l, s];
  return { to, gain: top - own };
}
export const correlationClustering: MoreEngine = (points, o, r, input) => {
  const w = signsOf(points, o, input),
    n = points.length,
    runs = whole(o.runs, 1, "Pivot 횟수"),
    say = teller(r),
    rng = random(o.seed),
    plus: { a: number; b: number; weight: number }[] = [];
  let minus = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < i; j++) {
      if (w[i][j] > 0) plus.push({ a: j, b: i, weight: w[i][j] });
      if (w[i][j] < 0) minus++;
    }
  /** Dashed lines: decided pairs that are together although judged different. */
  const wrong = (labels: number[]) => {
    const lines: { points: Point[]; dashed: boolean }[] = [];
    for (let i = 0; i < n && lines.length < 200; i++)
      for (let j = 0; j < i && lines.length < 200; j++)
        if (labels[i] >= 0 && labels[i] === labels[j] && w[i][j] < 0)
          lines.push({
            points: [points[i], points[j]].map((p) => ({ x: p.x, y: p.y })),
            dashed: true,
          });
    return lines;
  };
  say(
    "graph",
    "signs",
    `'같다' ${plus.length}쌍만 선으로 그립니다. '다르다'는 ${minus}쌍입니다.`,
    { edges: plus },
    { facts: { 같다: plus.length, 다르다: minus } },
  );
  let best: number[] = [],
    lowest = Infinity;
  const costs: number[] = [];
  for (let run = 0; run < runs; run++) {
    const order = shuffle(range(n), rng),
      show = pacer(n, 30);
    let c = 0;
    const labels = pivot(w, order, (now, center, members) => {
        if (run === 0 && (members.length > 1 || show(c)))
          say(
            "representatives",
            "pivot",
            members.length > 1
              ? `무작위로 고른 ${center + 1}번 노드가 '같다'로 이어진 ${members.length - 1}개를 데려갑니다.`
              : `${center + 1}번 노드는 남은 '같다' 이웃이 없어 혼자 군집이 됩니다.`,
            {
              labels: [...now],
              focus: [center],
              roles: now.map((_, i) => (i === center ? "core" : "border")),
            },
            {
              curves: wrong(now),
              facts: {
                군집: c + 1,
                "남은 노드": now.filter((l) => l < 0).length,
              },
            },
          );
        c++;
      }),
      cost = disagreement(w, labels),
      better = cost < lowest;
    costs.push(cost);
    if (better) {
      lowest = cost;
      best = labels;
    }
    if (better || run === runs - 1) {
      const groups = range(Math.max(...best) + 1).map((l) =>
          range(n).filter((i) => best[i] === l),
        ),
        colours = steadyLabels(groups, r.state.labels, true);
      best = colours;
      say(
        "visit",
        "runs",
        better
          ? `${run + 1}번째 순서의 결과가 지금까지 가장 낫습니다. 어긋난 정도 ${lowest}`
          : `순서를 바꿔 ${runs}번 해 본 가운데 어긋난 정도 ${lowest}인 결과를 고릅니다.`,
        {
          labels: colours,
          focus: [],
          roles: colours.map(() => "border"),
          metric: [lowest],
          metricName: "어긋난 정도",
        },
        {
          curves: wrong(colours),
          bars: { title: "Pivot마다 어긋난 정도", values: [...costs] },
          facts: { "Pivot 횟수": run + 1, "어긋난 정도": lowest },
        },
      );
    }
  }
  const labels = [...best],
    trace = [lowest],
    show = pacer(n, 60, 40);
  let cost = lowest,
    moves = 0;
  for (let moved = true; moved;) {
    moved = false;
    for (let i = 0; i < n; i++) {
      const { to, gain } = bestMove(w, labels, i);
      if (!(gain > 1e-9)) continue;
      let target = to;
      if (target < 0) {
        const used = new Set(labels);
        target = 0;
        while (used.has(target)) target++;
      }
      labels[i] = target;
      cost -= gain;
      trace.push(cost);
      moved = true;
      if (show(moves++))
        say(
          "refine",
          "local",
          to < 0
            ? `${i + 1}번 노드를 떼어 혼자 두면 어긋난 정도가 ${gain} 줄어듭니다.`
            : `${i + 1}번 노드를 다른 군집으로 옮기면 어긋난 정도가 ${gain} 줄어듭니다.`,
          { labels: [...labels], focus: [i], metric: [...trace] },
          {
            curves: wrong(labels),
            facts: { "옮긴 횟수": moves, "어긋난 정도": cost },
          },
        );
    }
  }
  const final = steadyLabels(groupsOf(labels), labels, true),
    clusters = new Set(final).size,
    split = plus.filter((l) => final[l.a] !== final[l.b]).length,
    joined = range(n).reduce(
      (s, i) =>
        s + range(i).filter((j) => final[i] === final[j] && w[i][j] < 0).length,
      0,
    );
  say(
    "finish",
    "done",
    `한 노드를 옮겨서는 더 나아지지 않습니다. 갈라진 '같다' ${split}쌍, 한데 묶인 '다르다' ${joined}쌍이 남습니다.`,
    { labels: final, focus: [], metric: [...trace] },
    {
      curves: wrong(final),
      facts: { 군집: clusters, "갈라진 같다": split, "묶인 다르다": joined },
    },
    { clusters, disagreement: disagreement(w, final) },
  );
};
