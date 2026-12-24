/**
 * DipDECK — Leiber, Bauer, Schelling, Böhm & Plant (2021), Dip-based Deep Embedded
 * Clustering with k-Estimation. Starts from too many K-Means clusters in an autoencoder's
 * latent space. Every center is a real row, re-encoded during training. For each pair of clusters
 * the latent rows are projected on the line between their centers and Hartigan's dip test gives a
 * p-value for "one mode". Objective: reconstruction + clustering loss in which a row is pulled to
 * its own center and, by p-value, to centers it may belong with. The most unimodal pair at or above
 * the merge threshold is fused and the epoch counter restarts.
 * Follows the loss, size balancing and update order of the authors' ClustPy version.
 * Simplified: small tanh network; p-values from 400 seeded uniform samples at fixed sizes,
 * interpolated on √n·dip, instead of a large table; fewer than four rows count as unimodal; an
 * empty cluster is dropped; no augmentation and no forced merging.
 */
import { random } from "../../math";
import { hartiganDip } from "../../algorithms/dipmeans";
import { meanOf, sqDist } from "../kit";
import type { MoreEngine } from "../spec";
import {
  batches,
  closeGaps,
  conclude,
  createAutoencoder,
  nearest,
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
  squaredError,
  type Matrix,
} from "./nn";

const SIZES = [4, 6, 8, 12, 16, 24, 32, 48, 64, 128, 256],
  DRAWS = 400,
  SIZE_FACTOR = 2,
  SMALLEST_SAMPLE = 50;
/** P(dip of n uniform values ≥ the observed dip). Tables are filled only when needed. */
export function dipTable(seed: number) {
  const tables = new Map<number, number[]>();
  const table = (size: number) => {
    let sorted = tables.get(size);
    if (!sorted) {
      const rng = random(seed + size * 104729);
      sorted = Array.from(
        { length: DRAWS },
        () =>
          Math.sqrt(size) *
          hartiganDip(Array.from({ length: size }, () => rng())),
      ).sort((a, b) => a - b);
      tables.set(size, sorted);
    }
    return sorted;
  };
  const share = (size: number, scaled: number) => {
    const sorted = table(size);
    let low = 0,
      high = sorted.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (sorted[mid] >= scaled) high = mid;
      else low = mid + 1;
    }
    return (sorted.length - low) / sorted.length;
  };
  return (values: number[]) => {
    const n = values.length;
    if (n < 4) return 1;
    // A smaller dip is never evidence against one mode; 1/2n is the smallest possible value.
    const scaled = Math.sqrt(n) * Math.max(hartiganDip(values), 1 / (2 * n)),
      last = SIZES[SIZES.length - 1];
    if (n >= last) return share(last, scaled);
    const upper = SIZES.findIndex((s) => s >= n),
      to = SIZES[upper];
    if (to === n) return share(n, scaled);
    const from = SIZES[upper - 1],
      t = (Math.sqrt(n) - Math.sqrt(from)) / (Math.sqrt(to) - Math.sqrt(from));
    return (1 - t) * share(from, scaled) + t * share(to, scaled);
  };
}
/** p-value of one pair, checked again on a size-balanced subset when sizes differ a lot. */
export function pairUnimodality(
  a: Matrix,
  b: Matrix,
  ca: number[],
  cb: number[],
  pValue: (values: number[]) => number,
) {
  const axis = ca.map((v, j) => v - cb[j]),
    project = (rows: Matrix) =>
      rows.map((r) => r.reduce((s, v, j) => s + v * axis[j], 0)),
    all = pValue(project([...a, ...b]));
  const [large, small, center] = a.length >= b.length ? [a, b, cb] : [b, a, ca];
  if (large.length <= small.length * SIZE_FACTOR) return all;
  let size = Math.floor(small.length * SIZE_FACTOR);
  if (small.length + size < SMALLEST_SAMPLE)
    size = Math.min(SMALLEST_SAMPLE - small.length, large.length);
  const close = [...large]
    .sort((p, q) => sqDist(p, center) - sqDist(q, center))
    .slice(0, size);
  return Math.min(all, pValue(project([...close, ...small])));
}
export function dipMatrix(
  z: Matrix,
  centers: Matrix,
  labels: number[],
  pValue: (values: number[]) => number,
): Matrix {
  const members = centers.map((_, c) => z.filter((_, i) => labels[i] === c)),
    out = centers.map(() => centers.map(() => 0));
  for (let a = 0; a < centers.length; a++)
    for (let b = a + 1; b < centers.length; b++)
      out[a][b] = out[b][a] = pairUnimodality(
        members[a],
        members[b],
        centers[a],
        centers[b],
        pValue,
      );
  return out;
}
/** Rows of (dip matrix + identity), each divided by its sum. */
export const dipWeights = (dips: Matrix): Matrix =>
  dips.map((row, i) => {
    const full = row.map((v, j) => v + Number(i === j)),
      total = full.reduce((a, b) => a + b, 0);
    return full.map((v) => v / total);
  });
