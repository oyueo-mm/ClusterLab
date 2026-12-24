/**
 * Constrained Spectral Clustering: Wang & Davidson (2010), Flexible constrained
 * spectral clustering, KDD, 563–572. Minimise vᵀL̄v subject to vᵀQ̄v ≥ β/vol, where
 * Q holds +1 for a must-link, −1 for a cannot-link and 0 elsewhere (diagonal 0).
 * Solutions are eigenvectors of L̄v = λ(Q̄ − β/vol·I)v with λ > 0; the K − 1 cheapest ones
 * form the embedding, weighted by 1 − cost, and K-Means splits it.
 *
 * Choices made here: the graph is a full RBF graph plus 1e-6 on every pair, so it is
 * always connected; the pencil has an indefinite right side, so it is reduced exactly to a
 * symmetric problem on the complement of the trivial solution D^½1; β is set from the
 * eigenvalues of Q̄ by α, and lowered when fewer than K − 1 solutions are feasible.
 */
import type { MoreEngine } from "../spec";
import {
  compactLabels,
  narrator,
  NOISE,
  plusPlus,
  rowsOf,
  sqDist,
  UNSEEN,
} from "../kit";
import {
  batches,
  count,
  eigenSymmetric,
  means,
  named,
  nearest,
  range,
  sse,
} from "./common";

export interface Solution {
  /** Eigenvalue of the generalized problem. */
  lambda: number;
  /** vᵀL̄v for the unit vector v: normalized cut cost. */
  cost: number;
  /** vᵀQ̄v: how well the constraints are met. */
  agreement: number;
  /** The unit vector v itself, built on demand. */
  vector: () => number[];
}
const dot = (a: number[], b: number[]) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

/** Normalized Laplacian, normalized constraint matrix and the trivial solution. */
export function normalized(w: number[][], q: number[][]) {
  const degrees = w.map((row) => row.reduce((a, b) => a + b, 0)),
    root = degrees.map(Math.sqrt),
    volume = degrees.reduce((a, b) => a + b, 0);
  return {
    degrees,
    laplacian: w.map((row, i) =>
      row.map((x, j) => +(i === j) - x / root[i] / root[j]),
    ),
    constraint: q.map((row, i) => row.map((x, j) => x / root[i] / root[j])),
    trivial: root.map((x) => x / Math.sqrt(volume)),
  };
}
/** Every eigenvector with λ > 0 of L̄v = λ(Q̄ − shift·I)v, cheapest cut first. */
export function feasible(
  laplacian: number[][],
  constraint: number[][],
  trivial: number[],
  shift: number,
  spectrum = deflated(laplacian, trivial),
): Solution[] {
  const n = trivial.length,
    // Q̄ is almost empty, so products only visit the constrained rows.
    bound = range(n).filter((i) => constraint[i].some((v) => v !== 0)),
    inner = bound.map((i) => bound.map((j) => constraint[i][j]));
  const pick = (v: number[]) => bound.map((i) => v[i]);
  const { values: cuts, vectors: basis } = spectrum;
  // L̄w = 0 forces wᵀQ'v = 0 for Q' = Q̄ − shift·I, so v = y + c·w with y ⊥ w and
  // c = −wᵀQ'y / wᵀQ'w. On that complement L̄y = λSy, S = Q' − Q'w wᵀQ' / wᵀQ'w.
  const w = pick(trivial),
    qw = inner.map((row) => dot(row, w));
  let wqw = dot(w, qw) - shift;
  if (Math.abs(wqw) < 1e-12) wqw = wqw < 0 ? -1e-12 : 1e-12;
  const local = basis.map(pick),
    moved = local.map((u) => inner.map((row) => dot(row, u))),
    // wᵀQ'u; the shift drops out because u ⊥ w.
    leak = local.map((u) => dot(u, qw)),
    scale = cuts.map((v) => 1 / Math.sqrt(v));
  // With y = UΛ^−½z this is Tz = z/λ, an ordinary symmetric problem.
  const t = basis.map(() => Array(n - 1).fill(0) as number[]);
  for (let i = 0; i < n - 1; i++)
    for (let j = i; j < n - 1; j++)
      t[i][j] = t[j][i] =
        scale[i] *
        scale[j] *
        (dot(local[i], moved[j]) -
          (i === j ? shift : 0) -
          (leak[i] * leak[j]) / wqw);
  const { values, vectors } = eigenSymmetric(t);
  const top = Math.max(1e-300, ...values.map(Math.abs));
  return values
    .flatMap((mu, q) => {
      if (!(mu > 1e-10 * top)) return [];
      const y = vectors[q].map((z, a) => z * scale[a]),
        c = -dot(leak, y) / wqw,
        // yᵀL̄y = zᵀz = 1, hence the cost of the unit vector is 1 / ‖v‖².
        cost = 1 / (dot(y, y) + c * c);
      return [
        {
          lambda: 1 / mu,
          cost,
          agreement: cost * mu + shift,
          vector: () =>
            trivial.map((x, i) => {
              let s = c * x;
              for (let a = 0; a < y.length; a++) s += y[a] * basis[a][i];
              return s * Math.sqrt(cost);
            }),
        },
      ];
    })
    .sort((a, b) => a.cost - b.cost);
}
/** Eigenpairs of L̄ without the trivial one, which is moved out to 3 (L̄ ≤ 2). */
export function deflated(laplacian: number[][], trivial: number[]) {
  const { values, vectors } = eigenSymmetric(
    laplacian.map((row, i) =>
      row.map((x, j) => x + 3 * trivial[i] * trivial[j]),
    ),
  );
  return { values: values.slice(0, -1), vectors: vectors.slice(0, -1) };
}

