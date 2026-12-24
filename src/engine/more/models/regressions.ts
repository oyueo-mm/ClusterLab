/**
 * Mixture of linear regressions. R. D. De Veaux (1989), Mixtures of linear regressions,
 * Computational Statistics & Data Analysis 8(3), 227–245; the same model as FLXMRglm
 * (gaussian) in F. Leisch's R package flexmix. y = aₖ + bₖx + ε, ε ~ N(0, σₖ²): only the
 * vertical coordinate is modelled, x is taken as given.
 * EM: weighted least squares for every line, then posterior probabilities.
 * Choices here: each start draws two points per line and gives every point to the line
 * with the smallest vertical distance (flexmix starts from random memberships); σₖ² is the
 * maximum-likelihood value, not flexmix's degrees-of-freedom version, so the likelihood
 * never falls; σₖ² has a floor (exact constrained M-step); no component is dropped.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { random } from "../../math";
import { rowsOf, wholeK } from "../kit";
import {
  EMPTY,
  fit,
  LOG_2PI,
  percent,
  replay,
  type Mixture,
} from "../mixture/common";
import { range } from "./common";

export interface RegressionModel {
  weights: number[];
  /** [intercept, slope] of each line. */
  lines: [number, number][];
  variances: number[];
}
/** Weighted least squares; a vertical or empty cloud gets a flat line. */
export function weightedLine(
  rows: number[][],
  w: ArrayLike<number>,
): { line: [number, number]; variance: number; total: number } {
  let total = 0,
    mx = 0,
    my = 0;
  rows.forEach(([x, y], i) => {
    total += w[i];
    mx += w[i] * x;
    my += w[i] * y;
  });
  if (!(total > 0)) return { line: [0, 0], variance: 0, total };
  mx /= total;
  my /= total;
  let xx = 0,
    xy = 0,
    yy = 0;
  rows.forEach(([x, y], i) => {
    xx += w[i] * (x - mx) ** 2;
    xy += w[i] * (x - mx) * (y - my);
    yy += w[i] * (y - my) ** 2;
  });
  const slope = xx > 1e-14 * total ? xy / xx : 0;
  return {
    line: [my - slope * mx, slope],
    variance: Math.max(0, yy - slope * xy) / total,
    total,
  };
}
export const residual = ([x, y]: number[], [a, b]: [number, number]) =>
  y - a - b * x;
