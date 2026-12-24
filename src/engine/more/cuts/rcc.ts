/**
 * Robust Continuous Clustering: Shah & Koltun (2017), PNAS 114(37), 9814–9819.
 *   min_U ½ Σ‖x_i − u_i‖² + λ/2 Σ_(p,q) w_pq ρ(‖u_p − u_q‖),  ρ(y) = μy²/(μ + y²)
 * over the mutual nearest-neighbour graph. The Geman–McClure penalty lets a link that stays long
 * lose its pull. Block coordinate descent alternates the link strengths l = (μ/(μ+‖u_p−u_q‖²))²
 * with the linear system (I + λ Σ w l (e_p−e_q)(e_p−e_q)ᵀ) U = X. μ starts large, where the
 * problem is almost convex, and is halved every four rounds (graduated non-convexity).
 * In the end representatives closer than δ are joined; clusters are the connected components.
 *
 * The paper's text and the authors' MATLAB code could not be opened, so the schedule is written
 * from memory: μ₀ = 3·(longest link)², w = mean degree / √(n_p n_q), λ = ‖X‖₂/‖A‖₂ refreshed
 * with μ. The links are the mutual nearest neighbours only.
 * Choices made here, because that schedule left a few hundred plane points in dozens of pieces:
 * λ is multiplied by the setting `lambda` (1 would be the rule above; why it was too weak here
 * is not known, the remembered schedule may differ from the paper's); μ stops at the squared mean link length; δ is the setting
 * `threshold` times the mean link length. The rows are centred and divided by one common
 * standard deviation, because ‖X‖₂/‖A‖₂ would otherwise change with the origin and the unit of
 * the data. The systems are solved with conjugate gradients.
 */
import type { MoreEngine } from "../spec";
import { dist, meanOf, projector, rowsOf } from "../kit";
import {
  components,
  fixed,
  movers,
  nearest,
  positive,
  range,
  steadyLabels,
  teller,
  trails,
  whole,
  type Link,
} from "./common";