export const constrainedSpectral: MoreEngine = (points, o, r, input) => {
  if (input?.kind !== "constrained")
    throw new Error("연결 제약이나 분리 제약이 있는 데이터가 필요합니다.");
  const rows = rowsOf(points, input.data),
    n = rows.length,
    say = narrator(r),
    { mustLink, cannotLink } = input;
  if (!mustLink.length && !cannotLink.length)
    throw new Error("연결 제약이나 분리 제약이 하나 이상 필요합니다.");
  if (!Number.isSafeInteger(o.k) || o.k < 2)
    throw new Error("군집 수 K는 2 이상의 정수여야 합니다.");
  if (!(o.gamma > 0)) throw new Error("커널 폭 γ는 0보다 커야 합니다.");
  if (!(o.alpha >= 0 && o.alpha < 1))
    throw new Error("제약 세기 α는 0 이상 1 미만이어야 합니다.");
  const k = Math.min(o.k, n);
  let labels = rows.map(() => UNSEEN);
  const line = ([a, b]: [number, number]) =>
    [points[a], points[b]].map(({ x, y }) => ({ x, y }));
  const curves = [
    ...mustLink.map((pair) => ({ points: line(pair) })),
    ...cannotLink.map((pair) => ({ points: line(pair), dashed: true })),
  ];
  say(
    "initialize",
    "constraints",
    `실선 ${mustLink.length}개는 같은 군집, 점선 ${cannotLink.length}개는 다른 군집이라는 조건입니다.`,
    {
      labels,
      focus: [...new Set([...mustLink, ...cannotLink].flat())].slice(0, 40),
    },
    {
      curves,
      facts: { "연결 제약": mustLink.length, "분리 제약": cannotLink.length },
    },
  );
  const w = rows.map((a, i) =>
    rows.map((b, j) =>
      i === j ? 0 : Math.exp(-o.gamma * sqDist(a, b)) + 1e-6,
    ),
  );
  const strongest = range(n).flatMap((a) =>
    range(n)
      .filter((b) => b !== a)
      .sort((p, q) => w[a][q] - w[a][p] || p - q)
      .slice(0, 4)
      .filter((b) => w[a][b] > 1e-3)
      .map((b) => ({ a: Math.min(a, b), b: Math.max(a, b), weight: w[a][b] })),
  );
  const edges = [...new Map(strongest.map((e) => [e.a * n + e.b, e])).values()];
  say(
    "graph",
    "graph",
    "모든 점을 닮은 정도로 잇습니다. 화면에는 점마다 가장 강한 연결 네 개를 그립니다.",
    { edges, focus: [] },
  );
  const q = rows.map(() => Array(n).fill(0) as number[]);
  for (const [pairs, value] of [
    [mustLink, 1],
    [cannotLink, -1],
  ] as const)
    for (const [a, b] of pairs) if (a !== b) q[a][b] = q[b][a] = value;
  const { degrees, laplacian, constraint, trivial } = normalized(w, q);
  // Only constrained rows carry eigenvalues of Q̄; the others add zeros.
  const bound = range(n).filter((i) => q[i].some((v) => v !== 0));
  if (!bound.length)
    throw new Error("서로 다른 두 점을 잇는 제약이 하나 이상 필요합니다.");
  const agreement = [
    ...eigenSymmetric(bound.map((i) => bound.map((j) => constraint[i][j])))
      .values,
    ...Array(n - bound.length).fill(0),
  ].sort((a, b) => b - a) as number[];
  say(
    "laplacian",
    "matrices",
    "연결을 끊는 비용과 제약을 지킨 정도를 각각 행렬로 만듭니다.",
    { edges: [] },
    {
      facts: {
        "연결 제약": mustLink.length,
        "분리 제약": cannotLink.length,
        "제약 만족도 최댓값": agreement[0],
      },
    },
  );
  const spectrum = deflated(laplacian, trivial);
  let shift = agreement[Math.min(k, n) - 2] - (1 - o.alpha) * agreement[0],
    solutions = feasible(laplacian, constraint, trivial, shift, spectrum);
  for (
    let step = agreement[0] / 4;
    solutions.length < k - 1 && Number.isFinite(step);
    step *= 2
  ) {
    shift -= step;
    solutions = feasible(laplacian, constraint, trivial, shift, spectrum);
  }
  const used = solutions.slice(0, k - 1);
  if (!used.length) throw new Error("제약을 만족하는 해를 찾지 못했습니다.");
  say(
    "eigen",
    "eigen",
    `만족도가 기준 ${shift.toPrecision(3)}을 넘는 해 ${solutions.length}개 가운데 끊는 비용이 가장 적은 ${used.length}개를 고릅니다.`,
    {},
    {
      facts: {
        "만족도 기준": shift,
        "가능한 해": solutions.length,
        "끊는 비용": used[0].cost,
      },
      table: {
        title: "비용이 적은 해",
        columns: ["고유값 λ", "끊는 비용", "제약 만족도", "사용"],
        rows: solutions
          .slice(0, 8)
          .map((s, i) => [
            s.lambda,
            s.cost,
            s.agreement,
            i < used.length ? "예" : "아니요",
          ]),
      },
    },
  );
  // u = D^−½ v, one coordinate per solution; cheaper cuts count more.
  const vectors = used.map((s) => s.vector());
  const embedded = rows.map((_, i) =>
    used.map((s, q) => ((1 - s.cost) * vectors[q][i]) / Math.sqrt(degrees[i])),
  );
  const axis = embedded.map((v) => v[0]),
    low = Math.min(...axis),
    order = range(n).sort((a, b) => axis[a] - axis[b] || a - b);
  const bars = (current: number[]) => ({
    title: "점마다 얻은 첫째 좌표, 작은 값부터",
    values: order.map((i) => axis[i] - low),
    labels: order.map((i) => (current[i] < 0 ? NOISE : current[i])),
  });
  say(
    "embedding",
    "embedding",
    "고른 해로 점마다 새 좌표를 만듭니다. 한 군집이 될 점은 값이 비슷합니다.",
    { edges: [] },
    { bars: bars(labels) },
  );
  const seeds = plusPlus(embedded, k, o.seed);
  let centers = seeds.map((i) => embedded[i]);
  say(
    "initialize",
    "seed",
    `새 좌표에서 서로 먼 점 ${seeds.length}개를 첫 중심으로 고릅니다.`,
    { focus: seeds },
  );
  let settled = false;
  for (let round = 1; round <= o.iterations; round++) {
    const next = embedded.map((v) => nearest(v, centers)),
      moved = count(next, labels);
    if (round === 1)
      for (const batch of batches(order)) {
        labels = [...labels];
        for (const i of batch) labels[i] = next[i];
        say(
          "assign",
          "assign",
          `좌표가 작은 쪽부터 ${named(batch)} 가까운 중심에 넣습니다.`,
          { labels, focus: batch },
          { bars: bars(labels) },
        );
      }
    else {
      labels = next;
      say(
        "assign",
        "assign",
        moved
          ? `점 ${moved}개가 더 가까운 중심으로 옮깁니다.`
          : "모든 점이 이미 가장 가까운 중심에 있습니다.",
        { labels, focus: [] },
        { bars: bars(labels) },
      );
    }
    if (!moved) {
      settled = true;
      break;
    }
    centers = means(embedded, labels, centers);
    const error = sse(embedded, labels, centers);
    say("move", "mean", "새 좌표에서 중심을 군집의 평균으로 옮깁니다.", {
      focus: [],
      metric: [...r.state.metric, error],
      metricName: "새 좌표의 제곱오차",
    });
  }
  labels = compactLabels(labels);
  const kept =
    mustLink.filter(([a, b]) => labels[a] === labels[b]).length +
    cannotLink.filter(([a, b]) => labels[a] !== labels[b]).length;
  const total = mustLink.length + cannotLink.length;
  say(
    "finish",
    "done",
    `${settled ? "" : "반복 한도에 이르렀습니다. "}제약 ${total}개 가운데 ${kept}개를 지켰습니다.`,
    { labels, focus: [] },
    {
      bars: bars(labels),
      facts: {
        "지킨 제약": `${kept} / ${total}`,
        "만족도 기준": shift,
        "끊는 비용": used[0].cost,
      },
    },
    { kept, total, cost: used[0].cost },
  );
};
