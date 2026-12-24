/**
 * OSLOM: Lancichinetti, Radicchi, Ramasco & Fortunato (2011), Finding statistically
 * significant communities in networks. A node belongs to a group when its links to
 * the group are too many for the configuration model, judged by the order statistics
 * of all outside nodes.
 * Reduced version: one level only (no hierarchy), undirected and unweighted, every
 * search starts from a node with all its neighbours, a vote over `runs` randomised
 * clean-ups decides each group, only the best 50 outside ranks are tested, a group is
 * searched once (not recursively) for groups inside it, and competing groups are
 * settled by their score instead of the published union test.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { shuffled } from "../../algorithms/communityCommon";
import { graphIntro, openGraph, orderGroups, pacer, shares } from "./common";

const RANKS = 50;
const logs: number[] = [0];
/** log(x!) */
export function logFactorial(x: number) {
  while (logs.length <= x)
    logs.push(logs[logs.length - 1] + Math.log(logs.length));
  return logs[x];
}
/**
 * P(at least `inside` of the node's stubs meet the group), for every count.
 * `degree`: stubs of the node, `open`: stubs the group sends out, `rest`: other free stubs.
 */
export function linkTail(degree: number, open: number, rest: number) {
  const top = Math.min(degree, open),
    weight: number[] = [];
  let peak = -Infinity;
  for (let k = 0; k <= top; k++) {
    // Pairs left among the remaining stubs once the node and the group are matched.
    const pairs = (rest - degree - open) / 2 + k;
    const w =
      pairs < 0
        ? -Infinity
        : -k * Math.LN2 -
          logFactorial(degree - k) -
          logFactorial(k) -
          logFactorial(open - k) -
          logFactorial(pairs);
    weight.push(w);
    peak = Math.max(peak, w);
  }
  const p = weight.map((w) => Math.exp(w - peak)),
    total = p.reduce((a, b) => a + b, 0),
    tail = Array(top + 2).fill(0) as number[];
  for (let k = top; k >= 0; k--) tail[k] = tail[k + 1] + p[k] / total;
  return tail;
}
/** P(the q-th smallest of n uniform values is below x). */
export function orderTail(n: number, q: number, x: number) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const odds = x / (1 - x);
  let term = Math.exp(
      logFactorial(n) -
        logFactorial(q) -
        logFactorial(n - q) +
        q * Math.log(x) +
        (n - q) * Math.log1p(-x),
    ),
    sum = term;
  for (let i = q; i < n; i++) {
    term *= (odds * (n - i)) / (i + 1);
    sum += term;
    if (term < sum * 1e-16) break;
  }
  return Math.min(1, sum);
}
/** Chance that the best of the first ranks scores below c when all n values are uniform. */
export function minimumTail(n: number, c: number) {
  const ranks = Math.min(n, RANKS);
  if (c <= 0) return 0;
  if (c >= 1) return 1;
  if (c < 1e-12) return Math.min(1, ranks * c);
  // Values that would give rank q exactly the score c: Newton steps on a log scale,
  // kept inside a shrinking bracket. The values grow with q.
  const cuts: number[] = [];
  for (let q = 1; q <= ranks; q++) {
    let lo = q > 1 ? Math.log(cuts[q - 2]) : Math.log(c / n) - 1,
      hi = 0,
      at = q > 1 ? Math.min(-1e-9, lo + 1 / q) : lo + 1;
    const scale = logFactorial(n) - logFactorial(q - 1) - logFactorial(n - q);
    for (let t = 0; t < 80 && hi - lo > 1e-13; t++) {
      const x = Math.exp(at),
        gap = orderTail(n, q, x) - c;
      if (gap < 0) lo = at;
      else hi = at;
      if (Math.abs(gap) < 1e-13 * c) break;
      const slope = Math.exp(scale + q * at + (n - q) * Math.log1p(-x)),
        next = at - gap / slope;
      at = next > lo && next < hi ? next : (lo + hi) / 2;
    }
    cuts.push(Math.exp(at));
  }
  // state[j]: j values lie below the cut and no rank has crossed so far.
  let state = [Math.exp(n * Math.log1p(-cuts[0]))];
  for (let q = 1; q < ranks; q++) {
    const step = Math.max(0, (cuts[q] - cuts[q - 1]) / (1 - cuts[q - 1])),
      next = Array(q + 1).fill(0) as number[];
    state.forEach((p, j) => {
      const free = n - j;
      let term = p * Math.exp(free * Math.log1p(-Math.min(step, 1 - 1e-16)));
      for (let add = 0; j + add <= q; add++) {
        next[j + add] += term;
        if (term < 1e-20 && add > free * step) break;
        term *= ((free - add) / (add + 1)) * (step / (1 - step));
      }
    });
    state = next;
  }
  return Math.min(1, Math.max(0, 1 - state.reduce((a, b) => a + b, 0)));
}
/** Smallest order-statistic score over the first ranks and the rank that attains it. */
export function bestRank(sorted: number[]) {
  let score = 1,
    rank = 0;
  for (let q = 1; q <= Math.min(sorted.length, RANKS); q++) {
    const s = orderTail(sorted.length, q, sorted[q - 1]);
    if (s < score) {
      score = s;
      rank = q;
    }
  }
  return { score, rank };
}
interface Watch {
  add(group: Set<number>, nodes: number[], score: number, rs: number[]): void;
  drop(group: Set<number>, node: number, score: number, rs: number[]): void;
}
export function groupTester(near: number[][], threshold: number) {
  const n = near.length,
    ends = near.reduce((s, x) => s + x.length, 0),
    tails = new Map<number, number[]>();
  /** One value between the two neighbouring tails, uniform under the random network. */
  const draw = (
    degree: number,
    links: number,
    open: number,
    rest: number,
    rng?: () => number,
  ) => {
    // Unique while stub counts stay below 2^17.
    const key = (degree * 131072 + open) * 131072 + rest;
    let tail = tails.get(key);
    if (!tail) {
      if (tails.size > 20000) tails.clear();
      tails.set(key, (tail = linkTail(degree, open, rest)));
    }
    return (
      tail[links + 1] + (rng ? rng() : 0.5) * (tail[links] - tail[links + 1])
    );
  };
  /** Every outside node with its value, smallest first. */
  const outside = (group: Set<number>, rng?: () => number) => {
    let open = 0,
      volume = 0;
    const links = Array(n).fill(0) as number[];
    group.forEach((i) => {
      volume += near[i].length;
      near[i].forEach((j) => {
        if (group.has(j)) return;
        open++;
        links[j]++;
      });
    });
    const list: { node: number; r: number }[] = [];
    for (let i = 0; i < n; i++) {
      if (group.has(i)) continue;
      const degree = near[i].length;
      list.push({
        node: i,
        r: draw(degree, links[i], open, ends - volume - degree, rng),
      });
    }
    return list.sort((a, b) => a.r - b.r || a.node - b.node);
  };
  const significant = (score: number, count: number) =>
    score < threshold &&
    (score * Math.min(count, RANKS) < threshold ||
      minimumTail(count, score) < threshold);
  /** The member whose links the group explains worst, judged as if it stood outside. */
  const worst = (group: Set<number>, rng?: () => number) => {
    let open = 0,
      volume = 0,
      node = -1,
      value = -1;
    const inside = new Map<number, number>();
    group.forEach((i) => {
      const own = near[i].filter((j) => group.has(j)).length;
      inside.set(i, own);
      volume += near[i].length;
      open += near[i].length - own;
    });
    inside.forEach((own, i) => {
      const degree = near[i].length,
        r = draw(degree, own, open - degree + 2 * own, ends - volume, rng);
      if (r > value) {
        value = r;
        node = i;
      }
    });
    return node;
  };
  const judge = (group: Set<number>, node: number, rng?: () => number) => {
    const others = new Set(group);
    others.delete(node);
    const list = outside(others, rng),
      { score, rank } = bestRank(list.map((x) => x.r)),
      at = list.findIndex((x) => x.node === node) + 1;
    return {
      list,
      score,
      stays: at <= rank && significant(score, list.length),
    };
  };
  const cleanUp = (start: Set<number>, rng: () => number, watch?: Watch) => {
    const group = new Set(start);
    for (let round = 0; round < 10; round++) {
      let changed = false;
      for (let grow = 0; grow < 10 && group.size < n; grow++) {
        const list = outside(group, rng),
          rs = list.map((x) => x.r),
          { score, rank } = bestRank(rs);
        if (!rank || !significant(score, list.length)) break;
        const added = list.slice(0, rank).map((x) => x.node);
        added.forEach((i) => group.add(i));
        changed = true;
        watch?.add(group, added, score, rs);
      }
      while (group.size > 1) {
        const node = worst(group, rng),
          verdict = judge(group, node, rng);
        if (verdict.stays) break;
        group.delete(node);
        changed = true;
        watch?.drop(
          group,
          node,
          verdict.score,
          verdict.list.map((x) => x.r),
        );
      }
      if (group.size < 2) return new Set<number>();
      if (!changed) break;
    }
    return group;
  };
  /** Chance of the least fitting member under the random network: small means significant. */
  const score = (group: Set<number>) => {
    if (group.size < 2) return 1;
    const { list, score: s } = judge(group, worst(group));
    return minimumTail(list.length, s);
  };
  return { cleanUp, score, outside };
}
type Tester = ReturnType<typeof groupTester>;
/** Nodes that stay in at least half of the randomised clean-ups. */
function vote(
  test: Tester,
  start: Set<number>,
  n: number,
  runs: number,
  rng: () => number,
  watch?: Watch,
) {
  const votes = Array(n).fill(0) as number[];
  for (let run = 0; run < runs; run++)
    test
      .cleanUp(start, rng, run ? undefined : watch)
      .forEach((i) => votes[i]++);
  return new Set(votes.flatMap((v, i) => (v && v * 2 >= runs ? [i] : [])));
}
interface Group {
  nodes: Set<number>;
  score: number;
}
/** Found groups that share more than half of the smaller side with `nodes`. */
const rivalsOf = (found: Group[], nodes: Set<number>) =>
  found.filter((g) => {
    const shared = [...g.nodes].filter((i) => nodes.has(i)).length;
    return shared * 2 > Math.min(g.nodes.size, nodes.size);
  });
