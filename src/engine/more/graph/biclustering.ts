/**
 * Spectral biclustering: Kluger, Basri, Chang & Gerstein (2003), Spectral
 * biclustering of microarray data: coclustering genes and conditions. The table is
 * normalised (bistochastic, independent rescaling, or log interactions), the singular
 * vectors closest to a step function are kept, and rows and columns are clustered
 * separately after projection, which yields a checkerboard.
 * Conventions follow scikit-learn: tables with negative cells are shifted up first,
 * and the leading constant vector is skipped except for the log version. Unlike it, the
 * normalised table (not the raw one) is projected, so row and column scale stay removed.
 */
import type { MoreEngine } from "../spec";
import { matrixRows } from "../../algorithms/matrixCommon";
import { compactLabels, wholeK } from "../kit";
import { bestKMeans, bicluster, idsOf, matrixNarrator, svd } from "./common";

const lowest = (values: number[][]) =>
  values.reduce((s, row) => row.reduce((a, b) => Math.min(a, b), s), Infinity);
const shifted = (values: number[][], floor: number) => {
  const low = lowest(values);
  return low < floor
    ? values.map((row) => row.map((v) => v + floor - low))
    : values.map((row) => [...row]);
};
const inverseRoot = (sum: number) => (sum > 0 ? 1 / Math.sqrt(sum) : 0);
function rescale(values: number[][]) {
  const row = values.map((x) => inverseRoot(x.reduce((a, b) => a + b, 0))),
    column = values[0].map((_, j) =>
      inverseRoot(values.reduce((s, x) => s + x[j], 0)),
    );
  return values.map((x, i) => x.map((v, j) => v * row[i] * column[j]));
}
/** The three published normalisations; `rounds` is how many the bistochastic one needed. */
export function normalizeTable(values: number[][], method: string) {
  if (method === "log") {
    const l = shifted(values, 1).map((row) => row.map(Math.log)),
      row = l.map((x) => x.reduce((a, b) => a + b, 0) / x.length),
      column = l[0].map((_, j) => l.reduce((s, x) => s + x[j], 0) / l.length),
      all = row.reduce((a, b) => a + b, 0) / row.length;
    return {
      table: l.map((x, i) => x.map((v, j) => v - row[i] - column[j] + all)),
      rounds: 1,
    };
  }
  let table = shifted(values, 0);
  if (method === "scale") return { table: rescale(table), rounds: 1 };
  let rounds = 0;
  while (rounds < 1000) {
    const next = rescale(table);
    let change = 0;
    next.forEach((row, i) =>
      row.forEach((v, j) => (change += (v - table[i][j]) ** 2)),
    );
    table = next;
    rounds++;
    if (Math.sqrt(change) < 1e-5) break;
  }
  return { table, rounds };
}
/** Squared distance from a vector to its best step function with k levels. */
const stepError = (vector: number[], k: number, seed: number) =>
  bestKMeans(
    vector.map((v) => [v]),
    k,
    seed,
    100,
  ).inertia;
