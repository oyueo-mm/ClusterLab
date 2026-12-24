/**
 * Sparse Subspace Clustering: Elhamifar & Vidal (2009, CVPR; 2013, IEEE TPAMI 35).
 * Every point is written as a sparse combination of the other points,
 *   min ‖c‖₁ + λ/2·‖xᵢ − Xc‖²,  cᵢ = 0,
 * the coefficients become the graph |C| + |C|ᵀ, and spectral clustering cuts it.
 * λ = α/μ with μ = minᵢ max_j |xᵢᵀxⱼ|, the rule of the 2013 paper.
 *
 * Choices made here: rows are scaled to unit length first, so a row at the origin has no
 * subspace and becomes noise; the convex problem is solved row by row with
 * feature-sign search (Lee et al. 2007) instead of ADMM on all rows at once, which has the
 * same minimum; the separate
 * term for sparse gross errors and the affine constraint of the paper are left out.
 */
import type { MoreEngine } from "../spec";
import type { Edge } from "../../types";
import { narrator, rowsOf, wholeK, NOISE } from "../kit";
import { batches, range } from "../centroid/common";
import { growing, spectralStage } from "./common";

const inner = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let s = 0;
  for (let j = 0; j < a.length; j++) s += a[j] * b[j];
  return s;
};
/** Solves the small system (G + ridge·I) c = v by elimination with pivoting. */
function solve(g: number[][], v: number[]) {
  const n = v.length,
    a = g.map((row, i) => [...row, v[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++)
      if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = a[r][c] / a[c][c];
      for (let q = c; q <= n; q++) a[r][q] -= f * a[c][q];
    }
  }
  return a.map((row, i) => row[n] / row[i]);
}
/**
 * min t‖c‖₁ + ½‖xᵢ − Σ cⱼxⱼ‖² with cᵢ = 0 and t = 1/λ, by feature-sign search: rows enter
 * one at a time where the optimality condition fails most, the few chosen coefficients are
 * solved exactly, and one that would change sign leaves. A ridge of 1e-10 settles ties
 * between rows that point the same way.
 */
export function sparseCode(x: number[][], i: number, lambda: number): number[] {
  const n = x.length,
    c = Array(n).fill(0) as number[],
    t = 1 / lambda,
    y = x[i];
  let active: number[] = [];
  const residual = () =>
    y.map((v, q) => active.reduce((s, j) => s - c[j] * x[j][q], v));
  for (let step = 0; step < 50 * (y.length + 2); step++) {
    const rest = residual();
    let pick = -1,
      top = t + 1e-9;
    for (let j = 0; j < n; j++) {
      if (j === i || c[j] !== 0) continue;
      const pull = Math.abs(inner(x[j], rest));
      if (pull > top) {
        top = pull;
        pick = j;
      }
    }
    if (pick < 0) break;
    active.push(pick);
    let sign = active.map((j) =>
      Math.sign(j === pick ? inner(x[j], rest) : c[j]),
    );
    for (;;) {
      const old = active.map((j) => c[j]),
        gram = active.map((a) =>
          active.map((b) => inner(x[a], x[b]) + (a === b ? 1e-10 : 0)),
        ),
        goal = solve(
          gram,
          active.map((j, a) => inner(x[j], y) - t * sign[a]),
        );
      // Go towards the solution of this sign pattern, up to the first coefficient at zero.
      let reach = 1,
        stop = -1;
      goal.forEach((v, a) => {
        if (v * sign[a] > 0) return;
        const at = old[a] === 0 ? 0 : old[a] / (old[a] - v);
        if (at < reach) {
          reach = at;
          stop = a;
        }
      });
      active.forEach(
        (j, a) => (c[j] = a === stop ? 0 : old[a] + reach * (goal[a] - old[a])),
      );
      if (stop < 0) break;
      active = active.filter((_, a) => a !== stop);
      sign = sign.filter((_, a) => a !== stop);
      if (!active.length) break;
    }
  }
  return c;
}
export function sparsity(x: number[][], alpha: number) {
  let mu = Infinity;
  x.forEach((a, i) => {
    let top = 0;
    x.forEach((b, j) => {
      if (i !== j) top = Math.max(top, Math.abs(inner(a, b)));
    });
    mu = Math.min(mu, top);
  });
  // Rows at right angles to all others would ask for an infinite weight.
  return alpha / Math.max(mu, 1e-3);
}

export const ssc: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    say = narrator(r);
  if (!(o.alpha > 0)) throw new Error("오차 가중치 α는 0보다 커야 합니다.");
  const sizes = rows.map((row) => Math.hypot(...row)),
    largest = Math.max(...sizes),
    ids = range(n).filter((i) => sizes[i] > 1e-12 * largest),
    x = ids.map((i) => rows[i].map((v) => v / sizes[i]));
  if (ids.length < 2)
    throw new Error("원점에서 떨어진 점이 두 개 이상 필요합니다.");
  const lambda = sparsity(x, o.alpha),
    labels = Array(n).fill(-2) as number[];
  range(n).forEach((i) => {
    if (!ids.includes(i)) labels[i] = NOISE;
  });
  say(
    "initialize",
    "start",
    "점마다 원점에서의 방향만 남깁니다. 같은 부분공간의 점으로만 서로를 만들어 봅니다.",
    { labels },
    { facts: { "오차 가중치 λ": lambda } },
  );
  const m = ids.length,
    w = Array.from({ length: m }, () => Array(m).fill(0) as number[]),
    edges: Edge[] = [],
    linked = new Set<string>(),
    graph = growing(n);
  let used = 0,
    done = 0;
  for (const batch of batches(range(m), 120)) {
    let partners: number[] = [];
    for (const i of batch) {
      const c = sparseCode(x, i, lambda),
        top = Math.max(...c.map(Math.abs));
      partners = [];
      c.forEach((v, j) => {
        // Rounding dust is not a partner.
        if (Math.abs(v) <= 1e-6 * top || !(top > 0)) return;
        w[i][j] += Math.abs(v) / top;
        w[j][i] += Math.abs(v) / top;
        partners.push(j);
        const key = i < j ? `${i},${j}` : `${j},${i}`;
        if (!linked.has(key)) {
          linked.add(key);
          edges.push({ a: ids[i], b: ids[j], weight: Math.abs(v) / top });
        }
        graph.join(ids[i], ids[j]);
      });
      used += partners.length;
      done++;
    }
    const at = ids[batch[batch.length - 1]];
    say(
      "connect",
      "code",
      partners.length
        ? `점 ${at + 1}번을 다른 점 ${partners.length}개만으로 만들고 그 점들과 잇습니다.`
        : `점 ${at + 1}번을 만들 만한 점이 없습니다.`,
      {
        labels: graph.labels.map((l, i) => (labels[i] === NOISE ? NOISE : l)),
        focus: [at, ...partners.map((j) => ids[j])],
        edges: [...edges],
      },
      {
        facts: {
          "오차 가중치 λ": lambda,
          "점마다 쓴 이웃 평균": used / done,
          "이어진 덩어리": graph.groups.size,
        },
      },
    );
  }
  const found = spectralStage(say, n, ids, w, k, o.seed);
  const parts = new Set(found.labels.filter((l) => l >= 0)).size;
  say(
    "finish",
    "done",
    `부분공간 ${parts}개로 나누었습니다. 점의 거리가 아니라 서로를 만드는 관계로 묶었습니다.`,
    { labels: found.labels, focus: [] },
    {
      embedding: undefined,
      embeddingCenters: undefined,
    },
    { links: edges.length },
  );
};
