/**
 * Blurring mean shift: Fukunaga & Hostetler (1975); named by Cheng (1995); Gaussian version and
 * the entropy stopping rule after Carreira-Perpiñán (2006), Fast nonparametric clustering with
 * Gaussian blurring mean-shift, ICML.
 * All points move at once to the Gaussian weighted mean of the CURRENT points, so the data set
 * itself sharpens. (Mean Shift climbs a density that stays fixed on the original data.)
 * With a Gaussian kernel everything would finally meet in one point, so the process is stopped
 * when points only move as whole groups: the histogram of move lengths stops changing.
 * The rule (0.9n bins, entropy change below 1e-8, or a mean move below h/1000) is written from
 * memory of the 2006 paper; its full text was not available.
 * Groups: points linked by gaps below h/50 at the end.
 */
import type { MoreEngine } from "../spec";
import { disjoint, dist, projector, rowsOf, sqDist } from "../kit";
import {
  fixed,
  groupsOf,
  movers,
  positive,
  range,
  steadyLabels,
  teller,
  trails,
  whole,
} from "./common";

/** One blurring step: every row becomes the weighted mean of all rows. */
export function blur(rows: number[][], width: number): number[][] {
  return rows.map((a) => {
    const sum = a.map(() => 0);
    let total = 0;
    for (const b of rows) {
      const w = Math.exp(-sqDist(a, b) / (2 * width * width));
      total += w;
      for (let j = 0; j < b.length; j++) sum[j] += w * b[j];
    }
    return sum.map((v) => v / total);
  });
}
/** Entropy of the histogram of move lengths. */
export function moveEntropy(moves: number[]) {
  const bins = Math.max(1, Math.floor(0.9 * moves.length)),
    top = moves.reduce((a, b) => Math.max(a, b), 0),
    count = new Float64Array(bins);
  for (const m of moves)
    count[top > 0 ? Math.min(bins - 1, Math.floor((bins * m) / top)) : 0]++;
  return count.reduce(
    (h, c) => (c ? h - (c / moves.length) * Math.log(c / moves.length) : h),
    0,
  );
}
/** Points joined by chains of gaps below `gap`. */
export function gathered(rows: number[][], gap: number) {
  const sets = disjoint(rows.length);
  for (let i = 0; i < rows.length; i++)
    for (let j = 0; j < i; j++)
      if (sqDist(rows[i], rows[j]) < gap * gap) sets.union(i, j);
  return groupsOf(range(rows.length).map((i) => sets.find(i)));
}
export const blurring: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    width = positive(o.bandwidth, "커널 폭"),
    most = whole(o.iterations, 1, "최대 반복"),
    at = projector(points, rows),
    say = teller(r),
    gap = width / 50;
  let now = rows,
    entropy = Infinity,
    settled = false;
  const history = [rows],
    averages: number[] = [];
  say(
    "initialize",
    "start",
    "점마다 움직일 수 있는 복사본을 하나씩 겹쳐 둡니다. 이 복사본들이 새 데이터가 됩니다.",
    { centers: movers(rows, r.state.labels, at) },
  );
  // Three examples of the first step, spread over the input order.
  const first = blur(rows, width);
  for (const i of [...new Set([0, n >> 1, n - 1])])
    say(
      "distance",
      "mean",
      `점 ${i + 1}은 가까울수록 크게 치는 평균 자리로 갑니다. 옮길 거리 ${fixed(dist(rows[i], first[i]))}`,
      {
        focus: [i],
        activeCenter: i,
        radius: Math.abs(
          at(rows[i].map((v, j) => (j ? v : v + width))).x - at(rows[i]).x,
        ),
        meanTarget: at(first[i]),
      },
    );
  for (let turn = 1; turn <= most; turn++) {
    const next = turn === 1 ? first : blur(now, width),
      moves = next.map((row, i) => dist(row, now[i])),
      average = moves.reduce((a, b) => a + b, 0) / n,
      before = entropy;
    entropy = moveEntropy(moves);
    now = next;
    history.push(now);
    averages.push(average);
    const groups = gathered(now, gap),
      labels = steadyLabels(
        groups.filter((g) => g.length > 1),
        r.state.labels,
      );
    settled = average < width / 1000 || Math.abs(entropy - before) < 1e-8;
    say(
      "move",
      "blur",
      `모든 점이 한꺼번에 옮깁니다. ${turn}번째 평균 이동 ${fixed(average)}, 서로 다른 자리 ${groups.length}곳`,
      {
        labels,
        centers: movers(now, labels, at),
        focus: [],
        activeCenter: -1,
        radius: 0,
        meanTarget: null,
        metric: averages,
        metricName: "평균 이동 거리",
      },
      {
        bars: {
          title: "점마다 옮긴 거리",
          values: moves,
          labels,
        },
        facts: { 반복: turn, "평균 이동": average, "이동 엔트로피": entropy },
      },
    );
    if (settled) break;
  }
  const groups = gathered(now, gap),
    labels = steadyLabels(groups, r.state.labels, true);
  say(
    "merge",
    "gather",
    `같은 자리에 모인 점끼리 묶어 군집 ${groups.length}개를 얻습니다.`,
    {
      labels,
      centers: movers(now, labels, at),
    },
    { bars: undefined },
  );
  say(
    "finish",
    "done",
    settled
      ? "점들이 무리째로만 움직이므로 멈춥니다. 선은 점마다 지나온 길입니다."
      : "반복 한도에 닿아 멈춥니다. 선은 점마다 지나온 길입니다.",
    {
      centers: groups.map((g) => ({
        ...at(now[g[0]]),
        id: g[0],
        label: labels[g[0]],
      })),
    },
    { curves: trails(history, labels, at) },
    { clusters: groups.length, iterations: averages.length },
  );
};
