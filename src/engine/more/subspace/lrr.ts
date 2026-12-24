/**
 * Low-Rank Representation: Liu, Lin & Yu (2010), Robust Subspace Segmentation by Low-Rank
 * Representation, ICML. All rows are represented at once by one matrix of lowest rank,
 *   min ‖Z‖_* + λ‖E‖₂,₁  subject to  X = XZ + E,
 * solved with the inexact augmented Lagrange multiplier method of the paper; the graph is
 * |Z| + |Zᵀ| and spectral clustering cuts it. Without noise Z = VVᵀ from the thin SVD
 * X = UΣVᵀ, which the tests use as an oracle.
 *
 * Every iterate lies in the row space of X, so Z = QẐ is stored as an r × n matrix with an
 * orthonormal basis Q of that space. This is the same iteration, only smaller: the
 * singular value step needs an r × r eigenproblem instead of an n × n one.
 * X is divided by its spectral norm, so λ does not depend on the unit. The penalty starts at
 * 0.01 instead of 1e-6, which only skips the first iterations where everything is zero.
 */
import type { MoreEngine } from "../spec";
import { symmetricEigen } from "../../linalg";
import { milestone, narrator, projector, rowsOf, wholeK } from "../kit";
import { range } from "../centroid/common";
import { growing, spectralStage, strongest } from "./common";

type Matrix = number[][];
const zeros = (a: number, b: number): Matrix =>
  Array.from({ length: a }, () => Array(b).fill(0) as number[]);
const map2 = (
  a: Matrix,
  b: Matrix,
  f: (x: number, y: number) => number,
): Matrix => a.map((row, i) => row.map((v, j) => f(v, b[i][j])));
const times = (a: Matrix, b: Matrix): Matrix =>
  a.map((row) => {
    const out = Array(b[0].length).fill(0) as number[];
    row.forEach((v, q) => {
      const other = b[q];
      for (let j = 0; j < out.length; j++) out[j] += v * other[j];
    });
    return out;
  });
const flip = (a: Matrix): Matrix => a[0].map((_, j) => a.map((row) => row[j]));
const gram = (a: Matrix): Matrix =>
  a.map((p) => a.map((q) => p.reduce((s, v, j) => s + v * q[j], 0)));
/** Singular value thresholding: shrinks every singular value of `a` by `cut`. */
export function shrinkRank(a: Matrix, cut: number) {
  const { values, vectors } = symmetricEigen(gram(a), 1e-12),
    singular = values.map((v) => Math.sqrt(Math.max(0, v))),
    factor = singular.map((s) => (s > cut ? (s - cut) / s : 0));
  const p = vectors.map((row) =>
    vectors.map((other) =>
      row.reduce((s, v, j) => s + v * factor[j] * other[j], 0),
    ),
  );
  return {
    matrix: times(p, a),
    singular: singular.map((s) => Math.max(0, s - cut)).reverse(),
  };
}
export interface LowRank {
  /** Coefficients in the row space, r × n. */
  z: Matrix;
  /** Errors, d × n. */
  e: Matrix;
  singular: number[];
  gap: number;
}
/** Thin SVD parts of the d × n matrix: X = B·Qᵀ with orthonormal Q (n × r). */
export function rowSpace(x: Matrix) {
  const { values, vectors } = symmetricEigen(gram(x), 1e-12),
    top = values.at(-1)!,
    kept = range(values.length)
      .filter((j) => values[j] > 1e-12 * top && values[j] > 0)
      .reverse();
  const u = kept.map((j) => vectors.map((row) => row[j])),
    qt = times(u, x).map((row, a) => {
      const s = Math.sqrt(values[kept[a]]);
      return row.map((v) => v / s);
    });
  return {
    b: flip(u.map((row, a) => row.map((v) => v * Math.sqrt(values[kept[a]])))),
    qt,
    norm: Math.sqrt(top),
  };
}
export function lowRank(
  b: Matrix,
  qt: Matrix,
  lambda: number,
  iterations: number,
  each?: (state: LowRank, round: number) => void,
): LowRank {
  const d = b.length,
    r = qt.length,
    n = qt[0].length,
    x = times(b, qt),
    bt = flip(b);
  // (I + BᵀB)⁻¹; B has orthogonal columns, so the matrix is diagonal.
  const inverse = gram(bt).map((row, i) => 1 / (1 + row[i]));
  let z = zeros(r, n),
    e = zeros(d, n),
    y1 = zeros(d, n),
    y2 = zeros(r, n),
    mu = 1e-2,
    state: LowRank = { z, e, singular: [], gap: Infinity };
  for (let round = 1; round <= iterations; round++) {
    const { matrix: j, singular } = shrinkRank(
      map2(z, y2, (a, y) => a + y / mu),
      1 / mu,
    );
    const right = times(
      bt,
      map2(
        map2(x, e, (a, v) => a - v),
        y1,
        (a, y) => a + y / mu,
      ),
    );
    z = right.map((row, a) =>
      row.map((v, i) => (v + j[a][i] - y2[a][i] / mu) * inverse[a]),
    );
    const bz = times(b, z),
      left = map2(
        map2(x, bz, (a, v) => a - v),
        y1,
        (a, y) => a + y / mu,
      );
    const scale = range(n).map((i) => {
      const size = Math.hypot(...left.map((row) => row[i]));
      return size > lambda / mu ? (size - lambda / mu) / size : 0;
    });
    e = left.map((row) => row.map((v, i) => v * scale[i]));
    const leak = x.map((row, a) => row.map((v, i) => v - bz[a][i] - e[a][i])),
      split = map2(z, j, (a, v) => a - v);
    y1 = map2(y1, leak, (y, v) => y + mu * v);
    y2 = map2(y2, split, (y, v) => y + mu * v);
    mu = Math.min(1e10, mu * 1.1);
    let gap = 0;
    for (const row of [...leak, ...split])
      for (const v of row) gap = Math.max(gap, Math.abs(v));
    // J is the copy with exactly low rank.
    state = { z: j, e, singular, gap };
    each?.(state, round);
    if (gap < 1e-8) break;
  }
  return state;
}

