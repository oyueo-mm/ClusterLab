/**
 * SUBCLU: Kailing, Kriegel & Kröger (2004), Density-Connected Subspace Clustering for
 * High-Dimensional Data. Bottom-up Apriori search: DBSCAN runs on every axis, then
 * (k+1)-dimensional candidates are searched only inside the clusters of their
 * k-dimensional subspace with the fewest clustered points.
 * ε is used in the original units. Every subspace cluster is kept in the result table;
 * the single colour of a point is a display rule: clusters are taken from the highest
 * dimension down, and one whose points are mostly coloured already is skipped as a
 * projection.
 */
import type { MoreEngine } from "../spec";
import { compactLabels, narrator, rowsOf } from "../kit";
import { axes } from "./common";

export interface SubspaceCluster {
  dims: number[];
  ids: number[];
}
/**
 * DBSCAN restricted to `ids` and `dims`. A border point belongs to every cluster whose
 * core reaches it (the maximal density-connected sets of the paper), because giving it
 * to one cluster only could hide it from a higher-dimensional cluster.
 */
export function dbscanIn(
  rows: number[][],
  ids: number[],
  dims: number[],
  epsilon: number,
  minPts: number,
): { clusters: number[][]; cores: number[] } {
  const limit = epsilon * epsilon,
    near = ids.map((a) => {
      const found: number[] = [];
      ids.forEach((b, at) => {
        let s = 0;
        for (const j of dims) s += (rows[a][j] - rows[b][j]) ** 2;
        if (s <= limit) found.push(at);
      });
      return found;
    });
  const done = ids.map(() => false),
    clusters: number[][] = [];
  ids.forEach((_, start) => {
    if (done[start] || near[start].length < minPts) return;
    const inside = new Set([start]);
    // A Set visits the members that are added while it is being walked.
    for (const at of inside) {
      if (near[at].length < minPts) continue;
      done[at] = true;
      for (const next of near[at]) inside.add(next);
    }
    clusters.push([...inside].map((at) => ids[at]).sort((a, b) => a - b));
  });
  return {
    clusters,
    cores: ids.filter((_, at) => near[at].length >= minPts),
  };
}
/** Joins k-dimensional subspaces that share all but the last axis, then prunes. */
export function candidates(subspaces: number[][]): number[][] {
  const known = new Set(subspaces.map((s) => s.join())),
    out: number[][] = [];
  for (const a of subspaces)
    for (const b of subspaces) {
      const last = a.length - 1;
      if (
        a[last] >= b[last] ||
        a.slice(0, last).join() !== b.slice(0, last).join()
      )
        continue;
      const joined = [...a, b[last]];
      if (
        joined.every((_, j) =>
          known.has(joined.filter((_, i) => i !== j).join()),
        )
      )
        out.push(joined);
    }
  return out;
}
/** Points per volume spanned by the standard deviations; only orders the display. */
function densityOf(rows: number[][], ids: number[], dims: number[]) {
  return dims.reduce((value, j) => {
    const mean = ids.reduce((s, i) => s + rows[i][j], 0) / ids.length,
      variance =
        ids.reduce((s, i) => s + (rows[i][j] - mean) ** 2, 0) / ids.length;
    return value / Math.max(Math.sqrt(variance), 1e-9);
  }, ids.length);
}
export const subclu: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    highest = Math.max(1, Math.min(d, o.subspaceDimensions)),
    all = rows.map((_, i) => i),
    say = narrator(r);
  const found: (SubspaceCluster & { density: number })[] = [];
  let shown: number[] = [],
    tested = 0;
  const colour = (final = false) => {
    const labels: number[] = rows.map(() => (final ? -1 : -2));
    shown = [];
    const order = found
      .map((_, i) => i)
      .sort(
        (a, b) =>
          found[b].dims.length - found[a].dims.length ||
          found[b].density - found[a].density ||
          a - b,
      );
    for (const c of order) {
      const free = found[c].ids.filter((i) => labels[i] < 0);
      if (free.length * 2 < found[c].ids.length) continue;
      shown.push(c);
      for (const i of free) labels[i] = c;
    }
    return labels;
  };
  const table = () => ({
    title: "찾은 부분공간 군집 (차원이 높은 순)",
    columns: ["부분공간", "점", "화면 색"],
    rows: found
      .map((c, i) => ({ c, i }))
      .sort((a, b) => b.c.dims.length - a.c.dims.length || a.i - b.i)
      .slice(0, 400)
      .map(({ c, i }) => [
        axes(c.dims),
        c.ids.length,
        shown.includes(i) ? "표시" : "겹침",
      ]),
  });
  const facts = () => ({
    "검사한 부분공간": tested,
    "찾은 군집": found.length,
  });
  say(
    "initialize",
    "start",
    `점 ${n}개를 축 ${d}개에서 하나씩 살펴봅니다.`,
    { labels: rows.map(() => -2) },
    { facts: facts() },
  );
  let level = new Map<string, SubspaceCluster[]>();
  const examine = (dims: number[], pools: number[][]) => {
    tested++;
    if (tested > 4000)
      throw new Error(
        "살펴볼 부분공간이 너무 많습니다. 최대 차원을 낮추거나 이웃 반경을 줄이세요.",
      );
    const clusters = pools.flatMap(
      (ids) => dbscanIn(rows, ids, dims, o.epsilon, o.minPts).clusters,
    );
    for (const ids of clusters)
      found.push({ dims, ids, density: densityOf(rows, ids, dims) });
    if (tested <= 120 || clusters.length)
      say(
        "dimension",
        `dimension-${dims.length}`,
        clusters.length
          ? `${axes(dims)}에서 밀도로 이어진 군집 ${clusters.length}개를 찾았습니다.`
          : `${axes(dims)}에는 촘촘한 곳이 없습니다. 이 축들을 품는 공간은 건너뜁니다.`,
        { labels: colour() },
        {
          facts: facts(),
          table: table(),
          ...(dims.length > 1
            ? {
                embedding: rows.map((v) => [v[dims[0]], v[dims[1]]]),
                embeddingTitle: `${axes(dims)} 가운데 앞의 두 축`,
              }
            : {}),
        },
      );
    return clusters.map((ids) => ({ dims, ids }));
  };
  for (let j = 0; j < d; j++) {
    const clusters = examine([j], [all]);
    if (clusters.length) level.set(String(j), clusters);
  }
  for (let size = 2; size <= highest && level.size > 1; size++) {
    const next = candidates([...level.values()].map((c) => c[0].dims));
    if (!next.length) break;
    say(
      "prune",
      "candidates",
      `군집이 있던 ${size - 1}차원 공간만 이어 ${size}차원 후보 ${next.length}개를 만듭니다.`,
    );
    const up = new Map<string, SubspaceCluster[]>();
    for (const dims of next) {
      // The k-dimensional part that leaves the fewest points to search.
      const best = dims
        .map((_, j) => level.get(dims.filter((_, i) => i !== j).join())!)
        .reduce((a, b) => {
          const size = (c: SubspaceCluster[]) =>
            c.reduce((s, v) => s + v.ids.length, 0);
          return size(b) < size(a) ? b : a;
        });
      const clusters = examine(
        dims,
        best.map((c) => c.ids),
      );
      if (clusters.length) up.set(dims.join(), clusters);
    }
    level = up;
  }
  const raw = colour(true),
    labels = compactLabels(raw);
  const summary = table();
  say(
    "finish",
    "done",
    `부분공간 군집 ${found.length}개를 찾았습니다. 점은 가장 높은 차원의 군집 색으로 보입니다.`,
    { labels },
    { facts: facts(), table: summary, embedding: undefined },
    { subspaceClusters: found.length, shown: shown.length },
  );
};
