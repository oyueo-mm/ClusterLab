/**
 * Bergmann, Ihmels & Barkai (2003), Iterative signature algorithm for the analysis of
 * large-scale gene expression data, Physical Review E 67, 031902. Two normalized copies
 * of the table: each row standardized, each column standardized. A row signature gives
 * column scores, those beyond the mean by t_C standard deviations are kept and scaled
 * to maximum 1; the columns score the rows in the same way with t_G; repeat until the
 * signature stands still. Follows the R package isa2 for normalization, threshold,
 * scaling and for merging modules whose row and column scores correlate above 0.9.
 * Smaller than isa2: one pair of thresholds instead of a sweep over many, no robustness
 * filter against shuffled tables, convergence when no score moves by more than 10⁻⁴.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { matrixRows } from "../../algorithms/matrixCommon";
import { matrixNarrator, pacer } from "../graph/common";
import { shuffle, UNSEEN } from "../kit";
import { boxesOf, range, settle } from "./common";

/** Mean 0 and sample standard deviation 1; a constant list becomes zeros. */
export function standardize(x: number[]): number[] {
  const mean = x.reduce((a, b) => a + b, 0) / x.length,
    sd = Math.sqrt(
      x.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, x.length - 1),
    );
  return x.map((v) => (sd > 1e-12 ? (v - mean) / sd : 0));
}
/** Scores beyond mean ± t·sd, divided by the largest size; everything else is 0. */
export function threshold(x: number[], t: number, both: boolean): number[] {
  const mean = x.reduce((a, b) => a + b, 0) / x.length,
    sd = Math.sqrt(
      x.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, x.length - 1),
    );
  if (!(sd > 1e-12)) return x.map(() => 0);
  const kept = x.map((v) =>
      v > mean + t * sd || (both && v < mean - t * sd) ? v : 0,
    ),
    top = Math.max(...kept.map(Math.abs));
  return top > 0 ? kept.map((v) => v / top) : kept;
}
export interface Tables {
  /** Rows standardized over columns. */
  byRow: number[][];
  /** Columns standardized over rows. */
  byColumn: number[][];
}
export function normalizeTables(values: number[][]): Tables {
  const columns = values[0].map((_, j) => standardize(values.map((v) => v[j])));
  return {
    byRow: values.map(standardize),
    byColumn: values.map((_, i) => columns.map((c) => c[i])),
  };
}
export interface Signature {
  rows: number[];
  columns: number[];
}
export function signatureStep(
  t: Tables,
  rows: number[],
  rowCut: number,
  columnCut: number,
  both: boolean,
): Signature {
  const columns = threshold(
    t.byColumn[0].map((_, j) =>
      rows.reduce((s, w, i) => (w ? s + w * t.byColumn[i][j] : s), 0),
    ),
    columnCut,
    both,
  );
  return {
    columns,
    rows: threshold(
      t.byRow.map((row) => row.reduce((s, v, j) => s + v * columns[j], 0)),
      rowCut,
      both,
    ),
  };
}
const correlation = (a: number[], b: number[]) => {
  const x = standardize(a),
    y = standardize(b);
  return x.reduce((s, v, i) => s + v * y[i], 0) / Math.max(1, a.length - 1);
};
const chosen = (x: number[]) => x.flatMap((v, i) => (v ? [i] : []));

