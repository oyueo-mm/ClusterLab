/**
 * Soft-DTW K-Means: M. Cuturi & M. Blondel (2017), Soft-DTW: a Differentiable Loss Function
 * for Time-Series. ICML, PMLR 70, 894–903.
 * soft-DTW replaces the minimum over warping paths by −γ log Σ exp(−cost/γ). Its gradient
 * comes from a backward pass and equals the expected alignment. Lloyd's loop: assign every
 * series to the centre with the smallest value, then move each centre to a soft-DTW
 * barycentre by minimising the size-normalised sum with L-BFGS, started from the old centre.
 * Checked against tslearn. Choices made here: one channel; every series is z-normalised;
 * seeding is k-means++ on the soft-DTW divergence (soft-DTW itself can be negative);
 * L-BFGS keeps five pairs and backtracks until the value drops (Armijo).
 */
import type { MoreEngine } from "../spec";
import type { Dataset } from "../../dataset";
import type { Point } from "../../types";
import { random } from "../../math";
import { compactLabels, narrator, wholeK } from "../kit";
import { whole } from "../density/common";
import { znShape } from "../../algorithms/kshape";

/** Value of soft-DTW, and with `slope` its gradient with respect to `x` and the alignment. */
export function softDtw(
  x: number[],
  y: number[],
  gamma: number,
  slope = false,
) {
  const m = x.length,
    n = y.length,
    w = n + 2,
    // One extra row and column on every side; the far ones serve the backward pass.
    cost = new Float64Array((m + 2) * w).fill(Infinity);
  cost[0] = 0;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) {
      const at = i * w + j,
        a = cost[at - w],
        b = cost[at - w - 1],
        c = cost[at - 1],
        low = Math.min(a, b, c),
        soft =
          low -
          gamma *
            Math.log(
              Math.exp((low - a) / gamma) +
                Math.exp((low - b) / gamma) +
                Math.exp((low - c) / gamma),
            );
      cost[at] = (x[i - 1] - y[j - 1]) ** 2 + soft;
    }
  const value = cost[m * w + n];
  if (!slope)
    return { value, gradient: [] as number[], alignment: [] as number[][] };
  const expect = new Float64Array((m + 2) * w),
    gradient = Array(m).fill(0) as number[];
  // Probability-weighted share of paths that reach the next cell from this one.
  const pass = (i: number, j: number, here: number) => {
    if (i > m || j > n) return 0;
    const next = i * w + j;
    return (
      expect[next] *
      Math.exp((cost[next] - (x[i - 1] - y[j - 1]) ** 2 - here) / gamma)
    );
  };
  for (let i = m; i >= 1; i--)
    for (let j = n; j >= 1; j--) {
      const at = i * w + j,
        here = cost[at];
      expect[at] =
        i === m && j === n
          ? 1
          : pass(i + 1, j, here) +
            pass(i, j + 1, here) +
            pass(i + 1, j + 1, here);
      gradient[i - 1] += 2 * expect[at] * (x[i - 1] - y[j - 1]);
    }
  return {
    value,
    gradient,
    alignment: Array.from({ length: m }, (_, i) =>
      Array.from({ length: n }, (_, j) => expect[(i + 1) * w + j + 1]),
    ),
  };
}
const dot = (a: number[], b: number[]) =>
  a.reduce((s, v, i) => s + v * b[i], 0);