export const biclustering: MoreEngine = (points, o, r, input) => {
  const values = matrixRows(points, input),
    n = values.length,
    m = values[0].length,
    k = wholeK(o, n),
    kc = Math.min(Math.max(1, o.biclusterCount), m),
    say = matrixNarrator(r, "Spectral Biclustering", values);
  if (m < 2) throw new Error("열이 두 개 이상인 표가 필요합니다.");
  say(
    "initialize",
    "table",
    `${n}행 ${m}열 표를 읽습니다. 행은 ${k}개, 열은 ${kc}개 묶음으로 나눕니다.`,
  );
  const { table, rounds } = normalizeTable(values, o.laplacian);
  say(
    "laplacian",
    "normalize",
    o.laplacian === "log"
      ? "로그를 취하고 행 평균과 열 평균을 빼 상호작용만 남깁니다."
      : o.laplacian === "scale"
        ? "행 합과 열 합의 제곱근으로 한 번 나눕니다."
        : `행 합과 열 합이 고르게 될 때까지 나누기를 ${rounds}번 되풀이합니다.`,
    {},
    { rounds },
  );
  const parts = svd(table),
    skip = o.laplacian === "log" ? 0 : 1,
    pool = Array.from(
      { length: Math.max(1, o.latent) },
      (_, c) => c + skip,
    ).filter((c) => parts.values[c] > 1e-7 * (parts.values[0] || 1));
  const pick = (vectors: number[][], groups: number) =>
    pool
      .map((c) => ({ c, error: stepError(vectors[c], groups, o.seed) }))
      .sort((a, b) => a.error - b.error || a.c - b.c)
      .slice(0, Math.max(1, o.level));
  const rowPick = pick(parts.left, k),
    columnPick = pick(parts.right, kc);
  const above = (v: number[]) => v.flatMap((x, i) => (x > 1e-9 ? [i] : []));
  pool.forEach((c) => {
    const a = rowPick.find((x) => x.c === c),
      b = columnPick.find((x) => x.c === c);
    say(
      "eigen",
      `vector-${c + 1}`,
      `${c + 1}번째 특이벡터는 ${a && b ? "행과 열" : a ? "행" : b ? "열" : "어느 쪽"}${a || b ? "을 나누는 계단 모양에 가까워 씁니다." : "에서도 계단 모양이 아니라 버립니다."} 특이값 ${parts.values[c].toFixed(3)}`,
      { rows: above(parts.left[c]), columns: above(parts.right[c]) },
      { singularValue: parts.values[c] },
    );
  });
  const projectedRows = table.map((row) =>
    columnPick.length
      ? columnPick.map(({ c }) =>
          row.reduce((s, v, j) => s + v * parts.right[c][j], 0),
        )
      : [0],
  );
  const projectedColumns = values[0].map((_, j) =>
    rowPick.length
      ? rowPick.map(({ c }) =>
          table.reduce((s, row, i) => s + row[j] * parts.left[c][i], 0),
        )
      : [0],
  );
  say(
    "embedding",
    "project",
    `행은 열 쪽 벡터 ${columnPick.length}개에, 열은 행 쪽 벡터 ${rowPick.length}개에 비춰 짧은 좌표로 바꿉니다.`,
  );
  const every = values[0].map((_, j) => j),
    rowFit = bestKMeans(projectedRows, k, o.seed, 100),
    columnFit = bestKMeans(projectedColumns, kc, o.seed, 100);
  const canon = (last: number[]) => {
    const ids = compactLabels(last),
      map = new Map(last.map((l, i) => [l, ids[i]]));
    let next = Math.max(...ids) + 1;
    return (labels: number[]) =>
      labels.map((l) => {
        if (!map.has(l)) map.set(l, next++);
        return map.get(l)!;
      });
  };
  const nameRows = canon(rowFit.labels),
    nameColumns = canon(columnFit.labels);
  rowFit.history.forEach(({ labels }, pass) => {
    const now = nameRows(labels);
    if (!pass)
      for (let c = 0; c < k; c++) {
        const own = idsOf(now, c);
        if (own.length)
          say(
            "assign",
            "row-assign",
            `좌표가 가까운 행 ${own.length}개를 ${c + 1}번째 행 묶음에 넣습니다.`,
            {
              labels: now.map((l) => (l <= c ? l : -2)),
              rows: own,
              columns: every,
            },
          );
      }
    else
      say("move", "row-update", "행 묶음의 중심을 옮기고 다시 나눕니다.", {
        labels: now,
      });
  });
  const labels = nameRows(rowFit.labels),
    allRows = values.map((_, i) => i),
    rowCount = new Set(labels).size;
  /** Row groups are numbered first, so the first column group reuses the row colours. */
  const board = (columnLabels: number[], shown: number) =>
    Array.from({ length: Math.min(shown, kc) }, (_, b) =>
      Array.from({ length: rowCount }, (_, a) => ({
        a: idsOf(labels, a),
        b: idsOf(columnLabels, b),
      })),
    )
      .flat()
      .filter((x) => x.b.length)
      .map((x, id) => bicluster(values, id, x.a, x.b));
  columnFit.history.forEach(({ labels: raw }, pass) => {
    const now = nameColumns(raw);
    if (!pass)
      for (let c = 0; c < kc; c++) {
        const own = idsOf(now, c);
        if (own.length)
          say(
            "assign",
            "column-assign",
            `좌표가 가까운 열 ${own.length}개를 ${c + 1}번째 열 묶음에 넣습니다.`,
            {
              labels,
              rows: allRows,
              columns: own,
              biclusters: board(now, c + 1),
            },
          );
      }
    else
      say("move", "column-update", "열 묶음의 중심을 옮기고 다시 나눕니다.", {
        labels,
        biclusters: board(now, kc),
      });
  });
  const biclusters = board(nameColumns(columnFit.labels), kc);
  say(
    "finish",
    "done",
    `행 묶음 ${rowCount}개와 열 묶음 ${new Set(columnFit.labels).size}개가 만나는 칸 ${biclusters.length}개를 얻습니다.`,
    { labels, biclusters },
    { rowClusters: rowCount, columnClusters: new Set(columnFit.labels).size },
  );
};
