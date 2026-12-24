import type { Edge, Point } from "../../types";
import type { StepsAnalysis } from "../stepsTypes";
import { eigenSymmetric, means, nearest, range, sse } from "../centroid/common";
import { compactLabels, plusPlus, UNSEEN, NOISE, type narrator } from "../kit";

export type Say = ReturnType<typeof narrator>;
export type Cell = NonNullable<StepsAnalysis["cells"]>[number];

/** A group of rows that is dense in the attributes `dims` only. */
export interface Found {
  dims: number[];
  ids: number[];
}
/**
 * One colour per point although subspace clusters overlap: clusters are coloured from the
 * highest dimension down, larger first, and one whose points are mostly coloured already
 * stays in the table only. A display rule, not a part of the algorithms.
 */
export function colouring(n: number, found: Found[], empty = UNSEEN) {
  const labels = Array(n).fill(empty) as number[],
    shown: number[] = [];
  const order = range(found.length).sort(
    (a, b) =>
      found[b].dims.length - found[a].dims.length ||
      found[b].ids.length - found[a].ids.length ||
      a - b,
  );
  for (const c of order) {
    const free = found[c].ids.filter((i) => labels[i] < 0);
    if (!free.length || free.length * 2 < found[c].ids.length) continue;
    shown.push(c);
    for (const i of free) labels[i] = c;
  }
  return { labels, shown };
}
export const finalLabels = (n: number, found: Found[]) =>
  compactLabels(colouring(n, found, NOISE).labels);

/**
 * The rectangle an axis-parallel region covers on the canvas (axes 1 and 2). An axis
 * without a bound spans the whole picture. Undefined when neither axis is bounded.
 */
export function regionCell(
  points: Point[],
  project: (row: number[]) => Point,
  low: number[],
  high: number[],
  bounds: Map<number, [number, number]>,
  label?: number,
): Cell | undefined {
  if (!bounds.has(0) && !bounds.has(1)) return undefined;
  const from = low.map((v, j) => bounds.get(j)?.[0] ?? v),
    to = high.map((v, j) => bounds.get(j)?.[1] ?? v);
  const a = project(from),
    b = project(to);
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(b.x - a.x),
    h: Math.abs(b.y - a.y),
    ...(label === undefined ? { weight: 0.35 } : { label }),
  };
}

/**
 * Connected groups of a growing graph, each with a lasting small label: the larger group
 * keeps its label when two groups join. Rows without an edge stay unseen.
 */
export function growing(n: number) {
  const labels = Array(n).fill(UNSEEN) as number[],
    groups = new Map<number, number[]>();
  const free = () => {
    let l = 0;
    while (groups.has(l)) l++;
    return l;
  };
  return {
    labels,
    groups,
    join(a: number, b: number) {
      if (a === b) return;
      for (const i of [a, b])
        if (labels[i] < 0) {
          labels[i] = free();
          groups.set(labels[i], [i]);
        }
      if (labels[a] === labels[b]) return;
      let keep = labels[a],
        drop = labels[b];
      if (groups.get(drop)!.length > groups.get(keep)!.length)
        [keep, drop] = [drop, keep];
      for (const i of groups.get(drop)!) labels[i] = keep;
      groups.get(keep)!.push(...groups.get(drop)!);
      groups.delete(drop);
    },
  };
}

/**
 * Normalized spectral clustering of the rows `ids` (Ng, Jordan & Weiss 2002): the K
 * eigenvectors of I − D^−½WD^−½ with the smallest eigenvalues, rows scaled to unit length,
 * then K-Means, the best of ten k-means++ starts. The other rows become noise.
 */
export function spectralStage(
  say: Say,
  n: number,
  ids: number[],
  w: number[][],
  wanted: number,
  seed: number,
  iterations = 50,
) {
  const m = ids.length,
    k = Math.min(wanted, m),
    root = w.map((row) => Math.sqrt(row.reduce((a, b) => a + b, 0)) || 1);
  const { values, vectors } = eigenSymmetric(
    w.map((row, i) =>
      row.map((x, j) => +(i === j) - (x + w[j][i]) / 2 / root[i] / root[j]),
    ),
  );
  const space = range(m).map((i) => {
    const row = vectors.slice(0, k).map((v) => v[i]),
      size = Math.hypot(...row) || 1;
    return row.map((v) => v / size);
  });
  // Rows left out sit in the middle of the picture of the spectral space.
  const picture = Array.from({ length: n }, () => [0, 0]);
  ids.forEach((id, at) => (picture[id] = [space[at][0], space[at][1] ?? 0]));
  const full = (own: number[]) => {
    const labels = Array(n).fill(NOISE) as number[];
    ids.forEach((id, at) => (labels[id] = own[at]));
    return labels;
  };
  say(
    "eigen",
    "spectrum",
    `그래프의 고유벡터 ${k}개로 점마다 새 좌표를 만듭니다. 잘 이어진 점끼리 모입니다.`,
    { focus: [] },
    {
      embedding: picture,
      embeddingTitle: "고유벡터 좌표",
      bars: {
        title: "작은 고유값 (0에 가까운 수만큼 덩어리가 있음)",
        values: values.slice(0, Math.min(m, Math.max(8, k + 3))),
      },
    },
  );
  let best: { error: number; seed: number } | undefined;
  const lloyd = (
    start: number,
    each?: (labels: number[], centers: number[][]) => void,
  ) => {
    let centers = plusPlus(space, k, start).map((i) => space[i]),
      labels: number[] = [];
    for (let t = 0; t < iterations; t++) {
      const next = space.map((row) => nearest(row, centers));
      if (next.every((l, i) => l === labels[i])) break;
      labels = next;
      each?.(labels, centers);
      centers = means(space, labels, centers);
    }
    return { labels, error: sse(space, labels, centers) };
  };
  for (let run = 0; run < 10; run++) {
    const { error } = lloyd(seed + run);
    if (!best || error < best.error - 1e-12) best = { error, seed: seed + run };
  }
  let round = 0;
  const { labels } = lloyd(best!.seed, (own, centers) =>
    say(
      "assign",
      "kmeans",
      round++
        ? "중심을 옮기고 가까운 점을 다시 묶습니다."
        : `새 좌표에서 중심 ${centers.length}개를 두고 가까운 점을 묶습니다.`,
      { labels: compactLabels(full(own)) },
      { embeddingCenters: centers.map((c) => [c[0], c[1] ?? 0]) },
    ),
  );
  return { labels: compactLabels(full(labels)), values };
}
/** The strongest partners of every row, for drawing a dense affinity. */
export function strongest(ids: number[], w: number[][], each: number): Edge[] {
  const seen = new Set<string>(),
    edges: Edge[] = [];
  const top = Math.max(1e-300, ...w.map((row) => Math.max(...row)));
  w.forEach((row, i) => {
    // A short sorted list instead of sorting the whole row.
    const best: number[] = [];
    row.forEach((v, j) => {
      if (j === i || v <= 1e-9 * top) return;
      let at = best.length;
      while (at > 0 && v > row[best[at - 1]]) at--;
      if (at >= each) return;
      best.splice(at, 0, j);
      if (best.length > each) best.pop();
    });
    best.forEach((j) => {
      const key = i < j ? `${i},${j}` : `${j},${i}`;
      if (seen.has(key)) return;
      seen.add(key);
      edges.push({ a: ids[i], b: ids[j], weight: row[j] / top });
    });
  });
  return edges;
}
