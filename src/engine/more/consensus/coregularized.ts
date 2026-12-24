/**
 * Pairwise co-regularized multi-view spectral clustering: A. Kumar, P. Rai, H. Daumé III
 * (2011), Co-regularized Multi-view Spectral Clustering. NIPS 24, 1413–1421.
 * Each view v has a normalized similarity L_v = D^-½ K D^-½ and an orthonormal U_v with K
 * columns. Maximize Σ tr(U_vᵀL_vU_v) + λ tr(U₁U₁ᵀU₂U₂ᵀ) by turns: U_v becomes the K top
 * eigenvectors of L_v + λU_wU_wᵀ. K-Means on the joined, row-normalized U₁ and U₂ ends it.
 * As in mvlearn (MultiviewCoRegSpectralClustering), view 2 is updated first in each round.
 * Choices here: exactly two views, the first and second half of the columns; σ is the median
 * distance of a view times a factor; K-Means keeps the best of ten starts. The labels shown
 * between rounds are K-Means runs on the current U and do not influence the iteration.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import {
  compactLabels,
  dist,
  narrator,
  normals,
  plusPlus,
  rowsOf,
  wholeK,
} from "../kit";
import {
  batches,
  eigenSymmetric,
  means,
  nearest,
  range,
  sse,
} from "../centroid/common";
import { matched, nmi } from "./common";

type Matrix = number[][];
const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
function spectrum(m: Matrix) {
  // The shift keeps the diagonal away from zero, where the QL test for a negligible
  // off-diagonal entry is relative; similarity matrices are often nearly singular.
  const shift =
    2 * m.reduce((s, row, i) => Math.max(s, Math.abs(row[i])), 0) || 1;
  const { values, vectors } = eigenSymmetric(
    m.map((row, i) => row.map((x, j) => (i === j ? x + shift : x))),
  );
  return { values: values.map((x) => x - shift), vectors };
}
/**
 * The k largest eigenpairs of a symmetric matrix. Small ones are solved completely; larger
 * ones by Rayleigh–Ritz on a growing block Krylov space, checked by the residual.
 */
export function topEigen(m: Matrix, k: number, start: Matrix = []) {
  const n = m.length;
  const full = () => {
    const { values, vectors } = spectrum(m);
    return {
      values: values.slice(n - k).reverse(),
      vectors: vectors.slice(n - k).reverse(),
    };
  };
  if (n <= 160) return full();
  const times = (v: ArrayLike<number>) => m.map((row) => dot(row, v)),
    normal = normals(random(n + k)),
    basis: number[][] = [],
    image: number[][] = [];
  const add = (from: Matrix) => {
    const fresh: Matrix = [];
    for (const raw of from) {
      const size = Math.hypot(...raw);
      if (!(size > 0)) continue;
      const w = raw.map((x) => x / size);
      for (let twice = 0; twice < 2; twice++)
        for (const b of basis) {
          const s = dot(w, b);
          for (let i = 0; i < n; i++) w[i] -= s * b[i];
        }
      const left = Math.hypot(...w);
      if (left < 1e-9) continue;
      const unit = w.map((x) => x / left);
      basis.push(unit);
      const moved = times(unit);
      image.push(moved);
      fresh.push(moved);
    }
    return fresh;
  };
  let block = add([
    ...start,
    ...range(k + 4).map(() => range(n).map(() => normal())),
  ]);
  for (let size = 60; size < n / 2; size *= 1.6) {
    while (block.length && basis.length < size) block = add(block);
    const { values, vectors } = spectrum(
      basis.map((a, i) =>
        basis.map((b, j) => (dot(a, image[j]) + dot(b, image[i])) / 2),
      ),
    );
    const pick = range(k).map((j) => values.length - 1 - j),
      mix = (parts: Matrix, w: number[]) => {
        const s = Array(n).fill(0) as number[];
        parts.forEach((p, a) => {
          for (let i = 0; i < n; i++) s[i] += w[a] * p[i];
        });
        return s;
      };
    const found = pick.map((q) => mix(basis, vectors[q])),
      error = Math.max(
        ...pick.map((q, j) =>
          Math.hypot(
            ...mix(image, vectors[q]).map(
              (x, i) => x - values[q] * found[j][i],
            ),
          ),
        ),
      );
    if (error < 1e-8)
      return { values: pick.map((q) => values[q]), vectors: found };
  }
  return full();
}
/** Normalized Gaussian similarity of one view; σ is `scale` times the median distance. */
export function similarityOf(rows: Matrix, scale: number) {
  const n = rows.length,
    d = rows.map((a) => rows.map((b) => dist(a, b))),
    all = d.flatMap((row, i) => row.slice(0, i)).sort((a, b) => a - b),
    middle =
      all.length % 2
        ? all[(all.length - 1) / 2]
        : (all[all.length / 2 - 1] + all[all.length / 2]) / 2,
    // More than half of the pairs coincide: fall back to the mean, then to one.
    sigma =
      scale * (middle || all.reduce((a, b) => a + b, 0) / all.length || 1),
    w = d.map((row) =>
      row.map((x) => Math.exp(-(x * x) / (2 * sigma * sigma))),
    ),
    root = w.map((row) => Math.sqrt(row.reduce((a, b) => a + b, 0)));
  return {
    sigma,
    affinity: w,
    normalized: range(n).map((i) =>
      range(n).map((j) => w[i][j] / root[i] / root[j]),
    ),
  };
}
/** L + λ·UUᵀ, with U given as a list of columns. */
export const regularized = (l: Matrix, u: Matrix, lambda: number) =>
  l.map((row, i) => {
    const next = [...row];
    for (const c of u) {
      const f = lambda * c[i];
      for (let j = 0; j < next.length; j++) next[j] += f * c[j];
    }
    return next;
  });
