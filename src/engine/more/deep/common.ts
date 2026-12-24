import type { Dataset } from "../../dataset";
import { random } from "../../math";
import type { Recorder } from "../../trace";
import type { Params, Point } from "../../types";
import {
  meanOf,
  narrator,
  plusPlus,
  rowsOf,
  shuffle,
  sqDist,
  UNSEEN,
  wholeK,
} from "../kit";
import {
  adam,
  backward,
  createNet,
  forward,
  outputOf,
  parametersOf,
  squaredError,
  type Matrix,
  type Net,
} from "./nn";

export const BATCH = 32;
export interface Autoencoder {
  encoder: Net;
  decoder: Net;
}
/** d → hidden → hidden/2 → latent and its mirror image. */
export function createAutoencoder(
  d: number,
  hidden: number,
  latent: number,
  rng: () => number,
): Autoencoder {
  const inner = Math.max(latent, Math.ceil(hidden / 2));
  return {
    encoder: createNet([d, hidden, inner, latent], rng),
    decoder: createNet([latent, inner, hidden, d], rng),
  };
}
/** Zero mean and unit variance per column, so no column dominates the reconstruction. */
export function standardize(rows: Matrix): Matrix {
  const n = rows.length,
    mean = rows[0].map((_, j) => rows.reduce((s, r) => s + r[j] / n, 0)),
    scale = mean.map((m, j) =>
      Math.sqrt(rows.reduce((s, r) => s + (r[j] - m) ** 2 / n, 0)),
    );
  if (scale.some((s) => !Number.isFinite(s)))
    throw new Error("값이 너무 커서 표준화할 수 없습니다.");
  return rows.map((r) =>
    r.map((v, j) => (scale[j] > 1e-12 ? (v - mean[j]) / scale[j] : 0)),
  );
}
export function* batches(n: number, rng: () => number, size = BATCH) {
  const order = shuffle(
    Array.from({ length: n }, (_, i) => i),
    rng,
  );
  for (let at = 0; at < n; at += size) yield order.slice(at, at + size);
}
/** The first few of a long loop, then evenly spaced ones, always including the last. */
export const recorded = (step: number, total: number, limit = 40) =>
  step <= 4 ||
  step === total ||
  Math.floor((step * limit) / total) !==
    Math.floor(((step - 1) * limit) / total);
export const argmax = (row: number[]) =>
  row.reduce((best, v, i) => (v > row[best] ? i : best), 0);
export function nearest(row: number[], centers: Matrix) {
  let best = 0,
    least = Infinity;
  centers.forEach((c, j) => {
    const d = sqDist(row, c);
    if (d < least) {
      least = d;
      best = j;
    }
  });
  return best;
}
export const changedShare = (a: number[], b: number[]) =>
  a.reduce((s, v, i) => s + Number(v !== b[i]), 0) / a.length;

/** Everything the engines share before their own objective begins. */
export function open(
  points: Point[],
  o: Params,
  recorder: Recorder,
  input?: Dataset,
) {
  const rows = rowsOf(points, input);
  if (rows.length < 2) throw new Error("데이터는 2개 이상을 사용하세요.");
  for (const [value, name] of [
    [o.hidden, "은닉층 크기"],
    [o.latent, "잠재 차원"],
    [o.epochs, "학습 횟수"],
  ] as const)
    if (!Number.isSafeInteger(value) || value < 1)
      throw new Error(`${name}는 1 이상의 정수여야 합니다.`);
  if (!Number.isSafeInteger(o.pretrainEpochs) || o.pretrainEpochs < 0)
    throw new Error("사전 학습 횟수는 0 이상의 정수여야 합니다.");
  if (!(o.learningRate > 0)) throw new Error("학습률은 0보다 커야 합니다.");
  return {
    rows,
    x: standardize(rows),
    n: rows.length,
    d: rows[0].length,
    k: wholeK(o, rows.length),
    rng: random(o.seed),
    say: narrator(recorder),
  };
}
export type Session = ReturnType<typeof open>;

