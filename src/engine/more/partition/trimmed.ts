/**
 * Trimmed K-Means: Cuesta-Albertos, Gordaliza & Matrán (1997), Trimmed k-means: an
 * attempt to robustify quantizers, Ann. Statist. 25, 553–576. A share α of the rows
 * is left out, chosen together with the centers so that the squared distances of the
 * rest are least. The search follows `tkmeans` of the R package tclust (Fritz,
 * García-Escudero & Mayo-Iscar 2013): many random starts with three concentration
 * steps each, then the five best run on until nothing changes.
 *
 * Differences from tclust: the K starting rows are distinct, an empty cluster keeps
 * its center instead of moving to the origin, starts with an equal partition are
 * refined once, and the default number of starts is 20 instead of 500.
 * Unlike K-Means-- (a fixed number of outliers, one start) the trimmed amount is a
 * share of the data and the objective is compared over many starts.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import {
  compactLabels,
  narrator,
  NOISE,
  projector,
  rowsOf,
  sqDist,
  wholeK,
} from "../kit";
import { means, range } from "../centroid/common";
import { randomRows } from "../mixture/common";
import {
  closeGaps,
  firstPass,
  homes,
  matchOrder,
  reorder,
  seedOf,
} from "./common";

const SHORT = 3,
  KEEP = 5;
/** Number of rows that stay: ⌊n(1−α)⌋, at least one. */
export const keptRows = (n: number, alpha: number) =>
  Math.max(1, Math.floor(n * (1 - alpha) + 1e-9));

export function concentrate(
  rows: number[][],
  centers: number[][],
  keep: number,
) {
  const home = homes(rows, centers),
    d = rows.map((row, i) => sqDist(row, centers[home[i]])),
    order = range(rows.length).sort((a, b) => d[a] - d[b] || a - b),
    labels = [...home];
  for (const i of order.slice(keep)) labels[i] = NOISE;
  return {
    home,
    labels,
    out: order.slice(keep),
    radius: Math.sqrt(d[order[keep - 1]]),
    objective: order.slice(0, keep).reduce((s, i) => s + d[i], 0) / keep,
  };
}
type Pass = ReturnType<typeof concentrate>;

