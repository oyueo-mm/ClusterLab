/**
 * Multi Density DBSCAN: Ashour & Sunoallah (2011), Multi density DBSCAN.
 * Sparseness of a point = mean distance to its k nearest neighbours. Clusters start at the
 * densest free point; a neighbour joins while its value is at most `var` times the mean of
 * the members so far. The densest waiting neighbour is always examined first.
 * Follows the rules of ClustPy's MultiDensityDBSCAN (read, not copied), including its
 * minimum cluster size: smaller clusters are dissolved and their points may join later ones.
 * Neighbours come from a full scan.
 */
import type { MoreEngine } from "../spec";
import { NOISE, rowsOf, UNSEEN, dist, compactLabels } from "../kit";
import { nearest } from "../density/common";
import { fixed, pacer, teller, whole } from "./common";

export const mddbscan: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = Math.min(whole(o.neighbors, 1, "이웃 수"), n - 1),
    least = whole(o.minSize, 1, "최소 군집 크기"),
    factor = o.upperThreshold,
    say = teller(r);
  if (!(factor >= 1) || !Number.isFinite(factor))
    throw new Error("허용 배수는 1 이상이어야 합니다.");
  const labels = rows.map(() => UNSEEN);
  say(
    "initialize",
    "seed",
    `점마다 가까운 이웃 ${k}개까지의 평균 거리를 잽니다.`,
    { labels: [...labels] },
  );
  const near = nearest(rows, k).map((v) => v.ids),
    gap = near.map(
      (ids, i) => ids.reduce((s, j) => s + dist(rows[i], rows[j]), 0) / k,
    );
  const listed = pacer(n, 16, 3);
  near.forEach((ids, i) => {
    if (listed(i))
      say(
        "neighbors",
        "knn",
        `점 ${i + 1}에서 이웃까지의 평균 거리는 ${fixed(gap[i])}입니다.`,
        { focus: [i, ...ids] },
      );
  });
  const before = (a: number, b: number) => gap[a] - gap[b] || a - b,
    order = rows.map((_, i) => i).sort(before);
  const chart = (threshold?: number) => ({
    title: "이웃까지의 평균 거리, 촘촘한 점부터",
    values: order.map((i) => gap[i]),
    labels: order.map((i) => labels[i]),
    threshold,
  });
  say(
    "rank",
    "sort",
    "평균 거리가 짧은 점, 곧 촘촘한 점부터 줄을 세웁니다.",
    { focus: [order[0]] },
    { bars: chart() },
  );

  const grown = pacer(n, 130),
    refusals = pacer(n, 24, 3),
    small = pacer(n, 20, 3);
  let cluster = 0,
    joined = 0,
    refused = 0,
    dissolved = 0;
  for (const start of order) {
    if (labels[start] >= 0) continue;
    const members = [start],
      quiet = labels[start] === NOISE,
      old = [...labels];
    let mean = gap[start];
    labels[start] = cluster;
    const waiting = near[start].filter((j) => labels[j] < 0).sort(before);
    if (!quiet)
      say(
        "core",
        "seed",
        `남은 점 가운데 가장 촘촘한 점 ${start + 1}에서 군집을 시작합니다.`,
        { labels: [...labels], focus: [start] },
        {
          bars: chart(factor * mean),
          facts: {
            "군집의 평균 거리": mean,
            "들어올 수 있는 한도": factor * mean,
          },
        },
      );
    while (waiting.length) {
      const i = waiting.shift()!,
        limit = factor * mean;
      if (labels[i] >= 0) continue;
      if (gap[i] > limit) {
        if (!quiet && refusals(refused++))
          say(
            "visit",
            "refuse",
            `점 ${i + 1}의 평균 거리 ${fixed(gap[i])}는 한도 ${fixed(limit)}를 넘어 넣지 않습니다.`,
            { focus: [i] },
          );
        continue;
      }
      labels[i] = cluster;
      mean += (gap[i] - mean) / members.push(i);
      for (const j of near[i])
        if (labels[j] < 0 && !waiting.includes(j)) waiting.push(j);
      waiting.sort(before);
      if (!quiet && grown(joined++))
        say(
          "expand",
          "grow",
          `점 ${i + 1}이 비슷하게 촘촘해 군집 ${cluster + 1}에 들어갑니다.`,
          { labels: [...labels], focus: [i] },
          {
            bars: chart(factor * mean),
            facts: {
              "군집의 평균 거리": mean,
              "들어올 수 있는 한도": factor * mean,
            },
          },
        );
    }
    if (members.length >= least) {
      if (quiet)
        say(
          "expand",
          "again",
          `노이즈로 두었던 점들이 다시 모여 군집 ${cluster + 1}이 됩니다.`,
          { labels: [...labels], focus: members },
          { bars: chart(factor * mean) },
        );
      cluster++;
      continue;
    }
    for (const i of members) labels[i] = NOISE;
    if (old.some((l, i) => l !== labels[i]) && small(dissolved++))
      say(
        "prune",
        "dissolve",
        `모인 점이 ${members.length}개뿐이라 군집으로 치지 않습니다.`,
        { labels: [...labels], focus: members },
        { bars: chart() },
      );
  }
  say(
    "finish",
    "done",
    `촘촘함이 다른 군집 ${cluster}개를 찾았습니다.`,
    { labels: compactLabels(labels), focus: [] },
    { bars: chart() },
    { clusters: cluster, noise: labels.filter((l) => l < 0).length },
  );
};