/**
 * mean_i Σ_j W[l_i][j]·‖z_i − c_j‖² · (1 + std D)/mean D, D = distances between centers.
 * Returns gradients for the latent rows and for the encoded centers.
 */
export function dipLoss(
  z: Matrix,
  centers: Matrix,
  labels: number[],
  weights: Matrix,
) {
  const n = z.length,
    width = z[0].length,
    dz = z.map(() => new Array<number>(width).fill(0)),
    dc = centers.map(() => new Array<number>(width).fill(0)),
    pairs: { a: number; b: number; d: number }[] = [];
  centers.forEach((p, a) =>
    centers.forEach((q, b) => {
      const d = Math.sqrt(sqDist(p, q));
      if (d > 0) pairs.push({ a, b, d });
    }),
  );
  if (!pairs.length) return { loss: 0, dz, dc };
  const m = pairs.length,
    mean = pairs.reduce((s, p) => s + p.d / m, 0),
    std =
      m > 2
        ? Math.sqrt(pairs.reduce((s, p) => s + (p.d - mean) ** 2, 0) / (m - 1))
        : 0,
    ratio = (1 + std) / mean;
  let spread = 0;
  z.forEach((row, i) =>
    centers.forEach((c, j) => {
      const w = weights[labels[i]][j] / n;
      spread += w * sqDist(row, c);
      for (let a = 0; a < width; a++) {
        const g = 2 * ratio * w * (row[a] - c[a]);
        dz[i][a] += g;
        dc[j][a] -= g;
      }
    }),
  );
  for (const { a, b, d } of pairs) {
    const dStd = std > 0 ? (d - mean) / ((m - 1) * std) : 0,
      slope = spread * (dStd / mean - (1 + std) / (mean * mean * m));
    for (let j = 0; j < width; j++) {
      const g = (slope * (centers[a][j] - centers[b][j])) / d;
      dc[a][j] += g;
      dc[b][j] -= g;
    }
  }
  return { loss: spread * ratio, dz, dc };
}
export const dipdeck: MoreEngine = (points, o, recorder, input) => {
  if (!Number.isSafeInteger(o.maxClusters) || o.maxClusters < 1)
    throw new Error("시작 군집 수는 1 이상의 정수여야 합니다.");
  if (!(o.threshold > 0 && o.threshold <= 1))
    throw new Error("합치는 기준은 0보다 크고 1 이하여야 합니다.");
  const session = open(points, o, recorder, input),
    { x, n, d, rng, say } = session,
    ae = createAutoencoder(d, o.hidden, o.latent, rng);
  pretrain(session, ae, o);
  const pValue = dipTable(o.seed),
    encode = () => outputOf(ae.encoder, x),
    seeded = seedClusters(
      session,
      encode(),
      Math.min(o.maxClusters, n),
      o.seed,
      "군집을 일부러 많이 만들어 둡니다.",
    );
  let labels = seeded.labels,
    z = encode();
  const members = (l: number[], c: number) =>
      l.flatMap((v, i) => (v === c ? [i] : [])),
    closest = (target: number[]) => nearest(target, z);
  /** Index of the row that stands for each cluster. */
  let anchors = seeded.centers.map(closest),
    dips = dipMatrix(
      z,
      anchors.map((i) => z[i]),
      labels,
      pValue,
    );
  const optimizer = adam(parametersOf(ae.encoder, ae.decoder), o.learningRate),
    counts = [anchors.length],
    peak = () => {
      let best = { a: 0, b: 0, p: -1 };
      dips.forEach((row, a) =>
        row.forEach((p, b) => {
          if (b > a && p > best.p) best = { a, b, p };
        }),
      );
      return best;
    },
    centers = () => anchors.map((i) => z[i]);
  const mergeAll = () => {
    for (let top = peak(); top.p >= o.threshold; top = peak()) {
      const { a, b, p } = top,
        first = members(labels, a),
        second = members(labels, b),
        middle = z[anchors[a]].map(
          (v, j) =>
            (v * first.length + z[anchors[b]][j] * second.length) /
            (first.length + second.length),
        );
      say(
        "test",
        "dip",
        `두 군집을 이은 방향에서 봉우리가 하나로 보입니다. p값 ${p.toFixed(2)}`,
        { focus: [...first, ...second] },
        {
          facts: { "군집 수": anchors.length, "가장 큰 p값": p },
          table: undefined,
        },
      );
      labels = labels.map((l) => (l === b ? a : l > b ? l - 1 : l));
      anchors[a] = closest(middle);
      anchors.splice(b, 1);
      dips = dipMatrix(z, centers(), labels, pValue);
      counts.push(anchors.length);
      say(
        "merge",
        "merge",
        `두 군집을 합쳐 ${anchors.length}개가 남습니다.`,
        {
          labels,
          focus: [],
          metric: [...counts],
          metricName: "남은 군집 수",
        },
        { embeddingCenters: centers(), facts: { "군집 수": anchors.length } },
      );
      merges++;
    }
  };
  let merges = 0;
  say(
    "representatives",
    "anchor",
    "군집마다 가운데에 가장 가까운 실제 점을 대표로 삼습니다.",
    { metric: [...counts], metricName: "남은 군집 수" },
    {
      embeddingCenters: centers(),
      facts: {
        "군집 수": anchors.length,
        "가장 큰 p값": Math.max(0, peak().p),
      },
    },
  );
  let epoch = 0;
  while (epoch < o.epochs && anchors.length > 1) {
    const weights = dipWeights(dips);
    let loss = 0;
    for (const ids of batches(n, rng)) {
      const rows = ids.map((i) => x[i]),
        size = rows.length,
        encoded = forward(ae.encoder, [...rows, ...anchors.map((i) => x[i])]),
        out = encoded[encoded.length - 1],
        latent = out.slice(0, size),
        c = out.slice(size),
        // Right after a merge the merged labels are kept for one epoch.
        own = epoch
          ? latent.map((row) => nearest(row, c))
          : ids.map((i) => labels[i]),
        pulled = dipLoss(latent, c, own, weights),
        decoded = forward(ae.decoder, latent),
        rebuilt = squaredError(rows, decoded[decoded.length - 1], false);
      backward(ae.decoder, decoded, rebuilt.grad).forEach((row, i) =>
        row.forEach((v, j) => (pulled.dz[i][j] += v)),
      );
      backward(ae.encoder, encoded, [...pulled.dz, ...pulled.dc]);
      optimizer.step();
      loss += ((rebuilt.loss + pulled.loss) * size) / n;
    }
    epoch++;
    z = encode();
    const assigned = closeGaps(
      z.map((row) => nearest(row, centers())),
      centers(),
    );
    const moved = labels.reduce(
      (s, l, i) => s + Number(l !== assigned.labels[i]),
      0,
    );
    labels = assigned.labels;
    anchors = assigned.centers.map((_, c) =>
      closest(meanOf(z, members(labels, c))),
    );
    dips = dipMatrix(z, centers(), labels, pValue);
    const top = peak();
    if (top.p >= o.threshold || recorded(epoch, o.epochs, 10))
      say(
        moved ? "assign" : "prototype",
        "train",
        moved
          ? `신경망을 고친 뒤 점 ${moved}개가 더 가까운 대표로 옮겨 갑니다.`
          : "한 봉우리로 보이는 군집끼리 가까워지도록 신경망을 고칩니다.",
        { labels },
        {
          embedding: z,
          embeddingCenters: centers(),
          facts: {
            "군집 수": anchors.length,
            "가장 큰 p값": Math.max(0, top.p),
            "학습 손실": loss,
          },
          table:
            anchors.length > 1 && anchors.length <= 12
              ? {
                  title: "두 군집이 한 봉우리일 p값",
                  columns: ["군집", ...anchors.map((_, c) => String(c + 1))],
                  rows: dips.map((row, c) => [
                    c + 1,
                    ...row.map((p, b) => (b === c ? "–" : p.toFixed(2))),
                  ]),
                }
              : undefined,
        },
      );
    if (top.p >= o.threshold) {
      mergeAll();
      epoch = 0;
    }
  }
  conclude(
    session,
    labels,
    centers(),
    (count) => `${merges}번 합쳐 ${count}개 군집이 남았습니다.`,
  );
};
