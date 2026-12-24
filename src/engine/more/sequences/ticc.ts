/**
 * TICC: D. Hallac, S. Vare, S. Boyd & J. Leskovec (2017), Toeplitz Inverse Covariance-Based
 * Clustering of Multivariate Time Series Data. KDD, 215–223.
 * Every time step is described by a short window. A cluster is a Gaussian over windows whose
 * inverse covariance Θ is block Toeplitz and sparse. Two steps alternate: a Viterbi path that
 * charges β for every change of cluster, and ADMM for each Θ. Read next to the authors' code
 * (davidhallac/TICC), which was read but not run; the test compares Θ with a separate numpy
 * and scipy solver and the path with a full search.
 * Choices made here: sensors are standardised first; the penalty is λ‖Θ‖₁ per cluster as in
 * the paper (the code scales it by the cluster size); the last w−1 steps have no full window,
 * cost nothing and keep the label before them; the start is a Gaussian mixture as in the
 * code, with one K-Means start; an empty cluster restarts from a random stretch of the
 * cluster with the largest covariance.
 */
import type { MoreEngine } from "../spec";
import type { Center } from "../../types";
import { random } from "../../math";
import { symmetricEigen } from "../../linalg";
import { compactLabels, meanOf, narrator, UNSEEN, wholeK } from "../kit";
import { streamOf, whole, scaleOf } from "../density/common";
import {
  argmax,
  cholesky,
  inverse,
  logDetOf,
  mahalanobis,
  LOG_2PI,
} from "../mixture/common";
import { bestKMeans, idsOf } from "../graph/common";

type Matrix = number[][];
/** Each full window as one row: the values of steps t, t+1, …, t+w−1. */
export const windowsOf = (rows: Matrix, w: number) =>
  Array.from({ length: rows.length - w + 1 }, (_, t) =>
    rows.slice(t, t + w).flat(),
  );
