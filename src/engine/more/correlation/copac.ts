/**
 * COPAC: Achtert, Böhm, Kriegel, Kröger & Zimek (2007), Robust, Complete, and
 * Efficient Correlation Clustering (SDM). Points are split by the correlation dimension
 * of their k nearest neighbours; generalized DBSCAN then runs inside each part with
 * the distance max(d_p(q), d_q(p)) measured across the local flat only.
 * As in ELKI, full-dimensional points are noise and the parts share one DBSCAN pass,
 * because a neighbour must have the same dimension. Linear scans replace the index.
 */
import type { MoreEngine } from "../spec";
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

export const copac: MoreEngine = (points, o, r, input) => {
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
        model = pca(rows, ids);
      return {
        model: {
          pca: model,
          strong: correlationDimension(model.values, o.alpha),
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
  const sizes = Array.from(
    { length: d + 1 },
    (_, s) => models.filter((m) => m.strong === s).length,
  );
  const share = models
    .map((m) => {
      const total = m.pca.values.reduce((a, b) => a + b, 0);
      return total > 0 ? m.pca.values[0] / total : 1;
    })
    .sort((a, b) => b - a);
  sizes.forEach((size, s) => {
    if (!size) return;
    const ids = models.flatMap((m, i) => (m.strong === s ? [i] : []));
    say(
      "dimension",
      "partition",
      s === d
        ? `상관 차원이 ${s}인 점 ${size}개는 방향이 없어 노이즈로 둡니다.`
        : `상관 차원이 ${s}인 점 ${size}개를 한 묶음으로 나눕니다.`,
      { focus: ids, radius: 0 },
      {
        bars: {
          title: "가장 긴 방향이 설명하는 분산 비율 (큰 순서)",
          values: share,
          threshold: o.alpha,
        },
        facts: Object.fromEntries(
          sizes.map((v, j) => [`상관 차원 ${j}`, v] as const),
        ),
      },
    );
  });
  const limit = o.epsilon ** 2 * (1 + 1e-12);
  const across = (i: number, j: number) =>
    residual(
      minus(rows[j], rows[i]),
      models[i].pca.axes.slice(0, models[i].strong),
    );
  const neighbors = models.map((m, i) =>
    m.strong === d
      ? []
      : models.flatMap((other, j) =>
          other.strong === m.strong &&
          across(i, j) <= limit &&
          across(j, i) <= limit
            ? [j]
            : [],
        ),
  );
  const core = neighbors.map((v) => v.length >= o.minPts);
  say(
    "core",
    "core",
    `같은 묶음에서 두 직선 모두에 ${o.epsilon} 안으로 붙은 점이 ${o.minPts}개 이상이면 핵심점입니다.`,
    {
      core: core.flatMap((c, i) => (c ? [i] : [])),
      roles: core.map((c) => (c ? "core" : "unvisited")),
      focus: core.flatMap((c, i) => (c ? [i] : [])),
    },
  );
  const lines: ReturnType<typeof flat> = [];
  const { labels, count } = gdbscan(
    neighbors,
    core,
    say,
    (label, current) => {
      const ids = members(current, label);
      lines.push(...flat(rows, ids, models[ids[0]].strong, at, label));
      return { curves: [...lines] };
    },
    "상관 이웃",
  );
  say(
    "finish",
    "done",
    `묶음마다 찾은 군집을 모두 합쳐 ${count}개입니다.`,
    { focus: [] },
    {},
    { clusters: count, noise: members(labels, -1).length },
  );
};