export const trimmed: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length;
  if (!(o.fraction >= 0 && o.fraction < 1))
    throw new Error("잘라 낼 비율은 0 이상 1 미만이어야 합니다.");
  const keep = keptRows(n, o.fraction),
    k = Math.min(wholeK(o, n), keep),
    flat = rows[0].length === 2 && !input,
    place = projector(points, rows),
    say = narrator(r);
  const objectives: number[] = [];
  /** All balls have the radius of the last kept row: outside them is trimmed. */
  const rings = (centers: number[][], radius: number) =>
    flat
      ? centers.map((c, label) => ({
          label,
          dashed: true,
          points: range(41).map((t): Point => {
            const a = (t * Math.PI) / 20;
            return {
              x: c[0] + radius * Math.cos(a),
              y: c[1] + radius * Math.sin(a),
            };
          }),
        }))
      : [];
  const drawn = (centers: number[][]) =>
    centers.map((c, label) => ({ ...place(c), id: label, label }));
  const facts = (extra: Record<string, number | string> = {}) => ({
    "남긴 점": keep,
    "잘라 낸 점": n - keep,
    ...extra,
  });
  const bars = (best: number) => ({
    title: "시도마다 남은 점의 평균 제곱거리",
    values: [...objectives],
    ...(Number.isFinite(best) ? { threshold: best } : {}),
  });
  let shown = rows.map(() => -2);
  /** Renames clusters after the picture on screen. */
  const steady = (labels: number[], centers: number[][]) => {
    const order = matchOrder(shown, labels, centers.length);
    return {
      labels: reorder(labels, order),
      centers: order.map((c) => centers[c]),
    };
  };

  const starts: { centers: number[][]; pass: Pass }[] = [];
  for (let run = 0; run < o.runs; run++) {
    const seeds = randomRows(rows, k, seedOf(o.seed, run));
    let centers = seeds.map((i) => rows[i]),
      pass = concentrate(rows, centers, keep);
    if (run === 0) {
      say(
        "initialize",
        "seed",
        `점 ${seeds.length}개를 무작위로 골라 첫 중심으로 삼습니다.`,
        { centers: drawn(centers), focus: seeds },
        { facts: facts() },
      );
      firstPass(pass.home, (labels, batch) =>
        say("assign", "assign", "점을 가장 가까운 중심에 넣습니다.", {
          labels,
          focus: batch,
        }),
      );
    }
    for (let step = 1; step <= SHORT; step++) {
      if (run === 0) {
        shown = pass.labels;
        say(
          "rank",
          "trim",
          `중심에서 먼 점 ${n - keep}개를 잘라 냅니다. 남은 점은 거리 ${pass.radius.toFixed(3)} 안에 있습니다.`,
          { labels: pass.labels, focus: pass.out },
          {
            curves: rings(centers, pass.radius),
            facts: facts({ "자르는 거리": pass.radius }),
          },
        );
      }
      centers = means(rows, pass.labels, centers);
      pass = concentrate(rows, centers, keep);
      if (run === 0)
        say(
          "move",
          "mean",
          "남은 점만으로 평균을 내어 중심을 옮깁니다.",
          { centers: drawn(centers), focus: [] },
          { curves: rings(centers, pass.radius) },
        );
    }
    starts.push({ centers, pass });
    objectives.push(pass.objective);
    const best = Math.min(...objectives),
      view = steady(pass.labels, centers);
    shown = view.labels;
    say(
      "extract",
      "start",
      `${run + 1}번째 시작점을 세 걸음만 나아가 봅니다. 평균 제곱거리 ${pass.objective.toFixed(4)}`,
      {
        labels: view.labels,
        centers: drawn(view.centers),
        focus: [],
        metric: [...r.state.metric, best],
        metricName: "가장 좋은 평균 제곱거리",
      },
      {
        curves: rings(view.centers, pass.radius),
        bars: bars(best),
        facts: facts({ 시도: run + 1, "평균 제곱거리": pass.objective }),
      },
    );
  }
  const seen = new Set<string>();
  const finalists = [...starts]
    .sort((a, b) => a.pass.objective - b.pass.objective)
    .filter((s) => {
      const key = compactLabels(s.pass.labels).join();
      return !seen.has(key) && !!seen.add(key);
    })
    .slice(0, KEEP);
  let best: { centers: number[][]; pass: Pass; settled: boolean } | undefined;
  for (const [place, f] of finalists.entries()) {
    let { centers, pass } = f,
      settled = false;
    for (let step = 1; step <= o.iterations && !settled; step++) {
      const next = means(rows, pass.labels, centers),
        after = concentrate(rows, next, keep);
      settled = after.labels.every((l, i) => l === pass.labels[i]);
      centers = next;
      pass = after;
      const view = steady(pass.labels, centers);
      shown = view.labels;
      say(
        "refine",
        "refine",
        settled
          ? `후보 ${place + 1}은 더 바뀌지 않습니다. 평균 제곱거리 ${pass.objective.toFixed(4)}`
          : `후보 ${place + 1}을 이어서 옮깁니다. 평균 제곱거리 ${pass.objective.toFixed(4)}`,
        {
          labels: view.labels,
          centers: drawn(view.centers),
          metric: [
            ...r.state.metric,
            Math.min(
              best?.pass.objective ?? Infinity,
              pass.objective,
              r.state.metric.at(-1)!,
            ),
          ],
        },
        {
          curves: rings(view.centers, pass.radius),
          facts: facts({ 후보: place + 1, "평균 제곱거리": pass.objective }),
        },
      );
    }
    if (!best || pass.objective < best.pass.objective)
      best = { centers, pass, settled };
  }
  const view = steady(best!.pass.labels, best!.centers),
    { kept, labels } = closeGaps(view.labels),
    centers = kept.map((c) => view.centers[c]);
  say(
    "finish",
    "done",
    `가장 좋은 후보를 고릅니다. 점 ${n - keep}개는 어느 군집에도 넣지 않습니다.`,
    { labels, centers: drawn(centers), focus: [] },
    {
      curves: rings(centers, best!.pass.radius),
      facts: facts({
        "평균 제곱거리": best!.pass.objective,
        "자르는 거리": best!.pass.radius,
      }),
    },
    { objective: best!.pass.objective, trimmed: n - keep },
  );
};
