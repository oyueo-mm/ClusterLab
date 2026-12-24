/**
 * Convex clustering (sum of norms): T. D. Hocking et al. (2011), Clusterpath, ICML; solved
 * with the accelerated alternating minimization algorithm of E. C. Chi, K. Lange (2015),
 * Splitting Methods for Convex Clustering, JCGS 24(4), 994–1013.
 *   min_U ½ Σ‖x_i − u_i‖² + γ Σ w_ij ‖u_i − u_j‖
 * Every point owns a centroid. As γ grows the centroids move together and fuse; points
 * whose centroids have fused are one cluster.
 *
 * Choices: weights are exp(−φ d²/s²) on the symmetric nearest-neighbour graph, s² = mean
 * squared pair distance; the neighbour count is raised until the graph has at most K
 * pieces, otherwise K could never be reached. γ grows geometrically with warm starts and
 * is bisected when a step jumps past K. Each γ stops at a relative duality gap of 1e-5 or
 * at `iterations`. Two centroids count as fused when the proximal step sets their
 * difference to exactly zero, as in the cvxclustr package.
 */
import type { MoreEngine } from "../spec";
import { narrator, projector, rowsOf, sqDist, wholeK } from "../kit";
import { dendrogram, steadyLabels } from "../hierarchy/common";
import { nearest } from "../density/common";
import { above, components, integer, range, type Link } from "./common";

