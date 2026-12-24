/**
 * Contrastive Clustering (CC) — Li, Hu, Liu, Peng, Zhou & Peng (2021). Two altered copies of every
 * row pass one shared network and two heads. Instance head: the two copies of a row should be more
 * similar than any other two outputs of the batch (temperature 0.5). Cluster head: softmax over
 * K; the columns of the batch's soft-assignment matrix are treated the same way (temperature 1), plus
 * the entropy of the cluster sizes so that no cluster takes everything. The label is the
 * largest entry of the cluster head; there is no K-Means step.
 * Losses follow the authors' code (Yunfan-Li/Contrastive-Clustering).
 * Simplified: rows of a table have no crops or colour changes, so a copy is made by multiplying the
 * whole row by a random strength (only sensible when 0 means "nothing"; can be switched off),
 * replacing a random share of the features by the value of another random row, and adding noise;
 * small tanh network instead of a ResNet.
 */
import { normals } from "../kit";
import type { MoreEngine } from "../spec";
import {
  argmax,
  batches,
  changedShare,
  conclude,
  open,
  recorded,
} from "../deep/common";
import {
  adam,
  backward,
  createNet,
  forward,
  outputOf,
  parametersOf,
  type Matrix,
  type Net,
} from "../deep/nn";
import { softmax } from "../deep/vade";
import { filled, planarView } from "./common";

export const INSTANCE_TEMPERATURE = 0.5,
  CLUSTER_TEMPERATURE = 1;
/**
 * Mean cross-entropy of picking the partner among all other rows by cosine similarity. Row i and
 * row i + n/2 are partners. Returns dL/drow, through the normalisation to unit length.
 */
export function partnerLoss(rows: Matrix, temperature: number) {
  const n = rows.length,
    half = n / 2,
    width = rows[0].length,
    length = rows.map((r) => Math.max(1e-8, Math.hypot(...r))),
    unit = rows.map((r, i) => r.map((v) => v / length[i])),
    dUnit = filled(n, width);
  let loss = 0;
  for (let i = 0; i < n; i++) {
    const partner = (i + half) % n,
      raw = unit.map((u, j) => {
        if (j === i) return -Infinity;
        let s = 0;
        for (let a = 0; a < width; a++) s += unit[i][a] * u[a];
        return s / temperature;
      }),
      p = softmax(raw);
    loss -= Math.log(Math.max(1e-300, p[partner])) / n;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const g = (p[j] - Number(j === partner)) / (n * temperature);
      for (let a = 0; a < width; a++) {
        dUnit[i][a] += g * unit[j][a];
        dUnit[j][a] += g * unit[i][a];
      }
    }
  }
  const grad = dUnit.map((g, i) => {
    const along = g.reduce((s, v, a) => s + v * unit[i][a], 0);
    return g.map((v, a) => (v - along * unit[i][a]) / length[i]);
  });
  return { loss, grad };
}
/** Contrast between cluster columns + Σ over both copies of (log K − entropy of sizes). */
export function clusterLoss(first: Matrix, second: Matrix) {
  const n = first.length,
    k = first[0].length,
    copies = [first, second],
    columns = copies.flatMap((m) =>
      Array.from({ length: k }, (_, c) => m.map((row) => row[c])),
    ),
    contrast =
      k > 1
        ? partnerLoss(columns, CLUSTER_TEMPERATURE)
        : { loss: 0, grad: filled(2, n) };
  let loss = contrast.loss;
  const grads = copies.map((m, side) => {
    const share = m[0].map((_, c) => m.reduce((s, row) => s + row[c] / n, 0));
    loss +=
      Math.log(k) +
      share.reduce((s, p) => s + p * Math.log(Math.max(p, 1e-300)), 0);
    return m.map((row, i) =>
      row.map(
        (_, c) =>
          contrast.grad[side * k + c][i] +
          (Math.log(Math.max(share[c], 1e-300)) + 1) / n,
      ),
    );
  });
  return { loss, grads };
}
/** dL/dlogits from dL/dsoftmax. */
export const throughSoftmax = (p: Matrix, dp: Matrix): Matrix =>
  p.map((row, i) => {
    const mean = row.reduce((s, v, c) => s + v * dp[i][c], 0);
    return row.map((v, c) => v * (dp[i][c] - mean));
  });
/** Where each cluster sits in the picture: rows weighted by their share in it. */
const softMeans = (view: Matrix, p: Matrix): Matrix =>
  p[0].map((_, c) => {
    const mass = p.reduce((s, row) => s + row[c], 1e-300);
    return view[0].map(
      (_, a) => view.reduce((s, row, i) => s + p[i][c] * row[a], 0) / mass,
    );
  });
