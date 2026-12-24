/**
 * 4C: Böhm, Kailing, Kröger & Zimek (2004), Computing Clusters of Correlation
 * Connected Objects (SIGMOD). DBSCAN on neighbourhoods reshaped by local PCA.
 * As in ELKI, eigenvalues are compared with delta times the largest one, strong axes
 * get weight 1 and weak ones kappa, and both points must accept each other.
 * Neighbours come from a linear scan; the paper assumes a spatial index.
 */
import type { MoreEngine } from "../spec";
import { narrator, rowsOf, sqDist } from "../kit";
import {
  canvas,
  dot,
  flat,
  gdbscan,
  localModels,
  members,
  minus,
  pca,
  residual,
} from "./common";

export const fourc: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    at = canvas(points, rows, input),
    say = narrator(r),
    limit = o.epsilon ** 2 * (1 + 1e-12);
  say(
    "initialize",
    "start",
    `반경 ${o.epsilon} 안의 이웃으로 점마다 방향을 구합니다.`,
    {
      focus: [],
    },
  );
  const { models } = localModels(
    rows,
    at,
    say,
    (i) => {
      const ids = rows.flatMap((row, j) =>
        sqDist(row, rows[i]) <= limit ? [j] : [],
      );
      const model = pca(rows, ids),
        top = model.values[0];
      const strong =
        top > 0 ? model.values.filter((v) => v >= o.delta * top).length : 0;
      // Squared length: strong axes keep weight 1, weak axes are stretched by kappa.
      const reach = new Set(
        ids.filter((j) => {
          const v = minus(rows[j], rows[i]),
            weak = residual(v, model.axes.slice(0, strong));
          return dot(v, v) + (o.scaleCoefficient - 1) * weak <= limit;
        }),
      );
      return {
        model: { pca: model, strong, reach },
        ids,
        radius: o.epsilon,
      };
    },
    (i, m) => {
      const ratio =
        m.pca.values[0] > 0 ? (m.pca.values[1] ?? 0) / m.pca.values[0] : 0;
      return m.strong && m.strong <= o.level
        ? `점 ${i + 1}의 이웃은 ${m.strong}개 방향으로 길쭉합니다. 분산비 ${ratio.toFixed(3)}`
        : m.strong
          ? `점 ${i + 1}의 이웃은 뚜렷한 방향이 없습니다. 분산비 ${ratio.toFixed(3)}`
          : `점 ${i + 1}의 이웃은 한자리에 모여 있습니다.`;
    },
  );
  const neighbors = models.map((m, i) =>
    [...m.reach].filter((j) => models[j].reach.has(i)),
  );
  const core = models.map(
    (m, i) => m.strong <= o.level && neighbors[i].length >= o.minPts,
  );
  const ratios = models
    .map((m) =>
      m.pca.values[0] > 0 ? (m.pca.values[1] ?? 0) / m.pca.values[0] : 0,
    )
    .sort((a, b) => a - b);
  say(
    "core",
    "core",
    `납작한 이웃 안에 점이 ${o.minPts}개 이상이면 핵심점입니다. ${core.filter(Boolean).length}개`,
    {
      core: core.flatMap((c, i) => (c ? [i] : [])),
      roles: core.map((c) => (c ? "core" : "unvisited")),
      focus: core.flatMap((c, i) => (c ? [i] : [])),
      radius: 0,
    },
    {
      facts: { 핵심점: core.filter(Boolean).length, 전체: n },
      ...(rows[0].length > 1
        ? {
            bars: {
              title: "점마다 둘째 분산 ÷ 첫째 분산 (작은 순서)",
              values: ratios,
              threshold: o.delta,
            },
          }
        : {}),
    },
  );
  const lines: ReturnType<typeof flat> = [];
  const { labels, count } = gdbscan(
    neighbors,
    core,
    say,
    (label, current) => {
      const ids = members(current, label);
      lines.push(
        ...flat(rows, ids, models[ids.find((i) => core[i])!].strong, at, label),
      );
      return { curves: [...lines] };
    },
    "납작한 이웃",
  );
  say(
    "finish",
    "done",
    `방향이 이어지는 군집 ${count}개를 찾았습니다.`,
    { focus: [] },
    {},
    { clusters: count, noise: members(labels, -1).length },
  );
};
