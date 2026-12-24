/**
 * DEC — Xie, Girshick & Farhadi (2016), Unsupervised Deep Embedding for Clustering Analysis.
 * Objective: mean over rows of KL(P‖Q); Q is a Student-t kernel (one degree of freedom)
 * between latent rows and trainable centers, P the squared and frequency-normalised Q.
 * After pretraining the decoder is discarded, so nothing but KL moves the encoder.
 * Simplified: the denoising autoencoder is trained end to end (no greedy layer-wise stage),
 * tanh instead of ReLU, Adam instead of SGD with momentum, P is refreshed every epoch, and
 * all epochs are run instead of stopping when under 0.1 % of labels change.
 */
import type { Dataset } from "../../dataset";
import type { Recorder } from "../../trace";
import type { Params, Point } from "../../types";
import { sqDist } from "../kit";
import type { MoreEngine } from "../spec";
import {
  argmax,
  batches,
  changedShare,
  conclude,
  createAutoencoder,
  open,
  pretrain,
  recorded,
  seedClusters,
} from "./common";
import {
  adam,
  backward,
  forward,
  outputOf,
  parametersOf,
  rowsFrom,
  squaredError,
  tensorOf,
  type Matrix,
  type Tensor,
} from "./nn";

/** q_ij ∝ (1 + ‖z_i − μ_j‖²)⁻¹ */
export function softAssignment(z: Matrix, centers: Matrix): Matrix {
  return z.map((row) => {
    const kernel = centers.map((c) => 1 / (1 + sqDist(row, c))),
      total = kernel.reduce((a, b) => a + b, 0);
    return kernel.map((v) => v / total);
  });
}
/** p_ij ∝ q_ij² / Σ_i q_ij */
export function targetDistribution(q: Matrix): Matrix {
  const mass = q[0].map((_, j) => q.reduce((s, row) => s + row[j], 0));
  return q.map((row) => {
    const raw = row.map((v, j) => (v * v) / mass[j]),
      total = raw.reduce((a, b) => a + b, 0);
    return raw.map((v) => v / total);
  });
}
/** Mean KL(P‖Q) with P held constant. Adds dL/dμ to `centers.grad` and returns dL/dz. */
export function klLoss(z: Matrix, centers: Tensor, p: Matrix, weight = 1) {
  const width = z[0].length,
    mu = rowsFrom(centers, width),
    q = softAssignment(z, mu),
    n = z.length;
  let loss = 0;
  const dz = z.map((row, i) => {
    const d = new Array<number>(width).fill(0);
    mu.forEach((c, j) => {
      if (p[i][j] > 0) loss += (p[i][j] * Math.log(p[i][j] / q[i][j])) / n;
      const pull =
        (weight * 2 * (p[i][j] - q[i][j])) / (1 + sqDist(row, c)) / n;
      for (let a = 0; a < width; a++) {
        d[a] += pull * (row[a] - c[a]);
        centers.grad[j * width + a] -= pull * (row[a] - c[a]);
      }
    });
    return d;
  });
  return { loss, dz };
}
/**
 * The shared training loop. `preserve` is null for DEC (KL only) and the KL weight γ for IDEC,
 * where the decoder stays and reconstruction is minimised together with γ·KL.
 */
export function embeddedClustering(
  points: Point[],
  o: Params,
  recorder: Recorder,
  input: Dataset | undefined,
  preserve: number | null,
) {
  const session = open(points, o, recorder, input),
    { x, n, d, k, rng, say } = session,
    ae = createAutoencoder(d, o.hidden, o.latent, rng);
  pretrain(session, ae, o, 0.2);
  const seeded = seedClusters(session, outputOf(ae.encoder, x), k, o.seed),
    centers = tensorOf(seeded.centers),
    network = parametersOf(
      ae.encoder,
      ...(preserve === null ? [] : [ae.decoder]),
    ),
    optimizer = adam([...network, centers], o.learningRate),
    losses: number[] = [];
  let labels = seeded.labels;
  if (preserve === null)
    say(
      "extract",
      "discard",
      "복원하는 절반을 버리고, 줄이는 절반만 군집에 맞춰 다시 학습합니다.",
      { metric: [], metricName: "KL 차이" },
    );
  else
    say(
      "refine",
      "keep",
      `복원하는 절반을 남긴 채 군집 손실을 ${preserve}배로 더합니다.`,
      { metric: [], metricName: "복원 오차 + 군집 손실" },
    );
  for (let epoch = 1; epoch <= o.epochs; epoch++) {
    const p = targetDistribution(
      softAssignment(outputOf(ae.encoder, x), rowsFrom(centers, o.latent)),
    );
    for (const ids of batches(n, rng)) {
      const rows = ids.map((i) => x[i]),
        encoded = forward(ae.encoder, rows),
        z = encoded[encoded.length - 1],
        { dz } = klLoss(
          z,
          centers,
          ids.map((i) => p[i]),
          preserve ?? 1,
        );
      if (preserve !== null) {
        const decoded = forward(ae.decoder, z),
          back = backward(
            ae.decoder,
            decoded,
            squaredError(rows, decoded[decoded.length - 1]).grad,
          );
        back.forEach((row, i) => row.forEach((v, a) => (dz[i][a] += v)));
      }
      backward(ae.encoder, encoded, dz);
      optimizer.step();
    }
    if (!recorded(epoch, o.epochs)) continue;
    const z = outputOf(ae.encoder, x),
      mu = rowsFrom(centers, o.latent),
      q = softAssignment(z, mu),
      { loss: kl } = klLoss(z, tensorOf(mu), p),
      next = q.map(argmax),
      moved = changedShare(next, labels),
      rebuilt =
        preserve === null ? 0 : squaredError(x, outputOf(ae.decoder, z)).loss,
      sure = q.reduce((s, row) => s + Math.max(...row) / n, 0);
    labels = next;
    losses.push(preserve === null ? kl : rebuilt + preserve * kl);
    say(
      moved ? "assign" : "prototype",
      "train",
      moved
        ? `점과 중심을 함께 옮기니 점 ${Math.round(moved * n)}개의 소속이 바뀝니다.`
        : `확실한 소속을 더 확실하게 만듭니다. 평균 확신 ${sure.toFixed(2)}`,
      { labels, metric: [...losses] },
      {
        embedding: z,
        embeddingCenters: mu,
        facts: {
          "군집 학습": epoch,
          "KL 차이": kl,
          ...(preserve === null ? {} : { "복원 오차": rebuilt }),
          "평균 확신": sure,
        },
        bars: {
          title: "점마다 가장 큰 소속 확률",
          values: q.map((row) => Math.max(...row)),
          labels,
        },
      },
    );
  }
  conclude(session, labels, rowsFrom(centers, o.latent));
}
export const dec: MoreEngine = (points, o, r, input) =>
  embeddedClustering(points, o, r, input, null);
