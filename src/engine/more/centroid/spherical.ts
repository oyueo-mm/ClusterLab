/**
 * Spherical K-Means: Dhillon & Modha (2001), Concept decompositions for large
 * sparse text data using clustering, Machine Learning 42, 143–175.
 * Rows are scaled to unit length, clusters maximise the cosine to a unit "concept
 * vector". Differences: seeds are drawn as in k-means++ with weight 1 − cosine (the
 * paper perturbs the overall concept vector), the loop ends when no row moves, and
 * a zero row, which has no direction, stays unlabeled.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { random } from "../../math";
import { narrator, NOISE, projector, rowsOf, UNSEEN, wholeK } from "../kit";
import { batches, count, named, range } from "./common";

const dot = (a: number[], b: number[]) =>
  a.reduce((s, v, j) => s + v * b[j], 0);
const unit = (v: number[]) => {
  // Scaling by the largest entry first keeps huge and tiny rows finite.
  const top = Math.max(...v.map(Math.abs));
  if (!(top > 0)) return undefined;
  const w = v.map((x) => x / top),
    norm = Math.hypot(...w);
  return w.map((x) => x / norm);
};

export const spherical: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    project = projector(points, rows),
    say = narrator(r);
  const directions = rows.map(unit),
    ids = range(n).filter((i) => directions[i]);
  if (!ids.length)
    throw new Error("모든 행이 원점에 있어 방향을 정할 수 없습니다.");
  const x = directions as number[][];
  const lengths = rows.map((row) => Math.hypot(...row)),
    reach = Math.max(...lengths);
  const origin = rows[0].map(() => 0);
  // Outside the plane a ray has no faithful drawing, so only labels are shown.
  const flat = rows[0].length === 2 && !input;
  let concepts: number[][] = [];
  let labels: number[] = directions.map((v) => (v ? UNSEEN : NOISE));
  const rays = (): { points: Point[]; label: number }[] =>
    flat
      ? concepts.map((c, label) => ({
          points: [project(origin), project(c.map((v) => v * reach))],
          label,
        }))
      : [];
  const centers = () =>
    concepts.map((c, label) => ({
      ...project(c.map((v) => v * reach * 0.94)),
      label,
      id: label,
    }));
  const quality = () =>
    ids.reduce(
      (s, i) => s + (labels[i] >= 0 ? dot(x[i], concepts[labels[i]]) : 0),
      0,
    );
  const best = (i: number) => {
    let top = 0;
    for (let c = 1; c < concepts.length; c++)
      if (dot(x[i], concepts[c]) > dot(x[i], concepts[top])) top = c;
    return top;
  };

  const rng = random(o.seed),
    first = ids[Math.floor(rng() * ids.length)];
  concepts.push(x[first]);
  say(
    "initialize",
    "seed",
    "점 하나를 골라, 원점에서 그 점을 보는 방향을 첫 대표 방향으로 삼습니다.",
    { labels, centers: centers(), focus: [first] },
    { curves: rays(), facts: { "대표 방향": 1 } },
  );
  const gap = ids.map((i) => Math.max(0, 1 - dot(x[i], x[first])));
  while (concepts.length < k) {
    const total = gap.reduce((a, b) => a + b, 0);
    // Rounding leaves about 1e-16 between equal directions.
    if (!(total > 1e-12)) break;
    let left = rng() * total,
      pick = gap.findIndex((v) => (left -= v) < 0);
    if (pick < 0) pick = gap.indexOf(Math.max(...gap));
    const chosen = x[ids[pick]];
    concepts.push(chosen);
    ids.forEach((i, q) => {
      gap[q] = Math.min(gap[q], Math.max(0, 1 - dot(x[i], chosen)));
    });
    say(
      "initialize",
      "seed",
      `이미 고른 방향과 각도가 크게 다른 점에서 ${concepts.length}번째 방향을 고릅니다.`,
      { centers: centers(), focus: [ids[pick]] },
      { curves: rays(), facts: { "대표 방향": concepts.length } },
    );
  }
  let round = 0,
    settled = false;
  while (round < o.iterations) {
    round++;
    const next = labels.map((l, i) => (l === NOISE ? NOISE : best(i)));
    const moved = count(next, labels);
    if (round === 1)
      for (const batch of batches(ids)) {
        labels = [...labels];
        for (const i of batch) labels[i] = next[i];
        const i = batch[0];
        say(
          "assign",
          "assign",
          batch.length === 1
            ? `점 ${i + 1}번과 각도가 가장 작은 방향을 찾습니다. 코사인 ${dot(x[i], concepts[next[i]]).toFixed(3)}`
            : `${named(batch)} 각도가 가장 작은 방향에 넣습니다.`,
          { labels, focus: batch },
        );
      }
    else {
      labels = next;
      say(
        "assign",
        "assign",
        moved
          ? `${round}번째 배정: 점 ${moved}개가 더 가까운 방향으로 옮깁니다.`
          : "모든 점이 이미 가장 가까운 방향에 있습니다.",
        { labels, focus: [] },
      );
    }
    if (!moved) {
      settled = true;
      break;
    }
    const sums = concepts.map((c) => c.map(() => 0));
    for (const i of ids)
      x[i].forEach((v, j) => {
        sums[labels[i]][j] += v;
      });
    // An empty cluster, or one whose directions cancel out, keeps its vector.
    concepts = sums.map((s, c) =>
      Math.hypot(...s) > 1e-12 ? unit(s)! : concepts[c],
    );
    const value = quality();
    say(
      "move",
      "concept",
      `길이를 1로 맞춘 점들을 더해 대표 방향을 돌립니다. 코사인 합 ${value.toFixed(3)}`,
      {
        centers: centers(),
        focus: [],
        metric: [...r.state.metric, value],
        metricName: "코사인 합",
      },
      {
        curves: rays(),
        facts: {
          반복: round,
          "코사인 합": value,
          "평균 코사인": value / ids.length,
        },
      },
    );
  }
  // Empty clusters disappear from the result, rays included.
  const used = concepts.map((_, c) => labels.includes(c));
  if (used.includes(false)) {
    const rank = used.map((u, c) =>
      u ? used.slice(0, c).filter(Boolean).length : -1,
    );
    concepts = concepts.filter((_, c) => used[c]);
    labels = labels.map((l) => (l < 0 ? l : rank[l]));
  }
  say(
    "finish",
    "done",
    settled ? "더 옮길 점이 없어 끝냅니다." : "반복 한도에 이르러 끝냅니다.",
    { labels, centers: centers(), focus: [] },
    { curves: rays() },
    { similarity: quality() },
  );
};
