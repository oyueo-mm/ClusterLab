/**
 * DeepCluster — Caron, Bojanowski, Joulin & Douze (2018), Deep Clustering for Unsupervised
 * Learning of Visual Features. Alternates (1) K-Means on whitened, length-normalised features and
 * (2) training network + fresh linear classifier with cross-entropy on those cluster numbers as
 * pseudo-labels. Rows are sampled uniformly over pseudo-labels; an empty cluster takes over a
 * slightly moved copy of a non-empty center. No autoencoder and no reconstruction.
 * Simplified: a small dense network on table rows instead of a convolutional network on images;
 * random crops and flips become Gaussian jitter (0.1 standard deviations); Adam instead of SGD;
 * several passes per reassignment, because one pass over a hundred rows is only a few updates.
 */
import { symmetricEigen } from "../../linalg";
import { meanOf, normals, plusPlus, sqDist } from "../kit";
import type { MoreEngine } from "../spec";
import { BATCH, changedShare, conclude, nearest, open } from "./common";
import {
  adam,
  backward,
  createNet,
  forward,
  outputOf,
  parametersOf,
  type Matrix,
} from "./nn";
import { softmax } from "./vade";

export const JITTER = 0.1;
/** PCA whitening, then unit length: the feature preprocessing of the paper. */
export function whitenNormalize(features: Matrix): Matrix {
  const n = features.length,
    width = features[0].length,
    mean = features[0].map((_, j) =>
      features.reduce((s, r) => s + r[j] / n, 0),
    ),
    centered = features.map((r) => r.map((v, j) => v - mean[j])),
    covariance = mean.map((_, a) =>
      mean.map((_, b) => centered.reduce((s, r) => s + (r[a] * r[b]) / n, 0)),
    ),
    { values, vectors } = symmetricEigen(covariance),
    top = Math.max(...values),
    axes = Array.from({ length: width }, (_, j) => j)
      .filter((j) => values[j] > top * 1e-8 && values[j] > 1e-300)
      .sort((a, b) => values[b] - values[a]);
  return centered.map((r) => {
    const v = axes.map(
        (j) =>
          r.reduce((s, value, a) => s + value * vectors[a][j], 0) /
          Math.sqrt(values[j]),
      ),
      length = Math.hypot(...v);
    return v.length ? v.map((a) => (length > 0 ? a / length : 0)) : [0];
  });
}
/** K-Means that refills an empty cluster next to a random non-empty one. */
export function kmeansRefilled(
  f: Matrix,
  k: number,
  rng: () => number,
  iterations = 20,
) {
  let centers = plusPlus(f, k, Math.floor(rng() * 2 ** 31)).map((i) => [
      ...f[i],
    ]),
    labels: number[] = [];
  const noise = normals(rng);
  for (let t = 0; t < iterations; t++) {
    labels = f.map((row) => nearest(row, centers));
    const members = centers.map((_, j) =>
        labels.flatMap((l, i) => (l === j ? [i] : [])),
      ),
      full = members.flatMap((m, j) => (m.length ? [j] : []));
    const next = members.map((m) =>
      m.length
        ? meanOf(f, m)
        : meanOf(f, members[full[Math.floor(rng() * full.length)]]).map(
            (v) => v + 1e-3 * noise(),
          ),
    );
    const shift = Math.max(...next.map((c, j) => sqDist(c, centers[j])));
    centers = next;
    if (shift < 1e-12) break;
  }
  labels = f.map((row) => nearest(row, centers));
  return { centers, labels };
}
/** Normalised mutual information with the geometric mean, as reported in the paper. */
export function mutualInformation(a: number[], b: number[]) {
  const n = a.length,
    count = (keys: (string | number)[]) => {
      const m = new Map<string | number, number>();
      keys.forEach((key) => m.set(key, (m.get(key) ?? 0) + 1));
      return [...m.values()].reduce((s, c) => s - (c / n) * Math.log(c / n), 0);
    },
    ha = count(a),
    hb = count(b),
    joint = count(a.map((v, i) => `${v},${b[i]}`));
  if (ha < 1e-12 || hb < 1e-12) return ha < 1e-12 && hb < 1e-12 ? 1 : 0;
  return Math.max(0, (ha + hb - joint) / Math.sqrt(ha * hb));
}
/** Renames the new clusters after the old ones they overlap most, so colours are comparable. */
export function matchLabels(next: number[], old: number[], k: number) {
  const pairs: [number, number, number][] = [];
  for (let a = 0; a < k; a++)
    for (let b = 0; b < k; b++)
      pairs.push([
        next.reduce((s, l, i) => s + Number(l === a && old[i] === b), 0),
        a,
        b,
      ]);
  pairs.sort((p, q) => q[0] - p[0] || p[1] - q[1] || p[2] - q[2]);
  const name = new Map<number, number>(),
    used = new Set<number>();
  for (const [, a, b] of pairs)
    if (!name.has(a) && !used.has(b)) {
      name.set(a, b);
      used.add(b);
    }
  return name;
}
/** Mean cross-entropy of softmax(logits) against class numbers. */
export function crossEntropy(logits: Matrix, classes: number[]) {
  const n = logits.length;
  let loss = 0;
  const grad = logits.map((row, i) => {
    const p = softmax(row);
    loss -= Math.log(Math.max(1e-300, p[classes[i]])) / n;
    return p.map((v, j) => (v - Number(j === classes[i])) / n);
  });
  return { loss, grad };
}
/** Same number of draws from every pseudo-label, whatever its size. */
export function balancedSample(
  labels: number[],
  rng: () => number,
  size = labels.length,
): number[] {
  const groups = [...new Set(labels)]
    .sort((a, b) => a - b)
    .map((l) => labels.flatMap((v, i) => (v === l ? [i] : [])));
  const drawn = Array.from({ length: size }, (_, t) => {
    const group = groups[t % groups.length];
    return group[Math.floor(rng() * group.length)];
  });
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [drawn[i], drawn[j]] = [drawn[j], drawn[i]];
  }
  return drawn;
}
export const deepcluster: MoreEngine = (points, o, recorder, input) => {
  const session = open(points, o, recorder, input),
    { x, n, d, k, rng, say } = session,
    noise = normals(rng),
    network = createNet([d, o.hidden, o.latent], rng),
    body = adam(parametersOf(network), o.learningRate);
  if (!Number.isSafeInteger(o.iterations) || o.iterations < 1)
    throw new Error("군집마다 학습할 횟수는 1 이상의 정수여야 합니다.");
  const width = Math.max(1, Math.min(o.latent, d));
  let features = whitenNormalize(outputOf(network, x));
  say(
    "initialize",
    "network",
    "아직 아무것도 배우지 않은 신경망으로 각 행의 특징을 뽑습니다.",
    { labels: x.map(() => -2) },
    {
      embedding: features,
      embeddingTitle: "신경망이 뽑은 특징",
      facts: { "특징 수": width },
    },
  );
  let labels: number[] = [],
    centers: Matrix = [];
  const stability: number[] = [];
  for (let round = 1; round <= o.epochs; round++) {
    const fresh = kmeansRefilled(features, k, rng);
    if (!labels.length) ({ labels, centers } = fresh);
    else {
      const count = fresh.centers.length,
        name = matchLabels(fresh.labels, labels, Math.max(count, k)),
        next = fresh.labels.map((l) => name.get(l)!),
        moved = changedShare(next, labels);
      stability.push(mutualInformation(next, labels));
      centers = Array.from({ length: Math.max(count, k) }, (_, j) => {
        const from = [...name].find(([, b]) => b === j)![0];
        return fresh.centers[from] ?? fresh.centers[0];
      });
      labels = next;
      say(
        "assign",
        "cluster",
        moved
          ? `새 특징으로 다시 묶으니 점 ${Math.round(moved * n)}개의 소속이 바뀝니다.`
          : "새 특징으로 다시 묶어도 소속이 그대로입니다.",
        {
          labels,
          metric: [...stability],
          metricName: "직전 군집과 일치하는 정도",
        },
        {
          embeddingCenters: centers,
          facts: { "군집 갱신": round, "직전과 일치": stability.at(-1)! },
        },
      );
    }
    if (round === 1)
      say(
        "assign",
        "cluster",
        `비슷한 특징끼리 ${centers.length}개로 묶어 임시 정답으로 삼습니다.`,
        { labels },
        { embeddingCenters: centers, facts: { "군집 갱신": round } },
      );
    if (round === o.epochs) break;
    // The classifier is new every round: cluster numbers mean nothing across rounds.
    const head = createNet([o.latent, centers.length], rng, "linear"),
      top = adam(parametersOf(head), o.learningRate);
    head[0].weight.value.forEach(
      (_, i) => (head[0].weight.value[i] = 0.01 * noise()),
    );
    let loss = 0,
      seen = 0;
    for (let pass = 0; pass < o.iterations; pass++) {
      const order = balancedSample(labels, rng);
      for (let at = 0; at < n; at += BATCH) {
        const ids = order.slice(at, at + BATCH),
          encoded = forward(
            network,
            ids.map((i) => x[i].map((v) => v + JITTER * noise())),
          ),
          scored = forward(head, encoded[encoded.length - 1]),
          result = crossEntropy(
            scored[scored.length - 1],
            ids.map((i) => labels[i]),
          );
        backward(network, encoded, backward(head, scored, result.grad));
        body.step();
        top.step();
        if (pass === o.iterations - 1) {
          loss += result.loss * ids.length;
          seen += ids.length;
        }
      }
    }
    features = whitenNormalize(outputOf(network, x));
    say(
      "prototype",
      "classify",
      `임시 정답을 맞히도록 신경망을 고칩니다. 오차 ${(loss / seen).toFixed(3)}`,
      {},
      {
        embedding: features,
        embeddingCenters: undefined,
        facts: { "군집 갱신": round, "분류 오차": loss / seen },
      },
    );
  }
  conclude(session, labels, centers);
};
