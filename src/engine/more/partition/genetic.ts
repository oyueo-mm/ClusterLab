/**
 * Genetic K-Means: Krishna & Murty (1999), Genetic K-Means Algorithm, IEEE Trans.
 * SMC-B 29(3), 433–439. An individual is a full labeling of the rows. A generation is
 * roulette selection on sigma-truncated fitness, mutation that prefers near clusters,
 * and one K-Means step in place of crossover; the best labeling ever seen is kept.
 *
 * Constants: truncation c = 2, mutation constant cₘ = 1.5. A row that is the only
 * member of its cluster is not mutated, so every labeling keeps K clusters; clusters
 * emptied by the K-Means step get the farthest row of the most scattered cluster.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import {
  milestone,
  narrator,
  projector,
  rowsOf,
  shuffle,
  sqDist,
  wholeK,
} from "../kit";
import { count, lowest, means, range, sizesOf } from "../centroid/common";
import { firstPass, homes, matchOrder, reorder } from "./common";

const TRUNCATION = 2,
  SPREAD = 1.5;
/** Fitness max(0, f − (mean − cσ)) with f = −error, as selection probabilities. */
export function selectionShares(errors: number[]) {
  const mean = errors.reduce((a, b) => a + b, 0) / errors.length,
    sigma = Math.sqrt(
      errors.reduce((s, e) => s + (e - mean) ** 2, 0) / errors.length,
    ),
    fitness = errors.map((e) => Math.max(0, mean + TRUNCATION * sigma - e)),
    total = fitness.reduce((a, b) => a + b, 0);
  return total > 1e-300
    ? fitness.map((f) => f / total)
    : errors.map(() => 1 / errors.length);
}
/** Probability of each cluster for a mutated row: near ones are likelier. */
export function mutationShares(distances: number[]) {
  const far = Math.max(...distances),
    raw = distances.map((d) => SPREAD * far - d),
    total = raw.reduce((a, b) => a + b, 0);
  return total > 0
    ? raw.map((v) => v / total)
    : distances.map(() => 1 / distances.length);
}
const draw = (shares: number[], rng: () => number) => {
  let u = rng();
  const at = shares.findIndex((p) => (u -= p) < 0);
  return at < 0 ? shares.length - 1 : at;
};
/** One K-Means step; empty clusters are refilled so that the labeling stays legal. */
export function kmeansOperator(rows: number[][], labels: number[], k: number) {
  const centers = centersOf(rows, labels, k),
    next = homes(rows, centers),
    sizes = sizesOf(next, k);
  for (let empty = 0; empty < k; empty++) {
    if (sizes[empty]) continue;
    const own = centersOf(rows, next, k, centers),
      spread = Array(k).fill(-1) as number[];
    next.forEach((l, i) => {
      if (sizes[l] > 1)
        spread[l] = Math.max(0, spread[l]) + sqDist(rows[i], own[l]);
    });
    const from = spread.indexOf(Math.max(...spread));
    let far = -1;
    next.forEach((l, i) => {
      if (
        l === from &&
        (far < 0 || sqDist(rows[i], own[from]) > sqDist(rows[far], own[from]))
      )
        far = i;
    });
    next[far] = empty;
    sizes[from]--;
    sizes[empty]++;
  }
  return next;
}
function centersOf(
  rows: number[][],
  labels: number[],
  k: number,
  old?: number[][],
) {
  return means(rows, labels, old ?? (Array(k).fill(rows[0]) as number[][]));
}
const errorOf = (rows: number[][], labels: number[], k: number) => {
  const centers = centersOf(rows, labels, k);
  return rows.reduce((s, row, i) => s + sqDist(row, centers[labels[i]]), 0);
};

