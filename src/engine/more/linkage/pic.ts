/**
 * Power iteration clustering: F. Lin, W. W. Cohen (2010), ICML, 655–662.
 * v ← Wv / ‖Wv‖₁ with the row-normalized affinity W, stopped when the change of the change
 * falls below 1e-5/n – long before v becomes the useless constant eigenvector. K-Means
 * then splits the points by their single number v.
 *
 * Choices: the affinity is a dense RBF kernel. While iterating, K-Means is also run on the
 * intermediate v at the recorded steps, only to show what stopping there would give; it
 * does not influence the iteration.
 */
import type { MoreEngine } from "../spec";
import { milestone, narrator, rowsOf, sqDist, wholeK } from "../kit";
import { random } from "../../math";
import { bestKMeans } from "../graph/common";
import { groupsOf, steadyLabels } from "../hierarchy/common";
import { above, heaviest, integer, range } from "./common";

export function affinity(rows: number[][], sigma: number): Float64Array[] {
  const w = rows.map(() => new Float64Array(rows.length));
  for (let i = 0; i < rows.length; i++)
    for (let j = 0; j < i; j++)
      w[i][j] = w[j][i] = Math.exp(
        -sqDist(rows[i], rows[j]) / (2 * sigma * sigma),
      );
  return w;
}
/** One step v ← Wv / ‖Wv‖₁; a row without affinity keeps its value. */
export function powerStep(
  w: ArrayLike<number>[],
  degree: number[],
  v: number[],
): number[] {
  const next = v.map((own, i) => {
      if (!(degree[i] > 0)) return own;
      const row = w[i];
      let s = 0;
      for (let j = 0; j < v.length; j++) s += row[j] * v[j];
      return s / degree[i];
    }),
    norm = next.reduce((s, x) => s + Math.abs(x), 0);
  return next.map((x) => x / norm);
}
export const pic: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    sigma = above(o.bandwidth, "커널 폭 σ는"),
    most = integer(o.iterations, 1, "최대 반복은"),
    stop = above(o.tolerance, "정지 기준은") / n,
    say = narrator(r);
  const w = affinity(rows, sigma),
    degree = w.map((row) => row.reduce((a, b) => a + b, 0)),
    rng = random(o.seed),
    raw = o.initialization === "random" ? degree.map(() => rng()) : degree,
    total = raw.reduce((a, b) => a + b, 0) || 1;
  let v = raw.map((x) => (total === 1 && !x ? 1 / n : x / total));
  /** Points in order of v, coloured by the split that this v would give. */
  const picture = (labels: number[]) => {
    const order = range(n).sort((a, b) => v[a] - v[b]),
      few = order.filter((_, i) => i % Math.ceil(n / 160) === 0);
    return {
      bars: {
        title: "작은 값부터 나열한 점의 한 숫자",
        values: few.map((i) => v[i] * n),
        labels: few.map((i) => labels[i]),
      },
    };
  };
  const split = (starts: number) => {
    // Rescaled so that the squared distances stay far from rounding error.
    const low = Math.min(...v),
      span = Math.max(...v) - low || 1,
      run = bestKMeans(
        v.map((x) => [(x - low) / span]),
        k,
        o.seed,
        50,
        starts,
      );
    return steadyLabels(groupsOf(run.labels), r.state.labels, true);
  };
  say(
    "graph",
    "affinity",
    "가까운 점일수록 센 연결을 만듭니다.",
    { edges: heaviest(w, 3 * n) },
    { facts: { "커널 폭": sigma } },
  );
  let labels = split(3);
  say(
    "initialize",
    "start",
    o.initialization === "random"
      ? "점마다 무작위 숫자를 하나씩 줍니다."
      : "점마다 숫자를 하나씩 줍니다. 연결이 많은 점일수록 큽니다.",
    { labels, edges: [] },
    { ...picture(labels), facts: { "커널 폭": sigma } },
  );
  let delta = Infinity,
    steps = 0,
    calm = false;
  const speeds: number[] = [];
  while (steps < most && !calm) {
    const next = powerStep(w, degree, v),
      moved = next.reduce((s, x, i) => s + Math.abs(x - v[i]), 0);
    calm = Math.abs(delta - moved) <= stop;
    const change = Math.abs(delta - moved);
    delta = moved;
    v = next;
    steps++;
    speeds.push(moved);
    if (!milestone(steps, 12) && steps % 10 !== 0 && !calm && steps < most)
      continue;
    labels = split(3);
    say(
      "eigen",
      "power",
      calm
        ? `값이 바뀌는 속도가 거의 일정해져 ${steps}번째에서 멈춥니다.`
        : `점마다 이웃 값의 평균으로 바꿉니다. ${steps}번째, 지금 멈추면 이렇게 나뉩니다.`,
      {
        labels,
        metric: [...speeds],
        metricName: "한 번에 바뀐 양",
      },
      {
        ...picture(labels),
        facts: {
          반복: steps,
          "바뀐 양": moved,
          ...(Number.isFinite(change) ? { "속도의 변화": change } : {}),
        },
      },
    );
  }
  labels = split(10);
  say(
    "assign",
    "kmeans",
    `한 숫자로 줄어든 점을 K-Means로 ${new Set(labels).size}개로 나눕니다.`,
    { labels },
    picture(labels),
    { iterations: steps, stopped: calm ? "early" : "limit" },
  );
};