export interface TwoHeads {
  body: Net;
  instance: Net;
  cluster: Net;
}
/** Both losses for two copies of a batch; fills every gradient. */
export function contrastiveLoss(
  { body, instance, cluster }: TwoHeads,
  copies: [Matrix, Matrix],
) {
  const n = copies[0].length,
    encoded = forward(body, copies.flat()),
    h = encoded[encoded.length - 1],
    asRow = forward(instance, h),
    asCluster = forward(cluster, h),
    p = asCluster[asCluster.length - 1].map((row) => softmax(row)),
    rows = partnerLoss(asRow[asRow.length - 1], INSTANCE_TEMPERATURE),
    groups = clusterLoss(p.slice(0, n), p.slice(n)),
    dh = backward(instance, asRow, rows.grad),
    more = backward(cluster, asCluster, throughSoftmax(p, groups.grads.flat()));
  backward(
    body,
    encoded,
    dh.map((row, i) => row.map((v, a) => v + more[i][a])),
  );
  return {
    loss: rows.loss + groups.loss,
    rows: rows.loss,
    groups: groups.loss,
  };
}
export const contrastive: MoreEngine = (points, o, recorder, input) => {
  if (!(o.fraction >= 0 && o.fraction < 1))
    throw new Error("바꿔 넣는 비율은 0 이상 1 미만이어야 합니다.");
  if (!(o.delta >= 0 && o.delta < 1))
    throw new Error("세기 변화는 0 이상 1 미만이어야 합니다.");
  if (!(o.epsilon >= 0)) throw new Error("잡음 크기는 0 이상이어야 합니다.");
  const session = open(points, o, recorder, input),
    { rows, x, n, d, k, rng, say } = session,
    normal = normals(rng),
    inner = Math.max(2, Math.ceil(o.hidden / 2)),
    nets: TwoHeads = {
      body: createNet([d, o.hidden, inner], rng),
      instance: createNet([inner, inner, inner], rng),
      cluster: createNet([inner, inner, k], rng),
    },
    optimizer = adam(
      parametersOf(nets.body, nets.instance, nets.cluster),
      o.learningRate,
    ),
    // Column means in units of the column's spread: scaling happens before standardising.
    zero = x[0].map((_, j) => {
      const mean = rows.reduce((s, r) => s + r[j] / n, 0),
        spread = Math.sqrt(
          rows.reduce((s, r) => s + (r[j] - mean) ** 2 / n, 0),
        );
      return spread > 1e-12 ? mean / spread : 0;
    }),
    alter = (row: number[]) => {
      const strength = 1 + o.delta * (2 * rng() - 1);
      return row.map((v, j) => {
        const scaled = strength * (v + zero[j]) - zero[j];
        return (
          (rng() < o.fraction ? x[Math.floor(rng() * n)][j] : scaled) +
          o.epsilon * normal()
        );
      });
    };
  const read = () => {
    const h = outputOf(nets.body, x);
    return { h, p: outputOf(nets.cluster, h).map((row) => softmax(row)) };
  };
  let now = read(),
    { view } = planarView(now.h),
    labels = x.map(() => -2);
  say(
    "initialize",
    "network",
    "공통 신경망 하나에 행을 구별하는 머리와 군집을 고르는 머리를 붙입니다.",
    { labels, metric: [], metricName: "두 대조 손실의 합" },
    {
      embedding: view,
      embeddingTitle: "공통 신경망의 특징",
      facts: { "특징 수": inner },
    },
  );
  const losses: number[] = [];
  for (let epoch = 1; epoch <= o.epochs; epoch++) {
    const sum = { rows: 0, groups: 0, seen: 0 };
    for (const ids of batches(n, rng, Math.max(2, o.batchSize))) {
      // Two copies alone have nothing to be told apart from.
      if (ids.length < 2) continue;
      const first = ids.map((i) => alter(x[i])),
        second = ids.map((i) => alter(x[i])),
        part = contrastiveLoss(nets, [first, second]);
      optimizer.step();
      sum.rows += part.rows * ids.length;
      sum.groups += part.groups * ids.length;
      sum.seen += ids.length;
    }
    if (!recorded(epoch, o.epochs)) continue;
    now = read();
    view = planarView(now.h, view).view;
    const next = now.p.map(argmax),
      moved = changedShare(next, labels);
    labels = next;
    losses.push((sum.rows + sum.groups) / sum.seen);
    say(
      moved ? "assign" : "prototype",
      "train",
      moved
        ? `같은 행의 두 변형은 가깝게, 다른 행은 멀게 고칩니다. 점 ${Math.round(moved * n)}개의 소속이 바뀝니다.`
        : "군집마다 두 변형에서 같은 점들을 고르도록 고칩니다. 소속은 그대로입니다.",
      { labels, metric: [...losses] },
      {
        embedding: view,
        embeddingCenters: softMeans(view, now.p),
        facts: {
          "학습 횟수": epoch,
          "행 대조 손실": sum.rows / sum.seen,
          "군집 대조 손실": sum.groups / sum.seen,
          "평균 확신": now.p.reduce((s, row) => s + Math.max(...row) / n, 0),
        },
        bars: {
          title: "군집이 맡은 평균 비율",
          values: Array.from({ length: k }, (_, c) =>
            now.p.reduce((s, row) => s + row[c] / n, 0),
          ),
          labels: Array.from({ length: k }, (_, c) => c),
        },
      },
    );
  }
  conclude(session, labels, softMeans(view, now.p));
};
