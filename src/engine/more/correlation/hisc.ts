/**
 * HiSC: Achtert, Böhm, Kriegel, Kröger, Müller-Gorman & Zimek (2006), Finding
 * Hierarchies of Subspace Clusters (PKDD). Each point prefers the attributes in which
 * its k nearest neighbours vary little; an OPTICS walk then visits the points by the
 * lexicographic subspace distance (dimension, length).
 * The second component follows ELKI 0.8: the distance over the common preferred axes.
 * Deviations: the test for parallel subspaces has its own limit epsilon, while ELKI
 * reuses alpha. The paper ends with the reachability plot; the clusters and the tree
 * drawn here are the runs of that plot whose dimension stays at or below each level.
 */
import type { MoreEngine } from "../spec";
import type { TreeNode } from "../../types";
import { compactLabels, dist, narrator, NOISE, rowsOf, UNSEEN } from "../kit";
import { canvas, flat, nearest } from "./common";
import {
  both,
  free,
  preferenceTick,
  subspaceOrder,
  tightNames,
  within,
  type Preference,
} from "./subspace";

export interface Level {
  dimension: number;
  ids: number[];
}
/** Runs of the order whose dimension never exceeds `level`. */
export function runs(order: number[], dims: number[], level: number) {
  const out: number[][] = [];
  order.forEach((i, position) => {
    if (!position || dims[position] > level) out.push([i]);
    else out[out.length - 1].push(i);
  });
  return out;
}

export const hisc: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    k = Math.min(o.neighbors, n),
    at = canvas(points, rows, input),
    say = narrator(r);
  say(
    "initialize",
    "start",
    `점마다 가까운 ${k}개를 보고, 값이 모여 있는 축을 고릅니다.`,
    { focus: [] },
  );
  const ticks: ReturnType<typeof preferenceTick> = [],
    batch = Math.max(1, Math.ceil(n / 12));
  const preferences: Preference[] = rows.map((row, i) => {
    const ids = nearest(rows, i, k);
    const spread = row.map(
      (v, j) => ids.reduce((s, q) => s + (rows[q][j] - v) ** 2, 0) / k,
    );
    const w = spread.map((v) => v <= o.alpha);
    ticks.push(...preferenceTick(at(row), w));
    if (i < 4 || (i + 1) % batch === 0 || i === n - 1)
      say(
        "dimension",
        "preference",
        `점 ${i + 1}의 이웃이 모여 있는 축: ${tightNames(w)}`,
        {
          focus: ids,
          radius: input ? 0 : dist(row, rows[ids[k - 1]]),
        },
        { curves: [...ticks], facts: { "축을 고른 점": i + 1 } },
      );
    return w;
  });
  const order: number[] = [],
    dims: number[] = [],
    reach = Array<number>(n).fill(Infinity),
    stride = Math.max(1, Math.ceil(n / 200));
  let labels = Array<number>(n).fill(UNSEEN),
    run = -1;
  say(
    "neighbors",
    "ready",
    "두 점을 함께 담는 부분공간의 차원이 작을수록 가깝다고 봅니다.",
    { focus: [], radius: 0 },
  );
  const slack = o.epsilon * (1 + 1e-12);
  subspaceOrder(
    n,
    (p) => (q) => {
      const w = both(preferences[p], preferences[q]);
      const apart =
        within(rows[p], rows[q], preferences[p]) > slack ||
        within(rows[p], rows[q], preferences[q]) > slack;
      return {
        dimension: free(w) + (apart ? 1 : 0),
        length: within(rows[p], rows[q], w),
      };
    },
    (i, best, from) => {
      order.push(i);
      dims.push(best.dimension);
      reach[i] = best.dimension;
      if (best.dimension > d - 1) run++;
      labels[i] = run;
      if (
        order.length <= 3 ||
        order.length % stride === 0 ||
        order.length === n
      )
        say(
          "visit",
          "order",
          from < 0
            ? `점 ${i + 1}에서 걷기 시작합니다.`
            : best.dimension > d - 1
              ? `점 ${i + 1}은 앞의 점들과 공통 부분공간이 없어 새 구간을 엽니다.`
              : `점 ${i + 1}은 ${best.dimension}차원 부분공간에서 이어집니다.`,
          {
            order: [...order],
            reach: [...reach],
            focus: from < 0 ? [i] : [i, from],
            labels: [...labels],
          },
          {
            bars: {
              title: "방문 순서대로 본 부분공간 차원",
              values: [...dims],
              labels: order.map((v) => labels[v]),
              threshold: d - 0.5,
            },
            facts: { 방문: order.length, 구간: run + 1 },
          },
        );
    },
  );
  // Read the plot from the widest subspaces to the narrowest.
  const nodes: (Level & { id: number; parent?: number })[] = [
    { id: 0, dimension: d, ids: [...order] },
  ];
  labels = Array<number>(n).fill(NOISE);
  const shapes: ReturnType<typeof flat> = [];
  const owner = Array<number>(n).fill(0);
  const tree = (): TreeNode[] =>
    nodes.map((v) => ({
      id: v.id,
      ...(v.parent === undefined ? {} : { parent: v.parent }),
      size: v.ids.length,
      height: v.dimension,
      selected: v.id > 0,
    }));
  const shown = () => compactLabels(labels);
  const bars = () => {
    const colours = shown();
    return {
      title: "방문 순서대로 본 부분공간 차원",
      values: [...dims],
      labels: order.map((v) => colours[v]),
    };
  };
  for (let level = d - 1; level >= 0; level--) {
    let found = 0;
    for (const ids of runs(order, dims, level)) {
      if (ids.length < o.minSize) continue;
      const parent = owner[ids[0]];
      // The same set again, only in a tighter subspace: keep one node.
      if (parent && nodes[parent].ids.length === ids.length) {
        nodes[parent].dimension = level;
        continue;
      }
      const id = nodes.length;
      nodes.push({ id, parent, dimension: level, ids });
      ids.forEach((i) => {
        owner[i] = id;
        labels[i] = id;
      });
      if (level === 1) shapes.push(...flat(rows, ids, 1, at));
      found++;
      say(
        "extract",
        "extract",
        parent
          ? `그 안에서 ${level}차원으로 이어지는 점 ${ids.length}개를 하위 군집으로 떼어 냅니다.`
          : `${level}차원 이하로 이어지는 점 ${ids.length}개가 군집입니다.`,
        { labels: shown(), tree: tree(), focus: ids },
        {
          bars: bars(),
          curves: [...shapes],
          facts: { 군집: nodes.length - 1, 차원: level },
        },
      );
    }
    if (!found)
      say(
        "extract",
        "extract",
        `${level}차원에서 새로 나뉘는 군집은 없습니다.`,
        { labels: shown(), focus: [] },
        { bars: bars() },
      );
  }
  const final = shown(),
    noise = final.filter((l) => l < 0).length;
  say(
    "finish",
    "done",
    `군집 ${nodes.length - 1}개의 계층을 찾았고, 노이즈는 ${noise}개입니다.`,
    { labels: final, tree: tree(), focus: [] },
    { facts: { 군집: nodes.length - 1, 노이즈: noise } },
    { clusters: nodes.length - 1, noise },
  );
};
