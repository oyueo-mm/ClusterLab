/**
 * DiSH: Achtert, Böhm, Kriegel, Kröger, Müller-Gorman & Zimek (2007), Detection and
 * Visualization of Subspace Cluster Hierarchies (DASFAA).
 * Preferences come from one-dimensional epsilon neighbourhoods combined by greedy
 * largest intersection (the paper's heuristic; its Apriori alternative is left out).
 * Reachability is the lexicographic maximum of the mu-th subspace distance and the
 * pair distance. One epsilon serves every axis. Clusters are read off the order while
 * walking, which gives the same groups as a second pass because only earlier points
 * matter. Clusters smaller than mu go to a containing cluster or to noise, as in ELKI.
 * State.tree can hold one parent only, so all parents are listed in the table.
 */
import type { MoreEngine } from "../spec";
import type { TreeNode } from "../../types";
import { meanOf, narrator, NOISE, rowsOf, UNSEEN } from "../kit";
import { canvas, flat } from "./common";
import {
  both,
  closer,
  free,
  preferenceTick,
  same,
  subspaceOrder,
  tightNames,
  within,
  type Preference,
  type SubspaceDistance,
} from "./subspace";

interface Cluster {
  w: Preference;
  ids: number[];
  parents: Cluster[];
}
/** Largest one-dimensional neighbourhood first, then the largest intersections. */
export function preference(
  rows: number[][],
  i: number,
  epsilon: number,
  mu: number,
): Preference {
  const w: Preference = rows[i].map(() => false);
  const near = rows[i].map((v, j) =>
    rows.flatMap((row, q) => (Math.abs(row[j] - v) <= epsilon ? [q] : [])),
  );
  let left = near.flatMap((ids, j) => (ids.length >= mu ? [j] : [])),
    common = new Set(rows.keys());
  while (left.length) {
    const cut = left.map((j) => near[j].filter((q) => common.has(q)));
    let best = 0;
    cut.forEach((ids, c) => {
      if (ids.length > cut[best].length) best = c;
    });
    if (cut[best].length < mu) break;
    common = new Set(cut[best]);
    w[left[best]] = true;
    left = left.filter((_, c) => c !== best);
  }
  return w;
}