export function covarianceOf(rows: Matrix, ids: number[], mean: number[]) {
  const d = mean.length,
    s = mean.map(() => Array(d).fill(0) as number[]);
  for (const i of ids)
    for (let a = 0; a < d; a++)
      for (let b = 0; b <= a; b++)
        s[a][b] += (rows[i][a] - mean[a]) * (rows[i][b] - mean[b]);
  for (let a = 0; a < d; a++)
    for (let b = 0; b <= a; b++) s[a][b] = s[b][a] = s[a][b] / ids.length;
  return s;
}
/** Averages the entries that a block Toeplitz matrix must share, then soft-thresholds them. */
export function toeplitzShrink(a: Matrix, sensors: number, shrink: number) {
  const w = a.length / sensors,
    z = a.map((row) => row.map(() => 0));
  for (let lag = 0; lag < w; lag++)
    for (let j = 0; j < sensors; j++)
      for (let k = lag ? 0 : j; k < sensors; k++) {
        let sum = 0;
        for (let l = 0; l + lag < w; l++)
          sum += a[(l + lag) * sensors + j][l * sensors + k];
        const mean = sum / (w - lag),
          v = Math.sign(mean) * Math.max(0, Math.abs(mean) - shrink);
        for (let l = 0; l + lag < w; l++) {
          const x = (l + lag) * sensors + j,
            y = l * sensors + k;
          z[x][y] = z[y][x] = v;
        }
      }
  return z;
}
/** −log det Θ + tr(SΘ) + penalty·‖Θ‖₁; infinite when Θ is not positive definite. */
export function graphLoss(theta: Matrix, s: Matrix, penalty: number) {
  let logDet: number;
  try {
    logDet = logDetOf(cholesky(theta));
  } catch {
    return Infinity;
  }
  let v = -logDet;
  theta.forEach((row, i) =>
    row.forEach((t, j) => (v += s[i][j] * t + penalty * Math.abs(t))),
  );
  return v;
}
/** Toeplitz graphical lasso by ADMM with ρ = 1. */
export function toeplitzLasso(
  s: Matrix,
  sensors: number,
  penalty: number,
  start?: Matrix,
  tolerance = 1e-6,
  most = 1000,
) {
  const d = s.length;
  let z = start ?? s.map((row) => row.map(() => 0)),
    u = s.map((row) => row.map(() => 0)),
    x = z,
    turns = 0;
  while (turns < most) {
    turns++;
    const { values, vectors } = symmetricEigen(
        s.map((row, i) => row.map((v, j) => z[i][j] - u[i][j] - v)),
      ),
      // The positive root of 1/x − x + e = 0 on every axis.
      root = values.map((e) => (e + Math.sqrt(e * e + 4)) / 2);
    x = s.map(() => Array(d).fill(0) as number[]);
    for (let i = 0; i < d; i++)
      for (let j = 0; j <= i; j++) {
        let v = 0;
        for (let q = 0; q < d; q++)
          v += vectors[i][q] * root[q] * vectors[j][q];
        x[i][j] = x[j][i] = v;
      }
    const next = toeplitzShrink(
      x.map((row, i) => row.map((v, j) => v + u[i][j])),
      sensors,
      penalty,
    );
    let gap = 0,
      moved = 0,
      size = 0;
    u = u.map((row, i) =>
      row.map((v, j) => {
        gap += (x[i][j] - next[i][j]) ** 2;
        moved += (next[i][j] - z[i][j]) ** 2;
        size += next[i][j] ** 2;
        return v + x[i][j] - next[i][j];
      }),
    );
    z = next;
    const limit = d * tolerance + tolerance * Math.sqrt(size);
    if (Math.sqrt(gap) <= limit && Math.sqrt(moved) <= limit) break;
  }
  // z has the exact pattern; x is positive definite even when ADMM stopped early.
  return { theta: Number.isFinite(graphLoss(z, s, 0)) ? z : x, turns };
}
/** Cheapest path through a table of costs when every change of column costs `penalty`. */
export function switchingPath(costs: Matrix, penalty: number) {
  const n = costs.length,
    k = costs[0].length,
    after = costs.map(() => Array(k).fill(0) as number[]);
  const lowest = (t: number, from: number) => {
    let best = from,
      value = costs[t][from] + after[t][from];
    for (let c = 0; c < k; c++) {
      const v = costs[t][c] + after[t][c] + penalty;
      if (v < value) {
        value = v;
        best = c;
      }
    }
    return { best, value };
  };
  for (let t = n - 2; t >= 0; t--)
    for (let c = 0; c < k; c++) after[t][c] = lowest(t + 1, c).value;
  const first = costs[0].map((v, c) => v + after[0][c]),
    path = [first.indexOf(Math.min(...first))];
  for (let t = 1; t < n; t++) path.push(lowest(t, path[t - 1]).best);
  return { path, cost: Math.min(...first) };
}
/** Hard labels of a full-covariance Gaussian mixture started from K-Means. */
export function mixtureStart(rows: Matrix, k: number, seed: number) {
  const n = rows.length,
    d = rows[0].length;
  let share: Matrix = bestKMeans(rows, k, seed, 100, 1).labels.map((l) =>
      Array.from({ length: k }, (_, c) => (c === l ? 1 : 0)),
    ),
    before = -Infinity;
  for (let turn = 0; turn < 100; turn++) {
    const parts = Array.from({ length: k }, (_, c) => {
      const weight = share.reduce((s, r) => s + r[c], 0) + 1e-12,
        mean = rows[0].map(
          (_, a) =>
            rows.reduce((s, x, i) => s + share[i][c] * x[a], 0) / weight,
        ),
        cov = mean.map((_, a) =>
          mean.map(
            (_, b) =>
              rows.reduce(
                (s, x, i) =>
                  s + share[i][c] * (x[a] - mean[a]) * (x[b] - mean[b]),
                0,
              ) /
                weight +
              (a === b ? 1e-6 : 0),
          ),
        ),
        l = cholesky(cov);
      return { mean, l, base: Math.log(weight / n) - logDetOf(l) / 2 };
    });
    let total = 0;
    share = rows.map((x) => {
      const logs = parts.map(
          (p) => p.base - (d * LOG_2PI + mahalanobis(p.l, x, p.mean)) / 2,
        ),
        top = Math.max(...logs),
        scaled = logs.map((v) => Math.exp(v - top)),
        sum = scaled.reduce((a, b) => a + b, 0);
      total += top + Math.log(sum);
      return scaled.map((v) => v / sum);
    });
    if (total / n - before < 1e-3) break;
    before = total / n;
  }
  return share.map(argmax);
}
export interface Regime {
  mean: number[];
  theta: Matrix;
}
/** Twice the negative log-likelihood of a window, constant left out. */
export function windowCost(x: number[], m: Regime, logDet: number) {
  let v = -logDet;
  for (let a = 0; a < x.length; a++) {
    let row = 0;
    for (let b = 0; b < x.length; b++)
      row += m.theta[a][b] * (x[b] - m.mean[b]);
    v += (x[a] - m.mean[a]) * row;
  }
  return v;
}
const correlation = (s: Matrix, a: number, b: number) =>
  s[a][b] / Math.sqrt(s[a][a] * s[b][b]);

