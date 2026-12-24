/**
 * Mixture of Beta distributions with independent axes. Ji, Wu, Liu, Wang & Coombes
 * (2005), Applications of beta-mixture models in bioinformatics; several axes as in
 * Ma & Leijon (2011), whose variational treatment is not used here: this is plain EM.
 * The M-step solves the two digamma equations per axis by Newton's method.
 * Changes: 0 and 1 are moved in by 0.001, and a+b is limited to 2000 so that a
 * component cannot collapse onto one value.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import {
  digamma,
  EMPTY,
  fit,
  logGamma,
  nearestStart,
  randomRows,
  replay,
  screen,
  trigamma,
  type Mixture,
} from "./common";
import { projector, rowsOf, wholeK } from "../kit";

export const EDGE = 0.001,
  STRONGEST = 2000;
export type Shape = [number, number];
/** Average log density per unit weight, from the mean of log x and log(1−x). */
const score = ([a, b]: Shape, g: number, h: number) =>
  logGamma(a + b) - logGamma(a) - logGamma(b) + (a - 1) * g + (b - 1) * h;
/** Maximum-likelihood (a, b) from sufficient statistics, started at `from`. */
export function solveBeta(from: Shape, g: number, h: number): Shape {
  // The score is concave in (a, b), so damped Newton steps reach its only maximum.
  let [a, b] = from,
    value = score(from, g, h);
  for (let step = 0; step < 100; step++) {
    const common = digamma(a + b),
      ga = g - digamma(a) + common,
      gb = h - digamma(b) + common;
    const t = trigamma(a + b),
      haa = t - trigamma(a),
      hbb = t - trigamma(b),
      det = haa * hbb - t * t;
    const da = -(hbb * ga - t * gb) / det,
      db = -(haa * gb - t * ga) / det;
    let size = 1,
      next: Shape = [a, b],
      gain = -Infinity;
    // Halve the step until both stay positive and the score does not fall.
    for (; size > 1e-10; size /= 2) {
      next = [a + size * da, b + size * db];
      if (!(next[0] > 0 && next[1] > 0)) continue;
      gain = score(next, g, h) - value;
      if (gain >= 0) break;
    }
    if (!(gain >= 0)) break;
    [a, b] = next;
    value += gain;
    if (a + b > 4 * STRONGEST) break;
    if (Math.abs(size * da) < 1e-10 * a && Math.abs(size * db) < 1e-10 * b)
      break;
  }
  const total = a + b;
  if (total > STRONGEST)
    [a, b] = [(a * STRONGEST) / total, (b * STRONGEST) / total];
  return [a, b];
}
export interface BetaModel {
  weights: number[];
  /** shapes[component][axis] = (a, b). */
  shapes: Shape[][];
}
export const betaMean = ([a, b]: Shape) => a / (a + b);
export const betaVariance = ([a, b]: Shape) =>
  (a * b) / ((a + b) ** 2 * (a + b + 1));
export const inside = (rows: number[][]) =>
  rows.map((row) => row.map((v) => Math.min(1 - EDGE, Math.max(EDGE, v))));