export const isa: MoreEngine = (points, o, r, input) => {
  const values = matrixRows(points, input),
    n = values.length,
    m = values[0].length,
    rng = random(o.seed),
    both = o.selection === "both",
    say = matrixNarrator(r, "ISA", values);
  if (m < 2) throw new Error("열이 두 개 이상인 표가 필요합니다.");
  say("initialize", "table", `${n}행 ${m}열 표를 읽습니다.`);
  const tables = normalizeTables(values);
  say(
    "laplacian",
    "normalize",
    "행마다 평균 0, 표준편차 1로 맞춘 표와 열마다 맞춘 표를 따로 만듭니다.",
  );
  const modules: (Signature & { seeds: number })[] = [];
  let lost = 0;
  /** A row takes the colour of the module where its score is largest. */
  const labelsOf = (rest: number) =>
    range(n).map((i) => {
      let best = rest,
        top = 0;
      modules.forEach((x, c) => {
        if (Math.abs(x.rows[i]) > top + 1e-12) {
          top = Math.abs(x.rows[i]);
          best = c;
        }
      });
      return best;
    });
  const boxes = () =>
    modules.map((x) => ({ rows: chosen(x.rows), columns: chosen(x.columns) }));
  const runs = Math.max(1, o.runs),
    show = pacer(runs, 24);
  for (let t = 0; t < runs; t++) {
    const start = shuffle(range(n), rng).slice(
        0,
        Math.min(n, Math.max(1, o.sampleSize)),
      ),
      detail = t < 3,
      drawn = show();
    let rows = range(n).map((i) => +start.includes(i)),
      columns: number[] = [],
      settled = false,
      passes = 0;
    if (detail)
      say(
        "representatives",
        "seed",
        `${t + 1}번째 시작: 행 ${start.length}개를 무작위로 고릅니다.`,
        { rows: [...start].sort((a, b) => a - b), columns: [] },
      );
    while (passes < o.iterations && !settled) {
      const next = signatureStep(
          tables,
          rows,
          o.threshold,
          o.upperThreshold,
          both,
        ),
        // The first pass has no earlier column scores to compare with.
        shift = Math.max(
          ...next.rows.map((v, i) => Math.abs(v - rows[i])),
          ...next.columns.map((v, j) => Math.abs(v - (columns[j] ?? Infinity))),
        );
      const same =
        chosen(next.rows).join() === chosen(rows).join() &&
        chosen(next.columns).join() === chosen(columns).join();
      ({ rows, columns } = next);
      passes++;
      settled = shift <= 1e-4 || !rows.some(Boolean);
      if (detail && !same && passes <= 12) {
        const a = chosen(rows),
          b = chosen(columns);
        say(
          "refine",
          "signature",
          `고른 행에서 점수가 높은 열 ${b.length}개를, 다시 그 열에서 점수가 높은 행 ${a.length}개를 고릅니다.`,
          { rows: a, columns: b },
        );
      }
    }
    const a = chosen(rows),
      b = chosen(columns);
    if (!settled || a.length < 2 || b.length < 2) {
      lost++;
      if (drawn)
        say(
          "prune",
          "drop",
          settled
            ? `${t + 1}번째 시작은 묶음이 되지 못하고 사라집니다.`
            : `${t + 1}번째 시작은 반복 한도 안에 멈추지 않아 버립니다.`,
          { rows: a, columns: b },
        );
      continue;
    }
    const twin = modules.findIndex(
      (x) =>
        Math.min(
          Math.abs(correlation(x.rows, rows)),
          Math.abs(correlation(x.columns, columns)),
        ) > 0.9,
    );
    if (twin >= 0) {
      modules[twin].seeds++;
      if (drawn)
        say(
          "merge",
          "same-module",
          `${t + 1}번째 시작도 ${twin + 1}번 묶음에 이릅니다. 모두 ${modules[twin].seeds}번 나왔습니다.`,
          { rows: a, columns: b },
        );
      continue;
    }
    modules.push({ rows, columns, seeds: 1 });
    say(
      "extract",
      "module",
      `${passes}번 만에 멈춥니다. ${a.length}행 ${b.length}열을 ${modules.length}번 묶음으로 둡니다.`,
      {
        labels: labelsOf(UNSEEN),
        biclusters: boxesOf(values, boxes()),
        rows: a,
        columns: b,
      },
      { rows: a.length, columns: b.length },
    );
  }
  const found = modules.length;
  modules.sort((a, b) => b.seeds - a.seeds);
  modules.splice(Math.max(1, o.biclusterCount));
  say(
    "finish",
    "done",
    `${found > modules.length ? `묶음 ${found}개 가운데 여러 시작에서 자주 나온 ` : "서로 다른 "}묶음 ${modules.length}개를 남깁니다.`,
    settle(values, boxes(), labelsOf(-1)),
    {
      modules: modules.length,
      found,
      lostSeeds: lost,
      seeds: modules.map((x) => x.seeds).join(" "),
    },
  );
};
