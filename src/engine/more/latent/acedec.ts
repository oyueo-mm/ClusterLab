/**
 * ACe/DeC — Miklautz, Bauer, Mautz, Tschiatschek, Böhm & Plant (2021), Details (Don't) Matter:
 * Isolating Cluster Information in Deep Embedded Spaces. A trainable matrix V turns the latent
 * space, and per axis a softmax pair β = (β_cluster, β_shared) says whether the axis carries
 * cluster information (K centers) or variation all clusters share (one center). Objective:
 * reconstruction through V Vᵀ + ½ mean Σ_axis [β_c²(r − μ_own)² + β_s²(r − m)²], r = V z.
 * Centers follow by the count-based average of the authors' ClustPy version (ENRC module), which
 * also gives the start: random rotation, V and β trained alone on the latent rows with
 * reconstruction kept dominant, K-Means again, and β = S/(S + C) from the variation S around
 * the single and C around the K centers.
 * Simplified: small tanh network; the start is repeated a few times and the cheapest kept; a
 * center without rows for a whole pass moves to the row farthest from its own center; no final
 * re-clustering and no augmentation.
 */
import { normals, sqDist } from "../kit";
import type { MoreEngine } from "../spec";
import {
  argmax,
  batches,
  changedShare,
  conclude,
  createAutoencoder,
  latentKMeans,
  pretrain,
  recorded,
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
import { addTo, filled, openFlat } from "./common";

const STARTS = 5,
  START_EPOCHS = 60,
  CENTER_RATE = 0.5,
  /** K centers always fit at least as well as one, so an axis without clusters settles near ½. */
  CLUSTER_AXIS = 0.55;
export interface Split {
  /** width × width, row-major; r = z V. */
  turn: Tensor;
  /** 2 × width: logits of the clustered and the shared space for each axis. */
  logits: Tensor;
}
export function sharesOf(logits: Tensor): [number[], number[]] {
  const width = logits.value.length / 2,
    cluster = Array.from(
      { length: width },
      (_, j) => 1 / (1 + Math.exp(logits.value[width + j] - logits.value[j])),
    );
  return [cluster, cluster.map((v) => 1 - v)];
}
export const rotate = (z: Matrix, turn: Tensor): Matrix =>
  z.map((row) =>
    row.map((_, j) =>
      row.reduce((s, v, a) => s + v * turn.value[a * row.length + j], 0),
    ),
  );
export const rotateBack = (r: Matrix, turn: Tensor): Matrix =>
  r.map((row) =>
    row.map((_, a) =>
      row.reduce((s, v, j) => s + v * turn.value[a * row.length + j], 0),
    ),
  );
/** Nearest center where each axis counts with β_cluster squared. */
export function weightedNearest(
  row: number[],
  centers: Matrix,
  beta: number[],
) {
  let best = 0,
    least = Infinity;
  centers.forEach((c, k) => {
    const d = c.reduce((s, v, j) => s + (beta[j] * (row[j] - v)) ** 2, 0);
    if (d < least) [best, least] = [k, d];
  });
  return best;
}
/** ½ mean Σ_j β_cj²(r − μ_own)² + β_sj²(r − m)², centers fixed. Fills logits.grad; returns dL/dr. */
export function splitLoss(
  r: Matrix,
  own: number[],
  centers: Matrix,
  shared: number[],
  logits: Tensor,
  scale = 1,
) {
  const n = r.length,
    width = shared.length,
    [cluster, common] = sharesOf(logits);
  let loss = 0;
  const dr = r.map((row, i) =>
    row.map((v, j) => {
      const a = v - centers[own[i]][j],
        b = v - shared[j],
        w = scale / (2 * n);
      loss += w * ((cluster[j] * a) ** 2 + (common[j] * b) ** 2);
      // d β_c/d logit_c = β_c β_s, and the opposite for the other three pairs.
      const slope =
        2 *
        w *
        cluster[j] *
        common[j] *
        (cluster[j] * a * a - common[j] * b * b);
      logits.grad[j] += slope;
      logits.grad[width + j] -= slope;
      return 2 * w * (cluster[j] ** 2 * a + common[j] ** 2 * b);
    }),
  );
  return { loss, dr };
}
/** Adds the gradient through r = z V to `turn.grad`; returns dL/dz. */
export function throughTurn(z: Matrix, dr: Matrix, turn: Tensor): Matrix {
  const width = z[0].length;
  return z.map((row, i) =>
    row.map((v, a) => {
      let d = 0;
      for (let j = 0; j < width; j++) {
        turn.grad[a * width + j] += v * dr[i][j];
        d += dr[i][j] * turn.value[a * width + j];
      }
      return d;
    }),
  );
}
/** Adds the gradient through ẑ = r Vᵀ; returns dL/dr. */
export function throughBack(r: Matrix, dz: Matrix, turn: Tensor): Matrix {
  const width = r[0].length;
  return r.map((row, i) =>
    row.map((v, j) => {
      let d = 0;
      for (let a = 0; a < width; a++) {
        turn.grad[a * width + j] += v * dz[i][a];
        d += dz[i][a] * turn.value[a * width + j];
      }
      return d;
    }),
  );
}
/** Random orthogonal matrix from Gaussian columns (Gram–Schmidt). */
export function randomRotation(width: number, rng: () => number): Matrix {
  const normal = normals(rng),
    columns: Matrix = [];
  while (columns.length < width) {
    let c = Array.from({ length: width }, normal);
    for (const q of columns) {
      const dot = q.reduce((s, v, i) => s + v * c[i], 0);
      c = c.map((v, i) => v - dot * q[i]);
    }
    const length = Math.hypot(...c);
    if (length > 1e-6) columns.push(c.map((v) => v / length));
  }
  return columns[0].map((_, i) => columns.map((c) => c[i]));
}
/**
 * Logits ±½·log(S/C) with S and C the squared deviations around the single and the K centers. The
 * softmax then gives β_cluster = S/(S + C), the minimum of β²C + (1−β)²S. ClustPy leaves out the ½.
 */
export function bestShares(r: Matrix, centers: Matrix, own: number[]) {
  const n = r.length,
    mean = r[0].map((_, j) => r.reduce((s, v) => s + v[j] / n, 0)),
    ratio = mean.map((m, j) => {
      const c = r.reduce((s, v, i) => s + (v[j] - centers[own[i]][j]) ** 2, 0),
        s = r.reduce((t, v) => t + (v[j] - m) ** 2, 0);
      return Math.log(Math.max(s, 1e-12) / Math.max(c, 1e-12)) / 2;
    });
  return tensorOf([ratio, ratio.map((v) => -v)]);
}
export const acedec: MoreEngine = (points, o, recorder, input) => {
  if (!(o.lambda >= 0))
    throw new Error("군집 손실 비중은 0 이상이어야 합니다.");
  const session = openFlat(points, o, recorder, input),
    { x, n, d, k: wanted, rng, say } = session,
    width = o.latent,
    ae = createAutoencoder(d, o.hidden, width, rng);
  pretrain(session, ae, o);
  let z = outputOf(ae.encoder, x);
  const meanOfAll = (r: Matrix) =>
    r[0].map((_, j) => r.reduce((s, v) => s + v[j] / n, 0));
  /** Moves the centers of one batch: running counts give every center its own rate. */
  const follow = (
    r: Matrix,
    own: number[],
    centers: Matrix,
    shared: number[],
    mass: number[],
  ) => {
    centers.forEach((c, k) => {
      const mine = r.filter((_, i) => own[i] === k);
      mass[k] = CENTER_RATE * mine.length + (1 - CENTER_RATE) * mass[k];
      if (!mine.length) return;
      const rate = 1 / (1 + mass[k]);
      c.forEach((v, j) => {
        const mean = mine.reduce((s, row) => s + row[j], 0) / mine.length;
        c[j] = (1 - rate) * v + rate * mean;
      });
    });
    shared.forEach((v, j) => {
      shared[j] =
        0.5 * v + (0.5 * r.reduce((s, row) => s + row[j], 0)) / r.length;
    });
  };
  // V and β alone, on the fixed latent rows.
  const attempt = (seed: number) => {
    const turn = tensorOf(randomRotation(width, rng)),
      logits = tensorOf(filled(2, width)),
      first = latentKMeans(rotate(z, turn), wanted, seed, 10).at(-1)!,
      centers = first.centers.map((c) => [...c]),
      shared = meanOfAll(rotate(z, turn)),
      mass = centers.map(() => 0),
      vOptimizer = adam([turn], o.learningRate),
      bOptimizer = adam([logits], 10 * o.learningRate);
    for (let epoch = 0; epoch < START_EPOCHS; epoch++)
      for (const ids of batches(n, rng, 128)) {
        const part = ids.map((i) => z[i]),
          r = rotate(part, turn),
          beta = sharesOf(logits)[0],
          own = r.map((row) => weightedNearest(row, centers, beta)),
          rebuilt = squaredError(part, rotateBack(r, turn)),
          { loss, dr } = splitLoss(r, own, centers, shared, logits),
          keep = Math.max(1, loss / Math.max(rebuilt.loss, 1e-3));
        addTo(dr, throughBack(r, rebuilt.grad, turn), keep);
        throughTurn(part, dr, turn);
        vOptimizer.step();
        bOptimizer.step();
        follow(r, own, centers, shared, mass);
      }
    const r = rotate(z, turn),
      beta = sharesOf(logits)[0],
      weighted = latentKMeans(
        r.map((row) => row.map((v, j) => v * beta[j])),
        wanted,
        seed,
        10,
      ).at(-1)!,
      own = weighted.labels,
      means = weighted.centers.map((_, c) => {
        const mine = r.filter((_, i) => own[i] === c);
        return r[0].map(
          (_, j) => mine.reduce((s, v) => s + v[j], 0) / mine.length,
        );
      }),
      shares = bestShares(r, means, own),
      middle = meanOfAll(r),
      cost = splitLoss(r, own, means, middle, shares).loss;
    shares.grad.fill(0);
    return { turn, logits: shares, centers: means, shared: middle, own, cost };
  };
  let best = attempt(o.seed);
  for (let t = 1; t < STARTS; t++) {
    const next = attempt(o.seed + 7919 * t);
    if (next.cost < best.cost) best = next;
  }
  const { turn, logits, centers, shared } = best,
    mass = centers.map(() => 0),
    // Axes in the order drawn: most cluster information first.
    view = sharesOf(logits)[0]
      .map((_, j) => j)
      .sort((a, b) => sharesOf(logits)[0][b] - sharesOf(logits)[0][a]),
    seen = (rows: Matrix) =>
      rows.map((row) => view.slice(0, 2).map((j) => row[j])),
    optimizer = adam(
      [...parametersOf(ae.encoder, ae.decoder), turn, logits],
      o.learningRate,
    ),
    losses: number[] = [];
  let labels = best.own;
  const analysis = (r: Matrix, facts: Record<string, number>) => {
    const [cluster, common] = sharesOf(logits);
    return {
      embedding: seen(r),
      embeddingCenters: seen(centers),
      embeddingTitle: "군집 축 두 개",
      facts: {
        "군집 축": cluster.filter((v) => v > CLUSTER_AXIS).length,
        "공통 축": cluster.filter((v) => v <= CLUSTER_AXIS).length,
        ...facts,
      },
      bars: {
        title: "축마다 군집 정보를 맡는 비율 β",
        values: view.map((j) => cluster[j]),
        threshold: CLUSTER_AXIS,
      },
      table: {
        title: "축의 역할",
        columns: ["축", "군집", "공통"],
        rows: view.map((j, a) => [
          a + 1,
          cluster[j].toFixed(2),
          common[j].toFixed(2),
        ]),
      },
    };
  };
  const r0 = rotate(z, turn);
  say(
    "dimension",
    "split",
    "잠재 공간을 돌려, 군집이 갈리는 축과 모두에게 공통인 축을 나눕니다.",
    { metric: [], metricName: "복원 오차 + 두 공간의 손실" },
    analysis(r0, {}),
  );
  say("assign", "seed", "군집 축에서만 거리를 재어 첫 소속을 정합니다.", {
    labels,
  });
  for (let epoch = 1; epoch <= o.epochs; epoch++) {
    const used = centers.map(() => 0);
    let loss = 0;
    for (const ids of batches(n, rng)) {
      const rows = ids.map((i) => x[i]),
        encoded = forward(ae.encoder, rows),
        code = encoded[encoded.length - 1],
        r = rotate(code, turn),
        beta = sharesOf(logits)[0],
        own = r.map((row) => weightedNearest(row, centers, beta)),
        decoded = forward(ae.decoder, rotateBack(r, turn)),
        rebuilt = squaredError(rows, decoded[decoded.length - 1]),
        split = splitLoss(r, own, centers, shared, logits, o.lambda),
        back = backward(ae.decoder, decoded, rebuilt.grad);
      addTo(split.dr, throughBack(r, back, turn));
      backward(ae.encoder, encoded, throughTurn(code, split.dr, turn));
      optimizer.step();
      follow(r, own, centers, shared, mass);
      own.forEach((c) => used[c]++);
      loss += ((rebuilt.loss + split.loss) * ids.length) / n;
    }
    z = outputOf(ae.encoder, x);
    const r = rotate(z, turn),
      beta = sharesOf(logits)[0];
    used.forEach((count, c) => {
      if (count) return;
      const far = argmax(
        r.map((row) =>
          sqDist(row, centers[weightedNearest(row, centers, beta)]),
        ),
      );
      centers[c] = [...r[far]];
    });
    losses.push(loss);
    if (!recorded(epoch, o.epochs)) continue;
    const next = r.map((row) => weightedNearest(row, centers, beta)),
      moved = changedShare(next, labels);
    labels = next;
    say(
      moved ? "assign" : "dimension",
      "train",
      moved
        ? `신경망, 축, 중심을 함께 고치니 점 ${Math.round(moved * n)}개의 소속이 바뀝니다.`
        : `군집 축에서는 점을 중심으로 모으고, 공통 축의 차이는 그대로 둡니다. 손실 ${loss.toFixed(3)}`,
      { labels, metric: [...losses] },
      analysis(r, { "군집 학습": epoch, "학습 손실": loss }),
    );
  }
  conclude(session, labels, seen(centers));
};