export function neighborWeights(
  rows: number[][],
  neighbors: number,
  phi: number,
): Link[] {
  const n = rows.length;
  let total = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < i; j++) total += sqDist(rows[i], rows[j]);
  const s2 = total / Math.max(1, (n * (n - 1)) / 2) || 1,
    links: Link[] = [],
    seen = new Set<number>();
  nearest(rows, Math.min(neighbors, n - 1)).forEach((near, i) => {
    for (const j of near.ids) {
      const a = Math.min(i, j),
        b = Math.max(i, j);
      if (seen.has(a * n + b)) continue;
      seen.add(a * n + b);
      links.push({
        a,
        b,
        weight: Math.exp((-phi * sqDist(rows[a], rows[b])) / s2),
      });
    }
  });
  return links;
}
export interface Solution {
  /** Row-major n × d centroids. */
  u: Float64Array;
  /** One dual vector per link. */
  dual: Float64Array;
  primal: number;
  gap: number;
  iterations: number;
  fused: Link[];
}
/** Accelerated AMA for one γ, started from `start` (dual variables). */
export function solve(
  rows: number[][],
  links: Link[],
  gamma: number,
  most: number,
  start?: Float64Array,
  tolerance = 1e-5,
): Solution {
  const n = rows.length,
    d = rows[0].length,
    m = links.length,
    x = Float64Array.from(rows.flat()),
    u = new Float64Array(n * d),
    degree = new Int32Array(n),
    size = (v: Float64Array, at: number) => {
      let s = 0;
      for (let j = 0; j < d; j++) s += v[at + j] ** 2;
      return Math.sqrt(s);
    };
  for (const l of links) {
    degree[l.a]++;
    degree[l.b]++;
  }
  // The largest eigenvalue of the graph Laplacian is at most the largest degree sum.
  const nu =
    1 /
    Math.max(
      1,
      Math.min(n, Math.max(...links.map((l) => degree[l.a] + degree[l.b]), 1)),
    );
  let dual = new Float64Array(m * d),
    old: Float64Array;
  const project = (v: Float64Array) => {
    links.forEach((l, e) => {
      const cap = gamma * l.weight,
        norm = size(v, e * d);
      if (norm > cap) for (let j = 0; j < d; j++) v[e * d + j] *= cap / norm;
    });
  };
  if (start) dual.set(start);
  project(dual);
  old = dual;
  const centroids = (v: Float64Array) => {
    u.set(x);
    links.forEach((l, e) => {
      for (let j = 0; j < d; j++) {
        u[l.a * d + j] += v[e * d + j];
        u[l.b * d + j] -= v[e * d + j];
      }
    });
  };
  const objective = () => {
    let fit = 0,
      penalty = 0,
      inner = 0;
    for (let i = 0; i < u.length; i++) fit += (u[i] - x[i]) ** 2 / 2;
    links.forEach((l, e) => {
      let s = 0;
      for (let j = 0; j < d; j++) {
        s += (u[l.a * d + j] - u[l.b * d + j]) ** 2;
        inner += dual[e * d + j] * (x[l.a * d + j] - x[l.b * d + j]);
      }
      penalty += l.weight * Math.sqrt(s);
    });
    const primal = fit + gamma * penalty;
    return { primal, gap: primal - (-fit - inner) };
  };
  const mean = Array.from({ length: d }, (_, j) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += x[i * d + j];
    return s / n;
  });
  let scale = 0;
  for (let i = 0; i < x.length; i++) scale += (x[i] - mean[i % d]) ** 2 / 2;
  centroids(dual);
  let state = objective(),
    iterations = 0,
    t = 1;
  while (iterations < most && state.gap > tolerance * scale) {
    const next = (1 + Math.sqrt(1 + 4 * t * t)) / 2,
      push = (t - 1) / next,
      step = new Float64Array(m * d);
    for (let i = 0; i < step.length; i++)
      step[i] = dual[i] + push * (dual[i] - old[i]);
    centroids(step);
    let turn = 0;
    links.forEach((l, e) => {
      for (let j = 0; j < d; j++)
        step[e * d + j] -= nu * (u[l.a * d + j] - u[l.b * d + j]);
    });
    project(step);
    for (let i = 0; i < step.length; i++) {
      const extra = dual[i] + push * (dual[i] - old[i]);
      turn += (extra - step[i]) * (step[i] - dual[i]);
    }
    old = dual;
    dual = step;
    // Restart the momentum when it points uphill.
    t = turn > 0 ? 1 : next;
    iterations++;
    if (iterations % 10 === 0 || iterations === most) {
      centroids(dual);
      state = objective();
    }
  }
  centroids(dual);
  const spread = Math.sqrt((2 * scale) / n) * 1e-6;
  const fused = links.filter((l, e) => {
    let s = 0,
      apart = 0;
    for (let j = 0; j < d; j++) {
      const gap = u[l.a * d + j] - u[l.b * d + j];
      s += (dual[e * d + j] - nu * gap) ** 2;
      apart += gap * gap;
    }
    return (
      Math.sqrt(s) <= gamma * l.weight * (1 + 1e-9) ||
      Math.sqrt(apart) <= spread
    );
  });
  return { u, dual, primal: state.primal, gap: state.gap, iterations, fused };
}
export const convex: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    k = wholeK(o, n),
    most = integer(o.iterations, 1, "최대 반복은"),
    phi = o.gamma,
    at = projector(points, rows),
    say = narrator(r);
  if (!(phi >= 0) || !Number.isFinite(phi))
    throw new Error("거리 감쇠 φ는 0 이상이어야 합니다.");
  const growth = 1 + above(o.learningRate, "λ 증가율은");
  let neighbors = Math.min(integer(o.neighbors, 1, "이웃 수는"), n - 1),
    links = neighborWeights(rows, neighbors, phi);
  while (components(n, links).length > k && neighbors < n - 1)
    links = neighborWeights(rows, ++neighbors, phi);
  const rowOf = (u: Float64Array, i: number) =>
    Array.from(u.subarray(i * d, i * d + d));
  const drawn = (u: Float64Array, labels: number[]) =>
    range(n).map((i) => ({
      ...at(rowOf(u, i)),
      id: i,
      ...(labels[i] >= 0 ? { label: labels[i] } : { label: -1 }),
    }));
  const origin = Float64Array.from(rows.flat());
  say(
    "initialize",
    "start",
    "점마다 중심을 하나씩 두고 가까운 점의 중심끼리 잇습니다.",
    { centers: drawn(origin, r.state.labels), edges: links },
    { facts: { "이웃 수": neighbors, 연결: links.length } },
  );
  const lengths = links
    .map((l) => Math.sqrt(sqDist(rows[l.a], rows[l.b])))
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  let gamma = (lengths[lengths.length >> 1] ?? 1) / 20,
    lower = 0,
    upper = Infinity,
    best: { solution: Solution; groups: number[][]; gamma: number } | undefined;
  const tree = dendrogram(n),
    node = range(n),
    owner = range(n),
    trail: Float64Array[] = [origin],
    counts: number[] = [];
  /** Joins tree nodes of centroids that fused since the last recorded γ. */
  const grow = (groups: number[][], height: number) => {
    for (const ids of groups)
      for (const i of ids) {
        const a = owner[ids[0]],
          b = owner[i];
        if (a === b) continue;
        node[a] = tree.join(node[a], node[b], height);
        owner.forEach((w, j) => {
          if (w === b) owner[j] = a;
        });
      }
  };
  let dual: Float64Array | undefined,
    bisections = 0;
  for (let step = 0; step < 160; step++) {
    const solution = solve(rows, links, gamma, most, dual),
      groups = components(n, solution.fused);
    if (groups.length < k && bisections < 8) {
      // Too far: remember it, then look between the last two strengths.
      if (!best || groups.length > best.groups.length)
        best = { solution, groups, gamma };
      upper = gamma;
      gamma = lower ? Math.sqrt(lower * upper) : gamma / 2;
      bisections++;
      continue;
    }
    const over = groups.length < k;
    if (!over || !best) best = { solution, groups, gamma };
    const shown = over ? best : { solution, groups, gamma };
    dual = shown.solution.dual;
    trail.push(shown.solution.u);
    counts.push(shown.groups.length);
    grow(shown.groups, shown.gamma);
    const labels = steadyLabels(
      shown.groups.filter((g) => g.length > 1),
      r.state.labels,
    );
    say(
      "move",
      "path",
      `끌어당기는 힘을 ${shown.gamma.toPrecision(3)}로 키웁니다. 중심이 다가가 ${shown.groups.length}곳에 모입니다.`,
      {
        labels,
        centers: drawn(shown.solution.u, labels),
        edges: links,
        tree: tree.nodes,
        metric: counts,
        metricName: "서로 다른 중심의 수",
      },
      {
        facts: {
          "묶는 힘 λ": shown.gamma,
          "중심 수": shown.groups.length,
          목적함수: shown.solution.primal,
          "쌍대 간격": shown.solution.gap,
          반복: shown.solution.iterations,
        },
      },
    );
    if (shown.groups.length <= k) break;
    lower = gamma;
    gamma = upper < Infinity ? Math.sqrt(lower * upper) : gamma * growth;
    if (upper < Infinity) bisections++;
  }
  const { solution, groups } = best!,
    labels = steadyLabels(groups, r.state.labels, true),
    stride = Math.max(1, Math.ceil(trail.length / 12)),
    kept = trail.filter((_, i) => i % stride === 0 || i === trail.length - 1),
    follow = Math.max(1, Math.ceil(n / 150));
  say(
    "extract",
    "done",
    groups.length === k
      ? `중심이 ${k}곳으로 합쳐져 멈춥니다. 같은 중심을 쓰는 점이 한 군집입니다.`
      : `중심이 ${groups.length}곳에 모인 상태에서 멈춥니다. 정확히 ${k}곳이 되는 세기는 찾지 못했습니다.`,
    {
      labels,
      edges: [],
      centers: groups.map((g) => ({
        ...at(rowOf(solution.u, g[0])),
        id: g[0],
        label: labels[g[0]],
      })),
    },
    {
      curves: range(n)
        .filter((i) => i % follow === 0)
        .map((i) => ({
          points: kept.map((u) => at(rowOf(u, i))),
          label: labels[i],
        })),
    },
    { clusters: groups.length },
  );
};
