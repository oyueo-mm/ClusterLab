/**
 * DCN — Yang, Fu, Sidiropoulos & Hong (2017), Towards K-means-friendly Spaces: Simultaneous Deep
 * Learning and Clustering. Objective: Σ ‖x − g(f(x))‖² + λ/2 ‖f(x) − M s‖², s one-hot.
 * Alternates per batch, as in the authors' code: (1) network step with assignments and centers held fixed,
 * (2) every row of the batch takes the nearest center, (3) each center moves toward its new rows
 * with its own rate 1/c_k, c_k = rows assigned to it so far. Counts start at 100 as in the
 * authors' code (boyangumn/DCN).
 * Simplified: small tanh network trained end to end instead of layer-wise pretraining with ReLU,
 * Adam instead of SGD.
 */
import { sqDist } from "../kit";
import { openFlat } from "./common";
import type { MoreEngine } from "../spec";
import {
  batches,
  changedShare,
  conclude,
  createAutoencoder,
  nearest,
  pretrain,
  recorded,
  seedClusters,
} from "../deep/common";
import {
  adam,
  backward,
  forward,
  outputOf,
  parametersOf,
  squaredError,
  type Matrix,
} from "../deep/nn";

export const FIRST_COUNT = 100;
/** λ/2 · mean ‖h − m_s‖² with fixed centers; returns dL/dh. */
export function hardLoss(
  h: Matrix,
  centers: Matrix,
  labels: number[],
  lambda: number,
) {
  const n = h.length;
  let loss = 0;
  const dh = h.map((row, i) => {
    const c = centers[labels[i]];
    loss += (lambda / (2 * n)) * sqDist(row, c);
    return row.map((v, j) => (lambda / n) * (v - c[j]));
  });
  return { loss, dh };
}
/** One pass of the count-based center update; changes `centers` and `counts` in place. */
export function moveCenters(
  h: Matrix,
  labels: number[],
  centers: Matrix,
  counts: number[],
) {
  h.forEach((row, i) => {
    const c = labels[i],
      rate = 1 / ++counts[c];
    centers[c] = centers[c].map((v, j) => (1 - rate) * v + rate * row[j]);
  });
}
export const dcn: MoreEngine = (points, o, recorder, input) => {
  if (!(o.lambda >= 0))
    throw new Error("군집 손실 비중은 0 이상이어야 합니다.");
  const session = openFlat(points, o, recorder, input),
    { x, n, d, k, rng, say } = session,
    ae = createAutoencoder(d, o.hidden, o.latent, rng);
  pretrain(session, ae, o);
  const seeded = seedClusters(session, outputOf(ae.encoder, x), k, o.seed),
    centers = seeded.centers.map((c) => [...c]),
    counts = centers.map(() => FIRST_COUNT),
    optimizer = adam(parametersOf(ae.encoder, ae.decoder), o.learningRate),
    losses: number[] = [];
  let labels = seeded.labels;
  for (let epoch = 1; epoch <= o.epochs; epoch++) {
    const show = recorded(epoch, o.epochs, 16),
      before = labels;
    labels = [...labels];
    const start = centers.map((c) => [...c]);
    for (const ids of batches(n, rng)) {
      const rows = ids.map((i) => x[i]),
        encoded = forward(ae.encoder, rows),
        h = encoded[encoded.length - 1],
        decoded = forward(ae.decoder, h),
        { dh } = hardLoss(
          h,
          centers,
          ids.map((i) => labels[i]),
          o.lambda,
        );
      backward(
        ae.decoder,
        decoded,
        squaredError(rows, decoded[decoded.length - 1], false).grad,
      ).forEach((row, i) => row.forEach((v, a) => (dh[i][a] += v)));
      backward(ae.encoder, encoded, dh);
      optimizer.step();
      const fresh = outputOf(ae.encoder, rows),
        own = fresh.map((row) => nearest(row, centers));
      ids.forEach((i, r) => (labels[i] = own[r]));
      moveCenters(fresh, own, centers, counts);
    }
    if (!show) continue;
    const h = outputOf(ae.encoder, x),
      moved = changedShare(labels, before),
      rebuilt = squaredError(x, outputOf(ae.decoder, h), false).loss,
      spread = h.reduce((s, row, i) => s + sqDist(row, centers[labels[i]]), 0),
      rates = {
        "복원 오차": rebuilt,
        "평균 거리 제곱": spread / n,
        "중심 이동률": 1 / Math.max(...counts),
      };
    losses.push(rebuilt + (o.lambda * spread) / (2 * n));
    say(
      "prototype",
      "network",
      "소속과 중심을 멈춰 두고, 점이 자기 중심에 가까워지도록 신경망을 고칩니다.",
      { metric: [...losses], metricName: "복원 오차 + K-평균 손실" },
      { embedding: h, embeddingCenters: start, facts: rates },
    );
    if (moved)
      say(
        "assign",
        "assign",
        `신경망을 멈추고 가장 가까운 중심을 다시 고릅니다. 점 ${Math.round(moved * n)}개가 옮겨 갑니다.`,
        { labels: [...labels] },
      );
    say(
      "move",
      "centers",
      `새로 온 점 쪽으로 중심을 조금 옮깁니다. 한 점이 끄는 비율은 1/${Math.max(...counts)}까지 줄었습니다.`,
      {},
      { embeddingCenters: centers.map((c) => [...c]) },
    );
  }
  const h = outputOf(ae.encoder, x);
  conclude(
    session,
    h.map((row) => nearest(row, centers)),
    centers,
  );
};
