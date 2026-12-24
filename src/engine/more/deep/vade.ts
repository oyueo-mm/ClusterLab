/**
 * VaDE — Jiang, Zheng, Tan, Tang & Zhou (2017), Variational Deep Embedding.
 * A variational autoencoder whose prior is a mixture of diagonal Gaussians. Minimises the
 * negative evidence lower bound with one reparameterised sample per row; the responsibility is
 * q(c|x) = p(c|z) and the gradient also passes through it. π, μ and σ² are trained by Adam.
 * Simplified: small tanh network, a Gaussian decoder with fixed variance (0.1 per standardised
 * feature), end-to-end autoencoder pretraining, diagonal EM on the latent rows for the start,
 * a constant learning rate, and latent variances that start at a tenth of the smallest cluster
 * variance instead of at random.
 */
import { sqDist } from "../kit";
import type { MoreEngine } from "../spec";
import {
  argmax,
  batches,
  changedShare,
  conclude,
  createAutoencoder,
  latentKMeans,
  open,
  pretrain,
  recorded,
  type Autoencoder,
} from "./common";
import {
  adam,
  backward,
  createNet,
  forward,
  outputOf,
  parametersOf,
  rowsFrom,
  tensorOf,
  type Matrix,
  type Net,
  type Tensor,
} from "./nn";

const LOG_2PI = Math.log(2 * Math.PI);
export const DECODER_VARIANCE = 0.1;
export interface MixturePrior {
  /** log π up to a constant; softmax gives the weights. */
  weight: Tensor;
  mean: Tensor;
  logVariance: Tensor;
}
export function softmax(row: ArrayLike<number>): number[] {
  const values = Array.from(row),
    top = Math.max(...values),
    raw = values.map((v) => Math.exp(v - top)),
    total = raw.reduce((a, b) => a + b, 0);
  return raw.map((v) => v / total);
}
/** log π_c + log N(z; μ_c, diag σ²_c) */
export function logJoint(z: number[], prior: MixturePrior): number[] {
  const width = z.length,
    pi = softmax(prior.weight.value);
  return pi.map((weight, c) => {
    let s = Math.log(weight);
    for (let j = 0; j < width; j++) {
      const lv = prior.logVariance.value[c * width + j];
      s -=
        0.5 *
        (LOG_2PI +
          lv +
          (z[j] - prior.mean.value[c * width + j]) ** 2 / Math.exp(lv));
    }
    return s;
  });
}
export const responsibilities = (z: Matrix, prior: MixturePrior) =>
  z.map((row) => softmax(logJoint(row, prior)));

/**
 * KL part of the bound for one row: Σγ(½Σ(log2πσ² + s²/σ² + (m−μ)²/σ²) − log π + log γ) − entropy.
 * Adds gradients to the prior with factor `scale`; returns those for m, log s² and z.
 */
