/**
 * N2D — McConville, Santos-Rodríguez, Piechocki & Craddock (2021), N2D: (Not Too) Deep
 * Clustering via Clustering the Local Manifold of an Autoencoded Embedding.
 * Autoencoder → manifold learning on its latent rows → Gaussian mixture on the manifold.
 * The paper uses UMAP. This file contains its own small neighbour embedding with UMAP's fuzzy
 * neighbour graph and low-dimensional curve (min_dist = 0, spread = 1). Instead of random negative
 * samples it minimises their expected value over all pairs (Damrich & Hamprecht 2021), with Adam
 * and a PCA start instead of SGD and a spectral start. Exact neighbours, always two output axes.
 */
import { symmetricEigen } from "../../linalg";
import { dist } from "../kit";
import type { MoreEngine } from "../spec";
import {
  argmax,
  conclude,
  createAutoencoder,
  latentKMeans,
  open,
  pretrain,
  recorded,
} from "./common";
import {
  adam,
  outputOf,
  rowsFrom,
  tensorOf,
  type Matrix,
  type Tensor,
} from "./nn";
import { softmax } from "./vade";

/** Least-squares fit of 1/(1 + a·r^{2b}) to e^{−r} on [0, 3], as umap-learn does for min_dist 0. */
export const CURVE = { a: 1.9328084, b: 0.79049497 };
const NEGATIVES = 5,
  SOFTENING = 1e-3;

/** UMAP's fuzzy neighbour graph: dense symmetric weights in [0, 1]. */
export function fuzzyGraph(z: Matrix, neighbors: number): Matrix {
  const n = z.length,
    count = Math.min(neighbors, n - 1),
    directed = z.map((row, i) => {
      const near = z
        .map((other, j) => ({ j, d: dist(row, other) }))
        .filter(({ j }) => j !== i)
        .sort((a, b) => a.d - b.d || a.j - b.j)
        .slice(0, count);
      const rho = near.find(({ d }) => d > 0)?.d ?? 0,
        goal = Math.log2(count + 1),
        total = (sigma: number) =>
          near.reduce(
            (s, { d }) => s + Math.exp(-Math.max(0, d - rho) / sigma),
            0,
          );
      let low = 0,
        high = Infinity,
        sigma = 1;
      for (let t = 0; t < 64; t++) {
        const s = total(sigma);
        if (Math.abs(s - goal) < 1e-6) break;
        if (s > goal) high = sigma;
        else low = sigma;
        sigma = high === Infinity ? sigma * 2 : (low + high) / 2;
      }
      // Fewer distinct distances than neighbours can make the goal unreachable; keep σ finite.
      const mean = near.reduce((s, { d }) => s + d / near.length, 0);
      sigma = Math.min(Math.max(sigma, 1e-3 * mean, 1e-12), 1e6);
      const out = new Array<number>(n).fill(0);
      for (const { j, d } of near)
        out[j] = Math.exp(-Math.max(0, d - rho) / sigma);
      return out;
    });
  return directed.map((row, i) =>
    row.map((a, j) => a + directed[j][i] - a * directed[j][i]),
  );
}
/**
 * −Σ_{i<j} p log w + r log(1−w), w = 1/(1 + a·D^b), D = squared distance + softening, and
 * r = m(deg_i + deg_j)/2n the expected share of negative samples. Adds dL/dy to `y.grad`.
 * The logarithms are skipped when only the gradient is needed (`measure` false).
 */
