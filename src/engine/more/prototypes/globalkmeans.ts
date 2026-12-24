/**
 * Global K-Means: Likas, Vlassis & Verbeek (2003), The global k-means clustering
 * algorithm, Pattern Recognition 36(2). The solution for K centers is built from the
 * one for K−1: every row in turn is tried as the new center, K-Means runs to the end
 * from each start, and the least error is kept. Nothing is random.
 * `selection: "fast"` is the fast variant of the same paper: only the row with the
 * largest guaranteed error reduction b_n is tried.
 * Rows that coincide with a present center are not tried; ties go to the first row.
 */
import type { MoreEngine } from "../spec";
import { narrator, projector, rowsOf, sqDist, wholeK } from "../kit";
import { count, means, nearest, sse } from "../centroid/common";
import { closeGaps } from "../partition/common";
import { lloyd, type Lloyd } from "./common";

/** b_n = Σ_j max(d_j − |x_n − x_j|², 0): how much the error falls at the very least. */
export function guaranteedDrop(rows: number[][], centers: number[][]) {
  const d = rows.map((row) => sqDist(row, centers[nearest(row, centers)]));
  return rows.map((row) =>
    rows.reduce((s, other, j) => s + Math.max(d[j] - sqDist(row, other), 0), 0),
  );
}
export const globalKMeans: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    limit = Math.max(1, o.iterations),
    fast = o.selection === "fast",
    place = projector(points, rows),
    say = narrator(r);
  const drawn = (centers: number[][]) =>
    centers.map((c, label) => ({ ...place(c), id: label, label }));
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y),
    side =
      0.045 *
      Math.max(
        Math.max(...xs) - Math.min(...xs),
        Math.max(...ys) - Math.min(...ys),
      );
  /** A square under every candidate; darker means a better start. */
  const map = (quality: (number | undefined)[]) =>
    n > 300
      ? undefined
      : quality.flatMap((weight, i) =>
          weight === undefined
            ? []
            : [
                {
                  x: points[i].x - side / 2,
                  y: points[i].y - side / 2,
                  w: side,
                  h: side,
                  weight,
                },
              ],
        );
  const start = Array(n).fill(0) as number[],
    centre = means(rows, start, [rows[0]]);
  let best: Lloyd = {
    labels: start,
    centers: centre,
    error: sse(rows, start, centre),
  };
  const errors = [best.error];
  say(
    "initialize",
    "one",
    `군집이 하나일 때의 답은 전체 평균입니다. 오차 ${best.error.toPrecision(4)}`,
    {
      labels: best.labels,
      centers: drawn(best.centers),
      metric: [...errors],
      metricName: "오차 제곱합",
    },
    { facts: { 중심: 1, "오차 제곱합": best.error } },
  );
  let runs = 0;
  while (best.centers.length < k) {
    const before = best,
      size = before.centers.length + 1;
    const candidates = rows.flatMap((row, i) =>
      before.centers.some((c) => sqDist(row, c) === 0) ? [] : [i],
    );
    if (!(before.error > 0) || !candidates.length) break;
    let chosen = candidates[0],
      found: Lloyd | undefined;
    const quality = Array(n).fill(undefined) as (number | undefined)[];
    if (fast) {
      const drop = guaranteedDrop(rows, before.centers),
        top = Math.max(...drop);
      for (const i of candidates) if (drop[i] > drop[chosen]) chosen = i;
      for (const i of candidates) quality[i] = top > 0 ? drop[i] / top : 0;
      found = lloyd(rows, [...before.centers, rows[chosen]], limit);
      runs++;
      say(
        "test",
        "bound",
        `오차가 적어도 ${drop[chosen].toPrecision(3)} 줄어드는 점 ${chosen + 1}번을 ${size}번째 중심의 자리로 고릅니다.`,
        { focus: [chosen] },
        {
          cells: map(quality),
          bars: { title: "점마다 보장되는 오차 감소량", values: drop },
        },
      );
    } else {
      const tried: number[] = [],
        records: { at: number; run: Lloyd }[] = [];
      for (const i of candidates) {
        const run = lloyd(rows, [...before.centers, rows[i]], limit);
        runs++;
        tried.push(run.error);
        if (!found || run.error < found.error * (1 - 1e-9)) {
          found = run;
          chosen = i;
          records.push({ at: tried.length, run });
        }
      }
      // Records are rare; when there are many, the first and the last few tell the story.
      const shown =
        records.length > 4 ? [records[0], ...records.slice(-3)] : records;
      for (const { at, run } of shown)
        say(
          "test",
          "candidates",
          at === 1
            ? `점 ${candidates[0] + 1}번을 ${size}번째 중심으로 놓고 K-평균을 끝까지 돌립니다. 오차 ${run.error.toPrecision(4)}`
            : `${at}번째 후보인 점 ${candidates[at - 1] + 1}번이 지금까지 가장 좋습니다. 오차 ${run.error.toPrecision(4)}`,
          { focus: [candidates[at - 1]] },
          {
            cells: undefined,
            bars: {
              title: `${size}번째 중심의 후보마다 얻은 오차`,
              values: tried.slice(0, at),
              threshold: run.error,
            },
          },
        );
      const least = found!.error,
        most = Math.max(...tried),
        same = tried.filter((v) => v <= least * (1 + 1e-9)).length;
      candidates.forEach(
        (i, at) =>
          (quality[i] = most > least ? (most - tried[at]) / (most - least) : 1),
      );
      say(
        "rank",
        "compare",
        `후보 ${candidates.length}개를 모두 시험했습니다. ${same}개가 가장 작은 오차 ${least.toPrecision(4)}에 이릅니다.`,
        { focus: [chosen] },
        {
          cells: map(quality),
          bars: {
            title: `${size}번째 중심의 후보마다 얻은 오차`,
            values: tried,
            threshold: least,
          },
        },
      );
    }
    // Replay the kept run from its start.
    const path: { labels: number[]; centers: number[][] }[] = [];
    lloyd(rows, [...before.centers, rows[chosen]], limit, (labels, centers) =>
      path.push({ labels, centers }),
    );
    let labels = rows.map((row) =>
      nearest(row, [...before.centers, rows[chosen]]),
    );
    say(
      "insert",
      "add",
      `점 ${chosen + 1}번에 ${size}번째 중심을 놓습니다. 가까운 점 ${labels.filter((l) => l === size - 1).length}개가 옮겨 옵니다.`,
      {
        labels,
        centers: drawn([...before.centers, rows[chosen]]),
        focus: [chosen],
      },
      { cells: undefined, facts: { 중심: size, "K-평균 실행": runs } },
    );
    path.forEach((step, t) => {
      if (t > 2 && t < path.length - 1) return;
      const moved = count(step.labels, labels);
      labels = step.labels;
      say(
        "move",
        "refine",
        `${moved ? `점 ${moved}개가 옮겨 가고 ` : ""}중심을 군집의 평균으로 옮깁니다.`,
        { labels, centers: drawn(step.centers), focus: [] },
      );
    });
    best = found!;
    errors.push(best.error);
    say(
      "assign",
      "keep",
      `군집 ${size}개의 답으로 정합니다. 오차가 ${before.error.toPrecision(4)}에서 ${best.error.toPrecision(4)}로 줄었습니다.`,
      {
        labels: best.labels,
        centers: drawn(best.centers),
        metric: [...errors],
        metricName: "오차 제곱합",
      },
      {
        facts: {
          중심: size,
          "K-평균 실행": runs,
          "오차 제곱합": best.error,
        },
      },
    );
  }
  const { kept, labels } = closeGaps(best.labels);
  say(
    "finish",
    "done",
    `K-평균을 ${runs}번 돌려 군집 ${kept.length}개를 정했습니다.`,
    { labels, centers: drawn(kept.map((c) => best.centers[c])), focus: [] },
    { bars: { title: "군집 수마다의 오차", values: errors } },
    { objective: best.error, runs },
  );
};
