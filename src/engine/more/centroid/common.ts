import type { Point } from "../../types";
import { plusPlus, sqDist } from "../kit";

/** Index of the smallest value; the first one wins a tie. */
export const lowest = (values: ArrayLike<number>) => {
  let best = 0;
  for (let i = 1; i < values.length; i++)
    if (values[i] < values[best]) best = i;
  return best;
};
export const nearest = (row: number[], centers: number[][]) =>
  lowest(centers.map((c) => sqDist(row, c)));
export const sizesOf = (labels: number[], k: number) => {
  const sizes = Array(k).fill(0) as number[];
  for (const l of labels) if (l >= 0) sizes[l]++;
  return sizes;
};
export const count = (a: number[], b: number[]) =>
  a.reduce((n, v, i) => n + +(v !== b[i]), 0);
/** Means of the labeled rows. An empty cluster keeps its previous center. */
export function means(
  rows: number[][],
  labels: number[],
  previous: number[][],
): number[][] {
  const sums = previous.map((c) => c.map(() => 0)),
    sizes = sizesOf(labels, previous.length);
  rows.forEach((row, i) => {
    if (labels[i] >= 0) row.forEach((v, j) => (sums[labels[i]][j] += v));
  });
  return sums.map((s, c) =>
    sizes[c] ? s.map((v) => v / sizes[c]) : previous[c],
  );
}
/** Sum of squared distances to the own center; negative labels are left out. */
export const sse = (rows: number[][], labels: number[], centers: number[][]) =>
  rows.reduce(
    (s, row, i) => s + (labels[i] >= 0 ? sqDist(row, centers[labels[i]]) : 0),
    0,
  );
/** K starting rows, also when fewer than K rows are distinct. */
export function startRows(rows: number[][], k: number, seed: number) {
  const ids = plusPlus(rows, k, seed);
  for (let i = 0; ids.length < k; i++) if (!ids.includes(i)) ids.push(i);
  return ids;
}
/**
 * Splits a pass over `ids` into at most `parts` batches, so that a long pass stays
 * visible point by point without one state per row on large inputs.
 */
export function batches(ids: number[], parts = 120): number[][] {
  const size = Math.max(1, Math.ceil(ids.length / parts));
  return Array.from({ length: Math.ceil(ids.length / size) }, (_, b) =>
    ids.slice(b * size, (b + 1) * size),
  );
}
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const named = (batch: number[]) =>
  batch.length === 1 ? `점 ${batch[0] + 1}번을` : `점 ${batch.length}개를`;

/**
 * Zero level set of values on a regular grid, by marching squares, joined into
 * polylines. `values[r][c]` belongs to (x0 + c·dx, y0 + r·dy).
 */
export function zeroCurves(
  values: number[][],
  x0: number,
  y0: number,
  dx: number,
  dy: number,
): Point[][] {
  const at = new Map<string, Point>(),
    links = new Map<string, string[]>();
  const cross = (r: number, c: number, r2: number, c2: number) => {
    const a = values[r][c],
      b = values[r2][c2];
    if (a > 0 === b > 0) return undefined;
    const t = a / (a - b),
      key = `${r},${c},${r2},${c2}`;
    at.set(key, {
      x: x0 + dx * (c + (c2 - c) * t),
      y: y0 + dy * (r + (r2 - r) * t),
    });
    return key;
  };
  const link = (a: string, b: string) => {
    links.set(a, [...(links.get(a) ?? []), b]);
    links.set(b, [...(links.get(b) ?? []), a]);
  };
  for (let r = 0; r + 1 < values.length; r++)
    for (let c = 0; c + 1 < values[0].length; c++) {
      const hits = [
        cross(r, c, r, c + 1),
        cross(r, c + 1, r + 1, c + 1),
        cross(r + 1, c, r + 1, c + 1),
        cross(r, c, r + 1, c),
      ].filter((v) => v !== undefined);
      for (let i = 0; i + 1 < hits.length; i += 2) link(hits[i], hits[i + 1]);
    }
  const curves: Point[][] = [],
    seen = new Set<string>();
  const trace = (start: string) => {
    const points = [at.get(start)!];
    seen.add(start);
    for (let key = start; ;) {
      const next = links.get(key)!.find((q) => !seen.has(q));
      if (!next) {
        if (points.length > 2 && links.get(key)!.includes(start))
          points.push(points[0]);
        break;
      }
      seen.add(next);
      points.push(at.get(next)!);
      key = next;
    }
    curves.push(points);
  };
  // Open curves first, from an end; what remains is closed.
  for (const [key, next] of links)
    if (next.length === 1 && !seen.has(key)) trace(key);
  for (const key of links.keys()) if (!seen.has(key)) trace(key);
  return curves;
}

