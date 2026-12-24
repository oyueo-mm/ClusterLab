/**
 * FLOC, FLexible Overlapped biClustering: Yang, Wang, Wang & Yu (2003), Enhanced
 * biclustering on expression data, IEEE BIBE. K random biclusters are improved together.
 * Each round finds, for every row and column, the bicluster where toggling it gains most,
 *   gain = (H − H′)·H / r² + (V′ − V) / V,
 * (H mean squared residue, V number of cells, r wanted residue), puts these n+m actions
 * in a random order that favours large gains, and performs them one by one.
 * Gain, order and acceptance were read from the C code of the Bioconductor package
 * BicARE. There an action is accepted if it lowers the residue, or if residue stays
 * under r and the volume grows; that can go round in circles, so here, once a bicluster is
 * under r, only growth that keeps it there (or lower residue at equal size) is accepted.
 * The run therefore always stops by itself. Added after the search: biclusters still above r, and
 * those lying to 60% or more inside a larger one, are left out.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { matrixRows } from "../../algorithms/matrixCommon";
import { matrixNarrator } from "../graph/common";
import { boxesOf, range, settle, type Box } from "./common";

/** A bicluster with the sums that make the residue after one toggle cheap. */
export class Block {
  readonly row: boolean[];
  readonly column: boolean[];
  private rowSum: Float64Array;
  private columnSum: Float64Array;
  rows = 0;
  columns = 0;
  residue = 0;
  constructor(
    private values: number[][],
    rows: number[],
    columns: number[],
  ) {
    this.row = values.map((_, i) => rows.includes(i));
    this.column = values[0].map((_, j) => columns.includes(j));
    this.rowSum = new Float64Array(values.length);
    this.columnSum = new Float64Array(values[0].length);
    this.refresh();
  }
  get volume() {
    return this.rows * this.columns;
  }
  get box(): Box {
    return {
      rows: this.row.flatMap((v, i) => (v ? [i] : [])),
      columns: this.column.flatMap((v, j) => (v ? [j] : [])),
    };
  }
  /** Sums over the selected columns for every row, and the reverse. */
  private refresh() {
    const { values, row, column } = this;
    this.rowSum.fill(0);
    this.columnSum.fill(0);
    values.forEach((x, i) =>
      x.forEach((v, j) => {
        if (column[j]) this.rowSum[i] += v;
        if (row[i]) this.columnSum[j] += v;
      }),
    );
    this.rows = row.filter(Boolean).length;
    this.columns = column.filter(Boolean).length;
    this.residue = this.measure(-1, -1);
  }
  /** Mean squared residue with row i or column j toggled (−1: none). */
  private measure(i: number, j: number): number {
    const { values, row, column, rowSum, columnSum } = this,
      a = this.rows + (i < 0 ? 0 : row[i] ? -1 : 1),
      b = this.columns + (j < 0 ? 0 : column[j] ? -1 : 1);
    if (a < 1 || b < 1) return Infinity;
    const rowMean = (x: number) =>
        (rowSum[x] + (j < 0 ? 0 : (column[j] ? -1 : 1) * values[x][j])) / b,
      columnMean = (y: number) =>
        (columnSum[y] + (i < 0 ? 0 : (row[i] ? -1 : 1) * values[i][y])) / a;
    const inRow = row.map((v, x) => (x === i ? !v : v)),
      inColumn = column.map((v, y) => (y === j ? !v : v)),
      columnMeans = column.map((_, y) => (inColumn[y] ? columnMean(y) : 0));
    let grand = 0;
    for (const v of columnMeans) grand += v / b;
    let sum = 0;
    for (let x = 0; x < inRow.length; x++) {
      if (!inRow[x]) continue;
      const mean = rowMean(x);
      for (let y = 0; y < inColumn.length; y++)
        if (inColumn[y])
          sum += (values[x][y] - mean - columnMeans[y] + grand) ** 2;
    }
    return sum / (a * b);
  }
  /** Residue and size after toggling action `at` (rows first, then columns). */
  after(at: number) {
    const n = this.row.length,
      i = at < n ? at : -1,
      j = at < n ? -1 : at - n,
      rows = this.rows + (i < 0 ? 0 : this.row[i] ? -1 : 1),
      columns = this.columns + (j < 0 ? 0 : this.column[j] ? -1 : 1);
    return { rows, columns, residue: this.measure(i, j) };
  }
  toggle(at: number) {
    const n = this.row.length;
    if (at < n) this.row[at] = !this.row[at];
    else this.column[at - n] = !this.column[at - n];
    this.refresh();
  }
}
export const gainOf = (
  before: { residue: number; volume: number },
  after: { residue: number; volume: number },
  r: number,
) =>
  ((before.residue - after.residue) * before.residue) / r ** 2 +
  (after.volume - before.volume) / before.volume;
/** Sorted by gain, then 2(n+m) random pairs swapped, likelier towards the larger gain. */
export function weightedOrder(gains: number[], rng: () => number): number[] {
  const order = gains
      .map((_, i) => i)
      .sort((a, b) => (gains[a] === gains[b] ? a - b : gains[b] - gains[a])),
    finite = gains.filter(Number.isFinite),
    spread = Math.max(...finite) - Math.min(...finite);
  if (!(spread > 0)) return order;
  for (let t = 0; t < 2 * gains.length; t++) {
    const x = Math.floor(rng() * order.length),
      y = Math.floor(rng() * order.length),
      [early, late] = x < y ? [x, y] : [y, x];
    if (0.5 + (gains[order[late]] - gains[order[early]]) / spread >= rng())
      [order[early], order[late]] = [order[late], order[early]];
  }
  return order;
}