export function neighborLoss(y: Tensor, graph: Matrix, measure = true) {
  const n = graph.length,
    { a, b } = CURVE,
    degree = graph.map((row) => row.reduce((s, v) => s + v, 0)),
    v = y.value;
  let loss = 0;
  for (let i = 0; i < n; i++) {
    const strengths = graph[i];
    for (let j = i + 1; j < n; j++) {
      const dx = v[2 * i] - v[2 * j],
        dy = v[2 * i + 1] - v[2 * j + 1],
        D = dx * dx + dy * dy + SOFTENING,
        curve = a * D ** b,
        p = strengths[j],
        r = (NEGATIVES * (degree[i] + degree[j])) / (2 * n);
      if (measure)
        loss +=
          p * Math.log1p(curve) - r * (Math.log(curve) - Math.log1p(curve));
      // d/dD of both logarithms share b / (D (1 + curve)).
      const slope = (b / (D * (1 + curve))) * (p * curve - r);
      y.grad[2 * i] += 2 * slope * dx;
      y.grad[2 * j] -= 2 * slope * dx;
      y.grad[2 * i + 1] += 2 * slope * dy;
      y.grad[2 * j + 1] -= 2 * slope * dy;
    }
  }
  return loss;
}
/** First two principal axes, scaled to at most 10; one shared seed-free start. */
function principalStart(z: Matrix): Matrix {
  const n = z.length,
    mean = z[0].map((_, j) => z.reduce((s, r) => s + r[j] / n, 0)),
    centered = z.map((r) => r.map((v, j) => v - mean[j])),
    { values, vectors } = symmetricEigen(
      mean.map((_, a) =>
        mean.map((_, b) => centered.reduce((s, r) => s + (r[a] * r[b]) / n, 0)),
      ),
    ),
    order = values.map((_, j) => j).sort((a, b) => values[b] - values[a]),
    y = centered.map((r) =>
      [0, 1].map((axis) =>
        axis < order.length
          ? r.reduce((s, v, a) => s + v * vectors[a][order[axis]], 0)
          : 0,
      ),
    ),
    size = Math.max(...y.flat().map(Math.abs));
  return y.map((row) => row.map((v) => (size > 0 ? (10 * v) / size : 0)));
}
export interface Gaussian {
  weight: number;
  mean: number[];
  /** xx, xy, yy */
  cov: [number, number, number];
}
export function logGaussian(row: number[], g: Gaussian) {
  const [xx, xy, yy] = g.cov,
    det = xx * yy - xy * xy,
    dx = row[0] - g.mean[0],
    dy = row[1] - g.mean[1];
  return (
    Math.log(g.weight) -
    Math.log(2 * Math.PI) -
    0.5 * Math.log(det) -
    (yy * dx * dx - 2 * xy * dx * dy + xx * dy * dy) / (2 * det)
  );
}
/** EM with full covariances in the plane, started from K-Means. */
export function planarMixture(
  y: Matrix,
  k: number,
  seed: number,
  iterations = 100,
  floor = 1e-6,
) {
  const n = y.length,
    start = latentKMeans(y, k, seed).at(-1)!;
  let gamma = start.labels.map((l) =>
    start.centers.map((_, c) => Number(c === l)),
  );
  const history: {
    labels: number[];
    parts: Gaussian[];
    likelihood: number;
  }[] = [];
  for (let t = 0; t < iterations; t++) {
    const parts = start.centers.map((_, c): Gaussian => {
        const mass = gamma.reduce((s, g) => s + g[c], 0) + 1e-12,
          mean = [0, 1].map(
            (j) => y.reduce((s, r, i) => s + gamma[i][c] * r[j], 0) / mass,
          ),
          moment = (a: number, b: number) =>
            y.reduce(
              (s, r, i) =>
                s + gamma[i][c] * (r[a] - mean[a]) * (r[b] - mean[b]),
              0,
            ) / mass;
        return {
          weight: mass / n,
          mean,
          cov: [moment(0, 0) + floor, moment(0, 1), moment(1, 1) + floor],
        };
      }),
      joint = y.map((row) => parts.map((g) => logGaussian(row, g)));
    gamma = joint.map(softmax);
    const likelihood =
        joint.reduce((s, row) => {
          const top = Math.max(...row);
          return (
            s + top + Math.log(row.reduce((q, v) => q + Math.exp(v - top), 0))
          );
        }, 0) / n,
      last = history.at(-1);
    history.push({ labels: gamma.map(argmax), parts, likelihood });
    if (last && Math.abs(likelihood - last.likelihood) < 1e-6) break;
  }
  return history;
}
export const n2d: MoreEngine = (points, o, recorder, input) => {
  if (!Number.isSafeInteger(o.neighbors) || o.neighbors < 1)
    throw new Error("이웃 수는 1 이상의 정수여야 합니다.");
  const session = open(points, o, recorder, input),
    { x, n, d, k, rng, say } = session,
    ae = createAutoencoder(d, o.hidden, o.latent, rng);
  pretrain(session, ae, o);
  const z = outputOf(ae.encoder, x),
    graph = fuzzyGraph(z, o.neighbors),
    links = graph.reduce(
      (s, row, i) => s + row.filter((v, j) => j > i && v > 0).length,
      0,
    ),
    y = tensorOf(principalStart(z)),
    rate = 0.4,
    optimizer = adam([y], rate),
    losses: number[] = [];
  say(
    "neighbors",
    "graph",
    `점마다 가까운 이웃 ${Math.min(o.neighbors, n - 1)}개를 찾아 연결합니다.`,
    { metric: [], metricName: "이웃 손실" },
    {
      embedding: rowsFrom(y, 2),
      embeddingTitle: "이웃을 보존한 평면",
      facts: { "이웃 연결": links },
    },
  );
  for (let epoch = 1; epoch <= o.epochs; epoch++) {
    const shown = recorded(epoch, o.epochs, 20),
      loss = neighborLoss(y, graph, shown);
    optimizer.step();
    if (!shown) continue;
    losses.push(loss);
    say(
      "embedding",
      "manifold",
      "이웃은 당기고 나머지는 밀어 평면에 다시 놓습니다.",
      { metric: [...losses] },
      {
        embedding: rowsFrom(y, 2),
        facts: { "배치 횟수": epoch, "이웃 손실": loss },
      },
    );
  }
  const plane = rowsFrom(y, 2),
    history = planarMixture(plane, k, o.seed);
  history.forEach(({ labels, parts, likelihood }, t) => {
    if (t && !recorded(t, history.length - 1, 12)) return;
    say(
      t ? "maximization" : "expectation",
      "mixture",
      t
        ? "소속 확률에 맞춰 정규분포의 위치와 모양을 고칩니다."
        : `평면 위에 정규분포 ${parts.length}개를 맞춥니다.`,
      {
        labels,
        metric: history.slice(0, t + 1).map((h) => h.likelihood),
        metricName: "점마다 평균 로그가능도",
      },
      {
        embeddingCenters: parts.map((g) => g.mean),
        facts: { "맞춘 횟수": t + 1, "평균 로그가능도": likelihood },
      },
    );
  });
  const last = history.at(-1)!;
  conclude(
    session,
    last.labels,
    last.parts.map((g) => g.mean),
  );
};
