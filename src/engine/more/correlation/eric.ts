/**
 * ERiC: Achtert, Böhm, Kriegel, Kröger & Zimek (2007), On Exploring Complex
 * Relationships of Correlation Clusters (SSDBM).
 * 1) local correlation dimension from k nearest neighbours, 2) generalized DBSCAN
 * among points whose flats are approximately parallel (delta) and close (tau),
 * 3) a containment graph between clusters of different dimension.
 * tau is compared with an ordinary distance (ELKI compares it with the squared one).
 * Each point's own model decides neighbours; cluster models use the PCA of all members.
 * State.tree can hold one parent only, so all parents are listed in the table.
 */
import type { MoreEngine } from "../spec";
import type { TreeNode } from "../../types";
import { dist, narrator, rowsOf } from "../kit";
import {
  canvas,
  correlationDimension,
  flat,
  gdbscan,
  localModels,
  members,
  minus,
  nearest,
  pca,
  residual,
} from "./common";

interface Flat {
  center: number[];
  axes: number[][];
}
/** Every direction of `inner` lies within `delta` of the span of `outer`. */
export const spans = (outer: Flat, inner: Flat, delta: number) =>
  inner.axes.every((axis) => residual(axis, outer.axes) <= delta ** 2 + 1e-12);
/** `inner` lies on the higher-dimensional `outer`, up to delta and tau. */
export const contains = (
  outer: Flat,
  inner: Flat,
  delta: number,
  tau: number,
) =>
  outer.axes.length > inner.axes.length &&
  spans(outer, inner, delta) &&
  residual(minus(inner.center, outer.center), outer.axes) <= tau ** 2 + 1e-12;

export const eric: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    k = Math.min(o.neighbors, n),
    at = canvas(points, rows, input),
    say = narrator(r);
  say("initialize", "start", `점마다 가까운 ${k}개로 방향을 구합니다.`, {
    focus: [],
  });
  const { models } = localModels(
    rows,
    at,
    say,
    (i) => {
      const ids = nearest(rows, i, k),
        model = pca(rows, ids),
        strong = correlationDimension(model.values, o.alpha);
      return {
        model: {
          pca: model,
          strong,
          flat: { center: rows[i], axes: model.axes.slice(0, strong) },
        },
        ids,
        radius: input ? 0 : dist(rows[i], rows[ids[k - 1]]),
      };
    },
    (i, m) =>
      m.strong === d
        ? `점 ${i + 1} 둘레는 사방으로 퍼져 있습니다. 상관 차원 ${m.strong}`
        : `점 ${i + 1} 둘레는 ${m.strong}개 방향으로 설명됩니다. 상관 차원 ${m.strong}`,
  );
  for (let s = 0; s <= d; s++) {
    const ids = models.flatMap((m, i) => (m.strong === s ? [i] : []));
    if (ids.length)
      say(
        "dimension",
        "partition",
        s === d
          ? `상관 차원이 ${s}인 점 ${ids.length}개는 방향이 없어 노이즈로 둡니다.`
          : `상관 차원이 ${s}인 점은 ${ids.length}개입니다.`,
        { focus: ids, radius: 0 },
        { facts: { "상관 차원": s, 점: ids.length } },
      );
  }
  const near = (i: number, j: number) => {
    const a = models[i].flat,
      b = models[j].flat,
      v = minus(rows[i], rows[j]);
    return (
      spans(a, b, o.delta) &&
      spans(b, a, o.delta) &&
      residual(v, a.axes) <= o.epsilon ** 2 + 1e-12 &&
      residual(v, b.axes) <= o.epsilon ** 2 + 1e-12
    );
  };
  const neighbors = models.map((m, i) =>
    m.strong === d
      ? []
      : models.flatMap((other, j) =>
          other.strong === m.strong && near(i, j) ? [j] : [],
        ),
  );
  const core = neighbors.map((v) => v.length >= o.minPts);
  say(
    "core",
    "core",
    `방향이 거의 같고 거리도 ${o.epsilon} 이내인 점이 ${o.minPts}개 이상이면 핵심점입니다.`,
    {
      core: core.flatMap((c, i) => (c ? [i] : [])),
      roles: core.map((c) => (c ? "core" : "unvisited")),
      focus: core.flatMap((c, i) => (c ? [i] : [])),
    },
  );
  const shapes: ReturnType<typeof flat> = [];
  const { labels, count } = gdbscan(
    neighbors,
    core,
    say,
    (label, current) => {
      const ids = members(current, label);
      shapes.push(...flat(rows, ids, models[ids[0]].strong, at, label));
      return { curves: [...shapes] };
    },
    "나란한 이웃",
  );
  // Clusters from low to high dimension; the whole space (noise) is the last ancestor.
  const clusters = Array.from({ length: count }, (_, label) => {
    const ids = members(labels, label),
      strong = models[ids[0]].strong,
      model = pca(rows, ids);
    return {
      label,
      ids,
      center: model.mean,
      axes: model.axes.slice(0, strong),
      parents: [] as number[],
    };
  }).sort((a, b) => a.axes.length - b.axes.length || a.label - b.label);
  const node = (c: (typeof clusters)[number]): TreeNode => ({
    id: c.label,
    parent: c.parents[0] ?? count,
    size: c.ids.length,
    height: c.axes.length,
    selected: true,
  });
  const tree = (): TreeNode[] => [
    { id: count, size: n, height: d },
    ...clusters.map(node),
  ];
  const table = () => ({
    title: "군집 사이의 포함 관계",
    columns: ["군집", "차원", "점", "담고 있는 군집"],
    rows: clusters.map((c) => [
      c.label + 1,
      c.axes.length,
      c.ids.length,
      c.parents.length ? c.parents.map((p) => p + 1).join(", ") : "없음",
    ]),
  });
  say(
    "rank",
    "models",
    "군집마다 모든 점으로 중심과 방향을 다시 구합니다.",
    { tree: tree() },
    { table: table(), facts: { 군집: count } },
  );
  const byLabel = new Map(clusters.map((c) => [c.label, c]));
  clusters.forEach((child, i) => {
    for (const outer of clusters.slice(i + 1)) {
      if (outer.axes.length <= child.axes.length) continue;
      const inside = contains(outer, child, o.delta, o.epsilon);
      const indirect =
        inside &&
        child.parents.some((p) =>
          contains(outer, byLabel.get(p)!, o.delta, o.epsilon),
        );
      if (inside && !indirect) child.parents.push(outer.label);
      say(
        "connect",
        "hierarchy",
        indirect
          ? `군집 ${outer.label + 1}과는 이미 다른 군집을 거쳐 이어져 있습니다.`
          : inside
            ? `군집 ${child.label + 1}은 군집 ${outer.label + 1} 안에 놓여 있어 그 아래에 둡니다.`
            : `군집 ${child.label + 1}은 군집 ${outer.label + 1} 안에 있지 않습니다.`,
        { tree: tree(), focus: child.ids },
        { table: table() },
      );
    }
  });
  say(
    "finish",
    "done",
    count
      ? `군집 ${count}개와 포함 관계 ${clusters.reduce((s, c) => s + c.parents.length, 0)}개를 찾았습니다.`
      : "뚜렷한 방향을 가진 군집이 없습니다.",
    { focus: [] },
    {},
    { clusters: count, noise: members(labels, -1).length },
  );
};
