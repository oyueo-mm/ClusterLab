/**
 * Murali & Kasif (2003), Extracting conserved gene expression motifs from gene
 * expression data, Pacific Symposium on Biocomputing 8. FindMotif as written there and in
 * the R package biclust: a seed column c and a random set D of columns; rows whose state is the
 * same in c and all of D; then every column that agrees with c on all those rows. The
 * motif with most rows wins if it covers a share α of the columns.
 * States: for each row, intervals of values that are improbably crowded under a uniform
 * distribution (binomial tail), smallest probability first, without overlap; the
 * paper has the same idea, the greedy choice is ours. Every column serves as a
 * seed instead of a random few. Found rows are removed before the next motif, as
 * biclust does; the paper removes the columns (samples). The β condition on rows left
 * outside is not checked.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { matrixRows } from "../../algorithms/matrixCommon";
import { matrixNarrator, pacer } from "../graph/common";
import { logGamma } from "../mixture/common";
import { shuffle } from "../kit";
import { boxesOf, range, settle, type Box } from "./common";

/** P(X ≥ c) for X ~ Binomial(n, p). */
export function binomialTail(n: number, c: number, p: number): number {
  if (c <= 0 || p >= 1) return 1;
  if (p <= 0) return 0;
  let sum = 0;
  for (let x = c; x <= n; x++)
    sum += Math.exp(
      logGamma(n + 1) -
        logGamma(x + 1) -
        logGamma(n - x + 1) +
        x * Math.log(p) +
        (n - x) * Math.log(1 - p),
    );
  return Math.min(1, sum);
}
/**
 * State number of every value in one row, −1 where no crowded interval covers it.
 * Intervals with fewer than `least` values can never carry a motif and are skipped.
 */
export function statesOf(row: number[], significance: number, least: number) {
  const n = row.length,
    order = range(n).sort((a, b) => row[a] - row[b] || a - b),
    sorted = order.map((j) => row[j]),
    width = sorted[n - 1] - sorted[0],
    states = Array(n).fill(-1) as number[];
  if (!(width > 0)) return states.map(() => 0);
  const found: { from: number; to: number; p: number }[] = [];
  for (let from = 0; from < n; from++)
    for (let to = from + least - 1; to < n; to++) {
      const p = binomialTail(
        n,
        to - from + 1,
        (sorted[to] - sorted[from]) / width,
      );
      if (p <= significance) found.push({ from, to, p });
    }
  found.sort(
    (a, b) => a.p - b.p || b.to - b.from - (a.to - a.from) || a.from - b.from,
  );
  const taken: { from: number; to: number }[] = [];
  for (const f of found)
    if (taken.every((t) => f.to < t.from || f.from > t.to)) taken.push(f);
  taken
    .sort((a, b) => a.from - b.from)
    .forEach((t, s) => {
      for (let q = t.from; q <= t.to; q++) states[order[q]] = s;
    });
  return states;
}
/** The motif grown from seed column c and set D over the rows still available. */
export function growMotif(
  states: number[][],
  open: number[],
  c: number,
  set: number[],
): Box {
  const rows = open.filter(
    (i) => states[i][c] >= 0 && set.every((j) => states[i][j] === states[i][c]),
  );
  return {
    rows,
    columns: rows.length
      ? range(states[0].length).filter((j) =>
          rows.every((i) => states[i][j] === states[i][c]),
        )
      : [],
  };
}
const better = (a: Box, b: Box | undefined) =>
  !b ||
  a.rows.length > b.rows.length ||
  (a.rows.length === b.rows.length && a.columns.length > b.columns.length);

export const xmotifs: MoreEngine = (points, o, r, input) => {
  const values = matrixRows(points, input),
    n = values.length,
    m = values[0].length,
    rng = random(o.seed),
    say = matrixNarrator(r, "xMOTIFs", values);
  if (m < 2) throw new Error("열이 두 개 이상인 표가 필요합니다.");
  const least = Math.max(2, Math.ceil(o.fraction * m - 1e-9)),
    size = Math.min(Math.max(1, o.sampleSize), m - 1);
  say("initialize", "table", `${n}행 ${m}열 표를 읽습니다.`);
  const states = values.map((row) => statesOf(row, o.significance, least)),
    ready = states.flatMap((s, i) => (s.some((v) => v >= 0) ? [i] : []));
  say(
    "dimension",
    "states",
    `행마다 값이 우연보다 촘촘히 몰린 구간을 찾아 상태로 삼습니다. 상태가 있는 행은 ${ready.length}개입니다.`,
    { rows: ready },
    { rowsWithStates: ready.length },
  );
  const labels = Array(n).fill(-2) as number[],
    boxes: Box[] = [];
  let open = range(n),
    reason = `정한 개수 ${o.biclusterCount}개를 채웠습니다.`;
  while (boxes.length < o.biclusterCount) {
    let best: Box | undefined;
    const show = pacer(m, 24);
    for (let c = 0; c < m; c++) {
      let here: Box | undefined,
        tested: number[] = [];
      const others = range(m).filter((j) => j !== c);
      for (let t = 0; t < o.maxNeighbors; t++) {
        const set = shuffle(others, rng).slice(0, size),
          motif = growMotif(states, open, c, set);
        if (motif.rows.length < 2 || motif.columns.length < least) continue;
        if (better(motif, here)) {
          here = motif;
          tested = set;
        }
      }
      const drawn = show();
      if (here && better(here, best)) {
        best = here;
        say(
          "test",
          "discriminate",
          `${c + 1}번 열과 시험 열 ${tested.length}개에서 상태가 같은 행 ${here.rows.length}개를 모읍니다.`,
          { rows: here.rows, columns: [c, ...tested].sort((a, b) => a - b) },
        );
        say(
          "expand",
          "columns",
          `이 행들이 모두 같은 상태인 열을 더해 ${here.rows.length}행 ${here.columns.length}열이 됩니다. 지금까지 가장 큽니다.`,
          { rows: here.rows, columns: here.columns },
        );
      } else if (drawn)
        say(
          "visit",
          "seed",
          here
            ? `${c + 1}번 열에서 시작하면 ${here.rows.length}행이 가장 많습니다. 더 큰 것이 이미 있습니다.`
            : `${c + 1}번 열에서는 조건을 채우는 묶음이 나오지 않습니다.`,
          { rows: here?.rows ?? [], columns: [c] },
        );
    }
    if (!best) {
      reason = `열 ${least}개 이상에서 상태가 같은 행이 더 없습니다.`;
      break;
    }
    boxes.push(best);
    const won = new Set(best.rows);
    won.forEach((i) => (labels[i] = boxes.length - 1));
    open = open.filter((i) => !won.has(i));
    say(
      "extract",
      "motif",
      `${boxes.length}번째 묶음으로 ${best.rows.length}행 ${best.columns.length}열을 확정하고 그 행을 뺍니다.`,
      {
        labels: [...labels],
        biclusters: boxesOf(values, boxes),
        rows: best.rows,
        columns: best.columns,
      },
      { rows: best.rows.length, columns: best.columns.length },
    );
    if (open.length < 2) {
      reason = "남은 행이 없습니다.";
      break;
    }
  }
  say(
    "finish",
    "done",
    `${reason} 묶음 ${boxes.length}개를 얻었습니다.`,
    settle(
      values,
      boxes,
      labels.map((l) => Math.max(-1, l)),
    ),
    { motifs: boxes.length },
  );
};
