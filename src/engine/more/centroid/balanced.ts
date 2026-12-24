/**
 * Balanced K-Means: Malinen & Fränti (2014), Balanced K-Means for Clustering,
 * S+SSPR, LNCS 8621, 32–41. The nearest-center step of K-Means is replaced by an
 * optimal assignment of n rows to n slots, ⌈n/K⌉ or ⌊n/K⌋ per center, solved by the
 * Hungarian algorithm (shortest augmenting paths with potentials, O(n³)).
 * Seeds come from k-means++; ties are broken by index.
 */
import type { MoreEngine } from "../spec";
import { narrator, projector, rowsOf, sqDist, UNSEEN, wholeK } from "../kit";
import {
  batches,
  count,
  means,
  named,
  range,
  sizesOf,
  sse,
  startRows,
} from "./common";

/**
 * Minimum-cost perfect matching. Rows enter one at a time; after each entry the
 * matching of the rows so far is optimal. `cost(i, j)` is row i in slot j.
 */
export function hungarian(
  n: number,
  cost: (row: number, slot: number) => number,
  entered?: (row: number, slotOf: number[], shifted: number[]) => void,
): number[] {
  const u = new Float64Array(n + 1),
    v = new Float64Array(n + 1),
    /** Row in each slot, 1-based; 0 is empty and slot 0 is the entry. */
    held = new Int32Array(n + 1),
    slotOf = Array(n).fill(-1) as number[];
  for (let row = 1; row <= n; row++) {
    const least = new Float64Array(n + 1).fill(Infinity),
      from = new Int32Array(n + 1),
      done = new Uint8Array(n + 1);
    held[0] = row;
    let slot = 0;
    do {
      done[slot] = 1;
      const i = held[slot];
      let delta = Infinity,
        next = 0;
      for (let j = 1; j <= n; j++) {
        if (done[j]) continue;
        const reduced = cost(i - 1, j - 1) - u[i] - v[j];
        if (reduced < least[j]) {
          least[j] = reduced;
          from[j] = slot;
        }
        // An empty slot ends the search, so it wins a tie.
        if (
          least[j] < delta ||
          (least[j] === delta && held[next] && !held[j])
        ) {
          delta = least[j];
          next = j;
        }
      }
      for (let j = 0; j <= n; j++)
        if (done[j]) {
          u[held[j]] += delta;
          v[j] -= delta;
        } else least[j] -= delta;
      slot = next;
    } while (held[slot]);
    const shifted: number[] = [];
    while (slot) {
      held[slot] = held[from[slot]];
      slotOf[held[slot] - 1] = slot - 1;
      shifted.push(held[slot] - 1);
      slot = from[slot];
    }
    entered?.(row - 1, slotOf, shifted);
  }
  return slotOf;
}

export const balanced: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    project = projector(points, rows),
    say = narrator(r);
  const seeds = startRows(rows, k, o.seed);
  let centers = seeds.map((i) => rows[i]);
  let labels = rows.map(() => UNSEEN);
  const drawn = () =>
    centers.map((c, label) => ({ ...project(c), label, id: label }));
  const table = () => ({
    title: "군집 크기",
    columns: ["군집", "자리", "채운 수"],
    rows: sizesOf(labels, k).map((size, c) => [
      c + 1,
      Math.floor(n / k) + +(c < n % k),
      size,
    ]),
  });
  seeds.forEach((seed, c) => {
    const all = centers;
    centers = all.slice(0, c + 1);
    say(
      "initialize",
      "seed",
      c
        ? `이미 고른 중심에서 먼 점 가운데 ${c + 1}번째 중심을 고릅니다.`
        : "점 하나를 첫 중심으로 고릅니다.",
      { centers: drawn(), focus: [seed] },
    );
    centers = all;
  });
  say(
    "initialize",
    "slots",
    n % k
      ? `군집마다 자리를 ${Math.floor(n / k)}개나 ${Math.ceil(n / k)}개씩, 모두 ${n}개 마련합니다.`
      : `군집마다 자리를 ${n / k}개씩, 모두 ${n}개 마련합니다.`,
    { focus: [] },
    { table: table(), facts: { 자리: n } },
  );
  let previous = Infinity,
    settled = false;
  for (let round = 1; round <= o.iterations; round++) {
    const costs = rows.map((row) => centers.map((c) => sqDist(row, c)));
    const ends = new Set(batches(range(n)).map((b) => b.at(-1)!));
    let moved: number[] = [],
      entering: number[] = [],
      seated = labels.map(() => UNSEEN);
    const slots = hungarian(
      n,
      (i, j) => costs[i][j % k],
      (row, slotOf, shifted) => {
        if (round > 1) return;
        entering.push(row);
        moved.push(...shifted.filter((i) => i !== row));
        if (!ends.has(row)) return;
        const next = slotOf.map((s) => (s < 0 ? UNSEEN : s % k));
        // Only rows whose cluster changed; a move between equal slots is no move.
        moved = [...new Set(moved)].filter(
          (i) => seated[i] >= 0 && seated[i] !== next[i],
        );
        seated = labels = next;
        say(
          "assign",
          "seat",
          moved.length
            ? `${named(entering)} 앉히려고 먼저 앉은 점 ${moved.length}개를 다른 군집으로 옮깁니다.`
            : `${named(entering)} 비용이 가장 적게 드는 자리에 앉힙니다.`,
          { labels, focus: [...entering, ...moved] },
          { table: table() },
        );
        moved = [];
        entering = [];
      },
    );
    const next = slots.map((s) => s % k);
    if (round > 1) {
      const changed = count(next, labels);
      labels = next;
      say(
        "assign",
        "seat",
        changed
          ? `${round}번째 배정: 전체 비용이 가장 적도록 점 ${changed}개의 자리를 바꿉니다.`
          : "자리를 바꿔도 비용이 줄지 않습니다.",
        { labels, focus: [] },
        { table: table() },
      );
      if (!changed) {
        settled = true;
        break;
      }
    }
    centers = means(rows, labels, centers);
    const error = sse(rows, labels, centers);
    say(
      "move",
      "mean",
      `중심을 군집의 평균으로 옮깁니다. 제곱오차 ${error.toFixed(4)}`,
      {
        centers: drawn(),
        focus: [],
        metric: [...r.state.metric, error],
        metricName: "제곱오차 합",
      },
      { facts: { 반복: round, "제곱오차 합": error } },
    );
    // Equal-cost matchings could otherwise alternate forever.
    if (error >= previous - 1e-12 * error) {
      settled = true;
      break;
    }
    previous = error;
  }
  const sizes = sizesOf(labels, k);
  say(
    "finish",
    "done",
    `${settled ? "더 나은 배정이 없어 끝냅니다" : "반복 한도에 이르러 끝냅니다"}. 군집 크기는 ${[...new Set([Math.min(...sizes), Math.max(...sizes)])].join("~")}개입니다.`,
    { focus: [] },
    {},
    { sse: sse(rows, labels, centers) },
  );
};
