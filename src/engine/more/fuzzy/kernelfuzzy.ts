/**
 * Kernel Fuzzy C-Means with prototypes in feature space, the "KFCM-K" form compared by
 * Graves & Pedrycz (2010), Kernel-based fuzzy clustering and fuzzy clustering, Fuzzy
 * Sets and Systems 161(4). A prototype is the u^m-weighted mean of the images φ(x), so
 *   d²_ij = K_ii − 2 Σ_h w_h K_hi / W + Σ_h Σ_l w_h w_l K_hl / W²,  w = u_.j^m.
 * (The other form, KFCM-F of Zhang & Chen, keeps prototypes in the input space and
 * cannot bend its borders in the same way.) Gaussian kernel only. The start is
 * k-means++ in feature space, repeated `runs` times; all runs are computed in full and
 * the one with the smallest objective is recorded. No approximate pre-images are drawn.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { rowsOf, sqDist, wholeK } from "../kit";
import { range, zeroCurves } from "../centroid/common";
import {
  alternate,
  checkFuzziness,
  clusterWeight,
  logOf,
  membershipsOf,
  play,
  type Run,
} from "./common";

const SIDE = 36;
export interface FeatureMeans {
  /** w_hj / W_j per cluster. */
  shares: number[][];
  /** Squared length of each prototype. */
  norms: number[];
  distances: number[][];
}
export function featureMeans(
  kernel: ArrayLike<number>[],
  u: number[][],
  m: number,
): FeatureMeans {
  const shares = u[0].map((_, j) => {
      const { w, total } = clusterWeight(u, j, m);
      return w.map((v) => (total > 0 ? v / total : 1 / w.length));
    }),
    inner = shares.map((w) =>
      u.map((_, i) => {
        let s = 0;
        for (let h = 0; h < w.length; h++) s += w[h] * kernel[h][i];
        return s;
      }),
    ),
    norms = shares.map((w, j) => w.reduce((s, v, i) => s + v * inner[j][i], 0));
  return {
    shares,
    norms,
    distances: u.map((_, i) =>
      norms.map((v, j) => {
        const d = kernel[i][i] - 2 * inner[j][i] + v;
        // Below rounding error the point is the prototype itself.
        return d > 1e-14 ? d : 0;
      }),
    ),
  };
}
export const kernelFuzzy: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    m = o.fuzziness,
    rng = random(o.seed);
  checkFuzziness(m);
  if (!(o.gamma > 0)) throw new Error("커널 폭 γ는 0보다 커야 합니다.");
  const similar = (a: number[], b: number[]) =>
    Math.exp(-o.gamma * sqDist(a, b));
  const kernel = rows.map((a) => Float64Array.from(rows, (b) => similar(a, b)));
  const seedsOf = () => {
    const seeds = [Math.floor(rng() * n)],
      near = rows.map((_, i) => 2 - 2 * kernel[i][seeds[0]]);
    while (seeds.length < k) {
      const total = near.reduce((a, b) => a + b, 0);
      if (!(total > 1e-12)) break;
      let left = rng() * total,
        pick = near.findIndex((v) => (left -= v) < 0);
      if (pick < 0) pick = near.indexOf(Math.max(...near));
      seeds.push(pick);
      near.forEach((v, i) => (near[i] = Math.min(v, 2 - 2 * kernel[i][pick])));
    }
    return seeds;
  };
  const tries = range(Math.max(1, o.runs)).map(() => {
    const seeds = seedsOf(),
      first = membershipsOf(
        rows.map((_, i) => seeds.map((s) => logOf(2 - 2 * kernel[i][s]))),
        m,
      );
    const run: Run<FeatureMeans> = alternate(
      first,
      m,
      o,
      (u) => featureMeans(kernel, u, m),
      (model) => model.distances.map((row) => row.map(logOf)),
    );
    return { seeds, run, value: run.rounds.at(-1)!.objective };
  });
  const chosen = tries.reduce(
      (b, t, i) => (t.value < tries[b].value - 1e-9 ? i : b),
      0,
    ),
    { seeds, run } = tries[chosen],
    size = seeds.length;

  // Borders in the plane: where the two largest memberships are equal.
  const flat = rows[0].length === 2 && !input;
  const xs = rows.map((v) => v[0]),
    ys = rows.map((v) => v[1] ?? 0),
    low = [Math.min(...xs), Math.min(...ys)],
    high = [Math.max(...xs), Math.max(...ys)],
    pad = 0.08 * Math.max(1e-9, high[0] - low[0], high[1] - low[1]),
    dx = (high[0] - low[0] + 2 * pad) / (SIDE - 1),
    dy = (high[1] - low[1] + 2 * pad) / (SIDE - 1);
  const lattice =
    flat && size > 1
      ? range(SIDE * SIDE).map((q) => {
          const at = [
            low[0] - pad + dx * (q % SIDE),
            low[1] - pad + dy * Math.floor(q / SIDE),
          ];
          return Float64Array.from(rows, (row) => similar(row, at));
        })
      : [];
  const borders = (model: FeatureMeans) => {
    if (!lattice.length) return [];
    const field = lattice.map((row) =>
      model.shares.map((w, j) => {
        let s = 0;
        for (let h = 0; h < n; h++) s += w[h] * row[h];
        return model.norms[j] - 2 * s;
      }),
    );
    // The last cluster's border is already drawn as the border of the others.
    return range(size - 1).flatMap((c) => {
      const margin = field.map(
        (d) => Math.min(...d.filter((_, e) => e !== c)) - d[c],
      );
      return zeroCurves(
        range(SIDE).map((q) => margin.slice(q * SIDE, (q + 1) * SIDE)),
        low[0] - pad,
        low[1] - pad,
        dx,
        dy,
      ).map((line) => ({ points: line }));
    });
  };
  play(r, run, {
    k: size,
    metricName: "목적함수",
    opening: [
      {
        text:
          tries.length > 1
            ? `시작점을 바꿔 ${tries.length}번 계산했습니다. 목적함수가 가장 작은 ${chosen + 1}번째 계산을 봅니다.`
            : "시작점을 한 번 골라 계산합니다.",
        focus: seeds,
        extra: {
          facts: { "커널 γ": o.gamma, 시도: tries.length },
          table: {
            title: "시도별 목적함수",
            columns: ["시도", "목적함수", "반복"],
            rows: tries.map((t, i) => [
              i + 1,
              Number(t.value.toPrecision(6)),
              t.run.rounds.length,
            ]),
          },
        },
      },
    ],
    openingAssign: "커널로 잰 거리로 시작점에 대한 첫 소속도를 정합니다.",
    build: (model) => [
      {
        text: "소속도를 무게로 삼아 특징 공간의 평균을 옮깁니다. 선은 두 군집의 소속도가 같은 자리입니다.",
        extra: { curves: borders(model) },
      },
    ],
    closing: (c) => `휘어진 경계로 나뉜 군집 ${c}개를 얻었습니다.`,
  });
};
