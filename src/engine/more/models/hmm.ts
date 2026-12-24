/**
 * Clustering of whole time series with a mixture of hidden Markov models.
 * P. Smyth (1997), Clustering sequences with hidden Markov models, NIPS 9, 648–654:
 * 1. fit one HMM to every series; 2. compare them by log-likelihood, L(Sᵢ|Mⱼ) made
 * symmetric; 3. hierarchical clustering with the farthest pair into K groups; 4. fit one HMM
 * per group; 5. EM on the mixture of the K models, i.e. Baum–Welch where every series
 * counts with its posterior probability.
 * Choices here: one channel with a Gaussian per state; states start from K-Means on the
 * values (quantile start, so nothing is random) plus one imagined transition of each kind;
 * likelihoods are per time step, so that series of different length compare; variances have
 * a floor; the paper's cross-validated choice of K is left out.
 */
import type { MoreEngine } from "../spec";
import type { Dataset } from "../../dataset";
import type { Point } from "../../types";
import { milestone, narrator, wholeK } from "../kit";
import { argmax, LOG_2PI, posterior } from "../mixture/common";
import { changes, keeps, range, sum } from "./common";

export interface Hmm {
  start: number[];
  /** move[from][to]. */
  move: number[][];
  means: number[];
  variances: number[];
}
export interface Counts {
  start: number[];
  move: number[][];
  mass: number[];
  first: number[];
  second: number[];
}
/** Scaled forward–backward pass. Adds `weight` times the expected counts to `into`. */
export function scan(x: number[], h: Hmm, into?: Counts, weight = 1): number {
  const T = x.length,
    m = h.start.length,
    alpha = new Float64Array(T * m),
    b = new Float64Array(T * m),
    scale = new Float64Array(T),
    norm = h.variances.map((v) => -0.5 * (LOG_2PI + Math.log(v)));
  let logLikelihood = 0;
  for (let t = 0; t < T; t++) {
    let top = -Infinity;
    for (let s = 0; s < m; s++) {
      b[t * m + s] = norm[s] - (x[t] - h.means[s]) ** 2 / (2 * h.variances[s]);
      if (b[t * m + s] > top) top = b[t * m + s];
    }
    let c = 0;
    for (let s = 0; s < m; s++) {
      b[t * m + s] = Math.exp(b[t * m + s] - top);
      let from = t ? 0 : h.start[s];
      if (t)
        for (let q = 0; q < m; q++)
          from += alpha[(t - 1) * m + q] * h.move[q][s];
      alpha[t * m + s] = from * b[t * m + s];
      c += alpha[t * m + s];
    }
    if (!(c > 0)) return -Infinity;
    for (let s = 0; s < m; s++) alpha[t * m + s] /= c;
    scale[t] = c;
    logLikelihood += Math.log(c) + top;
  }
  if (!into || !(weight > 0)) return logLikelihood;
  let beta = Array(m).fill(1) as number[];
  for (let t = T - 1; t >= 0; t--) {
    for (let s = 0; s < m; s++) {
      const g = weight * alpha[t * m + s] * beta[s];
      into.mass[s] += g;
      into.first[s] += g * x[t];
      into.second[s] += g * x[t] * x[t];
      if (!t) into.start[s] += g;
    }
    if (!t) break;
    const next = Array(m).fill(0) as number[];
    for (let q = 0; q < m; q++)
      for (let s = 0; s < m; s++) {
        const v = (h.move[q][s] * b[t * m + s] * beta[s]) / scale[t];
        next[q] += v;
        into.move[q][s] += weight * alpha[(t - 1) * m + q] * v;
      }
    beta = next;
  }
  return logLikelihood;
}
const emptyCounts = (m: number): Counts => ({
  start: Array(m).fill(0) as number[],
  move: range(m).map(() => Array(m).fill(0) as number[]),
  mass: Array(m).fill(0) as number[],
  first: Array(m).fill(0) as number[],
  second: Array(m).fill(0) as number[],
});
const shares = (v: number[], old: number[]) => {
  const total = sum(v);
  return total > 1e-12 ? v.map((x) => x / total) : old;
};
export const reestimate = (c: Counts, old: Hmm, floor: number): Hmm => {
  const used = c.mass.map((v) => v > 1e-10),
    means = old.means.map((v, s) => (used[s] ? c.first[s] / c.mass[s] : v));
  return {
    start: shares(c.start, old.start),
    move: c.move.map((row, q) => shares(row, old.move[q])),
    means,
    variances: old.variances.map((v, s) =>
      used[s] ? Math.max(floor, c.second[s] / c.mass[s] - means[s] ** 2) : v,
    ),
  };
};
/** One Baum–Welch step over weighted series; also the likelihood before the step. */
export function baumWelch(
  series: number[][],
  weights: number[],
  h: Hmm,
  floor: number,
) {
  const c = emptyCounts(h.start.length);
  let logLikelihood = 0;
  series.forEach((x, i) => {
    if (weights[i] > 1e-12)
      logLikelihood += weights[i] * scan(x, h, c, weights[i]);
  });
  return { model: reestimate(c, h, floor), logLikelihood };
}
/** Start: K-Means on the bare values, then counted transitions. */
export function firstHmm(series: number[][], m: number, floor: number): Hmm {
  const values = series.flat().sort((a, b) => a - b);
  let means = range(m).map(
    (s) =>
      values[
        Math.min(values.length - 1, Math.floor(((s + 0.5) / m) * values.length))
      ],
  );
  const state = (v: number) => {
    let best = 0;
    means.forEach((c, s) => {
      if (Math.abs(v - c) < Math.abs(v - means[best])) best = s;
    });
    return best;
  };
  for (let t = 0; t < 20; t++) {
    const total = Array(m).fill(0) as number[],
      count = Array(m).fill(0) as number[];
    for (const v of values) {
      const s = state(v);
      total[s] += v;
      count[s]++;
    }
    means = means.map((c, s) => (count[s] ? total[s] / count[s] : c));
  }
  const c = emptyCounts(m);
  c.start.fill(1);
  c.move.forEach((row) => row.fill(1));
  for (const x of series)
    x.forEach((v, t) => {
      const s = state(v);
      c.mass[s]++;
      c.first[s] += v;
      c.second[s] += v * v;
      if (t) c.move[state(x[t - 1])][s]++;
      else c.start[s]++;
    });
  const old: Hmm = {
    start: [],
    move: range(m).map(() => []),
    means,
    variances: means.map(() => floor),
  };
  return reestimate(c, old, floor);
}
export function fitHmm(
  series: number[][],
  m: number,
  floor: number,
  rounds: number,
) {
  let h = firstHmm(series, m, floor),
    before = -Infinity;
  const ones = series.map(() => 1),
    size = sum(series.map((s) => s.length));
  for (let t = 0; t < rounds; t++) {
    const next = baumWelch(series, ones, h, floor);
    if (next.logLikelihood - before <= 1e-6 * size) break;
    before = next.logLikelihood;
    h = next.model;
  }
  return h;
}
/** Farthest-pair linkage down to k groups; the merges in order. */
export function mergeToK(distance: number[][], k: number) {
  const n = distance.length,
    d = distance.map((row) => Float64Array.from(row)),
    alive = Array(n).fill(true) as boolean[],
    near = Array(n).fill(-1) as number[],
    merges: { a: number; b: number; height: number }[] = [];
  const search = (i: number) => {
    near[i] = -1;
    for (let j = 0; j < n; j++)
      if (j !== i && alive[j] && (near[i] < 0 || d[i][j] < d[i][near[i]]))
        near[i] = j;
  };
  range(n).forEach(search);
  for (let left = n; left > k; left--) {
    let a = -1;
    for (let i = 0; i < n; i++)
      if (alive[i] && near[i] >= 0 && (a < 0 || d[i][near[i]] < d[a][near[a]]))
        a = i;
    const [keep, gone] = [Math.min(a, near[a]), Math.max(a, near[a])];
    merges.push({ a: keep, b: gone, height: d[keep][gone] });
    alive[gone] = false;
    for (let j = 0; j < n; j++)
      if (alive[j] && j !== keep)
        d[keep][j] = d[j][keep] = Math.max(d[keep][j], d[gone][j]);
    for (let i = 0; i < n; i++)
      if (alive[i] && (i === keep || near[i] === keep || near[i] === gone))
        search(i);
  }
  return merges;
}
function seriesOf(points: Point[], input?: Dataset) {
  if (input?.kind !== "timeseries")
    throw new Error("시계열 데이터가 필요합니다.");
  if (input.series.length !== points.length || points.length < 2)
    throw new Error("시계열이 둘 이상 필요합니다.");
  if (input.series.some((s) => s.values.length < 2))
    throw new Error("시계열마다 값이 두 개 이상 필요합니다.");
  return input.series.map((s) => s.values);
}
export const poolVariance = (series: number[][]) => {
  const all = series.flat(),
    mean = sum(all) / all.length;
  return sum(all.map((v) => (v - mean) ** 2)) / all.length;
};
export const hmmMixture: MoreEngine = (points, o, r, input) => {
  const series = seriesOf(points, input),
    n = series.length,
    k = wholeK(o, n),
    m = o.hidden,
    say = narrator(r),
    floor = Math.max(1e-10, 1e-3 * poolVariance(series));
  if (!Number.isSafeInteger(m) || m < 1)
    throw new Error("상태 수는 1 이상의 정수여야 합니다.");
  const table = (models: Hmm[], title: string, first = "군집") => ({
    title,
    columns: [first, "상태", "평균", "퍼짐 σ", "머무를 확률"],
    rows: models.flatMap((h, c) =>
      h.means.map((v, s) => [
        c + 1,
        s + 1,
        v,
        Math.sqrt(h.variances[s]),
        h.move[s][s],
      ]),
    ),
  });
  say(
    "initialize",
    "start",
    `시계열 ${n}개를 읽습니다. 저마다 숨은 상태 ${m}개를 오간다고 봅니다.`,
    { metricName: "로그우도" },
  );
  const own: Hmm[] = [];
  series.forEach((x, i) => {
    own.push(fitHmm([x], m, floor, o.epochs));
    if (i < 8 || i === n - 1 || milestone(i + 1, 8))
      say(
        "visit",
        "single",
        `${i + 1}번 시계열만 보고 상태의 높이와 옮겨 가는 확률을 배웁니다.`,
        { focus: [i] },
        {
          bars: { title: `${i + 1}번 시계열`, values: x },
          table: table([own[i]], `${i + 1}번 시계열의 모형`, "모형"),
        },
      );
  });
  // score[i][j]: how well model j explains series i, per time step.
  const score = series.map((x) => own.map((h) => scan(x, h) / x.length)),
    worst = score
      .flat()
      .reduce((a, v) => (Number.isFinite(v) ? Math.min(a, v) : a), 0),
    safe = (v: number) => (Number.isFinite(v) ? v : worst),
    distance = score.map((row, i) =>
      row.map((_, j) =>
        i === j ? 0 : -(safe(score[i][j]) + safe(score[j][i])) / 2,
      ),
    );
  say(
    "distance",
    "compare",
    "모형을 서로 바꿔 끼워 상대 시계열이 나올 확률을 잽니다. 확률이 낮을수록 멉니다.",
    { focus: [] },
    {
      bars: undefined,
      table: undefined,
      // Every later step would carry a large table, so only small ones are drawn.
      ...(n <= 60 && {
        matrix: {
          title: "시계열 사이의 거리 (바꿔 끼운 로그우도의 부호를 바꾼 값)",
          values: distance,
        },
      }),
    },
  );
  const merges = mergeToK(distance, k);
  // Colours: a pair takes a new one, a larger group keeps its own; survivors come first.
  const group = range(n),
    colour = Array(n).fill(-1) as number[],
    size = Array(n).fill(1) as number[];
  let fresh = 0;
  const history = merges.map((e) => {
    const both = group.flatMap((g, i) => (g === e.a || g === e.b ? [i] : []));
    group.forEach((g, i) => {
      if (g === e.b) group[i] = e.a;
    });
    const keep = size[e.b] > size[e.a] ? e.b : e.a,
      other = keep === e.a ? e.b : e.a;
    colour[e.a] =
      colour[keep] >= 0
        ? colour[keep]
        : colour[other] >= 0
          ? colour[other]
          : fresh++;
    size[e.a] += size[e.b];
    return { both, colours: group.map((g) => colour[g]) };
  });
  const cut = [...new Set(group)];
  cut.forEach((g) => {
    if (colour[g] < 0) colour[g] = fresh++;
  });
  const name = Array(fresh).fill(-1) as number[];
  cut.forEach((g, c) => (name[colour[g]] = c));
  let spare = cut.length;
  name.forEach((v, c) => {
    if (v < 0) name[c] = spare++;
  });
  merges.forEach((e, t) => {
    const left = n - t - 1;
    if (left > 30 && !milestone(t + 1)) return;
    say(
      "merge",
      "merge",
      `가장 먼 짝도 서로 잘 설명하는 두 무리를 합칩니다. 거리 ${e.height.toFixed(2)}, 무리 ${left}개`,
      {
        labels: history[t].colours.map((c) => (c < 0 ? -2 : name[c])),
        focus: history[t].both,
      },
    );
  });
  let labels = group.map((g) => name[colour[g]]);
  const members = cut.map((_, c) =>
    labels.flatMap((l, i) => (l === c ? [i] : [])),
  );
  let models = members.map((ids) =>
      fitHmm(
        ids.map((i) => series[i]),
        m,
        floor,
        o.epochs,
      ),
    ),
    weights = members.map((ids) => ids.length / n);
  members.forEach((ids, c) => {
    say(
      "prototype",
      "group",
      `${c + 1}번 무리의 시계열 ${ids.length}개를 함께 써서 모형 하나를 배웁니다.`,
      { labels, focus: ids },
      {
        matrix: undefined,
        table: table(models.slice(0, c + 1), "군집별 모형"),
      },
    );
  });
  const E = () =>
    posterior(
      series.map((x) =>
        models.map((h, c) => Math.log(weights[c]) + scan(x, h)),
      ),
    );
  const objective: number[] = [];
  let e = E(),
    converged = false;
  const stages = [{ e, models, weights }];
  for (let t = 0; t < o.iterations && !converged; t++) {
    const resp = e.responsibilities;
    weights = models.map((_, c) => sum(resp.map((row) => row[c])) / n);
    models = models.map(
      (h, c) =>
        baumWelch(
          series,
          resp.map((row) => row[c]),
          h,
          floor,
        ).model,
    );
    const before = e.logLikelihood;
    e = E();
    stages.push({ e, models, weights });
    converged = Math.abs(e.logLikelihood - before) <= o.tolerance * n;
  }
  // A model that lost every series would leave a gap in the numbers.
  const final = e.responsibilities.map(argmax),
    owned = [...new Set(final)].sort((a, b) => a - b),
    rank = models.map((_, c) =>
      owned.includes(c)
        ? owned.indexOf(c)
        : owned.length + range(c).filter((q) => !owned.includes(q)).length,
    ),
    order = rank.map((_, c) => rank.indexOf(c));
  stages.forEach((s, t) => {
    objective.push(s.e.logLikelihood);
    if (!keeps(t, stages.length - 1)) return;
    if (t)
      say(
        "maximization",
        "mstep",
        "소속 확률만큼 시계열을 반영해 군집마다 상태의 높이와 옮겨 가는 확률을 고칩니다.",
        { focus: [] },
        {
          table: table(
            order.map((c) => s.models[c]),
            "군집별 모형",
          ),
        },
      );
    const next = s.e.responsibilities.map((row) => rank[argmax(row)]),
      moved = changes(next, labels);
    labels = next;
    say(
      "expectation",
      "estep",
      `시계열마다 어느 모형에서 나왔을지 확률을 구합니다. ${moved ? `${moved}개가 군집을 바꿉니다.` : "바뀐 시계열은 없습니다."} 로그우도 ${s.e.logLikelihood.toFixed(2)}`,
      {
        labels,
        focus: [],
        responsibilities: s.e.responsibilities.map((row) =>
          order.map((c) => row[c]),
        ),
        metric: [...objective],
      },
      { facts: { 반복: t, 로그우도: s.e.logLikelihood } },
    );
  });
  const clusters = owned.length;
  say(
    "finish",
    "done",
    `시계열 ${n}개를 움직이는 방식이 다른 ${clusters}개 군집으로 나눴습니다.${converged ? "" : " 반복 한도에서 멈췄습니다."}`,
    { focus: [] },
    {},
    {
      clusters,
      objective: e.logLikelihood,
      iterations: stages.length - 1,
      converged: String(converged),
    },
  );
};
