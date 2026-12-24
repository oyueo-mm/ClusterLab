/**
 * U-Shapelets: J. Zakaria, A. Mueen & E. Keogh (2012), Clustering Time Series Using
 * Unsupervised-Shapelets. ICDM, 785–794.
 * A u-shapelet is a short piece that lies close to one group of series and far from the rest.
 * All pieces of one series are tried; the one with the widest gap on the line of distances
 * wins, the series near it are set aside, and the search goes on from the series farthest
 * away. The distances to the shapelets then go into K-Means.
 * Written from memory of the paper, without access to its text or code. Reduced: one length
 * instead of a range; both sides of a split need `minSize` series instead of the paper's
 * bound on their ratio.
 */
import type { MoreEngine } from "../spec";
import type { Dataset } from "../../dataset";
import type { Point } from "../../types";
import { compactLabels, narrator, UNSEEN, wholeK } from "../kit";
import { whole } from "../density/common";
import { bestKMeans } from "../graph/common";

/** Every window of the given length, each with mean 0 and standard deviation 1. */
export function piecesOf(series: number[], length: number) {
  const out: Float64Array[] = [];
  for (let from = 0; from + length <= series.length; from++) {
    const piece = Float64Array.from(series.slice(from, from + length)),
      mean = piece.reduce((a, b) => a + b, 0) / length,
      spread = Math.sqrt(
        piece.reduce((s, v) => s + (v - mean) ** 2, 0) / length,
      );
    out.push(
      piece.map((v) =>
        spread > 1e-9 * (1 + Math.abs(mean)) ? (v - mean) / spread : 0,
      ),
    );
  }
  return out;
}
/** Distance from a piece to its best match in a series, per sample. */
export function matchOf(piece: Float64Array, windows: Float64Array[]) {
  let best = Infinity,
    at = 0;
  windows.forEach((other, from) => {
    let s = 0;
    for (let i = 0; i < piece.length && s < best; i++)
      s += (piece[i] - other[i]) ** 2;
    if (s < best) {
      best = s;
      at = from;
    }
  });
  return { distance: Math.sqrt(best / piece.length), at };
}
const stats = (values: number[]) => {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return {
    mean,
    spread: Math.sqrt(
      values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length,
    ),
  };
};
export interface Split {
  gap: number;
  /** Distances up to this belong to the near side. */
  cut: number;
  near: number;
}
/** Widest gap between a near group and the rest: (m_B − s_B) − (m_A + s_A). */
export function bestGap(distances: number[], least: number) {
  const line = [...distances].sort((a, b) => a - b);
  let best: Split | undefined;
  for (let near = least; near <= line.length - least; near++) {
    if (line[near] === line[near - 1]) continue;
    const a = stats(line.slice(0, near)),
      b = stats(line.slice(near)),
      gap = b.mean - b.spread - (a.mean + a.spread);
    if (!best || gap > best.gap)
      best = { gap, cut: (line[near - 1] + line[near]) / 2, near };
  }
  return best;
}
/** Share of pairs on which two partitions agree. */
export function randIndex(a: number[], b: number[]) {
  let same = 0,
    pairs = 0;
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < i; j++) {
      pairs++;
      if ((a[i] === a[j]) === (b[i] === b[j])) same++;
    }
  return pairs ? same / pairs : 1;
}
function seriesOf(points: Point[], input?: Dataset) {
  if (input?.kind !== "timeseries")
    throw new Error("시계열 데이터가 필요합니다.");
  if (input.series.length !== points.length || points.length < 2)
    throw new Error("시계열이 둘 이상 필요합니다.");
  return input.series.map((s) => s.values);
}
export const uShapelets: MoreEngine = (points, o, r, input) => {
  const series = seriesOf(points, input),
    n = series.length,
    k = wholeK(o, n),
    least = Math.min(whole(o.minSize, 1, "최소 무리 크기"), Math.floor(n / 2)),
    length = Math.min(
      whole(o.walkSteps, 3, "조각 길이"),
      ...series.map((s) => s.length),
    ),
    windows = series.map((s) => piecesOf(s, length)),
    say = narrator(r);
  let labels = series.map(() => UNSEEN),
    left = series.map((_, i) => i),
    source = 0;
  const shapelets: { series: number; from: number }[] = [],
    map: number[][] = series.map(() => []);
  say(
    "initialize",
    "start",
    `시계열 ${n}개에서 길이 ${length}인 조각을 살핍니다. 첫 시계열의 조각부터 봅니다.`,
    { labels, focus: [0], metricName: "틈" },
  );
  const line = (
    distances: number[],
    ids: number[],
    split: Split,
    c: number,
  ) => {
    const order = ids
      .map((i, q) => ({ i, d: distances[q] }))
      .sort((a, b) => a.d - b.d);
    return {
      title: "조각까지의 거리 순으로 놓은 시계열",
      values: order.map((v) => v.d),
      labels: order.map((v) => (v.d <= split.cut ? c : -1)),
      threshold: split.cut,
    };
  };
  let stop = "더 나눌 만큼 시계열이 남지 않았습니다.";
  while (left.length >= 2 * least && shapelets.length < 12) {
    const c = shapelets.length;
    let best: { from: number; split: Split; distances: number[] } | undefined,
      shown = 0;
    windows[source].forEach((piece, from) => {
      const distances = left.map((i) => matchOf(piece, windows[i]).distance),
        split = bestGap(distances, least);
      if (!split || (best && split.gap <= best.split.gap)) return;
      best = { from, split, distances };
      if (shown++ >= 8) return;
      say(
        "test",
        "gap",
        `${source + 1}번 시계열의 ${from + 1}번째부터 자른 조각은 ${split.near}개와 가깝습니다. 틈 ${split.gap.toFixed(3)}`,
        { focus: [source] },
        {
          bars: line(distances, left, split, c),
          facts: { "살핀 시계열": left.length, 틈: split.gap },
        },
      );
    });
    if (!best || !(best.split.gap > 0)) {
      stop = "가까운 무리와 먼 무리 사이에 틈을 만드는 조각이 더 없습니다.";
      break;
    }
    const { from, split, distances } = best,
      piece = windows[source][from];
    shapelets.push({ series: source, from });
    series.forEach((_, i) => map[i].push(matchOf(piece, windows[i]).distance));
    const close = distances.filter((d) => d <= split.cut),
      { mean, spread } = stats(close),
      // The paper drops everything within one deviation of the near group's mean.
      gone = left.filter(
        (i, q) => distances[q] <= mean + spread || i === source,
      );
    labels = [...labels];
    gone.forEach((i) => (labels[i] = c));
    say(
      "extract",
      "shapelet",
      `틈이 가장 넓은 조각을 ${c + 1}번째 셰이프릿으로 고르고, 가까운 시계열 ${gone.length}개를 떼어 냅니다.`,
      { labels, focus: gone, metric: [...r.state.metric, split.gap] },
      {
        bars: line(distances, left, split, c),
        facts: { "살핀 시계열": left.length, 틈: split.gap },
      },
    );
    say(
      "align",
      "match",
      `${c + 1}번째 셰이프릿은 ${source + 1}번 시계열의 ${from + 1}~${from + length}번째 구간입니다. 떼어 낸 시계열에서 가장 닮은 곳을 나란히 놓습니다.`,
      { focus: gone },
      {
        bars: {
          title: `${c + 1}번째 셰이프릿 모양`,
          values: [...piece],
          labels: [...piece].map(() => c),
        },
        matrix: {
          title: "떼어 낸 시계열에서 가장 닮은 조각 (행: 시계열)",
          values: gone.map((i) => [
            ...windows[i][matchOf(piece, windows[i]).at],
          ]),
        },
      },
    );
    const far = left[distances.indexOf(Math.max(...distances))];
    left = left.filter((i) => !gone.includes(i));
    if (left.length < 2 * least) break;
    source = left.includes(far) ? far : left[0];
    say(
      "visit",
      "next",
      `그 조각과 가장 먼 ${source + 1}번 시계열에서 다음 조각을 찾습니다. ${left.length}개가 남았습니다.`,
      { focus: [source] },
      { matrix: undefined },
    );
  }
  if (!shapelets.length) {
    say("finish", "none", `${stop} 군집을 만들지 못했습니다.`, {
      labels: series.map(() => -1),
      focus: [],
    });
    return;
  }
  say(
    "embedding",
    "map",
    `${stop} 셰이프릿 ${shapelets.length}개까지의 거리로 시계열을 다시 나타냅니다.`,
    { focus: [] },
    {
      matrix: undefined,
      embedding: map.map((v) => [v[0], v[1] ?? 0]),
      embeddingTitle:
        shapelets.length > 1
          ? "첫째·둘째 셰이프릿까지의 거리"
          : "첫째 셰이프릿까지의 거리",
    },
  );
  let previous: number[] | undefined,
    chosen = { labels, change: Infinity, used: 0 };
  shapelets.forEach((_, j) => {
    const now = bestKMeans(
        map.map((v) => v.slice(0, j + 1)),
        k,
        o.seed,
        100,
      ).labels,
      change = previous ? 1 - randIndex(previous, now) : 1;
    previous = now;
    if (change < chosen.change) chosen = { labels: now, change, used: j + 1 };
    say(
      "assign",
      "kmeans",
      j
        ? `셰이프릿 ${j + 1}개까지의 거리로 다시 묶습니다. 앞 결과와 쌍 ${(100 * change).toFixed(0)}%가 달라졌습니다.`
        : `첫 셰이프릿까지의 거리만으로 K-평균을 실행해 ${k}개로 묶습니다.`,
      { labels: now },
      { facts: { "쓴 셰이프릿": j + 1, "달라진 쌍의 비율": change } },
    );
  });
  const final = compactLabels(chosen.labels),
    clusters = new Set(final).size;
  say(
    "finish",
    "done",
    `결과가 가장 적게 흔들린 셰이프릿 ${chosen.used}개를 써서 군집 ${clusters}개로 마칩니다.`,
    { labels: final },
    {
      bars: {
        title: "찾은 셰이프릿 (차례로)",
        values: shapelets.flatMap((s) => [...windows[s.series][s.from]]),
      },
      table: {
        title: "찾은 셰이프릿",
        columns: ["순서", "시계열", "시작", "끝"],
        rows: shapelets.map((s, i) => [
          i + 1,
          s.series + 1,
          s.from + 1,
          s.from + length,
        ]),
      },
    },
    { clusters, shapelets: shapelets.length, used: chosen.used },
  );
};
