/**
 * ORCLUS: Aggarwal & Yu (2000), Finding Generalized Projected Clusters in High
 * Dimensional Spaces. Seeds are assigned by projected distance, each cluster keeps
 * the eigenvectors of least spread, and the pairs of least projected energy merge
 * while the subspace dimension shrinks from d to l.
 * As in the paper, α = 0.5 halves the seeds and β follows from α. Differences: all
 * clusters (not only merged ones) recompute their vectors at the reduced dimension,
 * seeds that attract no point are dropped, and the optional outlier step is omitted.
 * Cluster statistics (n, sum, outer products) are kept, so merging never revisits points.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { random } from "../../math";
import { symmetricEigen } from "../../linalg";
import {
  compactLabels,
  narrator,
  projector,
  rowsOf,
  shuffle,
  wholeK,
} from "../kit";
import { membersOf, spread } from "./common";

/** Extended cluster feature: enough to compute mean and covariance of a union. */
export interface Feature {
  n: number;
  sum: number[];
  outer: number[][];
}
/** `origin` keeps the products small, which avoids cancellation far from zero. */
export function featureOf(rows: number[][], origin: number[]): Feature {
  const d = origin.length,
    f: Feature = {
      n: rows.length,
      sum: Array(d).fill(0) as number[],
      outer: Array.from({ length: d }, () => Array(d).fill(0) as number[]),
    };
  for (const row of rows)
    for (let a = 0; a < d; a++) {
      f.sum[a] += row[a] - origin[a];
      for (let b = 0; b < d; b++)
        f.outer[a][b] += (row[a] - origin[a]) * (row[b] - origin[b]);
    }
  return f;
}
export const unite = (a: Feature, b: Feature): Feature => ({
  n: a.n + b.n,
  sum: a.sum.map((v, j) => v + b.sum[j]),
  outer: a.outer.map((row, i) => row.map((v, j) => v + b.outer[i][j])),
});
/** The l directions of least spread and the mean squared distance inside them. */
export function leastSpread(f: Feature, l: number) {
  const mean = f.sum.map((v) => v / f.n);
  const cov = f.outer.map((row, i) =>
    row.map((v, j) => (v + f.outer[j][i]) / (2 * f.n) - mean[i] * mean[j]),
  );
  const { values, vectors } = symmetricEigen(cov);
  return {
    mean,
    values: values.map((v) => Math.max(0, v)),
    basis: Array.from({ length: l }, (_, j) => vectors.map((row) => row[j])),
    longest: vectors.map((row) => row[row.length - 1]),
    energy: values.slice(0, l).reduce((s, v) => s + Math.max(0, v), 0),
  };
}
interface Cluster {
  id: number;
  center: number[];
  basis: number[][];
  feature?: Feature;
}
export const orclus: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    k = wholeK(o, n),
    l = Math.max(1, Math.min(d, o.subspaceDimensions)),
    project = projector(points, rows),
    origin = rows[0].map((_, j) => rows.reduce((s, v) => s + v[j] / n, 0)),
    say = narrator(r);
  const start = Math.min(n, Math.max(k, o.samplingFactor * k)),
    alpha = 0.5,
    beta =
      start > k
        ? Math.exp(
            (-Math.log(d / l) * Math.log(1 / alpha)) / Math.log(start / k),
          )
        : 1;
  const identity = rows[0].map((_, i) => rows[0].map((_, j) => +(i === j)));
  let clusters: Cluster[] = shuffle(
    rows.map((_, i) => i),
    random(o.seed),
  )
    .slice(0, start)
    .map((i, id) => ({ id, center: rows[i], basis: identity }));
  let labels = rows.map(() => -2),
    kc = clusters.length,
    lc = start > k ? d : l;
  const gap = (row: number[], c: Cluster) => {
    let s = 0;
    for (const e of c.basis) {
      let v = 0;
      for (let j = 0; j < d; j++) v += e[j] * (row[j] - c.center[j]);
      s += v * v;
    }
    return s;
  };
  const energy = () =>
    rows.reduce(
      (s, row, i) =>
        s +
        gap(
          row,
          clusters.find((c) => c.id === labels[i])!,
        ) /
          n,
      0,
    );
  const absolute = (mean: number[]) => mean.map((v, j) => v + origin[j]);
  const assign = () => {
    labels = rows.map((row) => {
      let best = 0,
        least = Infinity;
      clusters.forEach((c, i) => {
        const g = gap(row, c);
        if (g < least) {
          least = g;
          best = i;
        }
      });
      return clusters[best].id;
    });
    clusters = clusters.filter((c) => labels.includes(c.id));
    for (const c of clusters) {
      c.feature = featureOf(
        membersOf(labels, c.id).map((i) => rows[i]),
        origin,
      );
      c.center = absolute(c.feature.sum.map((v) => v / c.feature!.n));
    }
  };
  /** Ellipses of the members and one line along the direction of largest spread. */
  const picture = () => {
    const curves: { points: Point[]; label: number }[] = [];
    const centers = clusters.map((c) => {
      const { cov } = spread(points, membersOf(labels, c.id)),
        at = project(c.center);
      if (c.feature && c.feature.n > 2 && l < d) {
        const s = leastSpread(c.feature, l),
          reach = 2 * Math.sqrt(s.values[d - 1]);
        curves.push({
          label: c.id,
          points: [-reach, reach].map((t) =>
            project(c.center.map((v, j) => v + t * s.longest[j])),
          ),
        });
      }
      return { ...at, id: c.id, label: c.id, cov };
    });
    return { centers, curves };
  };
  const facts = (extra: Record<string, number | string> = {}) => ({
    군집: clusters.length,
    "부분공간 차원": lc,
    ...extra,
  });
  say(
    "initialize",
    "seeds",
    `점 ${clusters.length}개를 씨앗으로 뽑습니다. 처음에는 모든 방향을 씁니다.`,
    {
      labels,
      centers: clusters.map((c) => ({
        ...project(c.center),
        id: c.id,
        label: c.id,
      })),
    },
    { facts: facts() },
  );
  const settle = (final: boolean) => {
    assign();
    const now = energy(),
      p = picture();
    say(
      "assign",
      "assign",
      final
        ? `남은 군집 ${clusters.length}개로 모든 점을 마지막으로 배정합니다.`
        : "점마다 군집의 방향으로 투영한 거리를 재어 가장 가까운 군집에 넣습니다.",
      {
        labels,
        centers: p.centers,
        metric: [...r.state.metric, now],
        metricName: "투영 거리 제곱 평균",
      },
      { curves: p.curves, facts: facts({ "투영 거리 제곱 평균": now }) },
    );
  };
  while (kc > k) {
    settle(false);
    kc = Math.max(k, Math.floor(kc * alpha));
    lc = Math.max(l, Math.floor(lc * beta));
    if (kc === k) lc = l;
    // Every cluster is decomposed; the three largest are shown.
    for (const c of [...clusters]
      .sort((a, b) => b.feature!.n - a.feature!.n || a.id - b.id)
      .slice(0, 3)) {
      const spectrum = leastSpread(c.feature!, lc);
      say(
        "eigen",
        "vectors",
        `점 ${c.feature!.n}개짜리 군집에서 가장 덜 퍼진 방향 ${lc}개를 구합니다.`,
        { focus: membersOf(labels, c.id) },
        {
          facts: facts(),
          bars: {
            title: "이 군집의 방향별 분산 (좁은 방향부터)",
            values: spectrum.values,
          },
        },
      );
    }
    const energies = clusters.map((a, i) =>
      clusters.map((b, j) =>
        j > i ? leastSpread(unite(a.feature!, b.feature!), lc).energy : 0,
      ),
    );
    while (clusters.length > kc) {
      let a = 0,
        b = 1;
      for (let i = 0; i < clusters.length; i++)
        for (let j = i + 1; j < clusters.length; j++)
          if (energies[i][j] < energies[a][b]) [a, b] = [i, j];
      const kept = clusters[a],
        gone = clusters[b],
        cost = energies[a][b];
      kept.feature = unite(kept.feature!, gone.feature!);
      kept.center = absolute(leastSpread(kept.feature, lc).mean);
      labels = labels.map((v) => (v === gone.id ? kept.id : v));
      clusters.splice(b, 1);
      energies.splice(b, 1);
      energies.forEach((row) => row.splice(b, 1));
      clusters.forEach((c, i) => {
        if (i === a) return;
        energies[Math.min(a, i)][Math.max(a, i)] = leastSpread(
          unite(kept.feature!, c.feature!),
          lc,
        ).energy;
      });
      const p = picture();
      say(
        "merge",
        "merge",
        `합쳐도 좁은 방향의 퍼짐이 가장 작은 두 군집을 합칩니다. 퍼짐 ${cost.toExponential(1)}`,
        { labels, centers: p.centers, focus: [] },
        { curves: p.curves, facts: facts({ "합친 뒤 퍼짐": cost }) },
      );
    }
    for (const c of clusters) c.basis = leastSpread(c.feature!, lc).basis;
  }
  settle(true);
  const ids = clusters.map((c) => c.id);
  labels = compactLabels(labels);
  const newId = new Map(
    ids.map((id) => [id, labels[r.state.labels.indexOf(id)]]),
  );
  for (const c of clusters) c.id = newId.get(c.id)!;
  clusters.sort((a, b) => a.id - b.id);
  const p = picture();
  say(
    "finish",
    "done",
    `군집 ${clusters.length}개와 군집마다 좁은 방향 ${l}개를 찾았습니다.`,
    { labels, centers: p.centers },
    {
      curves: p.curves,
      table: {
        title: "군집별 방향 분산과 가장 좁은 방향",
        columns: [
          "군집",
          "점",
          ...rows[0].map((_, j) => `분산 ${j + 1}`),
          "방향",
        ],
        rows: clusters.map((c) => {
          const s = leastSpread(c.feature!, l);
          return [
            c.id + 1,
            c.feature!.n,
            ...s.values,
            s.basis[0].map((v) => v.toFixed(2)).join(", "),
          ];
        }),
      },
    },
    { clusters: clusters.length },
  );
};