export const floc: MoreEngine = (points, o, r, input) => {
  const values = matrixRows(points, input),
    n = values.length,
    m = values[0].length,
    rng = random(o.seed),
    limit = o.residueThreshold,
    say = matrixNarrator(r, "FLOC", values);
  if (m < 2) throw new Error("열이 두 개 이상인 표가 필요합니다.");
  if (!(limit > 0)) throw new Error("잔차 한도는 0보다 커야 합니다.");
  const leastRows = Math.min(n, Math.max(2, o.minSize)),
    leastColumns = Math.min(m, Math.max(2, o.minSize));
  /** Each line is drawn in with probability p, topped up to the smallest size. */
  const draw = (size: number, least: number) => {
    const keys = range(size).map(() => rng()),
      order = range(size).sort((a, b) => keys[a] - keys[b]),
      count = Math.max(least, keys.filter((v) => v < o.fraction).length);
    return order.slice(0, count).sort((a, b) => a - b);
  };
  say("initialize", "table", `${n}행 ${m}열 표를 읽습니다.`);
  const blocks = range(Math.max(1, o.biclusterCount)).map(
    () => new Block(values, draw(n, leastRows), draw(m, leastColumns)),
  );
  /** A row takes the colour of its bicluster with the smallest residue. */
  const labelsOf = (list: Block[], rest: number) =>
    range(n).map((i) => {
      let best = rest;
      list.forEach((b, c) => {
        if (b.row[i] && (best < 0 || b.residue < list[best].residue)) best = c;
      });
      return best;
    });
  const boxes = () =>
    boxesOf(
      values,
      blocks.map((b) => b.box),
    );
  const meanResidue = () =>
    blocks.reduce((s, b) => s + b.residue, 0) / blocks.length;
  const metric = () => ({
    metric: [...r.state.metric, meanResidue()],
    metricName: "평균 잔차",
  });
  say(
    "representatives",
    "random",
    `행과 열을 무작위로 뽑아 시작 묶음 ${blocks.length}개를 만듭니다. 평균 잔차 ${meanResidue().toPrecision(3)}`,
    { labels: labelsOf(blocks, -2), biclusters: boxes(), ...metric() },
  );
  const total = n + m;
  let passes = 0,
    settled = false;
  while (passes < o.iterations && !settled) {
    passes++;
    const gains = Array(total).fill(-Infinity) as number[],
      target = Array(total).fill(0) as number[];
    for (let at = 0; at < total; at++)
      blocks.forEach((b, c) => {
        const next = b.after(at);
        if (next.rows < leastRows || next.columns < leastColumns) return;
        const gain = gainOf(
          b,
          { residue: next.residue, volume: next.rows * next.columns },
          limit,
        );
        if (gain > gains[at]) {
          gains[at] = gain;
          target[at] = c;
        }
      });
    const done = blocks.map(() => ({ into: 0, out: 0 }));
    for (const at of weightedOrder(gains, rng)) {
      const b = blocks[target[at]],
        next = b.after(at),
        volume = next.rows * next.columns;
      if (next.rows < leastRows || next.columns < leastColumns) continue;
      const accept =
        b.residue > limit
          ? next.residue < b.residue - 1e-12
          : next.residue <= limit && volume > b.volume;
      if (!accept) continue;
      done[target[at]][volume > b.volume ? "into" : "out"]++;
      b.toggle(at);
    }
    settled = done.every((d) => !d.into && !d.out);
    blocks.forEach((b, c) => {
      const { into, out } = done[c];
      if (!into && !out) return;
      const box = b.box;
      say(
        "refine",
        "actions",
        `${passes}번째 순서, ${c + 1}번 묶음: 행이나 열을 ${[into && `${into}개 넣고`, out && `${out}개 빼고`].filter(Boolean).join(" ")} ${b.rows}행 ${b.columns}열이 됩니다. 잔차 ${b.residue.toPrecision(3)}`,
        {
          labels: labelsOf(blocks, -2),
          biclusters: boxes(),
          rows: box.rows,
          columns: box.columns,
          ...metric(),
        },
        { residue: b.residue, volume: b.volume },
      );
    });
  }
  const kept: Block[] = [];
  const shared = (a: Block, b: Block) =>
    a.row.filter((v, i) => v && b.row[i]).length *
    a.column.filter((v, j) => v && b.column[j]).length;
  [...blocks]
    .sort((a, b) => b.volume - a.volume || a.residue - b.residue)
    .forEach((b) => {
      if (
        b.residue <= limit &&
        kept.every((x) => shared(x, b) < 0.6 * b.volume)
      )
        kept.push(b);
    });
  say(
    "finish",
    "done",
    `${settled ? "더 나아지는 변경이 없습니다." : "반복 한도에 이르렀습니다."} 잔차 한도를 지키고 서로 다른 묶음 ${kept.length}개를 남깁니다.`,
    settle(
      values,
      kept.map((b) => b.box),
      labelsOf(kept, -1),
    ),
    {
      kept: kept.length,
      above: blocks.filter((b) => b.residue > limit).length,
      rounds: passes,
      converged: String(settled),
    },
  );
};
