/**
 * Dhillon, Mallela & Modha (2003), Information-theoretic co-clustering, KDD.
 * The table is a joint distribution p(x,y). Row clusters x̂ and column clusters ŷ are
 * improved in turn: each row goes to the x̂ with the smallest
 * KL(p(y|x) ‖ q(y|x̂)), q(y|x̂) = p(y|ŷ)·p(ŷ|x̂), then columns likewise. The loss
 * I(X;Y) − I(X̂;Ŷ) never grows.
 * Choices here: the start is a random split into equal parts, repeated `runs` times, and the
 * run with the smallest loss is recorded. Rows and columns that sum to zero have no
 * distribution and stay outside. A cluster that becomes empty stays empty.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { matrixRows } from "../../algorithms/matrixCommon";
import { bicluster, idsOf, matrixNarrator } from "../graph/common";
import { shuffle, wholeK } from "../kit";
import { range } from "./common";

const sum = (x: number[]) => x.reduce((a, b) => a + b, 0);
/** p(x̂, ŷ). */
export function blockMass(
  p: number[][],
  rows: number[],
  columns: number[],
  k: number,
  l: number,
) {
  const mass = range(k).map(() => Array(l).fill(0) as number[]);
  p.forEach((row, i) =>
    row.forEach((v, j) => (mass[rows[i]][columns[j]] += v)),
  );
  return mass;
}
export function mutualInformation(p: number[][]): number {
  const row = p.map(sum),
    column = p[0].map((_, j) => sum(p.map((x) => x[j])));
  let info = 0;
  p.forEach((x, i) =>
    x.forEach((v, j) => {
      if (v > 0) info += v * Math.log2(v / (row[i] * column[j]));
    }),
  );
  return info;
}
/** KL(p(y|x) ‖ q(y|x̂)) in bits for each row and row cluster. */
export function rowDivergence(
  p: number[][],
  rows: number[],
  columns: number[],
  k: number,
  l: number,
): number[][] {
  const mass = blockMass(p, rows, columns, k, l),
    rowMass = mass.map(sum),
    columnMass = range(l).map((b) => sum(mass.map((x) => x[b]))),
    py = p[0].map((_, j) => sum(p.map((x) => x[j])));
  return p.map((x) => {
    const px = sum(x);
    return range(k).map((a) => {
      if (!(rowMass[a] > 0)) return Infinity;
      let d = 0;
      for (let j = 0; j < x.length; j++) {
        if (!(x[j] > 0)) continue;
        const b = columns[j],
          q = (py[j] / columnMass[b]) * (mass[a][b] / rowMass[a]);
        if (!(q > 0)) return Infinity;
        d += (x[j] / px) * Math.log2(x[j] / px / q);
      }
      return d;
    });
  });
}
/** Every line to its nearest cluster; staying put on a tie keeps the loss falling. */
export const nearestCluster = (divergence: number[][], old: number[]) =>
  divergence.map((d, i) => {
    let best = old[i];
    d.forEach((v, a) => {
      if (v < d[best] - 1e-12) best = a;
    });
    return best;
  });