/** Limited-memory BFGS with backtracking; `watch` sees every accepted point. */
export function minimise(
  f: (x: number[]) => { value: number; gradient: number[] },
  start: number[],
  iterations: number,
  watch: (x: number[], value: number, turn: number) => void = () => {},
) {
  let x = start,
    now = f(x);
  const pairs: { s: number[]; y: number[]; rho: number }[] = [];
  for (let turn = 1; turn <= iterations; turn++) {
    let q = now.gradient;
    const steps: number[] = [];
    for (let p = pairs.length - 1; p >= 0; p--) {
      steps[p] = pairs[p].rho * dot(pairs[p].s, q);
      q = q.map((v, i) => v - steps[p] * pairs[p].y[i]);
    }
    const last = pairs.at(-1),
      size = Math.sqrt(dot(now.gradient, now.gradient)),
      scale = last
        ? 1 / (last.rho * dot(last.y, last.y))
        : 1 / Math.max(1, size);
    q = q.map((v) => v * scale);
    pairs.forEach((p, i) => {
      const b = p.rho * dot(p.y, q);
      q = q.map((v, j) => v + (steps[i] - b) * p.s[j]);
    });
    const fall = -dot(now.gradient, q);
    if (!(fall < -1e-12)) break;
    let step = 1,
      next: typeof now | undefined,
      place = x;
    for (let halving = 0; halving < 20; halving++, step /= 2) {
      place = x.map((v, i) => v - step * q[i]);
      const trial = f(place);
      if (trial.value <= now.value + 1e-4 * step * fall) {
        next = trial;
        break;
      }
    }
    if (!next) break;
    const s = place.map((v, i) => v - x[i]),
      y = next.gradient.map((v, i) => v - now.gradient[i]),
      sy = dot(s, y);
    // Without positive curvature the pair would spoil the model of the surface.
    if (sy > 1e-12) {
      pairs.push({ s, y, rho: 1 / sy });
      if (pairs.length > 5) pairs.shift();
    }
    const gained = now.value - next.value;
    x = place;
    now = next;
    watch(x, now.value, turn);
    if (gained <= 1e-6 * Math.max(1, Math.abs(now.value))) break;
  }
  return { x, value: now.value };
}
/** Mean soft-DTW from a centre to the series, with its gradient. */
export const barycentreLoss =
  (series: number[][], gamma: number) => (centre: number[]) => {
    let value = 0;
    const gradient = centre.map(() => 0);
    for (const y of series) {
      const one = softDtw(centre, y, gamma, true);
      value += one.value / series.length;
      one.gradient.forEach((g, i) => (gradient[i] += g / series.length));
    }
    return { value, gradient };
  };
