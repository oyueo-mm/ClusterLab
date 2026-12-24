/**
 * OPSM: A. Ben-Dor, B. Chor, R. Karp & Z. Yakhini (2003), Discovering Local Structure in Gene
 * Expression Data: The Order-Preserving Submatrix Problem. J. Comput. Biol. 10, 373–384.
 * Looks for columns whose values rise in one common order on many rows. For every size s a
 * partial model fixes the first and the last columns of the order; it grows inwards, and the
 * ℓ models with the highest estimated share p of planted rows survive each round. The
 * formulas follow the program in BicAT (OPSM.jar in the biclustlib package); its output was
 * not compared, the test uses a full search over all orders instead.
 * Choices made here: of the best models of all sizes the one with the smallest bound U wins,
 * its rows are set aside, and the search starts again on the other rows. The original reports
 * one model a size and does not go on. Equal values do not count as rising.
 */
import type { MoreEngine } from "../spec";
import { matrixRows } from "../../algorithms/matrixCommon";
import { matrixNarrator } from "../graph/common";
import { logGamma } from "../mixture/common";
import { whole } from "../density/common";
import { boxesOf, range, settle, type Box } from "../coclustering/common";
import { binomialTail } from "../coclustering/xmotifs";

export interface Model {
  /** Smallest columns in rising order, then the largest ones in rising order. */
  low: number[];
  high: number[];
  rows: number[];
  /** Estimated share of rows that follow a complete model grown from this one. */
  score: number;
}
const choose = (n: number, k: number) => {
  if (k < 0 || k > n) return 0;
  let v = 1;
  for (let i = 1; i <= k; i++) v = (v * (n - k + i)) / i;
  return v;
};
const factorial = (n: number) => Math.exp(logGamma(n + 1));
/** Position of every value in its row; equal values share a position. */
export const ranksOf = (values: number[][]) =>
  values.map((row) => {
    const sorted = [...row].sort((a, b) => a - b);
    return row.map((v) => sorted.indexOf(v));
  });
/**
 * Share p of planted rows. A row with g free places between the fixed columns is seen with
 * probability a = C(g, s−f)/C(m, s) when planted and b = 1/(C(m, f)·f!) when not, f being
 * the number of fixed columns; p solves Σ a/(a·p + b(1−p)) = n by Newton steps.
 */
