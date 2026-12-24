/**
 * Spectral co-clustering: Dhillon (2001), Co-clustering documents and words using
 * bipartite spectral graph partitioning. A = D1^-1/2 · M · D2^-1/2, singular vectors
 * 2 … 1+⌈log2 K⌉, rescaled rows and columns stacked and split together by K-Means.
 * Rows or columns that sum to zero have no edge in the bipartite graph and stay out.
 * The singular vectors come from an exact eigen-decomposition of the smaller Gram matrix.
 */
import type { MoreEngine } from "../spec";
import { matrixRows } from "../../algorithms/matrixCommon";
import { wholeK } from "../kit";
import { bestKMeans, bicluster, idsOf, matrixNarrator, svd } from "./common";

/** Normalised cut of a joint row–column partition of the bipartite graph. */
export function bipartiteCut(
  values: number[][],
  rows: number[],
  columns: number[],
  k: number,
) {
  const cut = Array(k).fill(0) as number[],
    volume = Array(k).fill(0) as number[];
  values.forEach((row, i) =>
    row.forEach((v, j) => {
      if (rows[i] >= 0) volume[rows[i]] += v;
      if (columns[j] >= 0) volume[columns[j]] += v;
      if (rows[i] !== columns[j]) {
        if (rows[i] >= 0) cut[rows[i]] += v;
        if (columns[j] >= 0) cut[columns[j]] += v;
      }
    }),
  );
  return cut.reduce((s, c, g) => s + (volume[g] ? c / volume[g] : 0), 0);
}
export const cocluster: MoreEngine = (points, o, r, input) => {
  const values = matrixRows(points, input),
    n = values.length,
    m = values[0].length;
  if (values.some((row) => row.some((v) => v < 0)))
    throw new Error("스펙트럼 공동 군집화는 0 이상의 표만 다룹니다.");
  const rowSum = values.map((row) => row.reduce((a, b) => a + b, 0)),
    columnSum = values[0].map((_, j) => values.reduce((s, x) => s + x[j], 0)),
    rows = rowSum.flatMap((v, i) => (v > 0 ? [i] : [])),
    columns = columnSum.flatMap((v, j) => (v > 0 ? [j] : [])),
    say = matrixNarrator(r, "Spectral Co-Clustering", values);
  say(
    "initialize",
    "bipartite",
    `행 ${n}개와 열 ${m}개를 두 편으로 놓고, 칸의 값을 둘을 잇는 무게로 봅니다.`,
  );
  if (!rows.length)
    throw new Error("모든 칸이 0이라 행과 열을 이을 수 없습니다.");
  const scaled = rows.map((i) =>
    columns.map((j) => values[i][j] / Math.sqrt(rowSum[i] * columnSum[j])),
  );
  say(
    "laplacian",
    "normalize",
    "행 합과 열 합의 제곱근으로 나눠, 원래 값이 큰 행과 열의 영향을 줄입니다.",
  );
  const { values: singular, left, right } = svd(scaled),
    k = Math.min(wholeK(o, n), rows.length + columns.length),
    wanted = Math.max(1, Math.ceil(Math.log2(k))),
    used = Array.from({ length: wanted }, (_, c) => c + 1).filter(
      (c) => c < singular.length,
    );
  const side = (of: number[][], c: number, ids: number[], sign: number) =>
    ids.filter((_, i) => sign * of[c][i] > 1e-9);
  used.forEach((c) =>
    say(
      "eigen",
      `vector-${c + 1}`,
      `${c + 1}번째 특이벡터에서 부호가 같은 행과 열이 한편입니다. 특이값 ${singular[c].toFixed(3)}`,
      { rows: side(left, c, rows, 1), columns: side(right, c, columns, 1) },
      { singularValue: singular[c] },
    ),
  );
  const embedded = [
    ...rows.map((i, a) => used.map((c) => left[c][a] / Math.sqrt(rowSum[i]))),
    ...columns.map((j, b) =>
      used.map((c) => right[c][b] / Math.sqrt(columnSum[j])),
    ),
  ];
  // One usable singular value only: every row and column is proportional.
  if (!used.length) embedded.forEach((row) => row.push(0));
  say(
    "embedding",
    "stack",
    `행과 열을 같은 ${Math.max(1, used.length)}차원 공간의 점 ${embedded.length}개로 놓습니다.`,
  );
  const fit = bestKMeans(embedded, k, o.seed, o.iterations);
  const spread = (labels: number[]) => {
    const rowLabels = Array(n).fill(-1) as number[],
      columnLabels = Array(m).fill(-1) as number[];
    rows.forEach((i, a) => (rowLabels[i] = labels[a]));
    columns.forEach((j, b) => (columnLabels[j] = labels[rows.length + b]));
    return { rowLabels, columnLabels };
  };
  // Groups holding rows come first so that row colours have no gaps.
  const last = spread(fit.labels),
    order = [
      ...new Set([
        ...last.rowLabels.filter((l) => l >= 0),
        ...last.columnLabels.filter((l) => l >= 0),
      ]),
    ];
  for (let c = 0; c < k; c++) if (!order.includes(c)) order.push(c);
  const rename = (labels: number[]) =>
    labels.map((l) => (l < 0 ? l : order.indexOf(l)));
  const groups = (labels: number[]) => {
    const { rowLabels, columnLabels } = spread(labels),
      rowIds = rename(rowLabels),
      columnIds = rename(columnLabels);
    return {
      labels: rowIds,
      columnIds,
      biclusters: order.flatMap((_, c) => {
        const a = idsOf(rowIds, c),
          b = idsOf(columnIds, c);
        return a.length || b.length ? [bicluster(values, c, a, b)] : [];
      }),
    };
  };
  const cut = (labels: number[]) => {
    const g = groups(labels);
    return bipartiteCut(values, g.labels, g.columnIds, k);
  };
  fit.history.forEach(({ labels }, pass) => {
    const now = groups(labels),
      value = cut(labels);
    if (!pass)
      now.biclusters.forEach((b, at) =>
        say(
          "assign",
          "first-assign",
          `${b.id + 1}번 중심에 가장 가까운 행 ${b.rows.length}개와 열 ${b.columns.length}개를 함께 묶습니다.`,
          {
            labels: now.labels.map((l) =>
              l < 0
                ? -1
                : now.biclusters.slice(0, at + 1).some((x) => x.id === l)
                  ? l
                  : -2,
            ),
            biclusters: now.biclusters.slice(0, at + 1),
            rows: b.rows,
            columns: b.columns,
          },
        ),
      );
    say(
      "move",
      "update",
      `중심을 옮기고 다시 나눕니다. 묶음 사이로 새는 정도 ${value.toFixed(3)}`,
      {
        labels: now.labels,
        biclusters: now.biclusters,
        metric: [...r.state.metric, value],
        metricName: "정규화 절단",
      },
      { normalizedCut: value },
    );
  });
  const now = groups(fit.labels),
    value = cut(fit.labels);
  say(
    "finish",
    "done",
    `행과 열을 함께 나눈 묶음 ${now.biclusters.length}개를 얻습니다.`,
    { labels: now.labels, biclusters: now.biclusters },
    { clusters: now.biclusters.length, normalizedCut: value },
  );
};
