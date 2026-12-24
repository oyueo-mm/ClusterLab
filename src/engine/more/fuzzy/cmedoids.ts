/**
 * Krishnapuram, Joshi, Nasraoui & Yi (2001), Low-complexity fuzzy relational clustering
 * algorithms for Web mining, IEEE TFS 9(4): Fuzzy c-Medoids (FCMdd). Only the matrix of
 * dissimilarities r is used: memberships from r_ij^(−1/(m−1)), then each medoid becomes
 * the row minimizing Σ_i u_ij^m r_ip over all rows. The trimmed and the linearized
 * versions of the paper are not included. Seeds come from k-means++, `runs` times, and
 * the run with the smallest objective is recorded; two clusters may
 * not share a medoid (as in FKM.med of the R package fclust), decided in cluster order.
 */
import type { MoreEngine } from "../spec";
import { dist, plusPlus, projector, rowsOf, wholeK } from "../kit";
import {
  bestOf,
  checkFuzziness,
  logOf,
  membershipsOf,
  objectiveOf,
  pickedLine,
  play,
  type Round,
} from "./common";

export const dissimilarity = (a: number[], b: number[], metric: string) =>
  metric === "manhattan"
    ? a.reduce((s, v, j) => s + Math.abs(v - b[j]), 0)
    : dist(a, b);
/** Σ_i u_ij^m r_ip for every candidate p of cluster j. */
export const candidateCosts = (
  r: ArrayLike<number>[],
  u: number[][],
  j: number,
  m: number,
) => {
  const w = u.map((row) => row[j] ** m);
  return r.map((row) => w.reduce((s, v, i) => s + v * row[i], 0));
};
interface Medoids {
  ids: number[];
  costs: number[];
}
export const fuzzyCMedoids: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    m = o.fuzziness,
    project = projector(points, rows);
  checkFuzziness(m);
  const table = rows.map((a) =>
    Float64Array.from(rows, (b) => dissimilarity(a, b, o.metric)),
  );
  const logs = (ids: number[]) =>
    rows.map((_, i) => ids.map((p) => logOf(table[i][p])));
  const solve = (seed: number) => {
    const seeds = plusPlus(rows, k, seed),
      first = membershipsOf(logs(seeds), m),
      rounds: Round<Medoids>[] = [];
    let u = first,
      ids = seeds,
      converged = false;
    while (rounds.length < Math.max(1, o.iterations) && !converged) {
      const next = [...ids],
        costs: number[] = [];
      for (let j = 0; j < seeds.length; j++) {
        const cost = candidateCosts(table, u, j, m);
        // Keeping the present medoid on a tie makes every change a strict improvement.
        let best = next[j];
        for (let p = 0; p < n; p++)
          if (cost[p] < cost[best] - 1e-12 && !next.includes(p)) best = p;
        next[j] = best;
        costs.push(cost[best]);
      }
      const logD = logs(next),
        after = membershipsOf(logD, m);
      let shift = 0;
      after.forEach((row, i) =>
        row.forEach((v, j) => (shift = Math.max(shift, Math.abs(v - u[i][j])))),
      );
      converged = next.every((p, j) => p === ids[j]);
      ids = next;
      u = after;
      rounds.push({
        model: { ids, costs },
        u,
        objective: objectiveOf(u, logD, m),
        shift,
      });
    }
    return { seeds, first, rounds, converged };
  };
  const { best, chosen, tries } = bestOf(
      o.runs,
      o.seed,
      solve,
      (run) => run.rounds.at(-1)!.objective,
    ),
    { seeds, rounds } = best,
    size = seeds.length;
  const at = (p: number) => ({ ...project(rows[p]), id: p });
  play(r, best, {
    k: size,
    metricName: "목적함수",
    opening: [
      {
        text: `데이터 가운데 점 ${size}개를 첫 대표점으로 고릅니다.${pickedLine(tries, chosen)}`,
        centers: seeds.map(at),
        focus: seeds,
      },
    ],
    openingAssign: "대표점까지의 거리로 첫 소속도를 정합니다.",
    build: (model, t, order) => {
      const before = t ? rounds[t - 1].model.ids : seeds,
        current = order.map((j) => before[j]);
      return order.map((j, c) => {
        const from = before[j],
          to = model.ids[j];
        current[c] = to;
        return {
          text:
            from === to
              ? `${c + 1}번 군집: 모든 점을 후보로 재도 ${to + 1}번 점이 가장 쌉니다. 비용 ${model.costs[j].toPrecision(4)}`
              : `${c + 1}번 군집: 비용이 더 작은 ${to + 1}번 점으로 대표를 바꿉니다. 비용 ${model.costs[j].toPrecision(4)}`,
          centers: current.map(at),
          focus: [to],
        };
      });
    },
    assigned: (round, _t, order) => ({
      table: {
        title: "대표점",
        columns: ["군집", "점 번호", "비용"],
        rows: order.map((j, i) => [
          i + 1,
          round.model.ids[j] + 1,
          Number(round.model.costs[j].toPrecision(4)),
        ]),
      },
    }),
    closing: (c) => `실제 점을 대표로 둔 군집 ${c}개를 얻었습니다.`,
  });
};
