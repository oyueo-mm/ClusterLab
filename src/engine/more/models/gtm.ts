/**
 * GTM. C. M. Bishop, M. Svensén & C. K. I. Williams (1998), GTM: The generative topographic
 * mapping, Neural Computation 10(1), 215–234. A square grid of latent nodes is mapped into
 * the data by y(u) = W φ(u) with Gaussian basis functions φ; every node is the centre of a
 * Gaussian with one common variance 1/β. EM: responsibilities R, then
 * (ΦᵀGΦ + (λ/β) I) W = ΦᵀRX, then 1/β. The start spreads the grid over the first two
 * principal directions. The formulas were compared with ugtm (H. Gaspar).
 * GTM is a map, not a clustering, so the labels are read off the grid by a rule of this
 * program: a node is empty when its total responsibility is below `densityThreshold` times
 * the average; neighbouring nodes that are not empty form one cluster; a point takes the
 * cluster of its most responsible node that is not empty. Clusters with fewer than `minSize`
 * points count as empty too.
 * Choices here: rows are centred first, the basis has a constant term under the same λ,
 * and 1/β starts at the larger of the third eigenvalue and a quarter of the squared grid spacing.
 */
import type { MoreEngine } from "../spec";
import { symmetricEigen } from "../../linalg";
import {
  compactLabels,
  disjoint,
  dist,
  narrator,
  projector,
  rowsOf,
  sqDist,
} from "../kit";
import {
  argmax,
  cholesky,
  LOG_2PI,
  multiply,
  posterior,
  varianceFloor,
  weightedMean,
  weightedScatter,
} from "../mixture/common";
import { changes, keeps, range, sum } from "./common";

const lattice = (side: number) => {
  const at = (i: number) => (side > 1 ? -1 + (2 * i) / (side - 1) : 0);
  // Row by row: node = row · side + column.
  return range(side * side).map((i) => [
    at(i % side),
    at(Math.floor(i / side)),
  ]);
};
export const latticeEdges = (side: number) =>
  range(side * side).flatMap((i) => [
    ...(i % side < side - 1 ? [{ a: i, b: i + 1 }] : []),
    ...(i < side * (side - 1) ? [{ a: i, b: i + side }] : []),
  ]);