function seriesOf(points: Point[], input?: Dataset) {
  if (input?.kind !== "timeseries")
    throw new Error("시계열 데이터가 필요합니다.");
  if (input.series.length !== points.length || points.length < 2)
    throw new Error("시계열이 둘 이상 필요합니다.");
  // Lengths may differ: the alignment does not need equal ones.
  return input.series.map((s) => znShape(s.values));
}
export const softDtwKMeans: MoreEngine = (points, o, r, input) => {
  const series = seriesOf(points, input),
    n = series.length,
    k = wholeK(o, n),
    gamma = o.gamma,
    updates = whole(o.epochs, 1, "중심을 고치는 횟수"),
    rounds = whole(o.iterations, 1, "반복 횟수"),
    rng = random(o.seed),
    say = narrator(r);
  if (!(gamma >= 0.001) || !Number.isFinite(gamma))
    throw new Error("부드러움 γ는 0.001 이상이어야 합니다.");
  const value = (x: number[], y: number[]) => softDtw(x, y, gamma).value;
  let labels = series.map(() => -2);
  say(
    "initialize",
    "start",
    `시계열 ${n}개의 평균을 0, 표준편차를 1로 맞춥니다.`,
    { labels, metricName: "가까운 중심까지의 soft-DTW 합" },
  );
  // k-means++ on the divergence, which is zero only for equal series.
  const own = series.map((s) => value(s, s)),
    chosen = [Math.floor(rng() * n)];
  const gap = (i: number, c: number) =>
    Math.max(0, value(series[i], series[c]) - (own[i] + own[c]) / 2);
  let nearest = series.map((_, i) => gap(i, chosen[0]));
  const centreBars = (x: number[], c: number) => ({
    bars: {
      title: `${c + 1}번 중심 시계열`,
      values: x,
      labels: x.map(() => c),
    },
  });
  const announce = (c: number) =>
    say(
      "prototype",
      "seed",
      c
        ? `지금까지의 중심과 잘 맞지 않는 ${chosen[c] + 1}번 시계열을 ${c + 1}번 중심으로 뽑습니다.`
        : `${chosen[0] + 1}번 시계열을 첫 중심으로 뽑습니다.`,
      { focus: [chosen[c]] },
      centreBars(series[chosen[c]], c),
    );
  announce(0);
  while (chosen.length < k) {
    const total = nearest.reduce((a, b) => a + b, 0);
    if (!(total > 1e-12)) break;
    let best: { i: number; left: number[]; sum: number } | undefined;
    // Draw a few and keep the one that leaves the least, as scikit-learn does.
    for (let t = 0; t < 2 + Math.floor(Math.log(k)); t++) {
      let v = rng() * total,
        i = nearest.findIndex((d) => (v -= d) < 0);
      if (i < 0) i = nearest.indexOf(Math.max(...nearest));
      const left = nearest.map((d, j) => Math.min(d, gap(j, i))),
        sum = left.reduce((a, b) => a + b, 0);
      if (!best || sum < best.sum) best = { i, left, sum };
    }
    chosen.push(best!.i);
    nearest = best!.left;
    announce(chosen.length - 1);
  }
  let centres = chosen.map((i) => series[i]),
    settled = false,
    round = 0,
    objective = 0;
  const assign = (first: boolean) => {
    const previous = labels;
    labels = [...labels];
    objective = 0;
    const stride = Math.max(1, Math.ceil(n / 40));
    series.forEach((s, i) => {
      const values = centres.map((c) => value(c, s)),
        best = values.indexOf(Math.min(...values));
      labels[i] = best;
      objective += values[best];
      if (first && (i % stride === 0 || i === n - 1))
        say(
          "assign",
          "warp",
          `${i + 1}번 시계열을 늘이고 줄여 맞춰 보니 ${best + 1}번 중심과 가장 잘 맞습니다. 값 ${values[best].toFixed(2)}`,
          { labels, focus: [i] },
          {
            ...centreBars(centres[best], best),
            matrix: {
              title: `${best + 1}번 중심(행)과 ${i + 1}번 시계열(열)의 부드러운 정렬`,
              values: softDtw(centres[best], s, gamma, true).alignment,
            },
            facts: Object.fromEntries(
              values.map((v, c) => [`${c + 1}번 중심까지`, v]),
            ),
          },
        );
    });
    const moved = labels.filter((l, i) => l !== previous[i]).length;
    say(
      "assign",
      "assign",
      moved
        ? `모든 시계열을 가장 잘 맞는 중심에 넣습니다. ${moved}개가 군집을 옮겼습니다.`
        : "소속이 바뀐 시계열이 없습니다.",
      { labels, focus: [], metric: [...r.state.metric, objective] },
      { facts: { 반복: round, "soft-DTW 합": objective } },
    );
    return moved;
  };
  assign(true);
  while (!settled && round < rounds) {
    round++;
    centres = centres.map((centre, c) => {
      const members = series.flatMap((_, i) => (labels[i] === c ? [i] : []));
      if (!members.length) return centre;
      const loss = barycentreLoss(
        members.map((i) => series[i]),
        gamma,
      );
      let seen = 0;
      const result = minimise(loss, centre, updates, (x, v, turn) => {
        if (![1, 3, 8].includes(turn) || round > 3) return;
        seen = turn;
        say(
          "maximization",
          "barycentre",
          `${c + 1}번 중심을 기울기를 따라 옮겨 소속 시계열과 더 잘 맞춥니다. 평균 값 ${v.toFixed(2)}`,
          { focus: members },
          {
            ...centreBars(x, c),
            matrix: undefined,
            facts: { 반복: round, "고친 횟수": turn, "평균 soft-DTW": v },
          },
        );
      });
      if (!seen || round > 3)
        say(
          "maximization",
          "barycentre",
          `${c + 1}번 중심을 소속 시계열 ${members.length}개의 부드러운 평균으로 고칩니다.`,
          { focus: members },
          {
            ...centreBars(result.x, c),
            matrix: undefined,
            facts: { 반복: round, "평균 soft-DTW": result.value },
          },
        );
      return result.x;
    });
    settled = assign(false) === 0;
  }
  const final = compactLabels(labels),
    used = [...new Set(labels)],
    clusters = used.length;
  say(
    "finish",
    "done",
    settled
      ? `소속이 더 바뀌지 않아 군집 ${clusters}개로 마칩니다.`
      : `정한 횟수를 채워 군집 ${clusters}개로 멈춥니다.`,
    { labels: final, focus: [] },
    {
      bars: undefined,
      matrix: {
        title: "중심 시계열 (행: 군집, 열: 시각)",
        values: used
          .map((c) => ({ c: final[labels.indexOf(c)], x: centres[c] }))
          .sort((a, b) => a.c - b.c)
          .map((v) => v.x),
      },
    },
    { clusters, objective, converged: String(settled) },
  );
};