export function regressionMixture(
  rows: number[][],
  k: number,
): Mixture<RegressionModel> {
  const n = rows.length,
    all = weightedLine(
      rows,
      rows.map(() => 1),
    ),
    my = rows.reduce((s, r) => s + r[1], 0) / n,
    // A line may not hug its points closer than a hundredth of the spread of y.
    floor = Math.max(
      1e-10,
      (1e-4 * rows.reduce((s, r) => s + (r[1] - my) ** 2, 0)) / n,
    );
  return {
    start(seed) {
      const rng = random(seed),
        seeds: number[] = [];
      const lines = range(k).map((): [number, number] => {
        for (let tries = 0; tries < 50; tries++) {
          const i = Math.floor(rng() * n),
            j = Math.floor(rng() * n);
          if (Math.abs(rows[i][0] - rows[j][0]) < 1e-9) continue;
          seeds.push(i, j);
          const slope = (rows[i][1] - rows[j][1]) / (rows[i][0] - rows[j][0]);
          return [rows[i][1] - slope * rows[i][0], slope];
        }
        return all.line;
      });
      return {
        seeds,
        responsibilities: rows.map((row) => {
          const far = lines.map((l) => Math.abs(residual(row, l))),
            near = far.indexOf(Math.min(...far));
          return far.map((_, j) => +(j === near));
        }),
      };
    },
    maximize(resp, old) {
      const model: RegressionModel = { weights: [], lines: [], variances: [] };
      range(k).forEach((j) => {
        const one = weightedLine(
          rows,
          resp.map((row) => row[j]),
        );
        const empty = one.total < EMPTY;
        model.weights.push(one.total / n);
        model.lines.push(empty ? (old?.lines[j] ?? all.line) : one.line);
        model.variances.push(
          Math.max(
            floor,
            empty ? (old?.variances[j] ?? all.variance) : one.variance,
          ),
        );
      });
      return model;
    },
    joint: (m) =>
      rows.map((row) =>
        m.lines.map(
          (line, j) =>
            Math.log(m.weights[j]) -
            0.5 *
              (LOG_2PI +
                Math.log(m.variances[j]) +
                residual(row, line) ** 2 / m.variances[j]),
        ),
      ),
  };
}
export const regressions: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input).map((row) => [row[0], row[1] ?? 0]),
    k = wholeK(o, rows.length),
    runs = Math.max(1, Math.trunc(o.runs)),
    f = fit(regressionMixture(rows, k), o, runs);
  // Given rows and canvas share their axes; both maps are straight lines.
  const lo = [0, 1].map((a) => Math.min(...rows.map((v) => v[a]))),
    hi = [0, 1].map((a) => Math.max(...rows.map((v) => v[a]))),
    screenOf = (a: 0 | 1, key: "x" | "y") => {
      const p = points[rows.findIndex((v) => v[a] === lo[a])][key],
        q = points[rows.findIndex((v) => v[a] === hi[a])][key];
      return (v: number) =>
        hi[a] > lo[a] ? p + ((q - p) * (v - lo[a])) / (hi[a] - lo[a]) : p;
    },
    sx = screenOf(0, "x"),
    sy = screenOf(1, "y"),
    from = lo[0],
    to = hi[0] > lo[0] ? hi[0] : lo[0] + 0.1;
  /** The visible part of a line, moved up by `shift`. */
  const stroke = ([a, b]: [number, number], shift = 0): Point[] => {
    const margin = 0.15 * (hi[1] - lo[1] || 1),
      bottom = lo[1] - margin,
      top = hi[1] + margin;
    let [x1, x2] = [from, to];
    if (b !== 0) {
      const at = [bottom, top].map((y) => (y - a - shift) / b);
      x1 = Math.max(x1, Math.min(...at));
      x2 = Math.min(x2, Math.max(...at));
    }
    if (!(x2 > x1)) return [];
    return [x1, x2].map((x) => ({ x: sx(x), y: sy(a + shift + b * x) }));
  };
  const drawn = (m: RegressionModel, order: number[], alive: number[]) =>
    order.flatMap((j, label) =>
      alive.includes(j)
        ? [0, -2, 2]
            .map((s) => ({
              label,
              dashed: s !== 0,
              points: stroke(m.lines[j], s * Math.sqrt(m.variances[j])),
            }))
            .filter((c) => c.points.length)
        : [],
    );
  replay(
    r,
    f,
    {
      k,
      metricName: "로그우도",
      opening: `점을 두 개씩 뽑아 첫 직선 ${k}개를 긋습니다.`,
      assign: "점마다 위아래로 가장 가까운 직선에 넣습니다.",
      describeE: (_t, moved, value) =>
        `위아래 오차로 직선마다의 소속 확률을 구합니다. ${
          moved ? `점 ${moved}개가 직선을 바꿉니다.` : "바뀐 점은 없습니다."
        } 로그우도 ${value.toFixed(2)}`,
      describeM: (t) =>
        t
          ? "소속 확률을 무게로 삼아 직선을 다시 맞춥니다. 점선은 퍼짐의 두 배입니다."
          : "직선마다 자기 점의 위아래 오차 제곱이 가장 작도록 맞춥니다.",
      view: (m, t, order, alive) => ({
        extra: {
          curves: [
            ...drawn(m, order, alive),
            // The vertical errors, while the lines still move a lot.
            ...(t < 3
              ? rows.map((row, i) => {
                  const p = f.posteriors[Math.max(0, t - 1)][i],
                    own = t ? p : f.first[i],
                    j = own.indexOf(Math.max(...own));
                  return {
                    points: [
                      points[i],
                      {
                        x: points[i].x,
                        y: sy(m.lines[j][0] + m.lines[j][1] * row[0]),
                      },
                    ],
                  };
                })
              : []),
          ],
          table: {
            title: "직선",
            columns: ["직선", "절편", "기울기", "퍼짐 σ", "비율"],
            rows: order.map((j, label) => [
              label + 1,
              m.lines[j][0],
              m.lines[j][1],
              Math.sqrt(m.variances[j]),
              percent(m.weights[j]),
            ]),
          },
        },
      }),
      closing: (clusters) => `점을 직선 ${clusters}개로 나눴습니다.`,
    },
    runs,
  );
};