export const ticc: MoreEngine = (points, o, r, input) => {
  const { rows, project } = streamOf(points, input),
    n = rows.length,
    sensors = rows[0].length,
    w = Math.min(whole(o.walkSteps, 1, "창 길이"), Math.max(1, n - 1)),
    k = wholeK(o, n - w + 1),
    rounds = whole(o.iterations, 1, "반복 횟수"),
    say = narrator(r),
    rng = random(o.seed + 1);
  if (!(o.lambda > 0) || !Number.isFinite(o.lambda))
    throw new Error("희소 벌점 λ는 0보다 커야 합니다.");
  if (!(o.cost >= 0) || !Number.isFinite(o.cost))
    throw new Error("전환 벌점 β는 0 이상이어야 합니다.");
  if (w * sensors > 40)
    throw new Error("창 길이와 센서 수의 곱은 40 이하여야 합니다.");
  const middle = meanOf(
      rows,
      rows.map((_, i) => i),
    ),
    spread = middle.map(
      (m, j) =>
        Math.sqrt(rows.reduce((s, x) => s + (x[j] - m) ** 2, 0) / n) || 1,
    ),
    tidy = rows.map((x) => x.map((v, j) => (v - middle[j]) / spread[j])),
    windows = windowsOf(tidy, w),
    scale = scaleOf(points, rows);
  const chart = (labels: number[]) => ({
    title: "시간 순서로 본 첫째 센서",
    values: tidy.map((x) => x[0]),
    labels: [...labels],
  });
  /** Steps without a full window follow the step before them. */
  const extend = (path: number[]) =>
    rows.map((_, t) => path[Math.min(t, path.length - 1)]);
  let labels = rows.map(() => UNSEEN);
  say(
    "initialize",
    "windows",
    `센서마다 평균 0, 표준편차 1로 맞추고 이어진 ${w}개 시점을 한 창으로 묶습니다.`,
    { labels, metricName: "전체 비용" },
    { bars: chart(labels), facts: { 시점: n, 센서: sensors, 창: w } },
  );
  let path = mixtureStart(windows, k, o.seed);
  labels = extend(path);
  const changes = () => path.filter((c, t) => t && c !== path[t - 1]).length;
  say(
    "prototype",
    "mixture",
    `순서를 무시한 가우시안 혼합으로 첫 배정을 합니다. 군집이 ${changes()}번 바뀝니다.`,
    { labels },
    { bars: chart(labels), facts: { "군집이 바뀐 횟수": changes() } },
  );
  const regimes: (Regime | undefined)[] = Array(k).fill(undefined);
  const centers = (): Center[] =>
    regimes.flatMap((m, c) => {
      if (!m) return [];
      const s = inverse(m.theta),
        at = project(
          m.mean.slice(0, sensors).map((v, j) => v * spread[j] + middle[j]),
        ),
        q = Math.min(1, sensors - 1),
        sx = spread[0] * scale.x,
        sy = spread[q] * scale.y;
      return [
        {
          ...at,
          id: c,
          label: c,
          cov: [s[0][0] * sx * sx, s[0][q] * sx * sy, s[q][q] * sy * sy] as [
            number,
            number,
            number,
          ],
        },
      ];
    });
  const total = () =>
    path.reduce((s, c, t) => {
      const m = regimes[c]!;
      return s + windowCost(windows[t], m, logDetOf(cholesky(m.theta)));
    }, 0) +
    o.cost * changes() +
    regimes.reduce(
      (s, m) =>
        s +
        (m
          ? o.lambda * m.theta.flat().reduce((a, v) => a + Math.abs(v), 0)
          : 0),
      0,
    );
  let round = 0,
    settled = false,
    revived = false;
  const metric: number[] = [];
  while (!settled && round < rounds) {
    round++;
    for (let c = 0; c < k; c++) {
      const ids = idsOf(path, c);
      if (!ids.length) {
        regimes[c] = undefined;
        continue;
      }
      const mean = meanOf(windows, ids),
        s = covarianceOf(windows, ids, mean),
        penalty = o.lambda / ids.length,
        old = regimes[c]?.theta,
        { theta, turns } = toeplitzLasso(s, sensors, penalty, old, 1e-5, 500);
      // Never trade a better matrix for one that ADMM left unfinished.
      const kept =
        old && graphLoss(old, s, penalty) < graphLoss(theta, s, penalty)
          ? old
          : theta;
      regimes[c] = { mean, theta: kept };
      const zero = kept.flat().filter((v) => Math.abs(v) < 1e-9).length;
      say(
        "maximization",
        "toeplitz",
        `${c + 1}번 군집의 창 ${ids.length}개로 센서와 시차 사이의 직접 관계를 다시 구합니다.`,
        { centers: centers(), focus: ids },
        {
          matrix: {
            title: `${c + 1}번 군집의 역공분산 (창 안의 시점과 센서)`,
            values: kept,
          },
          facts: { 반복: round, "ADMM 횟수": turns, "0이 된 칸": zero },
        },
      );
    }
    const dets = regimes.map((m) => (m ? logDetOf(cholesky(m.theta)) : 0)),
      costs = windows.map((x) =>
        regimes.map((m, c) => (m ? windowCost(x, m, dets[c]) : 1e12)),
      ),
      next = switchingPath(costs, o.cost).path;
    const moved = next.filter((c, t) => c !== path[t]).length,
      parts = round <= 2 ? Math.min(8, next.length) : 1;
    for (let p = 0; p < parts; p++) {
      const from = Math.floor((p * next.length) / parts),
        to = Math.floor(((p + 1) * next.length) / parts);
      path = [...path];
      for (let t = from; t < to; t++) path[t] = next[t];
      labels = extend(path);
      if (p === parts - 1) metric.push(total());
      say(
        "assign",
        "viterbi",
        parts > 1
          ? `${from + 1}~${to}번째 시점을 가장 싼 경로에 맞춥니다. 군집을 바꿀 때마다 ${o.cost}만큼 더 듭니다.`
          : `${round}번째로 경로를 다시 찾아 ${moved}개 시점을 옮깁니다. 군집이 ${changes()}번 바뀝니다.`,
        {
          labels,
          focus: Array.from({ length: to - from }, (_, i) => from + i),
          metric: [...metric],
        },
        {
          bars: chart(labels),
          facts: {
            반복: round,
            "옮긴 시점": moved,
            "군집이 바뀐 횟수": changes(),
          },
        },
      );
    }
    settled = moved === 0;
    const empty = Array.from({ length: k }, (_, c) => c).filter(
      (c) => !path.includes(c),
    );
    if (empty.length && !settled && round < rounds) {
      const sizeOf = (m: Regime) => Math.hypot(...inverse(m.theta).flat());
      const wide = regimes
        .flatMap((m, c) => (m && path.includes(c) ? [{ c, v: sizeOf(m) }] : []))
        .sort((a, b) => b.v - a.v);
      empty.forEach((c, e) => {
        const own = idsOf(path, wide[e % wide.length].c);
        if (own.length < 2) return;
        const from = own[Math.floor(rng() * own.length)],
          stretch = Math.max(
            1,
            Math.min(20, Math.floor(windows.length / (2 * k))),
          );
        path = path.map((l, t) => (t >= from && t < from + stretch ? c : l));
        // Its old matrix describes windows it no longer holds.
        regimes[c] = undefined;
        revived = true;
      });
      labels = extend(path);
      say(
        "split",
        "revive",
        "빈 군집이 생겨 가장 넓게 퍼진 군집의 한 구간을 떼어 줍니다.",
        { labels, focus: [] },
        { bars: chart(labels) },
      );
    }
  }
  const final = compactLabels(labels),
    order = [...new Set(labels)],
    lagged = Math.min(1, w - 1);
  say(
    "finish",
    "done",
    settled
      ? `경로가 더 바뀌지 않습니다. 군집 ${order.length}개, 전환 ${changes()}번입니다.`
      : `정한 횟수를 채워 멈춥니다. 군집 ${order.length}개, 전환 ${changes()}번입니다.`,
    {
      labels: final,
      focus: [],
      centers: centers()
        .filter((c) => order.includes(c.label!))
        .map((c) => ({
          ...c,
          id: order.indexOf(c.label!),
          label: order.indexOf(c.label!),
        })),
    },
    {
      bars: chart(final),
      matrix: undefined,
      facts: { "군집이 바뀐 횟수": changes(), 반복: round },
      ...(sensors > 1
        ? {
            table: {
              title: "군집마다 첫째 센서와 둘째 센서의 상관",
              columns: ["군집", "시점", "같은 시점", "둘째가 한 시점 늦게"],
              rows: order.map((c, i) => {
                const s = inverse(regimes[c]!.theta);
                return [
                  i + 1,
                  labels.filter((l) => l === c).length,
                  correlation(s, 0, 1).toFixed(2),
                  lagged ? correlation(s, 0, sensors + 1).toFixed(2) : "-",
                ];
              }),
            },
          }
        : {}),
    },
    {
      clusters: order.length,
      switches: changes(),
      objective: metric.at(-1)!,
      converged: String(settled),
      revived: String(revived),
    },
  );
};
