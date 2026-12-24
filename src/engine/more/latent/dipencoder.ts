/**
 * DipEncoder — Leiber, Bauer, Neumayr, Plant & Böhm (2022), The DipEncoder: Enforcing
 * Multimodality in Autoencoders. Every pair of clusters owns a trainable projection axis. On that
 * axis the dip of the pair together should be large (two modes) and the dip of each cluster alone
 * small (one mode); the dip's gradient reaches the axis and, through the encoder, the network.
 * After each pass every row votes on every axis: a threshold lies between the modal intervals of
 * the two clusters, and the cluster with most votes takes the row.
 * Follows the authors' ClustPy version: dips weighted by their own size, larger clusters sampled
 * down to three times the smaller one, clusters with fewer than ten rows in a batch skipped,
 * reconstruction weight 1/(4·error of an untrained network), batches of 25·K rows.
 * Simplified: small tanh network; a last batch smaller than 25·K joins the one before it;
 * no augmentation.
 */
import { shuffle } from "../kit";
import type { MoreEngine } from "../spec";
import {
  argmax,
  changedShare,
  conclude,
  createAutoencoder,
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
  tensorOf,
  type Matrix,
  type Tensor,
} from "../deep/nn";
import { addTo, clusterMeans, filled, openFlat } from "./common";
import { dipGradient, mirroredInterval, sortedDip } from "./dip";

const SIZE_FACTOR = 3,
  FEWEST = 10;
export const pairsOf = (k: number) =>
  Array.from({ length: k }, (_, a) =>
    Array.from({ length: k - a - 1 }, (_, b) => [a, a + b + 1]),
  ).flat();
export const project = (z: Matrix, axis: ArrayLike<number>) =>
  z.map((row) => row.reduce((s, v, j) => s + v * axis[j], 0));
/**
 * ½(2·dip_a² + 2·dip_b²) − (dip_ab − 2·dip_ab²), whose gradient is that of
 * ½(dip_a + dip_b) − dip_ab with each term weighted by how far it still has to go.
 * Adds dLoss/dz to `dz` and dLoss/daxis to `axis.grad`.
 */
