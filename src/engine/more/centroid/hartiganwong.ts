/**
 * Hartigan–Wong K-Means: Hartigan & Wong (1979), Algorithm AS 136, Applied
 * Statistics 28(1), 100–108. Written from the published description: first and second
 * closest centers, the optimal-transfer stage with its live set, and the
 * quick-transfer stage. Seeds come from k-means++, which AS 136 leaves to the caller.
 * K = 1 and K = n, which AS 136 rejects, are accepted.
 */
import type { MoreEngine } from "../spec";
import {
  compactLabels,
  meanOf,
  narrator,
  plusPlus,
  projector,
  rowsOf,
  sqDist,
  UNSEEN,
  wholeK,
} from "../kit";
import { batches, means, named, nearest, range, sizesOf, sse } from "./common";

export const hartiganWong: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    project = projector(points, rows),
    say = narrator(r);
  const seeds = plusPlus(rows, wholeK(o, n), o.seed),
    k = seeds.length;
  let centers = seeds.map((i) => rows[i]),
    labels = rows.map(() => UNSEEN);
  const drawn = () =>
    centers.map((c, label) => ({ ...project(c), label, id: label }));
  seeds.forEach((seed, c) =>
    say(
      "initialize",
      "seed",
      c
        ? `이미 고른 중심에서 먼 점 가운데 ${c + 1}번째 중심을 고릅니다.`
        : "점 하나를 첫 중심으로 고릅니다.",
      { centers: drawn().slice(0, c + 1), focus: [seed] },
    ),
  );
  const first = rows.map((row) => nearest(row, centers));
  /** Second closest cluster: where the quick stage expects a row to go. */
  const second = rows.map((row, i) => {
    let best = first[i] ? 0 : Math.min(1, k - 1);
    for (let c = 0; c < k; c++)
      if (
        c !== first[i] &&
        sqDist(row, centers[c]) < sqDist(row, centers[best])
      )
        best = c;
    return best;
  });
  for (const batch of batches(range(n))) {
    labels = [...labels];
    for (const i of batch) labels[i] = first[i];
    say("assign", "assign", `${named(batch)} 가장 가까운 중심에 넣습니다.`, {
      labels,
      focus: batch,
    });
  }
  centers = means(rows, labels, centers);
  const sizes = sizesOf(labels, k);
  let error = sse(rows, labels, centers),
    transfers = 0;
  say(
    "move",
    "mean",
    `중심을 군집의 평균으로 옮깁니다. 제곱오차 ${error.toFixed(4)}`,
    { centers: drawn(), focus: [], metric: [error], metricName: "제곱오차 합" },
    { facts: { 이동: 0, "제곱오차 합": error } },
  );
  /** How much the error drops when row i leaves its cluster. */
  const gain = (i: number) =>
    (sqDist(rows[i], centers[labels[i]]) * sizes[labels[i]]) /
    (sizes[labels[i]] - 1);
  /** How much the error grows when row i joins cluster c. */
  const loss = (i: number, c: number) =>
    (sqDist(rows[i], centers[c]) * sizes[c]) / (sizes[c] + 1);
  const transfer = (i: number, to: number, stage: "optimal" | "quick") => {
    const from = labels[i],
      saved = gain(i) - loss(i, to);
    centers = centers.map((c, q) =>
      q === from
        ? c.map((v, j) => (v * sizes[q] - rows[i][j]) / (sizes[q] - 1))
        : q === to
          ? c.map((v, j) => (v * sizes[q] + rows[i][j]) / (sizes[q] + 1))
          : c,
    );
    sizes[from]--;
    sizes[to]++;
    labels = [...labels];
    labels[i] = to;
    second[i] = from;
    error -= saved;
    transfers++;
    say(
      "swap",
      stage,
      `${stage === "optimal" ? "점" : "빠른 이동: 점"} ${i + 1}번을 ${to + 1}번 군집으로 옮기면 제곱오차가 ${saved.toPrecision(3)} 줄어듭니다.`,
      {
        labels,
        centers: drawn(),
        focus: [i],
        metric: [...r.state.metric, error],
      },
      { facts: { 이동: transfers, "제곱오차 합": error } },
    );
  };

  // `live[c]`: rows before this index of the pass must still consider cluster c.
  // `stamp[c]`: step after which distances to c are unchanged since the last look.
  const live = Array(k).fill(0) as number[],
    changedByQuick = Array(k).fill(true) as boolean[];
  let idle = 0,
    settled = k < 2 || k >= n;
  for (let round = 1; !settled && round <= o.iterations; round++) {
    const before = transfers;
    let considered = 0;
    for (let c = 0; c < k; c++) if (changedByQuick[c]) live[c] = n;
    for (let i = 0; i < n; i++) {
      idle++;
      const own = labels[i];
      if (sizes[own] > 1) {
        // Outside the live set nothing changed since this row was last compared.
        const ownLive = i < live[own];
        let to = second[i],
          cost = loss(i, to);
        for (let c = 0; c < k; c++) {
          if (c === own || c === second[i] || (!ownLive && i >= live[c]))
            continue;
          considered++;
          const value = loss(i, c);
          if (value < cost) {
            cost = value;
            to = c;
          }
        }
        if (cost < gain(i) - 1e-12 * Math.max(1e-300, gain(i))) {
          idle = 0;
          transfer(i, to, "optimal");
          live[own] = live[to] = n + i;
        } else second[i] = to;
      }
      if (idle === n) break;
    }
    say(
      "distance",
      "scan",
      transfers === before
        ? "모든 점을 살폈지만 옮겨서 이득인 점이 없습니다."
        : `한 바퀴 돌며 점 ${transfers - before}개를 옮겼습니다.`,
      { focus: [] },
      {
        table: {
          title: "살아 있는 군집",
          columns: ["군집", "크기", "다음 바퀴에 비교"],
          rows: live.map((v, c) => [c + 1, sizes[c], v > n ? "예" : "아니요"]),
        },
        facts: {
          이동: transfers,
          "제곱오차 합": error,
          "비교한 쌍": considered,
        },
      },
    );
    if (idle >= n) {
      settled = true;
      break;
    }
    // Quick transfer: only the two closest clusters, until a full silent pass.
    changedByQuick.fill(false);
    const stamp = live.map((v) => (v > n ? v - n : 0));
    for (let c = 0; c < k; c++) live[c] = Math.max(0, live[c] - n);
    // `last[c]`: quick step at which c last changed. Before the first step every
    // cluster touched by the optimal stage counts as changed.
    const last = stamp.map((v) => (v > 0 ? 0 : -n)),
      quickBefore = transfers;
    let step = 0;
    for (let silent = 0; silent < n && step < 50 * n;) {
      const i = step % n;
      step++;
      silent++;
      const from = labels[i],
        to = second[i];
      if (
        sizes[from] > 1 &&
        (step <= last[from] + n || step <= last[to] + n) &&
        loss(i, to) < gain(i) - 1e-12 * Math.max(1e-300, gain(i))
      ) {
        transfer(i, to, "quick");
        silent = 0;
        idle = 0;
        last[from] = last[to] = step;
        changedByQuick[from] = changedByQuick[to] = true;
      }
    }
    if (transfers > quickBefore)
      say(
        "refine",
        "quick-end",
        `가까운 두 군집만 비교해 점 ${transfers - quickBefore}개를 더 옮겼습니다.`,
        { focus: [] },
      );
    // With two clusters the quick stage already compares everything.
    if (k === 2) settled = true;
  }
  // Incremental means drift by rounding; the result uses exact ones.
  centers = centers.map((_, c) =>
    meanOf(
      rows,
      range(n).filter((i) => labels[i] === c),
    ),
  );
  const final = compactLabels(labels),
    exact = sse(rows, labels, centers);
  const finalCenters = drawn()
    .map((c, q) => ({ ...c, label: final[labels.indexOf(q)], id: q }))
    .sort((a, b) => a.label - b.label)
    .map((c) => ({ ...c, id: c.label }));
  say(
    "finish",
    "done",
    settled
      ? `한 점을 옮겨서는 더 줄지 않습니다. 제곱오차 ${exact.toFixed(4)}`
      : "반복 한도에 이르러 끝냅니다.",
    { labels: final, centers: finalCenters, focus: [] },
    {},
    { sse: exact, transfers },
  );
};
