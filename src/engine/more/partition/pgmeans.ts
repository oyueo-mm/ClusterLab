/**
 * PG-Means: Feng & Hamerly (2006), PG-means: learning the number of clusters in
 * data, NIPS 19. A Gaussian mixture is fitted by EM; data and model are projected
 * onto random lines and compared there by a Kolmogorov–Smirnov test. One rejected
 * line is enough to add a component; the search ends when no line rejects. Compared
 * with the ClustPy implementation (which uses a two-sample test on simulated rows).
 *
 * Because the model was fitted to the tested data, tabulated KS values are too
 * generous. The critical value is therefore simulated: data drawn from the current
 * model, refitted by a short EM and projected onto the same lines; the (1−α)
 * quantile of these distances is used. Simulated samples have at most 200 rows and
 * the value is rescaled by √(m/n). A new component is tried at ten places, five of
 * least density and five random. Every place gets 15 EM steps, the three with the
 * largest likelihood are fitted to the end, and the best of these is kept.
 */
import type { MoreEngine } from "../spec";
import type { Center, Point } from "../../types";
import { random } from "../../math";
import { narrator, normals, projector, rowsOf } from "../kit";
import { range } from "../centroid/common";
import {
  argmax,
  cholesky,
  floorCovariance,
  LOG_2PI,
  logDetOf,
  posterior,
  varianceFloor,
  weightedMean,
  weightedScatter,
} from "../mixture/common";
import {
  closeGaps,
  dot,
  ellipse,
  members,
  randomBasis,
  seedOf,
} from "./common";

export interface Mixture {
  weights: number[];
  means: number[][];
  covs: number[][][];
}
const jointOf = (rows: number[][], m: Mixture) => {
  const factors = m.covs.map(cholesky),
    head = factors.map(
      (l, j) =>
        Math.log(Math.max(1e-300, m.weights[j])) -
        0.5 * (rows[0].length * LOG_2PI + logDetOf(l)),
    );
  // Plain loops with one buffer: this is the hot spot of the bootstrap.
  const d = rows[0].length,
    z = new Float64Array(d);
  return rows.map((row) =>
    factors.map((l, j) => {
      const c = m.means[j];
      let q = 0;
      for (let a = 0; a < d; a++) {
        let v = row[a] - c[a];
        for (let b = 0; b < a; b++) v -= l[a][b] * z[b];
        z[a] = v / l[a][a];
        q += z[a] * z[a];
      }
      return head[j] - 0.5 * q;
    }),
  );
};
const expect = (rows: number[][], m: Mixture) => posterior(jointOf(rows, m));
function maximize(
  rows: number[][],
  resp: number[][],
  old: Mixture,
  floor: number,
): Mixture {
  const next: Mixture = { weights: [], means: [], covs: [] };
  old.weights.forEach((_, j) => {
    const w = new Array<number>(rows.length);
    let total = 0;
    for (let i = 0; i < rows.length; i++) total += w[i] = resp[i][j];
    if (total < 1e-8) {
      next.weights.push(total / rows.length);
      next.means.push(old.means[j]);
      next.covs.push(old.covs[j]);
      return;
    }
    const mean = weightedMean(rows, w, total);
    next.weights.push(total / rows.length);
    next.means.push(mean);
    next.covs.push(
      floorCovariance(weightedScatter(rows, w, mean, total), floor),
    );
  });
  return next;
}
/** EM from a given model; `path` holds every model on the way. */
export function em(
  rows: number[][],
  start: Mixture,
  limit: number,
  floor: number,
) {
  const path = [start],
    values: number[] = [];
  let e = expect(rows, start);
  values.push(e.logLikelihood);
  for (let t = 0; t < limit; t++) {
    const next = maximize(rows, e.responsibilities, path.at(-1)!, floor);
    e = expect(rows, next);
    path.push(next);
    values.push(e.logLikelihood);
    if (values.at(-1)! - values.at(-2)! <= 1e-5 * rows.length) break;
  }
  return {
    model: path.at(-1)!,
    path,
    values,
    responsibilities: e.responsibilities,
  };
}
/** Φ(z) by the rational Chebyshev fit of erfc in Numerical Recipes, |error| < 1.2e−7. */
export function normalCdf(z: number) {
  const x = Math.abs(z) / Math.SQRT2,
    t = 1 / (1 + 0.5 * x);
  const c = [
    -1.26551223, 1.00002368, 0.37409196, 0.09678418, -0.18628806, 0.27886807,
    -1.13520398, 1.48851587, -0.82215223, 0.17087277,
  ];
  const tail =
    (t * Math.exp(-x * x + c.reduceRight((s, v) => s * t + v, 0))) / 2;
  return z > 0 ? 1 - tail : tail;
}
/** The mixture seen along a unit vector: means wᵀμ and variances wᵀΣw. */
export const projectModel = (m: Mixture, w: number[]) => ({
  weights: m.weights,
  means: m.means.map((v) => dot(v, w)),
  deviations: m.covs.map((c) =>
    Math.sqrt(
      dot(
        w,
        c.map((row) => dot(row, w)),
      ),
    ),
  ),
});
/** Largest gap between the empirical distribution and the one-dimensional mixture. */
export function ksDistance(
  values: number[],
  m: ReturnType<typeof projectModel>,
) {
  const x = [...values].sort((a, b) => a - b),
    n = x.length;
  let gap = 0,
    at = x[0];
  x.forEach((v, i) => {
    let f = 0;
    for (let j = 0; j < m.weights.length; j++)
      f += m.weights[j] * normalCdf((v - m.means[j]) / m.deviations[j]);
    const d = Math.max((i + 1) / n - f, f - i / n);
    if (d > gap) {
      gap = d;
      at = v;
    }
  });
  return { gap, at };
}
function sample(m: Mixture, count: number, rng: () => number) {
  const normal = normals(rng),
    factors = m.covs.map(cholesky);
  return range(count).map(() => {
    let u = rng(),
      j = m.weights.findIndex((w) => (u -= w) < 0);
    if (j < 0) j = argmax(m.weights);
    const z = m.means[j].map(normal);
    return m.means[j].map((v, a) => {
      for (let b = 0; b <= a; b++) v += factors[j][a][b] * z[b];
      return v;
    });
  });
}
const SAMPLE = 200,
  PLACES = 10,
  SCREEN = 15,
  FINALISTS = 3;