export function pairLoss(
  z: Matrix,
  axis: Tensor,
  a: number[],
  b: number[],
  scale: number,
  dz: Matrix,
) {
  const term = (ids: number[], weight: (dip: number) => number) => {
    const { value, slope } = dipGradient(
        project(
          ids.map((i) => z[i]),
          axis.value,
        ),
      ),
      w = scale * weight(value);
    slope.forEach((s, r) => {
      if (!s) return;
      const row = z[ids[r]];
      for (let j = 0; j < row.length; j++) {
        dz[ids[r]][j] += w * s * axis.value[j];
        axis.grad[j] += w * s * row[j];
      }
    });
    return value;
  };
  const p = term(a, (d) => 2 * d),
    q = term(b, (d) => 2 * d),
    both = term([...a, ...b], (d) => 4 * d - 1);
  return scale * (p * p + q * q - (both - 2 * both * both));
}
/** The cut between two clusters on their axis, from their modal intervals. */
export function threshold(first: number[], second: number[]) {
  const p = mirroredInterval(first),
    q = mirroredInterval(second);
  // `low` is the cluster further left; overlapping intervals are cut in the middle of the overlap.
  const firstLow = p[0] + p[1] <= q[0] + q[1],
    [low, high] = firstLow ? [p, q] : [q, p];
  return { cut: (low[1] + high[0]) / 2, firstLow };
}
/** Every axis gives each row one vote; ties go to the lower cluster number. */
export function vote(z: Matrix, axes: Tensor[], labels: number[], k: number) {
  const votes = filled(z.length, k),
    cuts: number[] = [];
  pairsOf(k).forEach(([a, b], p) => {
    const line = project(z, axes[p].value),
      of = (c: number) => line.filter((_, i) => labels[i] === c),
      own = [of(a), of(b)];
    if (!own[0].length || !own[1].length) {
      // An emptied cluster can win no vote.
      cuts.push(0);
      votes.forEach((v) => v[own[0].length ? a : b]++);
      return;
    }
    const { cut, firstLow } = threshold(own[0], own[1]);
    cuts.push(cut);
    line.forEach((v, i) => votes[i][v < cut === firstLow ? a : b]++);
  });
  return { labels: votes.map(argmax), cuts };
}
export const dipencoder: MoreEngine = (points, o, recorder, input) => {
  if (!(o.gamma >= 0))
    throw new Error("봉우리 손실 비중은 0 이상이어야 합니다.");
  const session = openFlat(points, o, recorder, input),
    { x, n, d, k: wanted, rng, say } = session,
    ae = createAutoencoder(d, o.hidden, o.latent, rng),
    untrained = createAutoencoder(d, o.hidden, o.latent, rng);
  pretrain(session, ae, o);
  const size = Math.max(2, 25 * wanted),
    first = Array.from({ length: Math.min(n, size) }, (_, i) => x[i]),
    keep =
      1 /
      (4 *
        Math.max(
          1e-9,
          squaredError(
            first,
            outputOf(untrained.decoder, outputOf(untrained.encoder, first)),
          ).loss,
        )),
    z0 = outputOf(ae.encoder, x),
    seeded = seedClusters(session, z0, wanted, o.seed),
    k = seeded.centers.length,
    pairs = pairsOf(k),
    axes = pairs.map(([a, b]) =>
      tensorOf([seeded.centers[a].map((v, j) => v - seeded.centers[b][j])]),
    ),
    optimizer = adam(
      [...parametersOf(ae.encoder, ae.decoder), ...axes],
      o.learningRate,
    ),
    gaps: number[] = [];
  let labels = seeded.labels;
  const show = (
    z: Matrix,
    kind: "test" | "assign" | "prototype",
    phase: string,
    text: string,
    epoch: number,
    cuts?: number[],
  ) => {
    const dips = pairs.map(([a, b], p) => {
        const line = project(z, axes[p].value),
          dip = (keepRow: (l: number) => boolean) =>
            sortedDip(
              line.filter((_, i) => keepRow(labels[i])).sort((u, v) => u - v),
            ).value;
        return [
          dip((l) => l === a || l === b),
          dip((l) => l === a),
          dip((l) => l === b),
        ];
      }),
      together = dips.reduce((s, v) => s + v[0] / dips.length, 0),
      weakest = dips.reduce((m, v, p) => (v[0] < dips[m][0] ? p : m), 0),
      facts: Record<string, number> = {
        "군집 학습": epoch,
        "짝의 평균 딥": together,
        "군집 하나의 평균 딥":
          dips.reduce((s, v) => s + (v[1] + v[2]) / 2, 0) /
          Math.max(1, dips.length),
      };
    gaps.push(together);
    let bars;
    if (pairs.length) {
      const line = project(z, axes[weakest].value),
        order = z
          .map((_, i) => i)
          .filter((i) => pairs[weakest].includes(labels[i]))
          .sort((a, b) => line[a] - line[b]);
      bars = {
        title: `가장 덜 갈라진 군집 ${pairs[weakest][0] + 1}·${pairs[weakest][1] + 1}의 축 위 좌표`,
        values: order.map((i) => line[i]),
        labels: order.map((i) => labels[i]),
        ...(cuts ? { threshold: cuts[weakest] } : {}),
      };
    }
    say(
      kind,
      phase,
      text,
      { labels, metric: [...gaps], metricName: "두 군집을 합친 평균 딥" },
      {
        embedding: z,
        embeddingCenters: clusterMeans(z, labels, k),
        facts,
        bars,
        table:
          pairs.length && pairs.length <= 15
            ? {
                title: "축마다 잰 딥 값",
                columns: ["두 군집", "합쳐서", "앞 군집", "뒤 군집"],
                rows: dips.map((v, p) => [
                  `${pairs[p][0] + 1}·${pairs[p][1] + 1}`,
                  ...v.map((w) => w.toFixed(3)),
                ]),
              }
            : undefined,
      },
    );
  };
  show(
    z0,
    "test",
    "axes",
    `군집 두 개마다 두 중심을 잇는 축을 하나씩, 모두 ${pairs.length}개 놓습니다.`,
    0,
  );
  const decide = (z: Matrix) => {
    const result = vote(z, axes, labels, k),
      moved = changedShare(result.labels, labels);
    labels = result.labels;
    return { moved, cuts: result.cuts };
  };
  for (let epoch = 1; epoch <= o.epochs; epoch++) {
    decide(outputOf(ae.encoder, x));
    const order = shuffle(
        x.map((_, i) => i),
        rng,
      ),
      parts = Math.max(1, Math.floor(n / size));
    for (let part = 0; part < parts; part++) {
      const ids = order.slice(
          part * size,
          part === parts - 1 ? n : (part + 1) * size,
        ),
        rows = ids.map((i) => x[i]),
        encoded = forward(ae.encoder, rows),
        z = encoded[encoded.length - 1],
        decoded = forward(ae.decoder, z),
        rebuilt = squaredError(rows, decoded[decoded.length - 1]),
        dz = filled(rows.length, o.latent),
        members = Array.from({ length: k }, (_, c) =>
          ids.flatMap((i, r) => (labels[i] === c ? [r] : [])),
        );
      if (o.gamma > 0)
        pairs.forEach(([a, b], p) => {
          let [u, v] = [members[a], members[b]];
          if (Math.min(u.length, v.length) < Math.min(FEWEST, n / (2 * k)))
            return;
          const most = SIZE_FACTOR * Math.min(u.length, v.length);
          if (u.length > most) u = shuffle(u, rng).slice(0, most);
          if (v.length > most) v = shuffle(v, rng).slice(0, most);
          pairLoss(z, axes[p], u, v, o.gamma / pairs.length, dz);
        });
      addTo(dz, backward(ae.decoder, decoded, rebuilt.grad), keep);
      // The decoder's own gradient carries the same reconstruction weight.
      parametersOf(ae.decoder).forEach((t) =>
        t.grad.forEach((g, i) => (t.grad[i] = keep * g)),
      );
      backward(ae.encoder, encoded, dz);
      optimizer.step();
    }
    if (!recorded(epoch, o.epochs)) continue;
    const z = outputOf(ae.encoder, x);
    const { moved, cuts } = decide(z);
    show(
      z,
      moved ? "assign" : "prototype",
      "train",
      moved
        ? `축마다 한 표씩 던져 소속을 다시 정합니다. 점 ${Math.round(moved * n)}개가 옮겨 갑니다.`
        : "두 군집 사이가 비고 군집 안은 한 봉우리가 되도록 신경망과 축을 고칩니다.",
      epoch,
      cuts,
    );
  }
  const z = outputOf(ae.encoder, x);
  decide(z);
  conclude(session, labels, clusterMeans(z, labels, k));
};