/**
 * All eigenpairs of a real symmetric matrix, ascending: Householder reduction to
 * tridiagonal form, then QL with implicit shifts (Golub & Van Loan, ch. 8).
 * Roughly ten times faster than cyclic Jacobi at a few hundred rows.
 * `vectors[j]` is the unit eigenvector of `values[j]`.
 */
export function eigenSymmetric(matrix: number[][]) {
  const n = matrix.length,
    a = matrix.map((row) => Float64Array.from(row)),
    q = matrix.map((_, i) =>
      Float64Array.from({ length: n }, (_, j) => +(i === j)),
    ),
    diagonal = new Float64Array(n),
    off = new Float64Array(n);
  // q holds eigenvectors as rows; every reflection and rotation acts on rows.
  for (let c = 0; c + 2 < n; c++) {
    let norm = 0;
    for (let i = c + 1; i < n; i++) norm = Math.hypot(norm, a[i][c]);
    if (norm === 0) continue;
    const alpha = a[c + 1][c] > 0 ? -norm : norm,
      v = new Float64Array(n);
    for (let i = c + 1; i < n; i++) v[i] = a[i][c] / norm;
    v[c + 1] -= alpha / norm;
    let vv = 0;
    for (let i = c + 1; i < n; i++) vv += v[i] * v[i];
    if (!(vv > 0)) continue;
    const p = new Float64Array(n);
    let pv = 0;
    for (let i = c; i < n; i++) {
      const row = a[i];
      let s = 0;
      for (let j = c + 1; j < n; j++) s += row[j] * v[j];
      p[i] = (2 * s) / vv;
      pv += p[i] * v[i];
    }
    for (let i = c; i < n; i++) p[i] -= (pv / vv) * v[i];
    for (let i = c; i < n; i++) {
      const row = a[i],
        vi = v[i],
        pi = p[i];
      for (let j = c; j < n; j++) row[j] -= vi * p[j] + pi * v[j];
    }
    const s = new Float64Array(n);
    for (let i = c + 1; i < n; i++) {
      const row = q[i],
        vi = v[i];
      for (let j = 0; j < n; j++) s[j] += vi * row[j];
    }
    for (let i = c + 1; i < n; i++) {
      const row = q[i],
        f = (2 * v[i]) / vv;
      for (let j = 0; j < n; j++) row[j] -= f * s[j];
    }
  }
  for (let i = 0; i < n; i++) {
    diagonal[i] = a[i][i];
    off[i] = i + 1 < n ? a[i + 1][i] : 0;
  }
  // Neighbouring eigenvalues near zero give no scale of their own, so use the matrix'.
  const size = Math.max(
    0,
    ...diagonal.map((v, i) => Math.abs(v) + Math.abs(off[i])),
  );
  for (let l = 0; l < n; l++)
    for (let turn = 0; ; turn++) {
      let m = l;
      while (
        m + 1 < n &&
        Math.abs(off[m]) >
          Number.EPSILON *
            Math.max(
              Math.abs(diagonal[m]) + Math.abs(diagonal[m + 1]),
              size / 16,
            )
      )
        m++;
      if (m === l) break;
      if (turn > 60) throw new Error("고유값 계산이 수렴하지 않았습니다.");
      let g = (diagonal[l + 1] - diagonal[l]) / (2 * off[l]),
        r = Math.hypot(g, 1);
      g = diagonal[m] - diagonal[l] + off[l] / (g + (g < 0 ? -r : r));
      let s = 1,
        c = 1,
        p = 0,
        i = m - 1;
      for (; i >= l; i--) {
        const f = s * off[i],
          b = c * off[i];
        r = Math.hypot(f, g);
        off[i + 1] = r;
        if (r === 0) {
          diagonal[i + 1] -= p;
          off[m] = 0;
          break;
        }
        s = f / r;
        c = g / r;
        g = diagonal[i + 1] - p;
        r = (diagonal[i] - g) * s + 2 * c * b;
        p = s * r;
        diagonal[i + 1] = g + p;
        g = c * r - b;
        const x = q[i],
          y = q[i + 1];
        for (let j = 0; j < n; j++) {
          const w = y[j];
          y[j] = s * x[j] + c * w;
          x[j] = c * x[j] - s * w;
        }
      }
      if (r === 0 && i >= l) continue;
      diagonal[l] -= p;
      off[l] = g;
      off[m] = 0;
    }
  const order = range(n).sort((i, j) => diagonal[i] - diagonal[j] || i - j);
  return {
    values: order.map((i) => diagonal[i]),
    vectors: order.map((i) => Array.from(q[i])),
  };
}