/** Φ with a constant last column; the width is `width` times the spacing of the bases. */
export function basis(nodes: number[][], side: number, width = 1) {
  const centers = lattice(side),
    s = side > 1 ? (width * 2) / (side - 1) : 2 * width;
  return nodes.map((u) => [
    ...centers.map((c) => Math.exp(-sqDist(u, c) / (2 * s * s))),
    1,
  ]);
}
/** Solves A X = B for a positive definite A. */
export function solveSpd(a: number[][], b: number[][]): number[][] {
  const l = cholesky(a),
    d = a.length,
    out = b.map((row) => [...row]);
  for (let c = 0; c < b[0].length; c++) {
    for (let i = 0; i < d; i++) {
      for (let j = 0; j < i; j++) out[i][c] -= l[i][j] * out[j][c];
      out[i][c] /= l[i][i];
    }
    for (let i = d - 1; i >= 0; i--) {
      for (let j = i + 1; j < d; j++) out[i][c] -= l[j][i] * out[j][c];
      out[i][c] /= l[i][i];
    }
  }
  return out;
}
/** ΦᵀGΦ + ridge·I and ΦᵀT, for diagonal G. */
function normalEquations(
  phi: number[][],
  g: number[],
  target: number[][],
  ridge: number,
) {
  const m = phi[0].length,
    a = range(m).map(() => Array(m).fill(0) as number[]),
    b = range(m).map(() => Array(target[0].length).fill(0) as number[]);
  phi.forEach((row, q) => {
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) a[i][j] += g[q] * row[i] * row[j];
      for (let c = 0; c < target[0].length; c++)
        b[i][c] += row[i] * target[q][c];
    }
  });
  // λ/β alone can vanish next to rounding errors when the points are almost equal.
  const least = (1e-11 * sum(a.map((row, i) => row[i]))) / m;
  a.forEach((row, i) => (row[i] += Math.max(ridge, least)));
  return { a, b };
}
export interface GtmModel {
  weights: number[][];
  /** Images of the nodes, relative to the data mean. */
  nodes: number[][];
  variance: number;
}
export function gtmE(rows: number[][], m: GtmModel) {
  const d = rows[0].length,
    constant =
      -0.5 * d * (LOG_2PI + Math.log(m.variance)) - Math.log(m.nodes.length);
  return posterior(
    rows.map((x) =>
      m.nodes.map((y) => constant - sqDist(x, y) / (2 * m.variance)),
    ),
  );
}
export function gtmM(
  rows: number[][],
  resp: number[][],
  phi: number[][],
  lambda: number,
  before: number,
  floor: number,
): GtmModel {
  const q = phi.length,
    d = rows[0].length,
    g = Array(q).fill(0) as number[],
    target = range(q).map(() => Array(d).fill(0) as number[]);
  resp.forEach((r, i) =>
    r.forEach((v, node) => {
      g[node] += v;
      for (let c = 0; c < d; c++) target[node][c] += v * rows[i][c];
    }),
  );
  const { a, b } = normalEquations(phi, g, target, lambda * before),
    weights = solveSpd(a, b),
    nodes = multiply(phi, weights);
  let error = 0;
  resp.forEach((r, i) =>
    r.forEach((v, node) => {
      if (v > 0) error += v * sqDist(rows[i], nodes[node]);
    }),
  );
  return { weights, nodes, variance: Math.max(floor, error / rows.length / d) };
}
/** log p(X | W, β) minus the weight penalty λ‖W‖²/2: what EM raises. */
export const gtmObjective = (
  logLikelihood: number,
  m: GtmModel,
  lambda: number,
) => logLikelihood - (lambda / 2) * sum(m.weights.flat().map((v) => v * v));
export function gtmStart(
  rows: number[][],
  side: number,
  phi: number[][],
  floor: number,
): GtmModel {
  const n = rows.length,
    ones = rows.map(() => 1),
    { values, vectors } = symmetricEigen(
      weightedScatter(rows, ones, weightedMean(rows, ones, n), n),
    ),
    d = values.length,
    nodes = lattice(side),
    spread = Math.sqrt(sum(nodes.map((u) => u[0] ** 2)) / nodes.length) || 1;
  const plane = nodes.map((u) =>
    range(d).map((j) =>
      [0, 1].reduce(
        (s, a) =>
          s +
          (a < d
            ? (u[a] / spread) *
              Math.sqrt(Math.max(0, values[d - 1 - a])) *
              vectors[j][d - 1 - a]
            : 0),
        0,
      ),
    ),
  );
  const { a, b } = normalEquations(
      phi,
      nodes.map(() => 1),
      plane,
      0,
    ),
    // `normalEquations` multiplies only the left side by G, which is 1 here.
    weights = solveSpd(a, b),
    images = multiply(phi, weights),
    gaps = latticeEdges(side).map((e) => dist(images[e.a], images[e.b]));
  const half = gaps.length ? sum(gaps) / gaps.length / 2 : 0;
  return {
    weights,
    nodes: images,
    variance: Math.max(floor, half * half, values[d - 3] ?? 0),
  };
}
/** Reads clusters off the grid; −1 marks an empty node. */
export function gridClusters(mass: number[], side: number, share: number) {
  const least = share * (sum(mass) / mass.length),
    full = mass.map((v) => v >= least);
  if (!full.some(Boolean)) full[argmax(mass)] = true;
  const sets = disjoint(mass.length);
  for (const e of latticeEdges(side))
    if (full[e.a] && full[e.b]) sets.union(e.a, e.b);
  return mass.map((_, i) => (full[i] ? sets.find(i) : -1));
}
export const gtm: MoreEngine = (points, o, r, input) => {
  const given = rowsOf(points, input),
    n = given.length,
    side = o.grid,
    bases = o.gridBins,
    mean = weightedMean(
      given,
      given.map(() => 1),
      n,
    ),
    rows = given.map((row) => row.map((v, j) => v - mean[j])),
    say = narrator(r),
    lambda = o.lambda;
  if (!Number.isSafeInteger(side) || side < 2)
    throw new Error("한 변의 마디 수는 2 이상의 정수여야 합니다.");
  if (!Number.isSafeInteger(bases) || bases < 1)
    throw new Error("한 변의 기저 수는 1 이상의 정수여야 합니다.");
  if (!(lambda > 0)) throw new Error("뻣뻣함 λ는 0보다 커야 합니다.");
  const nodes = lattice(side),
    phi = basis(nodes, bases),
    floor = varianceFloor(rows),
    project = projector(points, given),
    edges = latticeEdges(side);
  const read = (resp: number[][]) => {
    const mass = nodes.map((_, q) => sum(resp.map((row) => row[q]))),
      groups = gridClusters(mass, side, o.densityThreshold);
    const follow = () =>
      resp.map((row) => {
        let best = -1;
        row.forEach((v, q) => {
          if (groups[q] >= 0 && (best < 0 || v > row[best])) best = q;
        });
        return groups[best];
      });
    let labels = follow();
    const size = new Map<number, number>();
    for (const g of labels) size.set(g, (size.get(g) ?? 0) + 1);
    const least = Math.min(o.minSize, Math.max(...size.values()));
    if ([...size.values()].some((v) => v < least)) {
      groups.forEach((g, q) => {
        if ((size.get(g) ?? 0) < least) groups[q] = -1;
      });
      labels = follow();
    }
    return { mass, groups, labels };
  };
  // All iterations first, so that colours can be named by the final clusters.
  const models = [gtmStart(rows, side, phi, floor)],
    steps: ReturnType<typeof read>[] = [],
    objective: number[] = [];
  let converged = false;
  for (;;) {
    const model = models.at(-1)!,
      e = gtmE(rows, model);
    // Only what is read off the grid is kept; the responsibilities are large.
    steps.push(read(e.responsibilities));
    objective.push(gtmObjective(e.logLikelihood, model, lambda));
    if (
      objective.length > 1 &&
      Math.abs(objective.at(-1)! - objective.at(-2)!) <= 1e-5 * n
    ) {
      converged = true;
      break;
    }
    if (models.length > o.iterations) break;
    models.push(
      gtmM(rows, e.responsibilities, phi, lambda, model.variance, floor),
    );
  }
  const last = steps.length - 1,
    end = steps[last],
    names = new Map<number, number>();
  compactLabels(end.labels).forEach((l, i) => names.set(end.labels[i], l));
  /** Final clusters own 0, 1, …; groups seen only on the way get later colours. */
  const named = (groups: number[]) => {
    const used = new Map(names);
    return groups.map((g) => {
      if (g < 0) return -1;
      if (!used.has(g)) used.set(g, used.size);
      return used.get(g)!;
    });
  };
  const centers = (m: GtmModel, groups?: number[]) =>
    m.nodes.map((y, id) => ({
      ...project(y.map((v, j) => v + mean[j])),
      id,
      // Nodes keep the colour of empty ones until the grid is read.
      label: groups?.[id] ?? -1,
    }));
  say(
    "initialize",
    "plane",
    `${side}×${side} 마디의 평평한 격자를 점이 가장 넓게 퍼진 두 방향에 펼칩니다.`,
    { centers: centers(models[0]), edges, metricName: "벌점을 뺀 로그우도" },
    {
      facts: {
        "마디 수": nodes.length,
        "기저 수": phi[0].length - 1,
        "점의 퍼짐 σ": Math.sqrt(models[0].variance),
      },
    },
  );
  let labels: number[] = rows.map(() => -2);
  for (let t = 0; t <= last; t++) {
    if (!keeps(t, last)) continue;
    const m = models[t],
      seen = steps[t],
      groups = named(seen.groups);
    if (t)
      say(
        "maximization",
        "bend",
        `점이 끌어당기는 대로 격자를 휩니다. 점의 퍼짐은 ${Math.sqrt(m.variance).toFixed(4)}입니다.`,
        // The nodes keep their colours; only their places change here.
        {
          centers: centers(m).map((c, i) => ({
            ...c,
            label: r.state.centers[i].label,
          })),
        },
        {
          facts: {
            반복: t,
            "마디 수": nodes.length,
            "점의 퍼짐 σ": Math.sqrt(m.variance),
          },
        },
      );
    const next = named(seen.labels),
      moved = changes(next, labels),
      empty = groups.filter((g) => g < 0).length;
    labels = next;
    say(
      "expectation",
      "read",
      `점마다 맡은 마디를 찾고, 비어 있는 마디 ${empty}개를 경계로 읽습니다. 점 ${moved}개의 색이 바뀝니다.`,
      {
        labels,
        centers: centers(m, groups),
        metric: objective.slice(0, t + 1),
      },
      {
        matrix: {
          title: "마디마다 맡은 점의 양 (격자 모양 그대로)",
          values: range(side).map((y) =>
            seen.mass.slice((side - 1 - y) * side, (side - y) * side),
          ),
        },
      },
    );
  }
  const clusters = new Set(labels).size;
  say(
    "finish",
    "done",
    `점이 있는 마디가 격자 위에서 ${clusters}덩어리로 이어집니다.${converged ? "" : " 반복 한도에서 멈췄습니다."}`,
    { focus: [] },
    {},
    {
      clusters,
      objective: objective[last],
      iterations: last,
      converged: String(converged),
    },
  );
};
