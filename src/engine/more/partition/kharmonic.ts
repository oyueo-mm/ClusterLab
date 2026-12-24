/**
 * K-Harmonic Means: Zhang, Hsu & Dayal (2000), K-Harmonic Means – A Spatial
 * Clustering Algorithm with Boosting; generalized to distances of power p by Zhang
 * (2000), HPL-2000-137. Minimizes Σᵢ K / Σⱼ ‖xᵢ−cⱼ‖⁻ᵖ by its fixed-point iteration:
 * every row pulls every center, near centers more, and rows that no center serves
 * well get a larger weight. Starts from K random rows as a deliberately plain start.
 * Distances are divided by the smallest one of each row, so a center lying on a row
 * needs no special case. For p > 3 the iteration can swing between two states and
 * never settle, as in iteratively reweighted least squares; it then stops at the
 * iteration limit.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { milestone, narrator, projector, rowsOf, sqDist, wholeK } from "../kit";
import { range } from "../centroid/common";
import { randomRows } from "../mixture/common";
import { closeGaps, firstPass, homes } from "./common";

export function harmonicWeights(
  rows: number[][],
  centers: number[][],
  p: number,
) {
  const k = centers.length;
  let objective = 0;
  const membership: number[][] = [],
    weight: number[] = [];
  for (const row of rows) {
    const d = centers.map((c) => Math.max(1e-12, Math.sqrt(sqDist(row, c)))),
      near = Math.min(...d);
    let a = 0,
      b = 0;
    const pull = d.map((v) => {
      const t = near / v;
      a += t ** p;
      b += t ** (p + 2);
      return t ** (p + 2);
    });
    objective += (k * near ** p) / a;
    membership.push(pull.map((v) => v / b));
    // Σd^(−p−2) / (Σd^−p)², with the smallest distance taken out.
    weight.push((near ** (p - 2) * b) / a ** 2);
  }
  return { objective, membership, weight };
}
export function harmonicStep(rows: number[][], centers: number[][], p: number) {
  const w = harmonicWeights(rows, centers, p);
  const next = centers.map((old, j) => {
    let total = 0;
    const sum = old.map(() => 0);
    rows.forEach((row, i) => {
      const q = w.membership[i][j] * w.weight[i];
      total += q;
      row.forEach((v, a) => (sum[a] += q * v));
    });
    return total > 0 ? sum.map((v) => v / total) : old;
  });
  return { ...w, centers: next };
}

export const kharmonic: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    p = o.weightExponent;
  if (!(p >= 2)) throw new Error("거리 지수 p는 2 이상이어야 합니다.");
  const seeds = randomRows(rows, wholeK(o, rows.length), o.seed),
    place = projector(points, rows),
    say = narrator(r);
  let centers = seeds.map((i) => rows[i]);
  const trails: Point[][] = centers.map((c) => [place(c)]);
  const drawn = () =>
    centers.map((c, label) => ({ ...place(c), id: label, label }));
  const curves = () =>
    trails.map((points, label) => ({ label, points: [...points] }));
  const size = Math.sqrt(
    Math.max(
      ...rows[0].map((_, j) => {
        const column = rows.map((row) => row[j]);
        return (Math.max(...column) - Math.min(...column)) ** 2;
      }),
    ),
  );
  say(
    "initialize",
    "seed",
    `점 ${seeds.length}개를 무작위로 골라 첫 중심으로 삼습니다.`,
    { centers: drawn(), focus: seeds },
  );
  firstPass(homes(rows, centers), (labels, batch) =>
    say("assign", "assign", "점을 가장 가까운 중심의 색으로 칠합니다.", {
      labels,
      focus: batch,
    }),
  );
  let settled = false,
    objective = 0;
  for (let t = 1; t <= o.iterations && !settled; t++) {
    const step = harmonicStep(rows, centers, p),
      moved = Math.sqrt(
        Math.max(...centers.map((c, j) => sqDist(c, step.centers[j]))),
      );
    objective = step.objective;
    settled = moved <= 1e-5 * size;
    const show =
      milestone(t, 12) || t % 5 === 0 || settled || t === o.iterations;
    const labels = homes(rows, centers);
    if (show) {
      const heavy = range(rows.length)
        .sort((a, b) => step.weight[b] - step.weight[a] || a - b)
        .slice(0, Math.max(1, Math.round(rows.length / 20)));
      say(
        "expectation",
        "weights",
        "어느 중심과도 먼 점에 큰 가중치를 줍니다.",
        {
          labels,
          focus: heavy,
          responsibilities: step.membership,
          metric: [...r.state.metric, objective],
          metricName: "조화평균 목적함수",
        },
        {
          bars: { title: "점마다의 가중치", values: step.weight, labels },
          facts: { 반복: t, 목적함수: objective },
        },
      );
    }
    centers = step.centers;
    centers.forEach((c, j) => trails[j].push(place(c)));
    if (show)
      say(
        "move",
        "pull",
        `모든 점이 모든 중심을 당깁니다. 가장 크게 움직인 거리 ${moved.toFixed(4)}`,
        { centers: drawn(), focus: [] },
        { curves: curves() },
      );
  }
  const last = harmonicWeights(rows, centers, p),
    { kept, labels } = closeGaps(homes(rows, centers));
  centers = kept.map((c) => centers[c]);
  say(
    "finish",
    "done",
    settled
      ? "중심이 거의 움직이지 않아 끝냅니다."
      : "반복 한도에 이르러 끝냅니다.",
    {
      labels,
      centers: drawn(),
      focus: [],
      responsibilities: last.membership.map((row) => kept.map((c) => row[c])),
    },
    { curves: kept.map((c, label) => ({ label, points: trails[c] })) },
    { objective: last.objective },
  );
};