export function betaMixture(x: number[][], k: number): Mixture<BetaModel> {
  const n = x.length,
    logs = x.map((row) => row.map((v) => Math.log(v))),
    rest = x.map((row) => row.map((v) => Math.log1p(-v)));
  return {
    start: nearestStart(x, k, randomRows),
    maximize(resp, old) {
      const model: BetaModel = { weights: [], shapes: [] };
      resp[0].forEach((_, j) => {
        const nk = resp.reduce((s, row) => s + row[j], 0);
        model.weights.push(nk / n);
        if (old && nk < EMPTY) {
          model.shapes.push(old.shapes[j]);
          return;
        }
        model.shapes.push(
          x[0].map((_v, axis) => {
            let m = 0,
              g = 0,
              h = 0;
            resp.forEach((row, i) => {
              m += (row[j] * x[i][axis]) / nk;
              g += (row[j] * logs[i][axis]) / nk;
              h += (row[j] * rest[i][axis]) / nk;
            });
            // Moment estimate as the Newton start.
            const v = resp.reduce(
              (s, row, i) => s + (row[j] * (x[i][axis] - m) ** 2) / nk,
              0,
            );
            const total = Math.min(
                STRONGEST,
                Math.max(0.05, (m * (1 - m)) / Math.max(v, 1e-12) - 1),
              ),
              found = solveBeta([m * total, (1 - m) * total], g, h),
              before = old?.shapes[j][axis];
            // Only a limited (a, b) can be worse than the last one; then keep that.
            return before && score(before, g, h) > score(found, g, h)
              ? before
              : found;
          }),
        );
      });
      return model;
    },
    joint(m) {
      const constant = m.shapes.map((shape, j) =>
        shape.reduce(
          (s, [a, b]) => s + logGamma(a + b) - logGamma(a) - logGamma(b),
          Math.log(m.weights[j]),
        ),
      );
      return x.map((_, i) =>
        m.shapes.map((shape, j) =>
          shape.reduce(
            (s, [a, b], axis) =>
              s + (a - 1) * logs[i][axis] + (b - 1) * rest[i][axis],
            constant[j],
          ),
        ),
      );
    },
  };
}
/** Closed line where the density is e^−drop of its peak; none without an inner peak. */
export function contour(sx: Shape, sy: Shape, drop: number): Point[] {
  if (Math.min(...sx, ...sy) <= 1) return [];
  const peak = ([a, b]: Shape) => (a - 1) / (a + b - 2),
    px = peak(sx),
    py = peak(sy);
  const log = ([a, b]: Shape, v: number) =>
    (a - 1) * Math.log(v) + (b - 1) * Math.log1p(-v);
  const level = log(sx, px) + log(sy, py) - drop;
  return Array.from({ length: 49 }, (_, i) => {
    const angle = (i * Math.PI) / 24,
      dx = Math.cos(angle),
      dy = Math.sin(angle);
    const room = (p: number, v: number) =>
      Math.abs(v) < 1e-12 ? Infinity : v > 0 ? (1 - p) / v : -p / v;
    let lo = 0,
      hi = Math.min(room(px, dx), room(py, dy));
    for (let s = 0; s < 40; s++) {
      const mid = (lo + hi) / 2;
      if (log(sx, px + mid * dx) + log(sy, py + mid * dy) > level) lo = mid;
      else hi = mid;
    }
    return { x: px + lo * dx, y: py + lo * dy };
  });
}
export const betamixture: MoreEngine = (points, o, r, input) => {
  const raw = rowsOf(points, input);
  if (raw.some((row) => row.some((v) => v < 0 || v > 1)))
    throw new Error(
      "베타 분포는 0과 1 사이의 값만 다룹니다. 범위를 벗어난 점을 옮기거나 지워 주세요.",
    );
  const x = inside(raw),
    k = wholeK(o, x.length),
    runs = Math.max(1, Math.trunc(o.runs)),
    f = fit(betaMixture(x, k), o, runs),
    view = screen(points, raw, projector(points, raw)),
    size = f.first[0].length,
    d = x[0].length;
  replay(
    r,
    f,
    {
      k: size,
      metricName: "로그우도",
      opening: `점 ${size}개를 무작위로 골라 시작점으로 둡니다.`,
      openingView: {
        centers: f.seeds.map((i) => ({ ...view.project(raw[i]), id: i })),
      },
      assign: "점마다 가장 가까운 시작점을 따라갑니다.",
      describeM: (_t, moved) =>
        `축마다 분포의 모양 a와 b를 다시 맞춥니다.${
          moved ? ` 평균이 최대 ${moved.toFixed(3)} 움직입니다.` : ""
        }`,
      view: (m, _t, order) => ({
        centers: order.map((j) => {
          const shape = m.shapes[j],
            curved = d > 1 && contour(shape[0], shape[1], 2).length > 0;
          return view.center(
            shape.map(betaMean),
            curved
              ? undefined
              : shape.map((_, a) =>
                  shape.map((s, b) => (a === b ? betaVariance(s) : 0)),
                ),
            m.weights[j],
          );
        }),
        extra: {
          curves:
            d > 1
              ? order.flatMap((j, label) =>
                  [0.5, 2]
                    .map((drop) =>
                      contour(m.shapes[j][0], m.shapes[j][1], drop),
                    )
                    .filter((line) => line.length)
                    .map((line) => ({
                      label,
                      points: line.map((p) =>
                        view.project([p.x, p.y, ...x[0].slice(2)]),
                      ),
                    })),
                )
              : [],
          table: {
            title: "성분별 모양 모수",
            columns: [
              "성분",
              "비율",
              ...x[0].flatMap((_, a) => [`a (축 ${a + 1})`, `b (축 ${a + 1})`]),
            ],
            rows: order.map((j, i) => [
              i + 1,
              m.weights[j],
              ...m.shapes[j].flat(),
            ]),
          },
        },
      }),
      closing: (clusters) => `군집 ${clusters}개와 축마다의 분포를 얻었습니다.`,
    },
    runs,
  );
};
