/**
 * NMF clustering. D. D. Lee & H. S. Seung (1999), Learning the parts of objects by
 * non-negative matrix factorization, Nature 401, 788–791, with the two multiplicative rules
 * of Lee & Seung (2001), Algorithms for non-negative matrix factorization, NIPS 13:
 * V ≈ WH under squared error or under the generalized Kullback–Leibler divergence.
 * Reading clusters as "the largest coefficient after scaling every part to length one"
 * follows Xu, Liu & Gong (2003), Document clustering based on NMF, SIGIR.
 * Choices here: random positive starts, the best of `runs` is replayed; W is updated before
 * H, as scikit-learn does; a column goes to the part that uses it most, for display only.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { matrixRows } from "../../algorithms/matrixCommon";
import { bicluster, idsOf, matrixNarrator } from "../graph/common";
import { argmax } from "../mixture/common";
import { wholeK } from "../kit";
import { changes, keeps, range, ranking, sum } from "./common";

export type Loss = "kl" | "frobenius";
export interface Factors {
  w: number[][];
  h: number[][];
}
const TINY = 1e-12;
export const product = ({ w, h }: Factors) =>
  w.map((row) =>
    h[0].map((_, j) => {
      let s = 0;
      for (let c = 0; c < h.length; c++) s += row[c] * h[c][j];
      return s;
    }),
  );
/** ½‖V−WH‖² or Σ V log(V/WH) − V + WH. */
export function nmfLoss(
  v: number[][],
  f: Factors,
  loss: Loss,
  wh = product(f),
): number {
  let total = 0;
  v.forEach((row, i) =>
    row.forEach((x, j) => {
      const y = Math.max(TINY, wh[i][j]);
      total +=
        loss === "frobenius"
          ? 0.5 * (x - wh[i][j]) ** 2
          : (x > 0 ? x * Math.log(x / y) : 0) - x + wh[i][j];
    }),
  );
  return total;
}
/** One update of W with H fixed. H is updated by the same rule on Vᵀ ≈ HᵀWᵀ. */
export function updateW(
  v: number[][],
  { w, h }: Factors,
  loss: Loss,
  wh = product({ w, h }),
) {
  const k = h.length,
    m = h[0].length;
  if (loss === "frobenius")
    return w.map((row, i) =>
      row.map((x, c) => {
        let up = 0,
          down = 0;
        for (let j = 0; j < m; j++) {
          up += v[i][j] * h[c][j];
          down += wh[i][j] * h[c][j];
        }
        return down > TINY ? (x * up) / down : 0;
      }),
    );
  const mass = h.map(sum);
  return w.map((row, i) => {
    const up = Array(k).fill(0) as number[];
    for (let j = 0; j < m; j++) {
      if (!(v[i][j] > 0)) continue;
      const ratio = v[i][j] / Math.max(TINY, wh[i][j]);
      for (let c = 0; c < k; c++) up[c] += ratio * h[c][j];
    }
    return row.map((x, c) => (mass[c] > TINY ? (x * up[c]) / mass[c] : 0));
  });
}
const flip = (a: number[][]) => a[0].map((_, j) => a.map((row) => row[j]));
export const updateH = (
  v: number[][],
  f: Factors,
  loss: Loss,
  wh = product(f),
) => flip(updateW(flip(v), { w: flip(f.h), h: flip(f.w) }, loss, flip(wh)));
/** Every part gets length one; what is taken from H is given to W, so WH stays. */
export function balanced({ w, h }: Factors): Factors {
  const size = h.map((row) => Math.sqrt(sum(row.map((x) => x * x))));
  return {
    w: w.map((row) => row.map((x, c) => x * size[c])),
    h: h.map((row, c) => row.map((x) => (size[c] > 0 ? x / size[c] : 0))),
  };
}
export function solveNmf(
  v: number[][],
  start: Factors,
  loss: Loss,
  iterations: number,
  tolerance: number,
) {
  // The product is needed for the loss and again for the next update.
  let f = start,
    wh = product(f),
    converged = false;
  const stages: { f: Factors; loss: number; part: "start" | "w" | "h" }[] = [
      { f, loss: nmfLoss(v, f, loss, wh), part: "start" },
    ],
    first = stages[0].loss;
  const take = (next: Factors, part: "w" | "h") => {
    f = next;
    wh = product(f);
    stages.push({ f, loss: nmfLoss(v, f, loss, wh), part });
  };
  for (let t = 0; t < iterations && !converged; t++) {
    const before = stages.at(-1)!.loss;
    take({ w: updateW(v, f, loss, wh), h: f.h }, "w");
    take({ w: f.w, h: updateH(v, f, loss, wh) }, "h");
    converged =
      before - stages.at(-1)!.loss <= tolerance * Math.max(TINY, first);
  }
  return { stages, converged };
}
export const nmf: MoreEngine = (points, o, r, input) => {
  const values = matrixRows(points, input),
    n = values.length,
    m = values[0].length,
    k = Math.min(wholeK(o, n), m),
    loss: Loss = o.metric === "frobenius" ? "frobenius" : "kl",
    rng = random(o.seed),
    say = matrixNarrator(r, "NMF Clustering", values);
  if (values.some((row) => row.some((x) => x < 0)))
    throw new Error("비음수 행렬 분해는 0 이상의 표만 다룹니다.");
  const total = sum(values.map(sum));
  if (!(total > 0)) throw new Error("모든 칸이 0이라 나눌 부분이 없습니다.");
  say("initialize", "table", `0 이상의 값으로 된 ${n}행 ${m}열 표를 읽습니다.`);
  const level = Math.sqrt(total / (n * m) / k),
    draw = (a: number, b: number) =>
      range(a).map(() => range(b).map(() => level * (0.2 + 1.6 * rng())));
  const tries = range(Math.max(1, Math.trunc(o.runs))).map(() =>
      solveNmf(
        values,
        { w: draw(n, k), h: draw(k, m) },
        loss,
        o.iterations,
        o.tolerance,
      ),
    ),
    pick = tries.reduce(
      (b, one, t) =>
        one.stages.at(-1)!.loss < tries[b].stages.at(-1)!.loss * (1 - 1e-9)
          ? t
          : b,
      0,
    ),
    { stages, converged } = tries[pick];
  const read = (f: Factors) => {
    const { w, h } = balanced(f);
    return {
      w,
      h,
      rows: w.map((row) => (sum(row) > TINY ? argmax(row) : -1)),
      columns: flip(h).map((column) =>
        sum(column) > TINY ? argmax(column) : -1,
      ),
    };
  };
  const rank = ranking(read(stages.at(-1)!.f).rows, k),
    last = (stages.length - 1) / 2;
  let shown = { rows: values.map(() => -2), columns: range(m).map(() => -2) };
  stages.forEach((s, at) => {
    if (!keeps(Math.ceil(at / 2), last)) return;
    const now = read(s.f),
      rows = now.rows.map((l) => (l < 0 ? l : rank[l])),
      columns = now.columns.map((l) => (l < 0 ? l : rank[l])),
      movedRows = changes(rows, shown.rows),
      movedColumns = changes(columns, shown.columns),
      moving = (a: number[], b: number[]) =>
        a.flatMap((l, i) => (l === b[i] ? [] : [i]));
    const text =
      s.part === "start"
        ? `부분 ${k}개의 무늬와 행마다 섞는 양을 무작위 양수로 채웁니다.${tries.length > 1 ? ` ${tries.length}번 가운데 가장 잘 맞은 ${pick + 1}번째 풀이입니다.` : ""}`
        : s.part === "w"
          ? `무늬를 그대로 두고 행마다 섞는 양을 고칩니다. ${movedRows ? `행 ${movedRows}개의 가장 큰 부분이 바뀝니다.` : "가장 큰 부분이 바뀐 행은 없습니다."}`
          : `섞는 양을 그대로 두고 부분의 무늬를 고칩니다. ${movedColumns ? `열 ${movedColumns}개를 가장 많이 쓰는 부분이 바뀝니다.` : "무늬가 자리를 잡았습니다."}`;
    say(
      s.part === "start"
        ? "initialize"
        : s.part === "w"
          ? "assign"
          : "prototype",
      s.part,
      `${text} 오차 ${s.loss.toPrecision(4)}`,
      {
        labels: rows,
        biclusters: range(k)
          .map((c) => bicluster(values, c, idsOf(rows, c), idsOf(columns, c)))
          .filter((b) => b.rows.length || b.columns.length),
        rows: s.part === "w" ? moving(rows, shown.rows) : [],
        columns: s.part === "h" ? moving(columns, shown.columns) : [],
        responsibilities: now.w.map((row) => {
          const size = sum(row),
            own = Array(k).fill(0) as number[];
          row.forEach((x, c) => (own[rank[c]] = size > TINY ? x / size : 0));
          return size > TINY ? own : [];
        }),
        metric: [...r.state.metric, s.loss],
        metricName: loss === "kl" ? "KL 오차" : "제곱 오차의 절반",
      },
      { loss: s.loss },
    );
    shown = { rows, columns };
  });
  const clusters = new Set(shown.rows.filter((l) => l >= 0)).size,
    end = stages.at(-1)!;
  say(
    "finish",
    "done",
    `행마다 가장 많이 쓴 부분을 군집으로 읽어 ${clusters}개를 얻었습니다.${converged ? "" : " 반복 한도에서 멈췄습니다."}`,
    {},
    {
      clusters,
      loss: end.loss,
      iterations: last,
      converged: String(converged),
    },
  );
};
