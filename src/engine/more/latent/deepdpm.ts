/**
 * DeepDPM — Ronen, Finder & Freifeld (2022), DeepDPM: Deep Clustering With an Unknown Number of
 * Clusters. A small classifier shares the rows of a learned space over K clusters. It learns to
 * copy the posterior of a Gaussian mixture (KL), and the mixture's weights, means and covariances are
 * then re-estimated from the classifier with a normal-inverse-Wishart (NIW) prior. Every cluster also
 * owns two sub-clusters with a network of their own. Now and then the sampler of Chang & Fisher
 * proposes to split every cluster into its sub-clusters, or to merge close pairs, and accepts by the
 * Hastings ratio of NIW marginal likelihoods, so K changes during training.
 * Follows the authors' code: α = 10, κ = 0.0001, ν = D + 2, uniform prior on the weights, new
 * clusters copy the last-layer weights of their parent, no split into parts of five or fewer rows,
 * splits and merges take turns, sub-clusters start from K-Means on the first principal axis.
 * Simplified: features come from the autoencoder and stay fixed (the paper's alternation with
 * feature learning is left out); tanh; a new pair of sub-networks is first taught its K-Means start;
 * a ratio below 1 is always rejected instead of accepted with its small probability.
 */
import { cholesky, logGamma } from "../mixture/common";
import { sqDist } from "../kit";
import { openFlat } from "./common";
import type { MoreEngine } from "../spec";
import {
  argmax,
  batches,
  changedShare,
  conclude,
  createAutoencoder,
  latentKMeans,
  pretrain,
} from "../deep/common";
import { symmetricEigen } from "../../linalg";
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

export interface Prior {
  mean: number[];
  /** Diagonal value of Ψ. */
  psi: number;
  kappa: number;
  nu: number;
}
const ALPHA = 10,
  PASSES = 4,
  SMALLEST_PART = 5,
  FLOOR = 1e-5;
const logDet = (a: Matrix) =>
  cholesky(a).reduce((s, row, i) => s + 2 * Math.log(row[i]), 0);
const logGammaD = (x: number, d: number) =>
  ((d * (d - 1)) / 4) * Math.log(Math.PI) +
  Array.from({ length: d }, (_, j) => logGamma(x - j / 2)).reduce(
    (a, b) => a + b,
    0,
  );
const diagonal = (d: number, v: number): Matrix =>
  Array.from({ length: d }, (_, i) =>
    Array.from({ length: d }, (_, j) => (i === j ? v : 0)),
  );
