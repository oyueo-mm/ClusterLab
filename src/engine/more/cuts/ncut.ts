/**
 * Normalized cut: Shi & Malik (2000), Normalized Cuts and Image Segmentation, TPAMI 22(8),
 * the recursive two-way algorithm of section 3.
 *   Ncut(A,B) = cut(A,B)/assoc(A,V) + cut(A,B)/assoc(B,V)
 * For every piece: solve (D − W)y = λDy, take the eigenvector of the second smallest eigenvalue,
 * try thresholds along it, keep the one with the lowest Ncut, and go on inside both halves until
 * the lowest Ncut exceeds the stop value.
 * Choices made here: W is a Gaussian of the distance (no image grid and no cut-off radius), kept
 * dense; all n−1 gaps of the sorted vector are tried, not only a few evenly spaced ones; the
 * paper's second stop test, on the histogram of eigenvector values, is replaced by a smallest
 * piece size.
 */
import type { MoreEngine } from "../spec";
import type { TreeNode } from "../../types";
import { eigenSymmetric } from "../centroid/common";
import { projector, rowsOf, sqDist } from "../kit";
import { fixed, positive, range, teller, whole } from "./common";

export function gaussianWeights(rows: number[][], width: number) {
  const w = rows.map(() => new Float64Array(rows.length));
  for (let i = 0; i < rows.length; i++)
    for (let j = 0; j <= i; j++)
      w[i][j] = w[j][i] = Math.exp(
        -sqDist(rows[i], rows[j]) / (2 * width * width),
      );
  return w;
}
/** Second generalised eigenvector y of (D − W)y = λDy inside the piece `ids`. */
export function secondVector(w: ArrayLike<number>[], ids: number[]) {
  const degree = ids.map((i) => ids.reduce((s, j) => s + w[i][j], 0)),
    root = degree.map((d) => Math.sqrt(d)),
    matrix = ids.map((i, a) =>
      ids.map((j, b) => +(a === b) - w[i][j] / (root[a] * root[b])),
    ),
    { values, vectors } = eigenSymmetric(matrix),
    y = vectors[1].map((v, a) => v / root[a]),
    // The sign of an eigenvector is arbitrary; fix it by its largest entry.
    lead = y.reduce((a, v) => (Math.abs(v) > Math.abs(a) + 1e-12 ? v : a), 0);
  return { value: values[1], y: lead < 0 ? y.map((v) => -v) : y, degree };
}
/** Ncut of every threshold: `order` sorted by the vector, entry c cuts after c+1 points. */
export function sweep(
  w: ArrayLike<number>[],
  ids: number[],
  degree: number[],
  order: number[],
) {
  const total = degree.reduce((a, b) => a + b, 0),
    ncut: number[] = [];
  let cut = 0,
    volume = 0;
  for (let c = 0; c + 1 < order.length; c++) {
    const a = order[c];
    let inner = 0;
    for (let q = 0; q < c; q++) inner += w[ids[a]][ids[order[q]]];
    cut += degree[a] - w[ids[a]][ids[a]] - 2 * inner;
    volume += degree[a];
    ncut.push(cut / volume + cut / (total - volume));
  }
  return ncut;
}
export const normalizedCut: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    width = positive(o.bandwidth, "유사도 폭"),
    limit = positive(o.threshold, "Ncut 한도"),
    least = whole(o.minSize, 1, "최소 조각 크기"),
    at = projector(points, rows),
    say = teller(r),
    w = gaussianWeights(rows, width),
    labels = rows.map(() => 0);
  let count = 1;
  const tree: TreeNode[] = [{ id: 0, size: n, height: 0 }];
  // Drawn links: each point's strongest ones; the computation uses every pair.
  const strong = new Map<string, { a: number; b: number; weight: number }>();
  range(n).forEach((i) =>
    range(n)
      .filter((j) => j !== i && w[i][j] > 0.05)
      .sort((a, b) => w[i][b] - w[i][a] || a - b)
      .slice(0, 4)
      .forEach((j) =>
        strong.set(`${Math.min(i, j)},${Math.max(i, j)}`, {
          a: Math.min(i, j),
          b: Math.max(i, j),
          weight: w[i][j],
        }),
      ),
  );
  const links = [...strong.values()];
  say(
    "graph",
    "weights",
    "가까운 점일수록 굵게 이어진 그래프로 봅니다. 처음에는 모두 한 조각입니다.",
    { labels, edges: links },
    { facts: { 조각: 1, "Ncut 한도": limit } },
  );
  const queue = [{ ids: range(n), label: 0, node: 0 }],
    lowest: number[] = [];
  while (queue.length) {
    const { ids, label, node } = queue.shift()!;
    if (ids.length < Math.max(2, 2 * least)) {
      say(
        "stability",
        "small",
        `점 ${ids.length}개인 조각은 더 나누기에 작습니다.`,
        { focus: ids },
      );
      continue;
    }
    const { value, y, degree } = secondVector(w, ids),
      order = range(ids.length).sort((a, b) => y[a] - y[b] || a - b),
      ncut = sweep(w, ids, degree, order),
      sorted = order.map((a) => y[a]),
      paint = (c: number) => {
        const next = [...labels];
        order.slice(c + 1).forEach((a) => (next[ids[a]] = count));
        return next;
      },
      bars = (c?: number) => ({
        title: "두 번째 고유벡터, 작은 값부터",
        values: sorted,
        ...(c === undefined
          ? { labels: sorted.map(() => label) }
          : {
              labels: sorted.map((_, q) => (q <= c ? label : count)),
              threshold: (sorted[c] + sorted[c + 1]) / 2,
            }),
      });
    let best = -1;
    ncut.forEach((v, c) => {
      const small = Math.min(c + 1, ids.length - c - 1);
      if (small >= least && (best < 0 || v < ncut[best])) best = c;
    });
    lowest.push(ncut[best]);
    say(
      "eigen",
      "vector",
      `점 ${ids.length}개인 조각에서 두 번째 고유벡터를 구합니다. 고유값 ${fixed(value)}`,
      { labels, focus: ids.length < n ? ids : [] },
      { bars: bars(), facts: { 조각: count, 고유값: value } },
    );
    // The colours follow the threshold as it walks along the sorted vector.
    const stops = [
      ...new Set(
        range(6).map((q) =>
          Math.min(
            ids.length - 1 - least,
            Math.max(least - 1, Math.round(((q + 0.5) * ncut.length) / 6)),
          ),
        ),
      ),
    ];
    for (const c of stops)
      say(
        "test",
        "sweep",
        `고유벡터의 값 순서로 ${c + 1}번째 점 뒤를 자르면 Ncut이 ${fixed(ncut[c])}입니다.`,
        {
          labels: paint(c),
          focus: [],
          metric: ncut,
          metricName: "자르는 자리별 Ncut",
        },
        { bars: bars(c), facts: { 조각: count, Ncut: ncut[c] } },
      );
    if (ncut[best] > limit) {
      say(
        "stability",
        "keep",
        `가장 좋은 자리의 Ncut ${fixed(ncut[best])}도 한도 ${fixed(limit)}보다 커서 이 조각은 나누지 않습니다.`,
        { labels, focus: ids.length < n ? ids : [] },
        { bars: bars(), facts: { 조각: count, "가장 작은 Ncut": ncut[best] } },
      );
      continue;
    }
    const next = paint(best),
      upper = ids.filter((i) => next[i] === count),
      lower = ids.filter((i) => next[i] === label);
    const near = bars(best);
    labels.splice(0, n, ...next);
    const fresh = count++;
    const children = [lower, upper].map((own) => {
      const id = tree.length;
      tree.push({ id, parent: node, size: own.length, height: 0 });
      return id;
    });
    tree[node].height = ncut[best];
    queue.push(
      { ids: lower, label, node: children[0] },
      { ids: upper, label: fresh, node: children[1] },
    );
    const same = links.filter((l) => labels[l.a] === labels[l.b]);
    say(
      "split",
      "cut",
      `Ncut이 ${fixed(ncut[best])}로 가장 작은 자리에서 ${lower.length}개와 ${upper.length}개로 자릅니다.`,
      { labels, edges: same, focus: [], tree },
      { bars: near, facts: { 조각: count, Ncut: ncut[best] } },
    );
  }
  const final = [...labels],
    centers = range(count).map((c) => {
      const own = range(n).filter((i) => final[i] === c),
        mean = rows[0].map(
          (_, j) => own.reduce((s, i) => s + rows[i][j], 0) / own.length,
        );
      return { ...at(mean), label: c };
    });
  say(
    "finish",
    "done",
    `더 나눌 조각이 없습니다. 군집 ${count}개입니다.`,
    { labels: final, focus: [], metric: [], centers },
    {
      bars: {
        title: "조각마다 가장 작은 Ncut, 살펴본 순서",
        values: lowest,
        threshold: limit,
      },
      facts: { 군집: count },
    },
    { clusters: count },
  );
};