export const genetic: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    size = o.sampleSize,
    rng = random(o.seed),
    place = projector(points, rows),
    say = narrator(r);
  if (!Number.isSafeInteger(size) || size < 2)
    throw new Error("개체 수는 2 이상의 정수여야 합니다.");
  if (!(o.fraction >= 0 && o.fraction <= 1))
    throw new Error("돌연변이 확률은 0과 1 사이여야 합니다.");
  // Legal random labelings: K rows get one cluster each, the others any cluster.
  let population = range(size).map(() => {
    const labels = Array(n).fill(0) as number[];
    shuffle(range(n), rng).forEach(
      (row, at) => (labels[row] = at < k ? at : Math.floor(rng() * k)),
    );
    return labels;
  });
  let errors = population.map((l) => errorOf(rows, l, k));
  let leader = lowest(errors),
    best = population[leader],
    record = errors[leader];
  let shown = best;
  const steady = (labels: number[]) => {
    shown = reorder(labels, matchOrder(shown, labels, k));
    return shown;
  };
  const drawn = (labels: number[]) =>
    centersOf(rows, labels, k).map((c, label) => ({
      ...place(c),
      id: label,
      label,
    }));
  const bars = () => ({
    title: "개체마다의 제곱오차, 점선은 지금까지의 최저",
    values: [...errors],
    threshold: record,
  });
  say(
    "initialize",
    "population",
    `점마다 군집을 무작위로 적은 답안 ${size}개를 만듭니다. 화면은 그중 가장 나은 답안입니다.`,
    {},
    { facts: { 세대: 0, 개체: size, "최저 제곱오차": record } },
  );
  firstPass(best, (labels, batch) =>
    say("visit", "population", "가장 나은 답안에 적힌 군집을 칠합니다.", {
      labels,
      focus: batch,
    }),
  );
  for (let g = 1; g <= o.iterations; g++) {
    const shares = selectionShares(errors),
      parents = range(size).map(() => draw(shares, rng)),
      chosen = parents[lowest(parents.map((p) => errors[p]))],
      follow = parents.indexOf(chosen);
    const selected = parents.map((p) => population[p]),
      was = errors;
    const mutated = selected.map((source) => {
      const labels = [...source],
        sizes = sizesOf(labels, k),
        centers = centersOf(rows, labels, k);
      for (let i = 0; i < n; i++) {
        if (!(rng() < o.fraction) || sizes[labels[i]] < 2) continue;
        const to = draw(
          mutationShares(centers.map((c) => Math.sqrt(sqDist(rows[i], c)))),
          rng,
        );
        sizes[labels[i]]--;
        sizes[to]++;
        labels[i] = to;
      }
      return labels;
    });
    population = mutated.map((labels) => kmeansOperator(rows, labels, k));
    errors = population.map((l) => errorOf(rows, l, k));
    leader = lowest(errors);
    const improved = errors[leader] < record * (1 - 1e-9);
    if (improved) {
      record = errors[leader];
      best = population[leader];
    }
    if (!(milestone(g, 5) || improved || g === o.iterations)) continue;
    // Follow the best selected labeling through the three operators.
    const parent = steady(selected[follow]),
      facts = { 세대: g, 개체: size, "최저 제곱오차": record };
    say(
      "extract",
      "select",
      `${g}세대: 오차가 작은 답안을 더 자주 뽑습니다. ${size}개 중 서로 다른 ${new Set(parents).size}개가 살아남습니다.`,
      { labels: parent, centers: drawn(parent), focus: [] },
      {
        bars: {
          title: "개체마다의 제곱오차",
          values: [...was],
        },
        facts,
      },
    );
    const order = matchOrder(parent, selected[follow], k),
      child = reorder(mutated[follow], order);
    say(
      "swap",
      "mutate",
      `돌연변이로 점 ${count(child, parent)}개의 군집을 바꿉니다. 가까운 군집일수록 잘 뽑힙니다.`,
      {
        labels: child,
        focus: child.flatMap((l, i) => (l !== parent[i] ? [i] : [])),
      },
    );
    const grown = reorder(population[follow], order);
    shown = grown;
    say(
      "move",
      "kmeans",
      "답안마다 평균을 내고 가까운 중심으로 한 번 옮깁니다.",
      {
        labels: grown,
        centers: drawn(grown),
        focus: [],
        metric: [...r.state.metric, record],
        metricName: "지금까지의 최저 제곱오차",
      },
      { bars: bars(), facts },
    );
  }
  const labels = steady(best);
  say(
    "finish",
    "done",
    `모든 세대에서 가장 좋았던 답안입니다. 제곱오차 ${record.toFixed(4)}`,
    { labels, centers: drawn(labels), focus: [] },
    { bars: bars() },
    { sse: record },
  );
};