/** Trains the autoencoder on reconstruction alone. `corruption` is the share of masked inputs. */
export function pretrain(
  { x, n, d, rng, say }: Session,
  ae: Autoencoder,
  o: Params,
  corruption = 0,
) {
  const tensors = parametersOf(ae.encoder, ae.decoder),
    optimizer = adam(tensors, o.learningRate),
    error = () =>
      squaredError(x, outputOf(ae.decoder, outputOf(ae.encoder, x))).loss;
  const losses = [error()];
  say(
    "initialize",
    "network",
    `${d}개 특성을 ${o.latent}개 수로 줄였다가 되살리는 신경망을 만듭니다.`,
    {
      labels: x.map(() => UNSEEN),
      metric: [...losses],
      metricName: "복원 오차",
    },
    {
      embedding: outputOf(ae.encoder, x),
      embeddingTitle: "잠재 공간",
      facts: { "복원 오차": losses[0] },
    },
  );
  for (let epoch = 1; epoch <= o.pretrainEpochs; epoch++) {
    for (const ids of batches(n, rng)) {
      const target = ids.map((i) => x[i]),
        seen = corruption
          ? target.map((row) => row.map((v) => (rng() < corruption ? 0 : v)))
          : target,
        encoded = forward(ae.encoder, seen),
        decoded = forward(ae.decoder, encoded[encoded.length - 1]);
      backward(
        ae.encoder,
        encoded,
        backward(
          ae.decoder,
          decoded,
          squaredError(target, decoded[decoded.length - 1]).grad,
        ),
      );
      optimizer.step();
    }
    if (!recorded(epoch, o.pretrainEpochs, 12)) continue;
    losses.push(error());
    say(
      "prototype",
      "pretrain",
      `원본을 더 잘 되살리도록 신경망을 고칩니다. 복원 오차 ${losses.at(-1)!.toFixed(3)}`,
      { metric: [...losses] },
      {
        embedding: outputOf(ae.encoder, x),
        facts: { "사전 학습": epoch, "복원 오차": losses.at(-1)! },
      },
    );
  }
}
export interface Partition {
  centers: Matrix;
  labels: number[];
  inertia: number;
}
/** Lloyd's K-Means from k-means++ seeds; returns every iteration of the best restart. */
export function latentKMeans(
  z: Matrix,
  k: number,
  seed: number,
  restarts = 20,
  iterations = 50,
): Partition[] {
  let best: Partition[] = [];
  for (let run = 0; run < restarts; run++) {
    let centers = plusPlus(z, k, seed + run * 7919).map((i) => [...z[i]]),
      previous: number[] | undefined;
    const history: Partition[] = [];
    for (let t = 0; t < iterations; t++) {
      const labels = z.map((row) => nearest(row, centers));
      if (previous && changedShare(labels, previous) === 0) break;
      previous = labels;
      centers = centers.map((c, j) => {
        const members = labels.flatMap((l, i) => (l === j ? [i] : []));
        return members.length ? meanOf(z, members) : c;
      });
      history.push({
        centers,
        labels,
        inertia: z.reduce(
          (s, row, i) => s + sqDist(row, centers[labels[i]]),
          0,
        ),
      });
    }
    if (!best.length || history.at(-1)!.inertia < best.at(-1)!.inertia)
      best = history;
  }
  return best;
}
/** Runs K-Means on the latent rows and shows how the first partition forms. */
export function seedClusters(
  { say }: Session,
  z: Matrix,
  k: number,
  seed: number,
  note = "잠재 공간에서 K-평균으로 첫 중심을 정합니다.",
): Partition {
  const history = latentKMeans(z, k, seed);
  history.forEach(({ labels, centers, inertia }, t) =>
    say(
      t ? "move" : "assign",
      "seed",
      t ? "소속이 바뀐 점에 맞춰 중심을 옮깁니다." : note,
      { labels },
      {
        embedding: z,
        embeddingCenters: centers,
        facts: { "첫 중심": centers.length, "거리 제곱합": inertia },
      },
    ),
  );
  return history.at(-1)!;
}

/** Drops empty clusters from the numbering without reordering the rest, so colours stay put. */
export function closeGaps(labels: number[], centers: Matrix) {
  const kept = centers.flatMap((_, j) => (labels.includes(j) ? [j] : []));
  return {
    labels: labels.map((l) => kept.indexOf(l)),
    centers: kept.map((j) => centers[j]),
  };
}
/** The last state of every flat method. */
export function conclude(
  { say }: Session,
  labels: number[],
  centers: Matrix,
  description = (count: number) => `${count}개 군집을 얻었습니다.`,
) {
  const final = closeGaps(labels, centers),
    clusters = final.centers.length;
  say(
    "finish",
    "done",
    description(clusters),
    { labels: final.labels, focus: [] },
    { embeddingCenters: final.centers },
    { clusters },
  );
}