/** Weighted mean and scatter matrix Σ w (x−m)(x−m)ᵀ. */
function moments(rows: Matrix, weight: number[]) {
  const d = rows[0].length,
    mass = weight.reduce((a, b) => a + b, 0),
    mean = Array.from({ length: d }, (_, j) =>
      mass > 0 ? rows.reduce((s, r, i) => s + weight[i] * r[j], 0) / mass : 0,
    ),
    scatter = diagonal(d, 0);
  rows.forEach((r, i) => {
    for (let a = 0; a < d; a++)
      for (let b = 0; b < d; b++)
        scatter[a][b] += weight[i] * (r[a] - mean[a]) * (r[b] - mean[b]);
  });
  return { mass, mean, scatter };
}
/** Ψ* = Ψ + S + κN/(κ+N)·(x̄−m)(x̄−m)ᵀ */
function posteriorScatter(
  { mass, mean, scatter }: ReturnType<typeof moments>,
  p: Prior,
): Matrix {
  const pull = (p.kappa * mass) / (p.kappa + mass);
  return scatter.map((row, a) =>
    row.map(
      (v, b) =>
        v +
        Number(a === b) * p.psi +
        pull * (mean[a] - p.mean[a]) * (mean[b] - p.mean[b]),
    ),
  );
}
/** log of the density of all rows together, Gaussian mean and covariance integrated out. */
export function logMarginal(rows: Matrix, p: Prior): number {
  const n = rows.length,
    d = p.mean.length;
  if (!n) return 0;
  const star = posteriorScatter(
      moments(
        rows,
        rows.map(() => 1),
      ),
      p,
    ),
    nu = p.nu + n;
  return (
    ((-n * d) / 2) * Math.log(Math.PI) +
    logGammaD(nu / 2, d) -
    logGammaD(p.nu / 2, d) +
    (p.nu / 2) * d * Math.log(p.psi) -
    (nu / 2) * logDet(star) +
    (d / 2) * (Math.log(p.kappa) - Math.log(p.kappa + n))
  );
}
/** log Hastings ratio for replacing `both` by the two parts; above 0 the split is accepted. */
export function logSplitRatio(
  first: Matrix,
  second: Matrix,
  prior: Prior,
  alpha = ALPHA,
) {
  return (
    Math.log(alpha) +
    logGamma(first.length) +
    logMarginal(first, prior) +
    logGamma(second.length) +
    logMarginal(second, prior) -
    logGamma(first.length + second.length) -
    logMarginal([...first, ...second], prior)
  );
}
interface Gaussian {
  weight: number;
  mean: number[];
  cov: Matrix;
}
/** Posterior mode of one component from soft counts. */
function fitGaussian(z: Matrix, weight: number[], p: Prior): Gaussian {
  const m = moments(z, weight),
    d = p.mean.length,
    star = posteriorScatter(m, p);
  return {
    weight: m.mass / z.length,
    mean: m.mean.map(
      (v, j) => (m.mass * v + p.kappa * p.mean[j]) / (m.mass + p.kappa),
    ),
    cov: star.map((row) => row.map((v) => v / (p.nu + m.mass + d + 2))),
  };
}
/** Mixture posterior of every row, kept away from 0 by 10⁻⁵ as in the authors' code. */
export function mixtureShares(z: Matrix, parts: Gaussian[]): Matrix {
  const prepared = parts.map((g) => {
    const factor = cholesky(g.cov);
    return {
      ...g,
      factor,
      constant:
        Math.log(Math.max(g.weight, 1e-300)) -
        factor.reduce((s, row, i) => s + Math.log(row[i]), 0),
    };
  });
  return z.map((row) => {
    const p = softmax(
      prepared.map(({ mean, factor, constant }) => {
        const y: number[] = [];
        factor.forEach((l, i) => {
          let v = row[i] - mean[i];
          for (let j = 0; j < i; j++) v -= l[j] * y[j];
          y.push(v / l[i]);
        });
        return constant - y.reduce((s, v) => s + v * v, 0) / 2;
      }),
    );
    return p.map((v) => (v + FLOOR) / (1 + FLOOR * p.length));
  });
}
/** mean KL(target ‖ softmax(logits)); returns dL/dlogits. */
export function matchLoss(logits: Matrix, target: Matrix) {
  const n = logits.length;
  let loss = 0;
  const grad = logits.map((row, i) => {
    const p = softmax(row);
    return p.map((v, c) => {
      const t = target[i][c];
      if (t > 0)
        loss += (t * (Math.log(t) - Math.log(Math.max(v, 1e-300)))) / n;
      return (v - t) / n;
    });
  });
  return { loss, grad };
}
/** mean Σ_s r_s‖z − μ_s‖², r = softmax(logits), means fixed; returns dL/dlogits. */
export function subLoss(logits: Matrix, z: Matrix, means: Matrix) {
  const n = logits.length;
  let loss = 0;
  const grad = logits.map((row, i) => {
    const r = softmax(row),
      d = means.map((m) => sqDist(z[i], m)),
      mean = d.reduce((s, v, c) => s + v * r[c], 0);
    loss += mean / n;
    return r.map((v, c) => (v * (d[c] - mean)) / n);
  });
  return { loss, grad };
}
export const deepdpm: MoreEngine = (points, o, recorder, input) => {
  if (!(o.shrink > 0)) throw new Error("사전 퍼짐은 0보다 커야 합니다.");
  if (!Number.isSafeInteger(o.iterations) || o.iterations < 1)
    throw new Error("나누고 합치는 횟수는 1 이상의 정수여야 합니다.");
  const session = openFlat(points, o, recorder, input),
    { x, n, d, k: first, rng, say } = session,
    ae = createAutoencoder(d, o.hidden, o.latent, rng);
  pretrain(session, ae, o);
  // One common scale, so that the prior means the same for every trained network.
  const raw = outputOf(ae.encoder, x),
    whole = moments(
      raw,
      raw.map(() => 1),
    ),
    spread =
      Math.sqrt(
        whole.scatter.reduce((s, row, j) => s + row[j], 0) / (n * o.latent),
      ) || 1,
    z = raw.map((row) => row.map((v, j) => (v - whole.mean[j]) / spread)),
    prior: Prior = {
      mean: z[0].map(() => 0),
      psi: o.shrink,
      kappa: 0.0001,
      nu: o.latent + 2,
    },
    everyone = z.map((_, i) => i);
  const classifier = createNet([o.latent, o.hidden, first], rng);
  let parts: Gaussian[] = [],
    labels = latentKMeans(z, first, o.seed).at(-1)!.labels;
  interface Pair {
    net: Net;
    means: Matrix;
    optimizer: ReturnType<typeof adam>;
  }
  let subs: Pair[] = [];
  const membersOf = (c: number, l = labels) =>
      everyone.filter((i) => l[i] === c),
    rowsAt = (ids: number[]) => ids.map((i) => z[i]);
  /** Two sub-clusters from K-Means on the first principal axis of the cluster. */
  const newPair = (ids: number[]): Pair => {
    const net = createNet([o.latent, o.hidden, 2], rng),
      optimizer = adam(parametersOf(net), o.learningRate),
      own = rowsAt(ids.length > 1 ? ids : everyone),
      m = moments(
        own,
        own.map(() => 1),
      ),
      { values, vectors } = symmetricEigen(m.scatter),
      top = argmax(values),
      line = own.map((r) => [
        r.reduce((s, v, j) => s + (v - m.mean[j]) * vectors[j][top], 0),
      ]),
      split = latentKMeans(line, 2, o.seed, 5).at(-1)!,
      means = [0, 1].map((s) => {
        const at = split.centers[s]?.[0] ?? 0;
        return m.mean.map((v, j) => v + at * vectors[j][top]);
      });
    for (let t = 0; t < 40; t++) {
      const pass = forward(net, own);
      backward(
        net,
        pass,
        matchLoss(
          pass[pass.length - 1],
          split.labels.map((l) => [Number(l === 0), Number(l === 1)]),
        ).grad,
      );
      optimizer.step();
    }
    return { net, means, optimizer };
  };
  const subLabels = (c: number, ids: number[]) =>
    outputOf(subs[c].net, rowsAt(ids)).map(argmax);
  let optimizer = adam(parametersOf(classifier), o.learningRate);
  const counts: number[] = [],
    picture = () => ({
      embedding: z,
      embeddingTitle: "잠재 공간",
      embeddingCenters: parts.map((g) => g.mean),
      facts: { "군집 수": parts.length },
      bars: {
        title: "군집마다 차지하는 비율",
        values: parts.map((g) => g.weight),
        labels: parts.map((_, c) => c),
      },
    });
  const mStep = () => {
    const shares = outputOf(classifier, z).map((row) => softmax(row));
    parts = parts.map((_, c) =>
      fitGaussian(
        z,
        shares.map((row) => row[c]),
        prior,
      ),
    );
    // Uniform Dirichlet prior on the weights, 0.1 per cluster.
    const total = parts.reduce((s, g) => s + g.weight + 0.1, 0);
    parts.forEach((g) => (g.weight = (g.weight + 0.1) / total));
    return shares.map(argmax);
  };
  const learn = (passes: number) => {
    let loss = 0;
    for (let pass = 0; pass < passes; pass++) {
      const goal = mixtureShares(z, parts);
      for (const ids of batches(n, rng)) {
        const run = forward(classifier, rowsAt(ids)),
          result = matchLoss(
            run[run.length - 1],
            ids.map((i) => goal[i]),
          );
        backward(classifier, run, result.grad);
        optimizer.step();
        loss += (result.loss * ids.length) / (n * passes);
      }
    }
    return loss;
  };
  const learnSubs = (passes: number) =>
    subs.forEach((sub, c) => {
      const ids = membersOf(c);
      if (ids.length < 2) return;
      const own = rowsAt(ids);
      for (let pass = 0; pass < passes; pass++) {
        const run = forward(sub.net, own);
        backward(
          sub.net,
          run,
          subLoss(run[run.length - 1], own, sub.means).grad,
        );
        sub.optimizer.step();
      }
      const r = outputOf(sub.net, own).map((row) => softmax(row));
      sub.means = [0, 1].map((s) => {
        const m = moments(
          own,
          r.map((row) => row[s]),
        );
        return m.mass > 1e-6 ? m.mean : sub.means[s];
      });
    });
  /** The last layer of the classifier for a new list of clusters, each copied from an old one. */
  const reshape = (from: number[]) => {
    const last = classifier[classifier.length - 1],
      next = createNet([last.inputs, from.length], rng)[0];
    from.forEach((c, j) => {
      next.weight.value.set(
        last.weight.value.subarray(c * last.inputs, (c + 1) * last.inputs),
        j * last.inputs,
      );
      next.bias.value[j] = last.bias.value[c];
    });
    classifier[classifier.length - 1] = next;
    optimizer = adam(parametersOf(classifier), o.learningRate);
  };
  parts = [...new Set(labels)]
    .sort((a, b) => a - b)
    .map((c) =>
      fitGaussian(
        z,
        labels.map((l) => Number(l === c)),
        prior,
      ),
    );
  if (parts.length !== first) reshape(parts.map((_, c) => c));
  counts.push(parts.length);
  say(
    "initialize",
    "start",
    `신경망이 만든 좌표에서 군집 ${parts.length}개로 시작합니다. 개수는 앞으로 바뀝니다.`,
    { labels, metric: [...counts], metricName: "군집 수" },
    picture(),
  );
  learn(4 * PASSES);
  labels = mStep();
  subs = parts.map((_, c) => newPair(membersOf(c)));
  const log: (string | number)[][] = [],
    table = () => ({
      title: "나누기·합치기 판정",
      columns: ["때", "제안", "로그 비율", "결과"],
      rows: log.slice(-10),
    }),
    splitRound = (round: number) => {
      const splits: { c: number; parts: [number[], number[]] }[] = [];
      parts.forEach((_, c) => {
        const ids = membersOf(c);
        if (ids.length < 2) return;
        const side = subLabels(c, ids),
          halves = [0, 1].map((s) => ids.filter((_, i) => side[i] === s)) as [
            number[],
            number[],
          ];
        if (halves.some((h) => h.length <= SMALLEST_PART)) return;
        const ratio = logSplitRatio(
          rowsAt(halves[0]),
          rowsAt(halves[1]),
          prior,
        );
        log.push([
          round,
          `${c + 1} 나누기`,
          ratio.toFixed(1),
          ratio > 0 ? "나눔" : "유지",
        ]);
        if (ratio > 0) splits.push({ c, parts: halves });
      });
      if (!splits.length) return false;
      const parent = parts.map((_, c) => c),
        old = subs;
      say(
        "test",
        "split-test",
        `작은 군집 두 개로 볼 때 더 그럴듯한 군집이 ${splits.length}개 있습니다.`,
        { focus: splits.flatMap((s) => s.parts[1]) },
        { table: table() },
      );
      labels = [...labels];
      for (const { c, parts: halves } of splits) {
        // The first half keeps the colour of its parent.
        halves[1].forEach((i) => (labels[i] = parent.length));
        parent.push(c);
      }
      reshape(parent);
      parts = parent.map((_, c) =>
        fitGaussian(
          z,
          labels.map((l) => Number(l === c)),
          prior,
        ),
      );
      const changed = new Set(splits.map((s) => s.c));
      subs = parent.map((p, c) =>
        changed.has(p) ? newPair(membersOf(c)) : old[c],
      );
      counts.push(parts.length);
      say(
        "split",
        "split",
        `나누어 군집이 ${parts.length}개가 됩니다.`,
        { labels, focus: [], metric: [...counts] },
        picture(),
      );
      return true;
    },
    mergeRound = (round: number) => {
      const free = new Set(parts.map((_, c) => c)),
        merges: { a: number; b: number }[] = [];
      parts.forEach((g, a) => {
        const close = parts
          .map((_, b) => b)
          .filter((b) => b !== a)
          .sort(
            (p, q) =>
              sqDist(g.mean, parts[p].mean) - sqDist(g.mean, parts[q].mean),
          )
          .slice(0, 2);
        for (const b of close) {
          if (!free.has(a) || !free.has(b)) continue;
          const u = membersOf(a),
            v = membersOf(b),
            // An empty cluster is always worth giving up.
            ratio =
              u.length && v.length
                ? -logSplitRatio(rowsAt(u), rowsAt(v), prior)
                : Infinity;
          if (Number.isFinite(ratio))
            log.push([
              round,
              `${a + 1}+${b + 1}`,
              ratio.toFixed(1),
              ratio > 0 ? "합침" : "유지",
            ]);
          if (ratio > 0) {
            merges.push({ a: Math.min(a, b), b: Math.max(a, b) });
            free.delete(a);
            free.delete(b);
          }
        }
      });
      if (!merges.length) return false;
      say(
        "test",
        "merge-test",
        `하나로 볼 때 더 그럴듯한 군집 짝이 ${merges.length}개 있습니다.`,
        { focus: merges.flatMap(({ b }) => membersOf(b)) },
        { table: table() },
      );
      const into = new Map(merges.map(({ a, b }) => [b, a])),
        // The larger cluster hands its output weights to the merged one.
        donor = parts.map((_, c) => {
          const m = merges.find(({ a }) => a === c);
          return m && membersOf(m.b).length > membersOf(m.a).length ? m.b : c;
        }),
        kept = parts.map((_, c) => c).filter((c) => !into.has(c)),
        old = subs;
      labels = labels.map((l) => kept.indexOf(into.get(l) ?? l));
      reshape(kept.map((c) => donor[c]));
      parts = kept.map((_, c) =>
        fitGaussian(
          z,
          labels.map((l) => Number(l === c)),
          prior,
        ),
      );
      const touched = new Set(merges.map(({ a }) => a));
      subs = kept.map((p, c) =>
        touched.has(p) ? newPair(membersOf(c)) : old[p],
      );
      counts.push(parts.length);
      say(
        "merge",
        "merge",
        `합쳐서 군집이 ${parts.length}개가 됩니다.`,
        { labels, focus: [], metric: [...counts] },
        picture(),
      );
      return true;
    };
  for (let round = 1; round <= o.iterations; round++) {
    const loss = learn(o.epochs),
      next = mStep(),
      moved = changedShare(next, labels);
    labels = next;
    learnSubs(o.epochs);
    const seen = picture();
    say(
      moved ? "assign" : "maximization",
      "train",
      moved
        ? `신경망이 정규분포의 소속을 배우고, 점 ${Math.round(moved * n)}개가 옮겨 갑니다.`
        : "배운 소속으로 정규분포의 평균과 퍼짐을 다시 잽니다.",
      { labels },
      { ...seen, facts: { ...seen.facts, 차례: round, "소속 오차": loss } },
    );
    if (round === o.iterations) break;
    const changed = round % 2 ? splitRound(round) : mergeRound(round);
    if (!changed)
      say(
        "test",
        "keep",
        round % 2
          ? "둘로 나눌 만한 군집이 없습니다."
          : "하나로 합칠 만한 짝이 없습니다.",
        {},
        { table: table() },
      );
  }
  conclude(
    session,
    labels,
    parts.map((g) => g.mean),
    (count) => `나누고 합친 끝에 군집 ${count}개가 남았습니다.`,
  );
};
