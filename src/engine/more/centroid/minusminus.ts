/**
 * K-Means--: Chawla & Gionis (2013), k-means−−: A unified approach to clustering and
 * outlier detection, SDM, 189–197. Every pass sets aside the l rows farthest from
 * their nearest center and averages the others. Seeds are K distinct random rows, as
 * in the paper. When l > n − K, l is lowered so that K rows remain.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import {
  compactLabels,
  narrator,
  NOISE,
  projector,
  rowsOf,
  shuffle,
  sqDist,
  UNSEEN,
  wholeK,
} from "../kit";
import { batches, count, means, named, nearest, range, sse } from "./common";

export const kmeansMinusMinus: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    project = projector(points, rows),
    say = narrator(r);
  if (!Number.isSafeInteger(o.outliers) || o.outliers < 0)
    throw new Error("이상치 수는 0 이상의 정수여야 합니다.");
  const l = Math.min(o.outliers, n - k);
  const seeds: number[] = [];
  for (const i of shuffle(range(n), random(o.seed)))
    if (seeds.length < k && seeds.every((s) => sqDist(rows[s], rows[i]) > 0))
      seeds.push(i);
  let centers = seeds.map((i) => rows[i]),
    labels = rows.map(() => UNSEEN);
  const drawn = () =>
    centers.map((c, label) => ({ ...project(c), label, id: label }));
  say(
    "initialize",
    "seed",
    `점 ${seeds.length}개를 무작위로 골라 첫 중심으로 삼습니다.`,
    { centers: drawn(), focus: seeds },
    { facts: { "제외할 점": l } },
  );
  let settled = false;
  for (let round = 1; round <= o.iterations; round++) {
    const home = rows.map((row) => nearest(row, centers)),
      d = rows.map((row, i) => sqDist(row, centers[home[i]])),
      order = range(n).sort((a, b) => d[b] - d[a] || a - b),
      out = order.slice(0, l),
      next = [...home];
    for (const i of out) next[i] = NOISE;
    const bars = {
      title: "가장 가까운 중심까지의 거리, 먼 점부터",
      values: order.map((i) => Math.sqrt(d[i])),
      labels: order.map((i) => next[i]),
      ...(l && l < n ? { threshold: Math.sqrt(d[order[l - 1]]) } : {}),
    };
    const moved = count(next, labels);
    if (round === 1) {
      for (const batch of batches(range(n))) {
        labels = [...labels];
        for (const i of batch) labels[i] = home[i];
        say(
          "assign",
          "assign",
          `${named(batch)} 가장 가까운 중심에 넣습니다.`,
          { labels, focus: batch },
        );
      }
      labels = next;
      say(
        "rank",
        "exclude",
        l
          ? `중심에서 먼 순서로 ${l}개를 이상치로 떼어 냅니다.`
          : "떼어 낼 점이 0개라 K-Means와 같습니다.",
        { labels, focus: out },
        { bars },
      );
    } else {
      const swapped = next.filter((v, i) => v < 0 !== labels[i] < 0).length;
      labels = next;
      say(
        "assign",
        "assign",
        moved
          ? `${round}번째 배정: 점 ${moved}개가 바뀝니다. 이상치에 들거나 빠진 점은 ${swapped}개입니다.`
          : "배정도 이상치도 바뀌지 않습니다.",
        { labels, focus: out },
        { bars },
      );
      if (!moved) {
        settled = true;
        break;
      }
    }
    centers = means(rows, labels, centers);
    const error = sse(rows, labels, centers);
    say(
      "move",
      "mean",
      `이상치를 뺀 점들의 평균으로 중심을 옮깁니다. 제곱오차 ${error.toFixed(4)}`,
      {
        centers: drawn(),
        focus: [],
        metric: [...r.state.metric, error],
        metricName: "제곱오차 합 (이상치 제외)",
      },
      { facts: { 반복: round, "제외할 점": l, "제곱오차 합": error } },
    );
  }
  const kept = centers.map((_, c) => labels.includes(c));
  const compact = compactLabels(labels);
  const rank = (c: number) => compact[labels.indexOf(c)];
  const final = drawn()
    .filter((_, c) => kept[c])
    .map((c) => ({ ...c, label: rank(c.label), id: rank(c.label) }))
    .sort((a, b) => a.label - b.label);
  say(
    "finish",
    "done",
    settled ? "더 바뀌는 점이 없어 끝냅니다." : "반복 한도에 이르러 끝냅니다.",
    { labels: compact, centers: final, focus: [] },
    {},
    { sse: sse(rows, labels, centers), outliers: l },
  );
};