export function priorTerm(
  m: number[],
  logS2: number[],
  z: number[],
  prior: MixturePrior,
  scale: number,
) {
  const width = m.length,
    pi = softmax(prior.weight.value),
    gamma = softmax(logJoint(z, prior)),
    cost = gamma.map((g, c) => {
      let t = Math.log(Math.max(g, 1e-300)) - Math.log(pi[c]);
      for (let j = 0; j < width; j++) {
        const at = c * width + j,
          variance = Math.exp(prior.logVariance.value[at]);
        t +=
          0.5 *
          (LOG_2PI +
            prior.logVariance.value[at] +
            (Math.exp(logS2[j]) + (m[j] - prior.mean.value[at]) ** 2) /
              variance);
      }
      return t;
    }),
    expected = cost.reduce((s, t, c) => s + gamma[c] * t, 0),
    dm = m.map(() => 0),
    dz = m.map(() => 0),
    dLog = m.map(() => -0.5);
  const loss = expected - 0.5 * logS2.reduce((s, v) => s + 1 + LOG_2PI + v, 0);
  let pull = 0;
  const outer = gamma.map((g, c) => {
    // Through the softmax: dL/d(log joint_c).
    const through = g * (cost[c] - expected);
    for (let j = 0; j < width; j++) {
      const at = c * width + j,
        variance = Math.exp(prior.logVariance.value[at]),
        a = (m[j] - prior.mean.value[at]) / variance,
        b = (z[j] - prior.mean.value[at]) / variance,
        s2 = Math.exp(logS2[j]) / variance;
      dm[j] += g * a;
      dLog[j] += 0.5 * g * s2;
      dz[j] -= through * b;
      prior.mean.grad[at] += scale * (through * b - g * a);
      prior.logVariance.grad[at] +=
        scale *
        (0.5 * g * (1 - s2 - a * a * variance) +
          0.5 * through * (b * b * variance - 1));
    }
    pull += through - g;
    return through - g;
  });
  outer.forEach((v, c) => (prior.weight.grad[c] += scale * (v - pi[c] * pull)));
  return {
    loss,
    dm: dm.map((v) => v * scale),
    dLog: dLog.map((v) => v * scale),
    dz: dz.map((v) => v * scale),
  };
}
/** Mean negative bound of a batch for given noise; fills every gradient. */
export function negativeBound(
  rows: Matrix,
  noise: Matrix,
  encoder: Net,
  decoder: Net,
  prior: MixturePrior,
) {
  const n = rows.length,
    width = noise[0].length,
    encoded = forward(encoder, rows),
    out = encoded[encoded.length - 1],
    z = out.map((row, i) =>
      noise[i].map((e, j) => row[j] + Math.exp(row[width + j] / 2) * e),
    ),
    decoded = forward(decoder, z);
  let loss = 0;
  const dx = decoded[decoded.length - 1].map((row, i) =>
      row.map((v, j) => {
        const e = v - rows[i][j];
        loss +=
          ((e * e) / DECODER_VARIANCE + LOG_2PI + Math.log(DECODER_VARIANCE)) /
          (2 * n);
        return e / (DECODER_VARIANCE * n);
      }),
    ),
    back = backward(decoder, decoded, dx);
  backward(
    encoder,
    encoded,
    out.map((row, i) => {
      const term = priorTerm(
        row.slice(0, width),
        row.slice(width),
        z[i],
        prior,
        1 / n,
      );
      loss += term.loss / n;
      const dz = back[i].map((v, j) => v + term.dz[j]);
      return [
        ...term.dm.map((v, j) => v + dz[j]),
        ...term.dLog.map(
          (v, j) =>
            v + 0.5 * dz[j] * Math.exp(row[width + j] / 2) * noise[i][j],
        ),
      ];
    }),
  );
  return loss;
}
/** EM for diagonal Gaussians, started from K-Means. */
export function diagonalMixture(
  z: Matrix,
  k: number,
  seed: number,
  iterations = 50,
) {
  const width = z[0].length,
    n = z.length,
    start = latentKMeans(z, k, seed).at(-1)!,
    whole = z[0].map((_, j) => {
      const m = z.reduce((s, r) => s + r[j] / n, 0);
      return z.reduce((s, r) => s + (r[j] - m) ** 2 / n, 0);
    }),
    floor = whole.map((v) => Math.max(1e-4, v * 1e-3)),
    count = start.centers.length;
  let gamma = start.labels.map((l) =>
    Array.from({ length: count }, (_, c) => Number(c === l)),
  );
  let prior!: MixturePrior;
  const history: { labels: number[]; centers: Matrix }[] = [];
  for (let t = 0; t < iterations; t++) {
    const mass = start.centers.map((_, c) =>
        gamma.reduce((s, g) => s + g[c], 1e-9),
      ),
      mean = mass.map((w, c) =>
        Array.from(
          { length: width },
          (_, j) => z.reduce((s, r, i) => s + gamma[i][c] * r[j], 0) / w,
        ),
      ),
      logVariance = mass.map((w, c) =>
        mean[c].map((m, j) =>
          Math.log(
            z.reduce((s, r, i) => s + gamma[i][c] * (r[j] - m) ** 2, 0) / w +
              floor[j],
          ),
        ),
      );
    prior = {
      weight: tensorOf([mass.map((w) => Math.log(w / n))]),
      mean: tensorOf(mean),
      logVariance: tensorOf(logVariance),
    };
    gamma = responsibilities(z, prior);
    const labels = gamma.map(argmax),
      before = history.at(-1);
    history.push({ labels, centers: mean });
    if (
      before &&
      Math.max(...mean.map((m, c) => sqDist(m, before.centers[c]))) < 1e-8
    )
      break;
  }
  return { prior, history };
}
/** The pretrained encoder, widened with a second output for log s². */
function withVariance(ae: Autoencoder, latent: number, start: number): Net {
  const last = ae.encoder[ae.encoder.length - 1],
    head = createNet([last.inputs, latent * 2], () => 0.5)[0];
  head.weight.value.set(last.weight.value);
  head.bias.value.set(last.bias.value);
  head.bias.value.fill(start, latent);
  return [...ae.encoder.slice(0, -1), head];
}
export const vade: MoreEngine = (points, o, recorder, input) => {
  const session = open(points, o, recorder, input),
    { x, n, d, k, rng, say } = session,
    ae = createAutoencoder(d, o.hidden, o.latent, rng);
  pretrain(session, ae, o);
  const { prior, history } = diagonalMixture(
    outputOf(ae.encoder, x),
    k,
    o.seed,
  );
  let labels = history[0].labels;
  history.forEach(({ labels: next, centers }, t) => {
    if (!recorded(t, history.length - 1, 4)) return;
    labels = next;
    say(
      t ? "maximization" : "assign",
      "mixture",
      t
        ? "정규분포의 평균과 퍼짐을 점에 맞춰 고칩니다."
        : `잠재 공간에 정규분포 ${centers.length}개를 놓습니다.`,
      { labels },
      { embeddingCenters: centers, facts: { 정규분포: centers.length } },
    );
  });
  const encoder = withVariance(
      ae,
      o.latent,
      Math.min(...prior.logVariance.value) - Math.log(10),
    ),
    optimizer = adam(
      [
        ...parametersOf(encoder, ae.decoder),
        prior.weight,
        prior.mean,
        prior.logVariance,
      ],
      o.learningRate,
    ),
    normal = () =>
      Math.sqrt(-2 * Math.log(Math.max(1e-300, rng()))) *
      Math.cos(2 * Math.PI * rng()),
    losses: number[] = [];
  say(
    "expectation",
    "variational",
    "점마다 위치 하나 대신 퍼짐이 있는 분포를 내도록 신경망을 바꿉니다.",
    { metric: [], metricName: "음의 하한" },
  );
  for (let epoch = 1; epoch <= o.epochs; epoch++) {
    let loss = 0;
    for (const ids of batches(n, rng)) {
      loss +=
        (negativeBound(
          ids.map((i) => x[i]),
          ids.map(() => Array.from({ length: o.latent }, normal)),
          encoder,
          ae.decoder,
          prior,
        ) *
          ids.length) /
        n;
      optimizer.step();
    }
    if (!recorded(epoch, o.epochs)) continue;
    const out = outputOf(encoder, x),
      m = out.map((row) => row.slice(0, o.latent)),
      gamma = responsibilities(m, prior),
      next = gamma.map(argmax),
      moved = changedShare(next, labels),
      sure = gamma.reduce((s, row) => s + Math.max(...row) / n, 0),
      pi = softmax(prior.weight.value);
    labels = next;
    losses.push(loss);
    say(
      moved ? "expectation" : "maximization",
      "train",
      moved
        ? `신경망과 정규분포를 함께 고치니 점 ${Math.round(moved * n)}개의 소속이 바뀝니다.`
        : `복원과 군집 모양을 함께 맞춥니다. 음의 하한 ${loss.toFixed(2)}`,
      { labels, metric: [...losses] },
      {
        embedding: m,
        embeddingCenters: rowsFrom(prior.mean, o.latent),
        facts: {
          "군집 학습": epoch,
          "음의 하한": loss,
          "평균 확신": sure,
          "점의 평균 퍼짐":
            out.reduce(
              (s, row) =>
                s +
                row.slice(o.latent).reduce((t, v) => t + Math.exp(v / 2), 0) /
                  o.latent,
              0,
            ) / n,
        },
        bars: {
          title: "정규분포별 비중",
          values: pi,
          labels: pi.map((_, c) => c),
        },
      },
    );
  }
  conclude(session, labels, rowsFrom(prior.mean, o.latent));
};
