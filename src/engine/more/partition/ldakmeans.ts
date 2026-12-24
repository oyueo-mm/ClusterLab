/**
 * LDA-K-Means: Ding & Li (2007), Adaptive dimension reduction using discriminant
 * analysis and K-means clustering, ICML, 521–528. Starts in the leading principal
 * axes, then alternates: K-Means in the reduced space gives labels, linear
 * discriminant analysis on these labels gives the next reduced space. Follows the
 * ClustPy implementation, with these differences: K-Means also starts from the
 * previous labels, the within scatter gets a ridge of 10⁻⁹ of its trace, and the
 * reduction to d axes is still carried out when d is not larger than K−1.
 * The between scatter has rank K−1, so at most min(K−1, d) axes are used.
 */
import type { MoreEngine } from "../spec";
import { symmetricEigen } from "../../linalg";
import { meanOf, narrator, rowsOf, wholeK } from "../kit";
import { count, means, range, sse } from "../centroid/common";
import { bestKMeans } from "../graph/common";
import { cholesky } from "../mixture/common";
import {
  closeGaps,
  dot,
  firstPass,
  homes,
  matchOrder,
  project,
  reorder,
  scatter,
  within,
} from "./common";

/** Axes maximizing between over within scatter, scaled to unit within scatter. */
export function discriminant(
  rows: number[][],
  labels: number[],
  dimensions: number,
) {
  const ids = range(rows.length),
    k = Math.max(...labels) + 1,
    middle = meanOf(rows, ids),
    centers = means(rows, labels, Array(k).fill(middle) as number[][]),
    total = scatter(rows, ids, middle),
    own = within(rows, labels, centers),
    trace = total.reduce((s, row, j) => s + row[j], 0),
    ridge = Math.max(1e-300, 1e-9 * trace);
  const d = middle.length,
    l = cholesky(
      own.map((row, a) => row.map((v, b) => v + (a === b ? ridge : 0))),
    );
  /** L⁻¹ v */
  const forward = (v: number[]) => {
    const z = [...v];
    for (let i = 0; i < d; i++) {
      for (let j = 0; j < i; j++) z[i] -= l[i][j] * z[j];
      z[i] /= l[i][i];
    }
    return z;
  };
  const back = (v: number[]) => {
    const z = [...v];
    for (let i = d - 1; i >= 0; i--) {
      for (let j = i + 1; j < d; j++) z[i] -= l[j][i] * z[j];
      z[i] /= l[i][i];
    }
    return z;
  };
  // M = L⁻¹ S_b L⁻ᵀ is built from the whitened, size-weighted center offsets.
  const offsets = centers.map((c, j) => {
    const size = labels.filter((v) => v === j).length;
    return forward(c.map((v, a) => Math.sqrt(size) * (v - middle[a])));
  });
  const { values, vectors } = symmetricEigen(
    range(d).map((a) =>
      range(d).map((b) => offsets.reduce((s, v) => s + v[a] * v[b], 0)),
    ),
  );
  const axes = range(dimensions).map((j) =>
    back(vectors.map((row) => row[d - 1 - j])),
  );
  return {
    axes,
    ratio: values.reduce((s, v) => s + Math.max(0, v), 0),
    values,
  };
}
export const ldaKMeans: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    k = wholeK(o, n),
    m = Math.max(1, Math.min(o.subspaceDimensions, k - 1, d)),
    middle = meanOf(rows, range(n)),
    centred = rows.map((row) => row.map((v, j) => v - middle[j])),
    say = narrator(r);
  const { vectors } = symmetricEigen(scatter(rows, range(n), middle));
  let axes = range(m).map((j) => vectors.map((row) => row[d - 1 - j])),
    reduced = project(centred, axes),
    labels = rows.map(() => -2),
    settled = false;
  /** Second drawn axis is the row number when the space has one dimension. */
  const picture = (y: number[][]) =>
    m > 1
      ? y.map((row) => row.slice(0, 2))
      : (() => {
          const xs = y.map((row) => row[0]),
            span = Math.max(...xs) - Math.min(...xs) || 1;
          return y.map((row, i) => [row[0], (span * ((i * 0.618034) % 1)) / 2]);
        })();
  /** Cluster means in the reduced space, at mid-height when it has one axis. */
  const drawn = () => {
    const at = closeGaps(labels),
      map = picture(reduced),
      high = Math.max(...map.map((row) => row[1]));
    return at.kept.map((_, l) => {
      const c = meanOf(
        reduced,
        range(n).filter((i) => at.labels[i] === l),
      );
      return m > 1 ? c.slice(0, 2) : [c[0], high / 2];
    });
  };
  say(
    "initialize",
    "pca",
    `가장 넓게 퍼진 주성분 축 ${m}개로 ${d}차원을 줄여 시작합니다.`,
    {},
    {
      embedding: picture(reduced),
      embeddingTitle:
        m > 1 ? "줄인 공간의 처음 두 축" : "줄인 축 하나 (세로는 겹침 방지용)",
      facts: { "원래 차원": d, "줄인 차원": m },
    },
  );
  let seeds: number[][] | undefined;
  for (let t = 1; t <= o.iterations && !settled; t++) {
    let fresh = bestKMeans(reduced, k, o.seed + 31 * t, 100, o.runs);
    if (seeds) {
      // Lloyd's iteration from the previous clusters, seen in the new space.
      let centers = seeds,
        own = homes(reduced, centers);
      for (let pass = 0; pass < 100; pass++) {
        centers = means(reduced, own, centers);
        const next = homes(reduced, centers);
        if (!count(next, own)) break;
        own = next;
      }
      const inertia = sse(reduced, own, centers);
      if (inertia <= fresh.inertia * (1 + 1e-9))
        fresh = { ...fresh, labels: own, centers, inertia };
    }
    const width = fresh.centers.length,
      next =
        t === 1
          ? fresh.labels
          : reorder(
              fresh.labels,
              matchOrder(labels, fresh.labels, Math.max(width, k)),
            );
    const moved = count(next, labels);
    if (t === 1)
      firstPass(next, (shown, batch) => {
        labels = shown;
        say(
          "assign",
          "kmeans",
          "줄인 공간에서 K-평균으로 나눈 소속을 칠합니다.",
          {
            labels,
            focus: batch,
          },
        );
      });
    labels = next;
    settled = t > 1 && moved === 0;
    const used = closeGaps(labels).labels,
      lda = discriminant(rows, used, m);
    say(
      t === 1 ? "move" : "assign",
      "kmeans",
      settled
        ? "새 축에서 나누어도 소속이 그대로입니다."
        : t === 1
          ? "이 소속을 임시 정답으로 삼습니다."
          : `새 축에서 K-평균을 다시 돌리니 점 ${moved}개가 옮겨 갑니다.`,
      {
        labels,
        focus: [],
        metric: [...r.state.metric, lda.ratio],
        metricName: "군집 사이 / 군집 안 산포",
      },
      {
        embeddingCenters: drawn(),
        facts: { 반복: t, "줄인 차원": m, "산포 비": lda.ratio },
      },
    );
    if (settled) break;
    // The sign of an axis is arbitrary; keep it so that the picture does not flip.
    const previous = reduced;
    axes = lda.axes;
    reduced = project(centred, axes);
    range(m).forEach((j) => {
      if (
        dot(
          previous.map((row) => row[j]),
          reduced.map((row) => row[j]),
        ) < 0
      )
        reduced.forEach((row) => (row[j] = -row[j]));
    });
    seeds = means(
      reduced,
      labels,
      Array.from({ length: k }, () => Array(m).fill(0) as number[]),
    );
    say(
      "eigen",
      "lda",
      "임시 정답이 가장 잘 갈리는 축을 찾아 점을 다시 투영합니다.",
      {},
      {
        embedding: picture(reduced),
        embeddingCenters: drawn(),
        bars: {
          title: "판별 축마다의 산포 비",
          values: [...lda.values].reverse().map((v) => Math.max(0, v)),
        },
      },
    );
  }
  const done = closeGaps(labels);
  labels = done.labels;
  say(
    "finish",
    "done",
    settled
      ? "축과 소속이 서로 맞아 끝냅니다."
      : "반복 한도에 이르러 끝냅니다.",
    { labels, focus: [] },
    { embeddingCenters: drawn() },
    { ratio: r.state.metric.at(-1) ?? 0 },
  );
};