const transpose = (p: number[][]) => p[0].map((_, j) => p.map((x) => x[j]));
interface Stage {
  rows: number[];
  columns: number[];
  loss: number;
}
export function solveItcc(
  p: number[][],
  k: number,
  l: number,
  iterations: number,
  rng: () => number,
) {
  const even = (size: number, parts: number) => {
      const labels = Array(size).fill(0) as number[];
      shuffle(range(size), rng).forEach((i, q) => (labels[i] = q % parts));
      return labels;
    },
    flipped = transpose(p),
    info = mutualInformation(p);
  let rows = even(p.length, k),
    columns = even(p[0].length, l);
  const lossNow = () =>
    info - mutualInformation(blockMass(p, rows, columns, k, l));
  const stages: Stage[] = [{ rows, columns, loss: lossNow() }];
  let settled = false;
  for (let t = 0; t < Math.max(1, iterations) && !settled; t++) {
    const before = [rows, columns];
    rows = nearestCluster(rowDivergence(p, rows, columns, k, l), rows);
    stages.push({ rows, columns, loss: lossNow() });
    columns = nearestCluster(
      rowDivergence(flipped, columns, rows, l, k),
      columns,
    );
    stages.push({ rows, columns, loss: lossNow() });
    settled =
      before[0].every((v, i) => v === rows[i]) &&
      before[1].every((v, j) => v === columns[j]);
  }
  return { stages, settled, info };
}
export const itcc: MoreEngine = (points, o, r, input) => {
  const values = matrixRows(points, input),
    n = values.length,
    m = values[0].length,
    rng = random(o.seed),
    say = matrixNarrator(r, "Information-Theoretic Co-Clustering", values);
  if (values.some((row) => row.some((v) => v < 0)))
    throw new Error("정보이론 공동 군집화는 0 이상의 표만 다룹니다.");
  const usedRows = range(n).filter((i) => sum(values[i]) > 0),
    usedColumns = range(m).filter((j) => values.some((row) => row[j] > 0));
  say("initialize", "table", `${n}행 ${m}열 표를 읽습니다.`);
  if (!usedRows.length)
    throw new Error("모든 칸이 0이라 확률표를 만들 수 없습니다.");
  const all = sum(values.map(sum)),
    p = usedRows.map((i) => usedColumns.map((j) => values[i][j] / all)),
    k = Math.min(wholeK(o, n), usedRows.length),
    l = Math.min(Math.max(1, o.biclusterCount), usedColumns.length);
  const tries = range(Math.max(1, o.runs)).map(() =>
      solveItcc(p, k, l, o.iterations, rng),
    ),
    end = (t: number) => tries[t].stages.at(-1)!.loss,
    pick = tries.reduce((b, _, t) => (end(t) < end(b) - 1e-12 ? t : b), 0),
    { stages, settled, info } = tries[pick];
  say(
    "initialize",
    "distribution",
    `전체 합으로 나눠 확률표로 봅니다. 행을 알면 열을 ${info.toFixed(3)}비트만큼 알 수 있습니다.`,
    {},
    { information: info },
  );
  // Clusters are numbered by their final order of appearance.
  const naming = (last: number[]) => {
    const ids = [...new Set(last)];
    return (label: number) => {
      const at = ids.indexOf(label);
      return at < 0 ? ids.push(label) - 1 : at;
    };
  };
  const last = stages.at(-1)!,
    nameRow = naming(last.rows),
    nameColumn = naming(last.columns);
  const spread = (s: Stage) => {
    const rows = Array(n).fill(-1) as number[],
      columns = Array(m).fill(-1) as number[];
    usedRows.forEach((i, a) => (rows[i] = nameRow(s.rows[a])));
    usedColumns.forEach((j, b) => (columns[j] = nameColumn(s.columns[b])));
    return { rows, columns };
  };
  /** Row clusters are numbered first, so the first column cluster reuses the row colours. */
  const board = (rows: number[], columns: number[]) =>
    range(l)
      .flatMap((b) =>
        range(k).map((a) => ({ a: idsOf(rows, a), b: idsOf(columns, b) })),
      )
      .filter((x) => x.a.length && x.b.length)
      .map((x, id) => bicluster(values, id, x.a, x.b));
  const kept = (t: number) => t <= 16 || t >= stages.length - 2 || t % 10 < 2;
  let shown = spread(stages[0]);
  stages.forEach((s, t) => {
    if (!kept(t)) return;
    const now = spread(s),
      changed = (a: number[], b: number[]) =>
        a.flatMap((v, i) => (v === b[i] ? [] : [i]));
    const movedRows = changed(now.rows, shown.rows),
      movedColumns = changed(now.columns, shown.columns);
    shown = now;
    const text = !t
      ? `행을 ${k}개, 열을 ${l}개 묶음으로 무작위로 나눕니다.${tries.length > 1 ? ` ${tries.length}번 풀어 가장 좋았던 ${pick + 1}번째 풀이입니다.` : ""}`
      : t % 2
        ? movedRows.length
          ? `행 ${movedRows.length}개를 열 묶음별 비율이 더 닮은 행 묶음으로 옮깁니다.`
          : "더 닮은 행 묶음이 있는 행은 없습니다."
        : movedColumns.length
          ? `열 ${movedColumns.length}개를 행 묶음별 비율이 더 닮은 열 묶음으로 옮깁니다.`
          : "더 닮은 열 묶음이 있는 열은 없습니다.";
    say(
      t ? "assign" : "initialize",
      !t ? "random" : t % 2 ? "rows" : "columns",
      `${text} 잃은 정보 ${s.loss.toFixed(3)}비트`,
      {
        labels: now.rows,
        biclusters: board(now.rows, now.columns),
        rows: movedRows,
        columns: movedColumns,
        metric: [...r.state.metric, s.loss],
        metricName: "잃은 정보(비트)",
      },
      { loss: s.loss },
    );
  });
  const rowGroups = new Set(last.rows).size,
    columnGroups = new Set(last.columns).size;
  say(
    "finish",
    "done",
    `${settled ? "옮길 행과 열이 없습니다." : "반복 한도에 이르렀습니다."} 행 묶음 ${rowGroups}개와 열 묶음 ${columnGroups}개로 정보의 ${info > 0 ? Math.round(100 * (1 - last.loss / info)) : 100}%를 지켰습니다.`,
    { labels: shown.rows, biclusters: board(shown.rows, shown.columns) },
    {
      loss: last.loss,
      information: info,
      rowClusters: rowGroups,
      columnClusters: columnGroups,
      converged: String(settled),
    },
  );
};