export const dish: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    mu = Math.min(o.minPts, n),
    at = canvas(points, rows, input),
    say = narrator(r);
  say(
    "initialize",
    "start",
    `축마다 ±${o.epsilon} 안에 점이 ${mu}개 이상 모이는지 셉니다.`,
    { focus: [] },
  );
  const ticks: ReturnType<typeof preferenceTick> = [],
    batch = Math.max(1, Math.ceil(n / 12));
  const preferences = rows.map((row, i) => {
    const w = preference(rows, i, o.epsilon, mu);
    ticks.push(...preferenceTick(at(row), w));
    if (i < 4 || (i + 1) % batch === 0 || i === n - 1) {
      const p = at(row),
        e = o.epsilon;
      say(
        "dimension",
        "preference",
        `점 ${i + 1} 둘레에 점이 모이는 축: ${tightNames(w)}`,
        { focus: [i] },
        {
          // Both one-dimensional neighbourhoods as strips.
          cells:
            input || d !== 2
              ? undefined
              : [
                  {
                    x: p.x - e,
                    y: 0,
                    w: 2 * e,
                    h: 1,
                    weight: w[0] ? 0.6 : 0.2,
                  },
                  {
                    x: 0,
                    y: p.y - e,
                    w: 1,
                    h: 2 * e,
                    weight: w[1] ? 0.6 : 0.2,
                  },
                ],
          curves: [...ticks],
          facts: { "축을 고른 점": i + 1 },
        },
      );
    }
    return w;
  });
  const span = (
    a: number[],
    b: number[],
    wa: Preference,
    wb: Preference,
  ): SubspaceDistance & { w: Preference } => {
    const w = both(wa, wb);
    const parallel =
      (same(w, wa) || same(w, wb)) &&
      within(a, b, w) > 2 * o.epsilon * (1 + 1e-12);
    return {
      w,
      dimension: free(w) + (parallel ? 1 : 0),
      length: within(a, b, w, false),
    };
  };
  say(
    "neighbors",
    "ready",
    "두 점을 함께 담는 부분공간의 차원이 작을수록 가깝다고 봅니다.",
    { focus: [] },
    { cells: undefined },
  );
  const clusters: Cluster[] = [],
    owner = Array<Cluster | undefined>(n),
    from = Array<number>(n).fill(-1),
    reached = Array<SubspaceDistance>(n),
    order: number[] = [],
    dims: number[] = [],
    reach = Array<number>(n).fill(Infinity),
    stride = Math.max(1, Math.ceil(n / 200));
  const isNoise = (c: Cluster) => free(c.w) === d;
  const labelled = () => {
    const ids = new Map<Cluster, number>();
    return rows.map((_, i) => {
      const c = owner[i];
      if (!c) return UNSEEN;
      if (isNoise(c)) return NOISE;
      if (!ids.has(c)) ids.set(c, ids.size);
      return ids.get(c)!;
    });
  };
  /** The same subspace, and a centre at most 2 epsilon away inside it. */
  const place = (i: number, w: Preference) => {
    let c = clusters.find(
      (c) =>
        same(c.w, w) &&
        (isNoise(c) ||
          within(rows[i], meanOf(rows, c.ids), w) <=
            2 * o.epsilon * (1 + 1e-12)),
    );
    const fresh = !c;
    if (!c) clusters.push((c = { w, ids: [], parents: [] }));
    c.ids.push(i);
    owner[i] = c;
    return fresh;
  };
  const bars = (labels: number[]) => ({
    title: "방문 순서대로 본 부분공간 차원",
    values: [...dims],
    labels: order.map((i) => labels[i]),
  });
  subspaceOrder(
    n,
    (p) => {
      const pairs = rows.map((row, q) =>
        span(rows[p], row, preferences[p], preferences[q]),
      );
      const core = [...pairs].sort(closer)[mu - 1];
      return (q) => (closer(pairs[q], core) < 0 ? core : pairs[q]);
    },
    (i, best, p) => {
      from[i] = p;
      reached[i] = best;
      order.push(i);
      dims.push(best.dimension);
      reach[i] = best.dimension;
      const w =
        p < 0 ? rows[0].map(() => false) : both(preferences[i], preferences[p]);
      const fresh = place(i, w),
        labels = labelled();
      if (
        order.length <= 3 ||
        order.length % stride === 0 ||
        order.length === n
      )
        say(
          "visit",
          "order",
          p < 0
            ? `점 ${i + 1}에서 걷기 시작합니다.`
            : isNoise(owner[i]!)
              ? `점 ${i + 1}은 앞 점과 함께 모이는 축이 없습니다.`
              : fresh
                ? `점 ${i + 1}에서 ${free(w)}차원 부분공간의 새 군집을 엽니다.`
                : `점 ${i + 1}을 같은 ${free(w)}차원 부분공간의 군집에 넣습니다.`,
          {
            order: [...order],
            reach: [...reach],
            focus: p < 0 ? [i] : [i, p],
            labels,
          },
          {
            bars: bars(labels),
            facts: {
              방문: order.length,
              군집: clusters.filter((c) => !isNoise(c)).length,
            },
          },
        );
    },
  );
  // A cluster's first point was reached from another cluster; that predecessor belongs
  // here if it was itself reached no more tightly. It only moves to a tighter subspace;
  // ELKI also moves it sideways, which makes the result depend on hash order.
  let moved = 0;
  for (const c of [...clusters]) {
    const first = c.ids[0],
      p = first === undefined ? -1 : from[first];
    if (p < 0 || isNoise(c)) continue;
    const old = owner[p]!;
    if (free(old.w) <= free(c.w) || closer(reached[p], reached[first]) < 0)
      continue;
    old.ids = old.ids.filter((i) => i !== p);
    c.ids.push(p);
    owner[p] = c;
    moved++;
  }
  let labels = labelled();
  say(
    "refine",
    "predecessor",
    moved
      ? `군집을 연 점의 바로 앞 점 ${moved}개를 그 군집으로 옮깁니다.`
      : "군집을 연 점의 바로 앞 점은 옮길 필요가 없습니다.",
    { labels, focus: [] },
    { bars: bars(labels) },
  );
  const big = clusters.filter((c) => !isNoise(c) && c.ids.length >= mu),
    noise = clusters.find(isNoise) ?? {
      w: rows[0].map(() => false),
      ids: [],
      parents: [],
    };
  for (const c of clusters) {
    if (isNoise(c) || big.includes(c) || !c.ids.length) continue;
    const target =
      big
        .filter(
          (b) =>
            free(b.w) > free(c.w) &&
            same(both(b.w, c.w), b.w) &&
            within(meanOf(rows, b.ids), meanOf(rows, c.ids), b.w) <=
              2 * o.epsilon,
        )
        .sort((a, b) => free(a.w) - free(b.w))[0] ?? noise;
    target.ids.push(...c.ids);
    c.ids.forEach((i) => (owner[i] = target));
    const count = c.ids.length;
    c.ids = [];
    labels = labelled();
    say(
      "prune",
      "small",
      target === noise
        ? `점 ${count}개뿐인 묶음은 담아 줄 군집이 없어 노이즈로 둡니다.`
        : `점 ${count}개뿐인 묶음을 더 넓은 군집에 합칩니다.`,
      { labels, focus: target.ids.slice(-count) },
      { bars: bars(labels) },
    );
  }
  big.sort((a, b) => free(a.w) - free(b.w));
  labels = labelled();
  const name = (c: Cluster) => labels[c.ids[0]] + 1,
    shapes = big.flatMap((c) =>
      free(c.w) === 1 ? flat(rows, c.ids, 1, at, name(c) - 1) : [],
    );
  const tree = (): TreeNode[] => [
    { id: 0, size: n, height: d },
    ...big.map((c) => ({
      id: name(c),
      parent: c.parents.length ? name(c.parents[0]) : 0,
      size: c.ids.length,
      height: free(c.w),
      selected: true,
    })),
  ];
  const table = () => ({
    title: "부분공간 군집과 포함 관계",
    columns: ["군집", "차원", "모인 축", "점", "담고 있는 군집"],
    rows: big.map((c) => [
      name(c),
      free(c.w),
      tightNames(c.w),
      c.ids.length,
      c.parents.length ? c.parents.map(name).join(", ") : "없음",
    ]),
  });
  say(
    "rank",
    "clusters",
    `차원이 낮은 군집부터 ${big.length}개를 늘어놓습니다.`,
    { labels, tree: tree(), focus: [] },
    { curves: shapes, table: table(), bars: bars(labels) },
  );
  const inside = (child: Cluster, outer: Cluster) => {
    const gap = span(
      meanOf(rows, child.ids),
      meanOf(rows, outer.ids),
      child.w,
      outer.w,
    );
    return free(child.w) < free(outer.w) && gap.dimension === free(outer.w);
  };
  let links = 0;
  big.forEach((child, i) => {
    for (const outer of big.slice(i + 1)) {
      if (free(outer.w) <= free(child.w)) continue;
      const holds = inside(child, outer),
        indirect = holds && child.parents.some((p) => inside(p, outer));
      if (holds && !indirect) {
        child.parents.push(outer);
        links++;
      }
      say(
        "connect",
        "hierarchy",
        indirect
          ? `군집 ${name(outer)}과는 이미 다른 군집을 거쳐 이어져 있습니다.`
          : holds
            ? `군집 ${name(child)}은 군집 ${name(outer)}의 부분공간 안에 있습니다.`
            : `군집 ${name(child)}은 군집 ${name(outer)} 안에 있지 않습니다.`,
        { tree: tree(), focus: child.ids },
        { table: table() },
      );
    }
  });
  say(
    "finish",
    "done",
    `부분공간 군집 ${big.length}개와 포함 관계 ${links}개를 찾았습니다.`,
    { labels, focus: [] },
    {},
    { clusters: big.length, noise: labels.filter((l) => l < 0).length },
  );
};
