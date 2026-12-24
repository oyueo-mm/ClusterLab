/**
 * Davé (1991), Characterization and detection of noise in clustering, Pattern
 * Recognition Letters 12(11). Fuzzy C-Means with one more cluster that has no centre
 * and lies at the same distance δ from every point. Following the paper, δ² = λ times the
 * mean of all squared point–centre distances, renewed in every round; a fixed δ can be
 * given instead, as in FKM.noise of the R package fclust.
 * k-means++ seeds are drawn `runs` times. Because δ differs between runs, they are
 * compared by the objective their centres reach at one common δ, the smallest found.
 */
import type { MoreEngine } from "../spec";
import { screen } from "../mixture/common";
import { plusPlus, projector, rowsOf, sqDist, wholeK } from "../kit";
import {
  alternate,
  bestOf,
  checkFuzziness,
  euclidLogs,
  logOf,
  membershipsOf,
  objectiveOf,
  pickedLine,
  play,
  weightedCenters,
} from "./common";

export interface NoiseModel {
  centers: number[][];
  /** δ². */
  noise: number;
}
export function noiseDistance(
  rows: number[][],
  centers: number[][],
  lambda: number,
) {
  let sum = 0;
  for (const row of rows) for (const c of centers) sum += sqDist(row, c);
  return (lambda * sum) / (rows.length * centers.length);
}
export const noiseClustering: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    k = wholeK(o, rows.length),
    m = o.fuzziness;
  checkFuzziness(m);
  if (!(o.lambda > 0) || !(o.epsilon >= 0))
    throw new Error("잡음 거리 계수는 0보다 크고 고정 거리는 0 이상입니다.");
  const project = projector(points, rows),
    view = screen(points, rows, project);
  // All rows coincide with their centres when the mean distance is zero.
  const reach = (centers: number[][]) =>
    o.epsilon > 0
      ? o.epsilon ** 2
      : noiseDistance(rows, centers, o.lambda) || 1;
  const logs = ({ centers, noise }: NoiseModel) =>
    euclidLogs(rows, centers).map((row) => [...row, logOf(noise)]);
  const solve = (seed: number) => {
    const seeds = plusPlus(rows, k, seed),
      centers = seeds.map((i) => rows[i]),
      opening = { centers, noise: reach(centers) };
    const run = alternate<NoiseModel>(
      membershipsOf(logs(opening), m),
      m,
      o,
      (u, old) => {
        const next = weightedCenters(
          rows,
          u,
          m,
          centers.length,
          old?.centers ?? centers,
        );
        return { centers: next, noise: reach(next) };
      },
      logs,
    );
    return { seeds, opening, run, end: run.rounds.at(-1)!.model };
  };
  const { best, chosen, tries } = bestOf(
      o.runs,
      o.seed,
      solve,
      ({ end }, all) => {
        const logD = logs({
          centers: end.centers,
          noise: Math.min(...all.map((x) => x.end.noise)),
        });
        return objectiveOf(membershipsOf(logD, m), logD, m);
      },
    ),
    { opening, run, seeds } = best,
    size = seeds.length;
  /** Circle of radius δ around each centre: outside all of them noise has the largest share. */
  const circles = (model: NoiseModel, order: number[]) => {
    const radius = Math.sqrt(model.noise);
    return order.map((j, label) => ({
      label,
      dashed: true,
      points: Array.from({ length: 49 }, (_, a) => {
        const at = project(model.centers[j]),
          angle = (a / 24) * Math.PI;
        return {
          x: at.x + view.sx * radius * Math.cos(angle),
          y: at.y + view.sy * radius * Math.sin(angle),
        };
      }),
    }));
  };
  play(r, run, {
    k: size,
    metricName: "목적함수",
    opening: [
      {
        text: `서로 떨어진 점 ${size}개를 시작 중심으로 고릅니다.${pickedLine(tries, chosen)}`,
        focus: seeds,
        centers: opening.centers.map((c) => view.center(c)),
      },
    ],
    openingAssign: `모든 점에서 거리 ${Math.sqrt(opening.noise).toFixed(3)}인 잡음 군집을 하나 더 두고 소속도를 나눕니다.`,
    build: (model, _t, order) => [
      {
        text: `잡음에 가까운 점은 무게를 줄여 중심을 옮깁니다. 잡음까지의 거리는 ${Math.sqrt(model.noise).toFixed(3)}입니다.`,
        centers: order.map((j) => view.center(model.centers[j])),
        extra: {
          facts: { "잡음 거리 δ": Math.sqrt(model.noise) },
          curves: circles(model, order),
        },
      },
    ],
    closing: (c, noise) =>
      `군집 ${c}개를 찾고 점 ${noise}개를 잡음으로 남겼습니다.`,
    result: { noiseDistance: Math.sqrt(best.end.noise) },
  });
};