/** Significant groups of the network inside `whole` alone, if they fill most of it. */
function inside(
  near: number[][],
  whole: Set<number>,
  o: { significance: number; runs: number; minSize: number },
  rng: () => number,
): Set<number>[] {
  const ids = [...whole],
    at = new Map(ids.map((i, a) => [i, a])),
    own = ids.map((i) =>
      near[i].flatMap((j) => (at.has(j) ? [at.get(j)!] : [])),
    ),
    test = groupTester(own, o.significance);
  let found: Group[] = [];
  for (const start of shuffled(ids.length, rng)) {
    if (!own[start].length || found.some((g) => g.nodes.has(start))) continue;
    const nodes = vote(
      test,
      new Set([start, ...own[start]]),
      ids.length,
      o.runs,
      rng,
    );
    if (nodes.size < o.minSize || nodes.size === ids.length) continue;
    const score = test.score(nodes),
      rivals = rivalsOf(found, nodes);
    if (score >= o.significance || rivals.some((g) => g.score <= score))
      continue;
    found = [...found.filter((g) => !rivals.includes(g)), { nodes, score }];
  }
  const covered = new Set(found.flatMap((g) => [...g.nodes])).size;
  return found.length > 1 && covered >= 0.7 * ids.length
    ? found.map((g) => new Set([...g.nodes].map((a) => ids[a])))
    : [];
}
export const oslom: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    rng = random(o.seed),
    near = graph.adjacency.map((row, i) =>
      [...row.keys()].filter((j) => j !== i),
    ),
    test = groupTester(near, o.significance),
    found: Group[] = [];
  const base = () =>
    points.map((_, i) => {
      const at = found.findIndex((g) => g.nodes.has(i));
      return at < 0 ? -2 : at;
    });
  const trying = (group: Iterable<number>) => {
    const labels = base();
    for (const i of group) if (labels[i] < 0) labels[i] = found.length;
    return labels;
  };
  const facts = (size: number, score?: number) => ({
    "찾은 모임": found.length,
    "지금 묶음": size,
    ...(score === undefined ? {} : { "순위 점수": score }),
  });
  const bars = (rs: number[]) => ({
    title: "바깥 노드가 우연히 이만큼 이어질 확률(작은 순)",
    values: rs.slice(0, 40),
  });
  say("graph", "graph", graphIntro(made, edges.length), {
    edges,
    labels: base(),
  });
  const show = pacer(n, 60);
  for (const start of shuffled(n, rng)) {
    if (!near[start].length || found.some((g) => g.nodes.has(start))) continue;
    const seed = new Set([start, ...near[start]]),
      visible = show();
    if (visible)
      say(
        "initialize",
        "start",
        `${start + 1}번 노드와 이웃 ${near[start].length}개를 시작 묶음으로 둡니다.`,
        { labels: trying(seed), focus: [start] },
        { facts: facts(seed.size) },
      );
    const nodes = vote(
      test,
      seed,
      n,
      o.runs,
      rng,
      visible
        ? {
            add(group, added, score, rs) {
              say(
                "expand",
                "add",
                `우연으로 보기 어렵게 이어진 바깥 노드 ${added.length}개를 넣습니다.`,
                { labels: trying(group), focus: added },
                { facts: facts(group.size, score), bars: bars(rs) },
              );
            },
            drop(group, node, score, rs) {
              say(
                "prune",
                "drop",
                `우연히도 이만큼은 이어질 수 있는 ${node + 1}번 노드를 뺍니다.`,
                { labels: trying(group), focus: [node] },
                { facts: facts(group.size, score), bars: bars(rs) },
              );
            },
          }
        : undefined,
    );
    if (nodes.size < o.minSize) {
      if (visible)
        say(
          "test",
          "reject",
          "시작 묶음에서 의미 있는 모임이 남지 않습니다.",
          { labels: base(), focus: [start] },
          { facts: facts(nodes.size) },
        );
      continue;
    }
    const parts = inside(near, nodes, o, rng);
    if (parts.length)
      say(
        "split",
        "inside",
        `묶음 ${nodes.size}개 안에서 더 촘촘한 모임 ${parts.length}개가 드러나 나눕니다.`,
        {
          labels: points.map((_, i) => {
            const part = parts.findIndex((p) => p.has(i));
            return part < 0 ? base()[i] : found.length + part;
          }),
          focus: [],
        },
        { facts: facts(nodes.size) },
      );
    for (const group of parts.length ? parts : [nodes]) {
      const score = test.score(group),
        rivals = rivalsOf(found, group);
      // The same nodes cannot support two groups: the less likely one under chance stays.
      if (score >= o.significance || rivals.some((g) => g.score <= score)) {
        if (visible)
          say(
            "test",
            "rival",
            score >= o.significance
              ? `가장 약한 노드의 우연 확률이 기준보다 커서 버립니다.`
              : "이미 찾은 모임과 많이 겹치고 더 뚜렷하지도 않아 버립니다.",
            { labels: base(), focus: [start] },
            { facts: facts(group.size, score) },
          );
        continue;
      }
      rivals.forEach((g) => found.splice(found.indexOf(g), 1));
      found.push({ nodes: group, score });
      say(
        "extract",
        "accept",
        `여러 번 다듬어도 남은 ${group.size}개를 모임으로 인정합니다. 가장 약한 노드의 우연 확률 ${score.toPrecision(2)}`,
        {
          labels: base(),
          focus: [],
          metric: [...r.state.metric, base().filter((l) => l >= 0).length],
          metricName: "모임에 든 노드",
        },
        { facts: facts(group.size, score) },
      );
    }
  }
  const groups = found.map((g) => [...g.nodes].sort((a, b) => a - b));
  // One colour per node: the group holding most of its links.
  const labels = points.map((_, i) => {
    let at = -1,
      most = -1;
    groups.forEach((g, c) => {
      if (!found[c].nodes.has(i)) return;
      const links = near[i].filter((j) => found[c].nodes.has(j)).length;
      if (links > most) {
        most = links;
        at = c;
      }
    });
    return at;
  });
  const final = orderGroups(groups, labels),
    loose = labels.filter((l) => l < 0).length,
    several = points.filter(
      (_, i) => found.filter((g) => g.nodes.has(i)).length > 1,
    ).length;
  say(
    "finish",
    "done",
    groups.length
      ? `의미 있는 모임 ${groups.length}개를 얻습니다. ${loose}개 노드는 어디에도 속하지 않습니다.`
      : "우연으로 설명되지 않는 모임이 없습니다.",
    {
      labels: final.labels,
      responsibilities: groups.length ? shares(final.groups, n) : [],
      focus: [],
    },
    {
      facts: {
        "찾은 모임": groups.length,
        "미소속 노드": loose,
        "두 모임 이상": several,
      },
      bars: undefined,
      table: {
        title: "모임별 유의성",
        columns: ["모임", "노드 수", "가장 약한 노드의 우연 확률"],
        rows: final.order.map((c, at) => [
          at + 1,
          groups[c].length,
          found[c].score,
        ]),
      },
    },
    { communities: groups.length, homeless: loose, overlapping: several },
  );
};