/** tr(UUᵀWWᵀ), between 0 and K: how much two subspaces have in common. */
export const shared = (u: Matrix, w: Matrix) =>
  u.reduce((s, a) => s + w.reduce((t, b) => t + dot(a, b) ** 2, 0), 0);
export const quadratic = (l: Matrix, u: Matrix) =>
  u.reduce(
    (s, c) =>
      s +
      dot(
        c,
        l.map((row) => dot(row, c)),
      ),
    0,
  );
/** One row per point from lists of columns, scaled to unit length. */
export const embed = (...views: Matrix[]) =>
  range(views[0][0].length).map((i) => {
    const row = views.flatMap((u) => u.map((c) => c[i])),
      size = Math.hypot(...row) || 1;
    return row.map((x) => x / size);
  });
/** K-Means with ten k-means++ starts; the smallest squared error wins. */
export function kmeans(rows: Matrix, k: number, seed: number) {
  let best = { labels: rows.map(() => 0), error: Infinity };
  for (let run = 0; run < 10; run++) {
    let centers = plusPlus(rows, k, seed + run).map((i) => rows[i]),
      labels: number[] = [];
    for (let round = 0; round < 100; round++) {
      const next = rows.map((row) => nearest(row, centers));
      if (next.every((l, i) => l === labels[i])) break;
      labels = next;
      centers = means(rows, labels, centers);
    }
    const error = sse(rows, labels, centers);
    if (error < best.error - 1e-12) best = { labels, error };
  }
  return best;
}
export const coregularized: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    k = wholeK(o, n),
    say = narrator(r);
  if (d < 2)
    throw new Error("두 시점으로 나누려면 특성이 2개 이상 필요합니다.");
  if (!(o.lambda >= 0))
    throw new Error("시점을 맞추는 세기 λ는 0 이상이어야 합니다.");
  if (!(o.bandwidth > 0)) throw new Error("커널 폭 배율은 0보다 커야 합니다.");
  const half = Math.ceil(d / 2),
    views = [
      rows.map((row) => row.slice(0, half)),
      rows.map((row) => row.slice(half)),
    ];
  say(
    "initialize",
    "views",
    `앞 특성 ${half}개를 시점 1, 뒤 특성 ${d - half}개를 시점 2로 삼습니다.`,
    {},
    { facts: { "시점 1의 특성": half, "시점 2의 특성": d - half } },
  );
  const graphs = views.map((v) => similarityOf(v, o.bandwidth));
  const lines = (w: Matrix) =>
    [
      ...new Map(
        range(n)
          .flatMap((a) =>
            range(n)
              .filter((b) => b !== a)
              .sort((p, q) => w[a][q] - w[a][p] || p - q)
              .slice(0, 3)
              .map((b) => ({
                a: Math.min(a, b),
                b: Math.max(a, b),
                weight: w[a][b],
              })),
          )
          .map((e) => [e.a * n + e.b, e]),
      ).values(),
    ].filter((e) => e.weight > 1e-3);
  const l = graphs.map((g) => g.normalized);
  let u = l.map((m) => topEigen(m, k).vectors),
    shown = rows.map(() => -2);
  const paint = (rowsNow: Matrix, seed = o.seed) => {
    const labels = kmeans(rowsNow, k, seed).labels;
    return matched(compactLabels(labels), shown);
  };
  const alone = u.map((m, v) => {
    say(
      "graph",
      `graph-${v + 1}`,
      `시점 ${v + 1}만 보고 가까운 점을 잇습니다. 다른 시점의 차이는 보이지 않습니다.`,
      { edges: lines(graphs[v].affinity), labels: shown },
    );
    const space = embed(m);
    const labels = paint(space);
    say(
      "eigen",
      `alone-${v + 1}`,
      `시점 ${v + 1}만으로 얻은 좌표를 군집 ${new Set(labels).size}개로 나눕니다. 아직 다른 시점은 모릅니다.`,
      { labels, edges: [] },
      { embedding: space, embeddingTitle: `시점 ${v + 1}만의 좌표` },
    );
    shown = labels;
    return labels;
  });
  const objective = () =>
      quadratic(l[0], u[0]) +
      quadratic(l[1], u[1]) +
      o.lambda * shared(u[0], u[1]),
    begin = shared(u[0], u[1]);
  let value = objective(),
    rounds = 0,
    settled = false;
  const facts = () => ({
    "두 시점의 일치도": shared(u[0], u[1]) / k,
    목적함수: value,
    회차: rounds,
  });
  say(
    "embedding",
    "joined",
    `두 좌표를 비교합니다. 일치도 ${(begin / k).toFixed(2)}, 1이면 같은 공간입니다.`,
    {},
    { facts: facts() },
  );
  for (let round = 1; round <= o.iterations; round++) {
    rounds = round;
    for (const v of [1, 0]) {
      u = u.with(
        v,
        topEigen(regularized(l[v], u[1 - v], o.lambda), k, [
          ...u[v],
          ...u[1 - v],
        ]).vectors,
      );
      const space = embed(u[v]);
      shown = paint(space);
      say(
        "refine",
        `view-${v + 1}`,
        `시점 ${v + 1}의 좌표를 시점 ${2 - v}에 맞추어 다시 구합니다. 일치도 ${(shared(u[0], u[1]) / k).toFixed(2)}`,
        { labels: shown },
        {
          embedding: space,
          embeddingTitle: `시점 ${v + 1}의 좌표, ${round}회차`,
          facts: facts(),
        },
      );
    }
    const next = objective();
    say(
      "test",
      "objective",
      `한 회차를 마칩니다. 목적함수 ${value.toFixed(4)} → ${next.toFixed(4)}`,
      {
        metric: [...(r.state.metric.length ? r.state.metric : [value]), next],
        metricName: "목적함수",
      },
    );
    settled = next - value < 1e-5 * Math.max(1, Math.abs(value));
    value = next;
    if (settled) break;
  }
  const space = embed(u[0], u[1]),
    labels = matched(compactLabels(kmeans(space, k, o.seed).labels), shown);
  const moved = range(n).filter((i) => labels[i] !== shown[i]);
  say(
    "embedding",
    "concatenate",
    "두 시점의 좌표를 옆으로 이어 붙이고 길이를 1로 맞춥니다.",
    { focus: [] },
    {
      embedding: space.map((row) => [row[0], row[1] ?? 0]),
      embeddingTitle: "이어 붙인 좌표의 처음 두 축",
    },
  );
  for (const ids of batches(moved, 8)) {
    shown = [...shown];
    for (const i of ids) shown[i] = labels[i];
    say(
      "assign",
      "assign",
      `이어 붙인 좌표에서 점 ${ids.length}개의 군집을 바꿉니다.`,
      { labels: shown, focus: ids },
    );
  }
  say(
    "finish",
    "done",
    `${settled ? "" : "반복 한도에 이르렀습니다. "}두 시점을 함께 써서 군집 ${new Set(labels).size}개로 나눴습니다.`,
    { labels, focus: [] },
    {
      facts: { ...facts() },
      table: {
        title: "한 시점만 쓴 결과와 비교",
        columns: ["좌표", "마지막 결과와의 NMI"],
        rows: alone.map((a, v) => [`시점 ${v + 1}만`, nmi(a, labels)]),
      },
    },
    { agreement: shared(u[0], u[1]) / k, objective: value, rounds },
  );
};