/** Pairs that count each other among their k nearest, weighted against crowded points. */
export function mutualGraph(rows: number[][], k: number): Link[] {
  const near = nearest(rows, Math.min(k, rows.length - 1)).map(
      (v) => new Set(v.ids),
    ),
    links: Link[] = [],
    degree = rows.map(() => 0);
  near.forEach((ids, a) => {
    for (const b of [...ids].sort((x, y) => x - y))
      if (b > a && near[b].has(a)) {
        links.push({ a, b, weight: 1 });
        degree[a]++;
        degree[b]++;
      }
  });
  const mean = (2 * links.length) / rows.length;
  return links.map((l) => ({
    ...l,
    weight: mean / Math.sqrt(degree[l.a] * degree[l.b]),
  }));
}
/** y + λ Σ s_e (e_a − e_b)(y_a − y_b), one column. */
function apply(
  y: Float64Array,
  links: Link[],
  pull: number[],
  lambda: number,
  identity = 1,
) {
  const out = y.map((v) => identity * v);
  links.forEach((l, e) => {
    const d = lambda * pull[e] * (y[l.a] - y[l.b]);
    out[l.a] += d;
    out[l.b] -= d;
  });
  return out;
}
const dot = (a: Float64Array, b: Float64Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
/** Solves (I + λL)u = x for every column by conjugate gradients from `start`. */
export function solveSystem(
  x: number[][],
  start: number[][],
  links: Link[],
  pull: number[],
  lambda: number,
): number[][] {
  const out = x.map((row) => [...row]);
  for (let c = 0; c < x[0].length; c++) {
    const b = Float64Array.from(x, (row) => row[c]),
      u = Float64Array.from(start, (row) => row[c]),
      first = apply(u, links, pull, lambda),
      res = b.map((v, i) => v - first[i]),
      goal = 1e-20 * dot(b, b);
    let dir = Float64Array.from(res),
      size = dot(res, res);
    for (let turn = 0; turn < 10 * x.length && size > goal; turn++) {
      const ad = apply(dir, links, pull, lambda),
        step = size / dot(dir, ad);
      for (let i = 0; i < u.length; i++) {
        u[i] += step * dir[i];
        res[i] -= step * ad[i];
      }
      const next = dot(res, res);
      dir = dir.map((v, i) => res[i] + (next / size) * v);
      size = next;
    }
    out.forEach((row, i) => (row[c] = u[i]));
  }
  return out;
}
/** Largest eigenvalue of the weighted graph Laplacian Σ s_e (e_a−e_b)(e_a−e_b)ᵀ. */
export function laplacianNorm(n: number, links: Link[], pull: number[]) {
  let v = Float64Array.from({ length: n }, (_, i) => Math.cos(1 + 3 * i)),
    value = 0;
  for (let turn = 0; turn < 300; turn++) {
    const next = apply(v, links, pull, 1, 0),
      size = Math.sqrt(dot(next, next));
    if (!(size > 0)) return 0;
    v = next.map((q) => q / size);
    if (Math.abs(size - value) < 1e-9 * size) return size;
    value = size;
  }
  return value;
}
/** Largest singular value of the centred rows. */
function rowNorm(x: number[][]) {
  let v = x[0].map((_, j) => 1 + 0.1 * j),
    value = 0;
  for (let turn = 0; turn < 300; turn++) {
    const next = v.map(() => 0);
    for (const row of x) {
      const s = row.reduce((t, q, j) => t + q * v[j], 0);
      row.forEach((q, j) => (next[j] += s * q));
    }
    const size = Math.hypot(...next);
    if (!(size > 0)) return 0;
    v = next.map((q) => q / size);
    value = size;
  }
  return Math.sqrt(value);
}
export const strength = (d: number, mu: number) => (mu / (mu + d * d)) ** 2;
/** The objective of the paper for the current representatives. */
export function objective(
  x: number[][],
  u: number[][],
  links: Link[],
  lambda: number,
  mu: number,
) {
  let fit = 0,
    pairs = 0;
  x.forEach((row, i) => (fit += dist(row, u[i]) ** 2));
  for (const l of links) {
    const d2 = dist(u[l.a], u[l.b]) ** 2;
    pairs += (l.weight * mu * d2) / (mu + d2);
  }
  return fit / 2 + (lambda / 2) * pairs;
}
export const rcc: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = whole(o.neighbors, 1, "이웃 수"),
    most = whole(o.iterations, 1, "최대 반복"),
    share = positive(o.threshold, "합치는 거리"),
    boost = positive(o.lambda, "당기는 세기"),
    at = projector(points, rows),
    say = teller(r),
    middle = meanOf(rows, range(n)),
    centred = rows.map((row) => row.map((v, j) => v - middle[j])),
    spread =
      Math.sqrt(
        centred.flat().reduce((s, v) => s + v * v, 0) / (n * middle.length),
      ) || 1,
    x = centred.map((row) => row.map((v) => v / spread)),
    links = mutualGraph(rows, k),
    lengths = links.map((l) => dist(x[l.a], x[l.b])),
    longest = lengths.reduce((a, b) => Math.max(a, b), 0),
    typical = lengths.reduce((a, b) => a + b, 0) / Math.max(1, links.length),
    delta = share * typical,
    place = (row: number[]) => at(row.map((v, j) => v * spread + middle[j]));
  say(
    "graph",
    "graph",
    `서로를 가까운 이웃 ${Math.min(k, n - 1)}개 안에 꼽는 쌍만 잇습니다. 연결 ${links.length}개`,
    { centers: movers(x, r.state.labels, place), edges: links },
    { facts: { 연결: links.length, "합치는 거리": delta } },
  );
  let u = x,
    mu = 3 * longest * longest,
    lambda = 0,
    last = Infinity,
    inner = 0;
  const size = rowNorm(x),
    floor = Math.max(1e-12, typical * typical),
    history = [x],
    values: number[] = [];
  const pulls = () =>
      links.map((l) => l.weight * strength(dist(u[l.a], u[l.b]), mu)),
    balance = () => {
      const norm = laplacianNorm(n, links, pulls());
      lambda = norm > 0 ? (boost * size) / norm : 0;
    },
    joined = () =>
      components(
        n,
        links.filter((l) => dist(u[l.a], u[l.b]) < delta),
      );
  if (longest > 0) balance();
  for (let turn = 1; turn <= most && longest > 0; turn++) {
    u = solveSystem(x, u, links, pulls(), lambda);
    history.push(u);
    const value = objective(x, u, links, lambda, mu),
      groups = joined(),
      labels = steadyLabels(
        groups.filter((g) => g.length > 1),
        r.state.labels,
      ),
      force = links.map((l) => strength(dist(u[l.a], u[l.b]), mu)),
      weak = force.filter((v) => v < 0.1).length;
    values.push(value);
    say(
      "move",
      "pull",
      weak
        ? `연결된 대표끼리 끌어당깁니다. 너무 멀어 힘을 거의 잃은 연결 ${weak}개`
        : "연결된 대표끼리 끌어당깁니다. 아직 모든 연결이 힘을 냅니다.",
      {
        labels,
        centers: movers(u, labels, place),
        edges: links.filter((_, e) => force[e] >= 0.1),
        metric: values,
        metricName: "목적함수",
      },
      {
        bars: {
          title: "연결이 당기는 힘, 약한 것부터",
          values: [...force].sort((a, b) => a - b),
          threshold: 0.1,
        },
        facts: { 반복: turn, μ: mu, λ: lambda, 목적함수: value },
      },
    );
    const still = Math.abs(last - value) < 1e-4 * Math.max(value, 1e-300);
    last = value;
    if (++inner < 4 && !still) continue;
    if (mu <= floor) {
      if (still) break;
      inner = 0;
      continue;
    }
    mu = Math.max(mu / 2, floor);
    balance();
    inner = 0;
    last = Infinity;
    say(
      "refine",
      "robust",
      "먼 연결이 힘을 더 빨리 잃도록 벌점의 폭을 반으로 줄입니다.",
      {},
      { facts: { 반복: turn, μ: mu, λ: lambda, 목적함수: value } },
    );
  }
  const groups = joined(),
    labels = steadyLabels(groups, r.state.labels, true);
  say(
    "connect",
    "join",
    `대표 사이가 ${fixed(delta)}보다 가까운 연결만 남깁니다. 이어진 덩어리 ${groups.length}개가 군집입니다.`,
    {
      labels,
      centers: movers(u, labels, place),
      edges: links.filter((l) => dist(u[l.a], u[l.b]) < delta),
    },
    { bars: undefined },
  );
  say(
    "finish",
    "done",
    "선은 점마다 대표가 지나온 길입니다.",
    {
      edges: [],
      centers: groups.map((g) => ({
        ...place(meanOf(u, g)),
        id: g[0],
        label: labels[g[0]],
      })),
    },
    { curves: trails(history, labels, place) },
    { clusters: groups.length, iterations: values.length },
  );
};