export const lrr: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    project = projector(points, rows),
    say = narrator(r);
  if (!(o.lambda > 0)) throw new Error("오차 가중치 λ는 0보다 커야 합니다.");
  if (rows.every((row) => row.every((v) => v === 0)))
    throw new Error("모든 점이 원점에 있어 부분공간을 정할 수 없습니다.");
  const top = Math.max(...rows.map((row) => Math.max(...row.map(Math.abs)))),
    x = flip(rows.map((row) => row.map((v) => v / top))),
    { b, qt, norm } = rowSpace(x);
  const unit = b.map((row) => row.map((v) => v / norm));
  say(
    "initialize",
    "start",
    `점 ${n}개를 서로의 조합으로 한꺼번에 나타내는 표를 만듭니다.`,
    { labels: rows.map(() => -2) },
    { facts: { "데이터의 차원": qt.length } },
  );
  const affinity = (z: Matrix) => {
    const full = times(flip(qt), z);
    return full.map((row, i) =>
      row.map((v, j) => (i === j ? 0 : Math.abs(v) + Math.abs(full[j][i]))),
    );
  };
  const history: number[] = [],
    limit = Math.max(1, Math.floor(o.iterations));
  let last = 0;
  const show = (state: LowRank, round: number) => {
    last = round;
    // Where each point goes when its error is taken away.
    const moved = rows.flatMap((row, i) => {
      const shift = state.e.map((line) => line[i] * norm * top);
      return Math.hypot(...shift) > 1e-3 * top
        ? [
            {
              points: [project(row), project(row.map((v, j) => v - shift[j]))],
            },
          ]
        : [];
    });
    const edges = strongest(range(n), affinity(state.z), 2),
      linked = growing(n);
    for (const { a, b } of edges) linked.join(a, b);
    const rank = state.singular.filter((s) => s > 1e-6).length;
    say(
      "refine",
      "shrink",
      `작은 특잇값을 깎아 표의 계수를 ${rank}로 낮추고 남는 오차를 갈라 냅니다.`,
      {
        metric: [...history],
        metricName: "핵노름",
        edges,
        // Until the graph is cut, a colour is a group of rows that hang together.
        labels: linked.labels,
      },
      {
        facts: {
          반복: round,
          "표의 계수": rank,
          "식의 어긋남": state.gap,
          "오차가 있는 점": moved.length,
        },
        bars: { title: "표의 특잇값", values: state.singular },
        curves: moved,
      },
    );
  };
  const solved = lowRank(unit, qt, o.lambda, limit, (state, round) => {
    history.push(state.singular.reduce((a, v) => a + v, 0));
    if (milestone(round, 4) || round % 12 === 0) show(state, round);
  });
  if (last !== history.length) show(solved, history.length);
  const w = affinity(solved.z),
    edges = strongest(range(n), w, 3);
  say(
    "graph",
    "affinity",
    "표의 값이 큰 점끼리 굵게 잇습니다. 다른 부분공간의 점과는 값이 거의 0입니다.",
    { edges },
    {},
  );
  const { labels } = spectralStage(say, n, range(n), w, k, o.seed);
  say(
    "finish",
    "done",
    `부분공간 ${new Set(labels).size}개로 나누었습니다.`,
    { labels, focus: [] },
    { embedding: undefined, embeddingCenters: undefined },
    { nuclearNorm: history.at(-1)! },
  );
};
