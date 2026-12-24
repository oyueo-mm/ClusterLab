/**
 * BigCLAM: Yang & Leskovec (2013), Overlapping Community Detection at Scale: A
 * Nonnegative Matrix Factorization Approach. Edge u–v exists with probability
 * 1 − exp(−F_u·F_v); rows of F climb the log-likelihood by projected gradient with
 * backtracking line search, and the sum of all rows is cached.
 * Choices made here: a background edge probability 1/n keeps the likelihood finite
 * where two linked nodes share no community, edge weights are ignored, the number of
 * communities is given instead of chosen on held-out pairs, and no parallel updates.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { shuffled } from "../../algorithms/communityCommon";
import { milestone, wholeK } from "../kit";
import { graphIntro, openGraph, orderGroups, pacer, shares } from "./common";

const LIMIT = 1000;
const dot = (a: number[], b: number[]) => {
  let s = 0;
  for (let c = 0; c < a.length; c++) s += a[c] * b[c];
  return s;
};
/** Share of row u in the log-likelihood, all other rows fixed. `rest` = sum of the other rows. */
export function rowLikelihood(
  row: number[],
  linked: number[][],
  rest: number[],
  base: number,
) {
  // Unlinked pairs: every other row, minus the linked ones.
  let value = -dot(row, rest);
  for (const other of linked) {
    const x = dot(row, other);
    value += x + Math.log(-Math.expm1(-(x + base)));
  }
  return value;
}
export function rowGradient(
  row: number[],
  linked: number[][],
  rest: number[],
  base: number,
) {
  const g = rest.map((v) => -v);
  for (const other of linked) {
    const pull = 1 + 1 / Math.expm1(dot(row, other) + base);
    for (let c = 0; c < g.length; c++) g[c] += pull * other[c];
  }
  return g;
}
export function likelihood(f: number[][], near: number[][], base: number) {
  let value = 0;
  for (let u = 0; u < f.length; u++)
    for (let v = u + 1; v < f.length; v++) {
      const x = dot(f[u], f[v]);
      value += near[u].includes(v)
        ? Math.log(-Math.expm1(-(x + base)))
        : -(x + base);
    }
  return value;
}
/** Neighbourhoods whose conductance no neighbouring node beats, best first, not nested. */
export function seedNeighbourhoods(near: number[][]) {
  const total = near.reduce((s, x) => s + x.length, 0);
  const conductance = near.map((own, u) => {
    const inside = new Set([...own, u]);
    let volume = 0,
      cut = 0;
    inside.forEach((i) => {
      volume += near[i].length;
      near[i].forEach((j) => (cut += +!inside.has(j)));
    });
    const smaller = Math.min(volume, total - volume);
    return smaller > 0 ? cut / smaller : 1;
  });
  const order = near
    .map((_, i) => i)
    .filter((i) => near[i].length)
    .sort((a, b) => conductance[a] - conductance[b] || a - b);
  const minimal = order.filter((i) =>
    near[i].every((j) => conductance[j] >= conductance[i]),
  );
  const covered = new Set<number>(),
    chosen: number[] = [];
  for (const i of [...minimal, ...order]) {
    if (covered.has(i) || chosen.includes(i)) continue;
    chosen.push(i);
    [i, ...near[i]].forEach((j) => covered.add(j));
  }
  return { conductance, chosen };
}
export const bigclam: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    k = wholeK(o, n),
    rng = random(o.seed),
    near = graph.adjacency.map((row, i) =>
      [...row.keys()].filter((j) => j !== i),
    ),
    base = -Math.log1p(-1 / n),
    density = (2 * edges.length) / Math.max(1, n * (n - 1)),
    // Membership is worth a colour when it alone explains more than the average density.
    cut = Math.sqrt(-Math.log1p(-Math.min(density, 1 - 1 / n)));
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  if (!edges.length) {
    say("finish", "done", "간선이 없어 모임을 만들 수 없습니다.", {
      labels: Array(n).fill(-1),
    });
    return;
  }
  const { conductance, chosen } = seedNeighbourhoods(near),
    seeds = chosen.slice(0, k);
  const f = points.map(() => Array(k).fill(0) as number[]);
  seeds.forEach((s, c) => [s, ...near[s]].forEach((i) => (f[i][c] = 1)));
  // More communities than seeds: the rest starts from random strengths.
  for (let c = seeds.length; c < k; c++) f.forEach((row) => (row[c] = rng()));
  const view = () => {
    const groups = Array.from({ length: k }, (_, c) =>
      f.flatMap((row, i) => (row[c] >= cut ? [i] : [])),
    );
    const labels = f.map((row) => {
      const top = Math.max(...row);
      return top >= cut ? row.indexOf(top) : -1;
    });
    return { groups, labels };
  };
  const mixed = (groups: number[][]) =>
    shares(groups, n).map((row, i) => {
      const own = row.map((v, c) => (v ? f[i][c] : 0)),
        sum = own.reduce((a, b) => a + b, 0);
      return sum ? own.map((v) => v / sum) : [];
    });
  const facts = (groups: number[][]) => {
    const count = Array(n).fill(0) as number[];
    groups.forEach((g) => g.forEach((i) => count[i]++));
    return {
      로그우도: value,
      "두 모임 이상": count.filter((c) => c > 1).length,
      "소속 기준": cut,
    };
  };
  let value = likelihood(f, near, base);
  {
    seeds.forEach((s, c) =>
      say(
        "initialize",
        "seed",
        `바깥으로 새는 연결이 적은 ${s + 1}번 노드의 이웃을 ${c + 1}번째 시작 모임으로 둡니다.`,
        {
          labels: points.map((_, i) => {
            let at = -2;
            for (let b = 0; b <= c; b++)
              if (i === seeds[b] || near[seeds[b]].includes(i)) at = b;
            return at;
          }),
          focus: [s],
        },
        { facts: { "새는 비율": conductance[s] } },
      ),
    );
    const { groups, labels } = view();
    say(
      "distance",
      "likelihood",
      `지금 소속으로 그래프가 나올 로그우도는 ${value.toFixed(1)}입니다.`,
      {
        labels,
        responsibilities: mixed(groups),
        focus: [],
        metric: [value],
        metricName: "로그우도",
      },
      {
        facts: facts(groups),
        matrix: { title: "노드별 소속 세기 F", values: f },
      },
    );
  }
  const sum = Array(k).fill(0) as number[];
  f.forEach((row) => row.forEach((v, c) => (sum[c] += v)));
  const show = pacer(n);
  let settled = false,
    pass = 0,
    before = view().labels;
  while (pass < o.iterations && !settled) {
    pass++;
    const old = value;
    let steps = 0;
    for (const u of shuffled(n, rng)) {
      const linked = near[u].map((j) => f[j]),
        rest = sum.map((s, c) => s - f[u][c]),
        here = rowLikelihood(f[u], linked, rest, base),
        g = rowGradient(f[u], linked, rest, base);
      let step = 1;
      for (let tries = 0; tries < 24; tries++, step *= 0.3) {
        const next = f[u].map((v, c) =>
          Math.min(LIMIT, Math.max(0, v + step * g[c])),
        );
        const rise = dot(
          g,
          next.map((v, c) => v - f[u][c]),
        );
        if (rise <= 1e-14) break;
        const now = rowLikelihood(next, linked, rest, base);
        if (now >= here + 0.05 * rise) {
          next.forEach((v, c) => (sum[c] += v - f[u][c]));
          f[u] = next;
          value += now - here;
          steps++;
          break;
        }
      }
      if (pass <= 2) {
        const { groups, labels } = view();
        if (labels[u] !== before[u] && show())
          say(
            "move",
            "climb-node",
            labels[u] < 0
              ? `${u + 1}번 노드의 소속 세기가 모두 기준 아래로 내려갑니다.`
              : `${u + 1}번 노드의 소속을 고치니 ${labels[u] + 1}번 모임이 가장 셉니다.`,
            { labels, responsibilities: mixed(groups), focus: [u] },
            { facts: facts(groups) },
          );
        before = labels;
      }
    }
    settled = value - old < o.tolerance * Math.abs(old);
    if (milestone(pass, 12) || settled || pass === o.iterations) {
      const { groups, labels } = view();
      say(
        "maximization",
        "climb",
        `${pass}번째 회차에 노드 ${steps}개의 소속 세기를 고칩니다. 로그우도 ${value.toFixed(2)}`,
        {
          labels,
          responsibilities: mixed(groups),
          focus: [],
          metric: [...r.state.metric, value],
        },
        {
          facts: facts(groups),
          matrix: { title: "노드별 소속 세기 F", values: f },
        },
      );
      before = labels;
    }
  }
  const { groups, labels } = view(),
    final = orderGroups(groups, labels),
    kept = final.groups.filter((g) => g.length),
    both = (facts(groups)["두 모임 이상"] as number) ?? 0;
  const weights = mixed(groups).map((row) =>
    row.length ? final.order.map((c) => row[c]) : row,
  );
  say(
    "finish",
    "done",
    `모임 ${kept.length}개를 얻습니다. ${both}개 노드는 두 모임 이상에 속합니다.`,
    { labels: final.labels, responsibilities: weights, focus: [] },
    {
      facts: facts(groups),
      matrix: {
        title: "노드별 소속 세기 F",
        values: f.map((row) => final.order.map((c) => row[c])),
      },
      table: {
        title: "모임별 노드",
        columns: ["모임", "노드 수", "노드"],
        rows: kept.map((g, c) => [
          c + 1,
          g.length,
          g.map((i) => i + 1).join(", "),
        ]),
      },
    },
    {
      logLikelihood: value,
      communities: kept.length,
      overlapping: both,
      settled: String(settled),
    },
  );
};