export const pgmeans: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    place = projector(points, rows),
    say = narrator(r),
    rng = random(o.seed),
    floor = varianceFloor(rows),
    ones = rows.map(() => 1);
  if (!(o.significance > 0 && o.significance < 1))
    throw new Error("유의수준은 0과 1 사이여야 합니다.");
  // A full covariance needs d + 1 rows; more components than that mean nothing.
  const most = Math.max(1, Math.min(o.maxClusters, Math.floor(n / (d + 2))));
  const mean = weightedMean(rows, ones, n);
  let fitted = em(
    rows,
    {
      weights: [1],
      means: [mean],
      covs: [floorCovariance(weightedScatter(rows, ones, mean, n), floor)],
    },
    1,
    floor,
  );
  const labelsOf = (resp: number[][]) => resp.map(argmax);
  const draw = (m: Mixture, labels: number[]): Center[] =>
    m.means.map((c, label) => ({
      ...place(c),
      id: label,
      label,
      weight: m.weights[label],
      cov:
        d === 2
          ? [m.covs[label][0][0], m.covs[label][0][1], m.covs[label][1][1]]
          : ellipse(points, members(labels, label)),
    }));
  const show = (m: Mixture, resp: number[][]) => {
    const labels = labelsOf(resp);
    return { labels, centers: draw(m, labels), responsibilities: resp };
  };
  say(
    "initialize",
    "one",
    "모든 점을 정규분포 하나로 설명하는 데서 시작합니다.",
    {
      ...show(fitted.model, fitted.responsibilities),
      metric: [fitted.values.at(-1)!],
      metricName: "로그가능도",
    },
    { facts: { 성분: 1 } },
  );
  let accepted = false;
  for (;;) {
    const k = fitted.model.weights.length;
    const lines = range(o.runs).map(() => randomBasis(d, normals(rng))[0]);
    // Null distribution of the distance, with refitting (parametric bootstrap).
    const m = Math.min(n, SAMPLE),
      simulated: number[] = [],
      own = random(seedOf(o.seed, k));
    for (let b = 0; b < o.bootstrapSamples; b++) {
      const drawnRows = sample(fitted.model, m, own),
        refit = em(drawnRows, fitted.model, 10, floor).model;
      for (const w of lines)
        simulated.push(
          ksDistance(
            drawnRows.map((row) => dot(row, w)),
            projectModel(refit, w),
          ).gap,
        );
    }
    simulated.sort((a, b) => a - b);
    const critical =
      simulated[
        Math.min(
          simulated.length - 1,
          Math.ceil((1 - o.significance) * simulated.length) - 1,
        )
      ] * Math.sqrt(m / n);
    const gaps: number[] = [];
    let rejected = false;
    for (const w of lines) {
      const values = rows.map((row) => dot(row, w)),
        { gap, at } = ksDistance(values, projectModel(fitted.model, w));
      gaps.push(gap);
      rejected = gap > critical;
      const base = dot(mean, w),
        low = Math.min(...values) - base,
        high = Math.max(...values) - base,
        on = (t: number) => place(mean.map((v, j) => v + t * w[j]));
      const curves: { points: Point[]; dashed?: boolean }[] =
        d === 2 ? [{ points: [on(low), on(high)], dashed: !rejected }] : [];
      say(
        "test",
        "project",
        rejected
          ? `이 방향에서는 모델이 맞지 않습니다. 차이 ${gap.toFixed(3)}이 기준 ${critical.toFixed(3)}보다 큽니다.`
          : `무작위 방향으로 투영해 모델과 비교합니다. 차이 ${gap.toFixed(3)}은 기준 ${critical.toFixed(3)} 안입니다.`,
        {
          focus: rejected
            ? range(n)
                .sort(
                  (a, b) =>
                    Math.abs(values[a] - at) - Math.abs(values[b] - at) ||
                    a - b,
                )
                .slice(0, Math.max(1, Math.round(n / 24)))
            : [],
        },
        {
          curves,
          bars: {
            title: "투영 방향마다의 KS 거리",
            values: [...gaps],
            threshold: critical,
          },
          facts: { 성분: k, 투영: gaps.length, "KS 거리": gap, 기준: critical },
        },
      );
      if (rejected) break;
    }
    if (!rejected) {
      accepted = true;
      break;
    }
    if (k >= most) break;
    const density = posteriorTotals(rows, fitted.model),
      sparse = range(n).sort((a, b) => density[a] - density[b] || a - b);
    const candidates = [
      ...sparse.slice(0, PLACES / 2),
      ...range(PLACES / 2).map(() => Math.floor(rng() * n)),
    ];
    const old = fitted.model,
      shared = old.covs[0].map((row, a) =>
        row.map((_, b) => old.covs.reduce((s, c) => s + c[a][b] / k, 0)),
      );
    const from = (i: number): Mixture => ({
      weights: [...old.weights.map((w) => (w * k) / (k + 1)), 1 / (k + 1)],
      means: [...old.means, rows[i]],
      covs: [...old.covs, shared],
    });
    const promising = [...new Set(candidates)]
      .map((i) => ({
        i,
        value: em(rows, from(i), SCREEN, floor).values.at(-1)!,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, FINALISTS);
    let best: { fit: ReturnType<typeof em>; at: number } | undefined;
    for (const { i } of promising) {
      const fit = em(rows, from(i), 100, floor);
      if (!best || fit.values.at(-1)! > best.fit.values.at(-1)! + 1e-9)
        best = { fit, at: i };
    }
    const { fit, at } = best!,
      last = fit.path.length - 1;
    for (const t of range(last + 1)) {
      if (t > 3 && t !== last && t % 10) continue;
      const model = fit.path[t],
        resp =
          t === last
            ? fit.responsibilities
            : expect(rows, model).responsibilities;
      say(
        t ? "maximization" : "insert",
        t ? "fit" : "insert",
        t === 0
          ? `성분을 하나 더합니다. 후보 ${new Set(candidates).size}곳 중 가능도가 가장 커지는 곳입니다.`
          : t === last
            ? `성분 ${k + 1}개로 다시 맞춘 결과입니다. 로그가능도 ${fit.values[t].toFixed(1)}`
            : `모든 성분의 평균과 모양을 다시 맞춥니다. ${t}번째`,
        {
          ...show(model, resp),
          focus: t ? [] : [at],
          metric: [...r.state.metric, fit.values[t]],
        },
        {
          curves: [],
          ...(t ? {} : { bars: undefined }),
          facts: { 성분: k + 1, 로그가능도: fit.values[t] },
        },
      );
    }
    fitted = fit;
  }
  const { kept, labels } = closeGaps(labelsOf(fitted.responsibilities)),
    all = draw(fitted.model, labelsOf(fitted.responsibilities));
  say(
    "finish",
    "done",
    accepted
      ? `모든 방향에서 모델과 데이터가 맞습니다. 군집은 ${kept.length}개입니다.`
      : `성분 수 한도에 이르러 끝냅니다. 군집은 ${kept.length}개입니다.`,
    {
      labels,
      focus: [],
      centers: kept.map((c, label) => ({ ...all[c], id: label, label })),
      responsibilities: fitted.responsibilities.map((row) =>
        kept.map((c) => row[c]),
      ),
    },
    { curves: [] },
    { clusters: kept.length, logLikelihood: fitted.values.at(-1)! },
  );
};
/** log p(x) of every row. */
function posteriorTotals(rows: number[][], m: Mixture) {
  return jointOf(rows, m).map((logs) => {
    const top = Math.max(...logs);
    return top + Math.log(logs.reduce((s, v) => s + Math.exp(v - top), 0));
  });
}
