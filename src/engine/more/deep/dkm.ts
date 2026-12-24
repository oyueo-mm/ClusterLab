/**
 * Deep K-Means — Moradi Fard, Thonet & Gaussier (2020), Deep k-Means: Jointly clustering
 * with k-Means and learning representations.
 * Objective per row: ‖x − x̂‖² + λ Σ_k ‖h − r_k‖² G_k, G = softmax(−α‖h − r‖²).
 * The softmax is differentiated too, so network and representatives share one gradient step.
 * With no pretraining this is DKM-a: representatives start uniformly in [−1, 1] and α follows
 * the paper's annealing, α₁ = 0.1, α_i = 2^{1/ln(i)²} α_{i−1} for 40 values. With pretraining it
 * is DKM-p: K-Means seeds and α = 1000 throughout.
 * Simplified: small tanh network; `epochs` is the number of passes per value of α.
 */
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

export const ANNEALING_STEPS = 40;
export function annealing(steps = ANNEALING_STEPS): number[] {
  const alphas = [0.1];
  for (let i = 2; i <= steps; i++)
    alphas.push(2 ** (1 / Math.log(i) ** 2) * alphas[i - 2]);
  return alphas;
}
export function softMinimum(distances: number[], alpha: number): number[] {
  const least = Math.min(...distances),
    raw = distances.map((d) => Math.exp(-alpha * (d - least))),
    total = raw.reduce((a, b) => a + b, 0);
  return raw.map((v) => v / total);
}
/** λ · mean of Σ_k f_k G_k. Adds dL/dr to `centers.grad` and returns dL/dh. */
export function softKMeansLoss(
  h: Matrix,
  centers: Tensor,
  alpha: number,
  lambda: number,
) {
  const width = h[0].length,
    r = rowsFrom(centers, width),
    n = h.length;
  let loss = 0;
  const dh = h.map((row) => {
    const f = r.map((c) => sqDist(row, c)),
      g = softMinimum(f, alpha),
      mean = f.reduce((s, v, j) => s + v * g[j], 0),
      d = new Array<number>(width).fill(0);
    loss += (lambda * mean) / n;
    r.forEach((c, j) => {
      // d(Σ f G)/df_j = G_j (1 − α (f_j − Σ f G))
      const slope = ((lambda * 2) / n) * g[j] * (1 - alpha * (f[j] - mean));
      for (let a = 0; a < width; a++) {
        d[a] += slope * (row[a] - c[a]);
        centers.grad[j * width + a] -= slope * (row[a] - c[a]);
      }
    });
    return d;
  });
  return { loss, dh };
}
export const dkm: MoreEngine = (points, o, recorder, input) => {
  if (!(o.lambda >= 0))
    throw new Error("군집 손실 비중은 0 이상이어야 합니다.");
  const session = open(points, o, recorder, input),
    { x, n, d, k, rng, say } = session,
    ae = createAutoencoder(d, o.hidden, o.latent, rng);
  pretrain(session, ae, o);
  const pretrained = o.pretrainEpochs > 0,
    alphas = pretrained
      ? (Array(ANNEALING_STEPS).fill(1000) as number[])
      : annealing();
  let start: Matrix, labels: number[];
  if (pretrained) {
    const seeded = seedClusters(session, outputOf(ae.encoder, x), k, o.seed);
    start = seeded.centers;
    labels = seeded.labels;
  } else {
    start = Array.from({ length: k }, () =>
      Array.from({ length: o.latent }, () => 2 * rng() - 1),
    );
    labels = x.map(() => -2);
  }
  const centers = tensorOf(start),
    optimizer = adam(
      [...parametersOf(ae.encoder, ae.decoder), centers],
      o.learningRate,
    );
  say(
    "representatives",
    "start",
    pretrained
      ? "이 중심에서 출발해 신경망과 중심을 한꺼번에 학습합니다."
      : "대표점을 아무 데나 놓고 신경망과 한꺼번에 학습합니다.",
    { metric: [], metricName: "복원 오차 + K-평균 손실" },
    { embeddingCenters: start },
  );
  const losses: number[] = [],
    total = alphas.length * o.epochs;
  let epoch = 0;
  for (const alpha of alphas)
    for (let pass = 0; pass < o.epochs; pass++) {
      epoch++;
      for (const ids of batches(n, rng)) {
        const rows = ids.map((i) => x[i]),
          encoded = forward(ae.encoder, rows),
          h = encoded[encoded.length - 1],
          decoded = forward(ae.decoder, h),
          { dh } = softKMeansLoss(h, centers, alpha, o.lambda);
        backward(
          ae.decoder,
          decoded,
          squaredError(rows, decoded[decoded.length - 1], false).grad,
        ).forEach((row, i) => row.forEach((v, a) => (dh[i][a] += v)));
        backward(ae.encoder, encoded, dh);
        optimizer.step();
      }
      if (!recorded(epoch, total)) continue;
      const h = outputOf(ae.encoder, x),
        r = rowsFrom(centers, o.latent),
        soft = h.map((row) =>
          softMinimum(
            r.map((c) => sqDist(row, c)),
            alpha,
          ),
        ),
        next = soft.map(argmax),
        moved = changedShare(next, labels),
        rebuilt = squaredError(x, outputOf(ae.decoder, h), false).loss,
        spread = softKMeansLoss(h, tensorOf(r), alpha, 1).loss,
        sure = soft.reduce((s, row) => s + Math.max(...row) / n, 0);
      labels = next;
      losses.push(rebuilt + o.lambda * spread);
      say(
        moved ? "assign" : "representatives",
        "train",
        moved
          ? `신경망과 대표점을 함께 고치니 점 ${Math.round(moved * n)}개의 소속이 바뀝니다.`
          : `소속을 유지한 채 점과 대표점을 가까이 모읍니다. 평균 거리 제곱 ${spread.toFixed(3)}`,
        { labels, metric: [...losses] },
        {
          embedding: h,
          embeddingCenters: r,
          facts: {
            "소속의 뚜렷함 α": alpha,
            "복원 오차": rebuilt,
            "평균 거리 제곱": spread,
            "평균 확신": sure,
          },
          bars: {
            title: "점마다 가장 큰 소속 비율",
            values: soft.map((row) => Math.max(...row)),
            labels,
          },
        },
      );
    }
  conclude(session, labels, rowsFrom(centers, o.latent));
};