export function plantedShare(
  gaps: number[],
  n: number,
  m: number,
  s: number,
  fixed: number,
) {
  const b = 1 / (choose(m, fixed) * factorial(fixed)),
    whole = choose(m, s),
    seen = new Map<number, number>();
  for (const g of gaps) seen.set(g, (seen.get(g) ?? 0) + 1);
  const terms = [...seen].flatMap(([g, count]) => {
    const a = choose(g, s - fixed) / whole;
    return a > 0 ? [{ a, count }] : [];
  });
  let p = 0.05;
  for (let turn = 0; turn < 20; turn++) {
    let f = -n,
      slope = 0;
    for (const { a, count } of terms) {
      const v = b + (a - b) * p;
      f += (count * a) / v;
      slope -= (count * a * (a - b)) / (v * v);
    }
    if (!slope) return 0;
    const step = f / slope,
      before = p;
    p -= step;
    if (Math.abs(step) < 1e-4) break;
    if (p < 0 && turn < 19) p = before / 2;
  }
  return p >= 0 && p <= 1 ? p : 0;
}
/** Bound on the chance that a random table holds such an order with at least k rows. */
export function chance(n: number, m: number, k: number, s: number) {
  let orders = 1;
  for (let i = m - s + 1; i <= m; i++) orders *= i;
  return orders * binomialTail(n, k, 1 / factorial(s));
}
const orderOf = (v: Model) => [...v.low, ...v.high];
/** Rows where the new column falls strictly between the innermost fixed ones. */
function extend(
  ranks: number[][],
  open: number[],
  m: number,
  s: number,
  v: Model,
  c: number,
): Model {
  const left = v.low.at(-1)!,
    right = v.high[0],
    rows = v.rows.filter(
      (i) => ranks[i][left] < ranks[i][c] && ranks[i][c] < ranks[i][right],
    ),
    // Low and high take turns, so both ends close in together.
    toLow = v.low.length === v.high.length,
    low = toLow ? [...v.low, c] : v.low,
    high = toLow ? v.high : [c, ...v.high],
    fixed = low.length + high.length;
  const score =
    fixed === s
      ? rows.length / open.length
      : plantedShare(
          rows.map((i) => ranks[i][high[0]] - ranks[i][low.at(-1)!] - 1),
          open.length,
          m,
          s,
          fixed,
        );
  return { low, high, rows, score };
}
/** Best complete model with s columns; `watch` sees the leader of every round. */
export function bestModel(
  ranks: number[][],
  open: number[],
  s: number,
  keep: number,
  watch?: (leader: Model) => void,
): Model | undefined {
  const m = ranks[0].length;
  const strongest = (list: Model[], most: number) =>
    list
      .filter((v) => v.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, most);
  const pairs = range(m).flatMap((a) =>
    range(m).flatMap((b) => {
      if (a === b) return [];
      const rows = open.filter((i) => ranks[i][a] < ranks[i][b]);
      return [
        {
          low: [a],
          high: [b],
          rows,
          score:
            s === 2
              ? rows.length / open.length
              : plantedShare(
                  rows.map((i) => ranks[i][b] - ranks[i][a] - 1),
                  open.length,
                  m,
                  s,
                  2,
                ),
        },
      ];
    }),
  );
  let models = strongest(pairs, keep);
  for (let fixed = 2; fixed < s && models.length; fixed++) {
    watch?.(models[0]);
    models = strongest(
      models.flatMap((v) => {
        const used = new Set(orderOf(v));
        return range(m)
          .filter((c) => !used.has(c))
          .map((c) => extend(ranks, open, m, s, v, c));
      }),
      keep,
    );
  }
  return models[0];
}
export const opsm: MoreEngine = (points, o, r, input) => {
  const values = matrixRows(points, input),
    n = values.length,
    m = values[0].length,
    keep = whole(o.maxNeighbors, 1, "남길 후보 수"),
    most = whole(o.biclusterCount, 1, "찾을 묶음 수"),
    least = whole(o.minSize, 2, "최소 행 수"),
    names = input?.kind === "matrix" ? input.columnNames : undefined,
    say = matrixNarrator(r, "OPSM", values);
  if (m < 3) throw new Error("열이 세 개 이상인 표가 필요합니다.");
  const text = (columns: number[]) =>
    columns.map((c) => names?.[c] ?? `${c + 1}열`).join(" < ");
  const ranks = ranksOf(values),
    labels = Array(n).fill(-2) as number[],
    boxes: Box[] = [],
    found: number[] = [];
  let open = range(n),
    reason = `정한 개수 ${most}개를 채웠습니다.`;
  say(
    "initialize",
    "rank",
    `${n}행 ${m}열 표에서 값의 크기를 지우고 행마다 순위만 남깁니다.`,
    { labels: [...labels] },
  );
  while (boxes.length < most) {
    if (open.length < least) {
      reason = "남은 행이 모자랍니다.";
      break;
    }
    let best: { model: Model; odds: number } | undefined;
    for (let s = 2; s <= m; s++) {
      const rounds: Model[] = [],
        model = bestModel(ranks, open, s, keep, (v) => rounds.push(v));
      // Longer orders are followed by fewer rows still.
      if (!model || model.rows.length < least) break;
      const odds = chance(open.length, m, model.rows.length, s),
        better = !best || odds < best.odds;
      if (better && s > 2)
        for (const v of rounds.slice(-2))
          say(
            "expand",
            "partial",
            `${s}열짜리 순서를 찾으며 양 끝을 정합니다: ${text(v.low)} < … < ${text(v.high)}. 맞는 행은 ${v.rows.length}개입니다.`,
            { rows: v.rows, columns: orderOf(v) },
          );
      say(
        "test",
        "size",
        better
          ? `${text(orderOf(model))} 순서를 ${model.rows.length}행이 따릅니다. 우연히 나올 확률의 한도가 ${odds.toExponential(1)}로 가장 작습니다.`
          : `열을 ${s}개로 늘리면 ${model.rows.length}행만 남아 앞의 묶음보다 덜 뚜렷합니다.`,
        { rows: model.rows, columns: orderOf(model) },
        { columns: s, rows: model.rows.length, bound: odds },
      );
      if (better) best = { model, odds };
    }
    if (!best || best.odds > o.significance) {
      reason = "우연이라고 보기 어려운 순서가 더 없습니다.";
      break;
    }
    const { model, odds } = best,
      own = new Set(model.rows);
    boxes.push({ rows: model.rows, columns: orderOf(model) });
    found.push(odds);
    own.forEach((i) => (labels[i] = boxes.length - 1));
    open = open.filter((i) => !own.has(i));
    say(
      "extract",
      "submatrix",
      `${boxes.length}번째 묶음은 ${model.rows.length}행 ${model.low.length + model.high.length}열입니다. 이 행을 빼고 다시 찾습니다.`,
      {
        labels: [...labels],
        biclusters: boxesOf(values, boxes),
        rows: model.rows,
        columns: orderOf(model),
      },
      { rows: model.rows.length, bound: odds },
    );
  }
  say(
    "finish",
    "done",
    `${reason} 묶음 ${boxes.length}개를 얻었고 ${open.length}행은 어디에도 넣지 않습니다.`,
    settle(
      values,
      boxes,
      labels.map((l) => Math.max(-1, l)),
    ),
    { submatrices: boxes.length, outside: open.length },
  );
};
