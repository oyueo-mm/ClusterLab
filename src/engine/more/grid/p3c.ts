/**
 * P3C: Moise, Sander & Ester (2006), P3C: A Robust Projected Clustering Algorithm.
 * χ² tests find relevant intervals per attribute, Poisson tests grow them into
 * p-signatures, the maximal ones are cluster cores, and the cores start an EM step in
 * the relevant attributes. Uniformity uses α = 0.001 as in the paper.
 * Simplifications: outliers are tested with the plain Mahalanobis distance to the
 * weighted mean and covariance (the paper also offers a robust minimum volume
 * ellipsoid), covariances get a small ridge, and the final attribute inspection
 * reports attributes and value ranges without splitting a cluster further.
 */
import type { MoreEngine } from "../spec";
import { narrator, projector, rowsOf } from "../kit";
import { symmetricEigen } from "../../linalg";
import { axes, chiSquareTail, poissonTail, spread, type Cell } from "./common";

export const UNIFORM_LEVEL = 0.001;
export interface Interval {
  dim: number;
  /** Bins from..to, inclusive. */
  from: number;
  to: number;
  width: number;
  ids: number[];
}
export const binCount = (n: number) => Math.floor(1 + Math.log2(n) + 1e-9);
/** Marks the fullest bin until the rest passes a χ² uniformity test. */
export function markBins(counts: number[]): boolean[] {
  const marked = counts.map(() => false);
  for (;;) {
    const open = counts.flatMap((c, i) => (marked[i] ? [] : [i])),
      total = open.reduce((s, i) => s + counts[i], 0),
      mean = total / open.length;
    if (open.length < 2 || !total) return marked;
    const statistic =
      open.reduce((s, i) => s + (counts[i] - mean) ** 2, 0) / mean;
    if (chiSquareTail(statistic, open.length - 1) >= UNIFORM_LEVEL)
      return marked;
    marked[open.reduce((a, b) => (counts[b] > counts[a] ? b : a))] = true;
  }
}
/** Support significantly above what `width` alone would leave of the parent. */
export const exceeds = (
  support: number,
  parent: number,
  width: number,
  level: number,
) => support > parent * width && poissonTail(support, parent * width) < level;
export interface Signature {
  /** Indices of intervals, ascending. */
  parts: number[];
  ids: number[];
}
/**
 * All p-signatures whose every part is significant given the others (Apriori).
 * Single intervals already passed the χ² test and enter without a Poisson test.
 */
export function signatures(
  intervals: Interval[],
  level: number,
): Signature[][] {
  const levels: Signature[][] = [
    intervals.map((v, i) => ({ parts: [i], ids: v.ids })),
  ];
  const single = levels[0];
  let total = single.length;
  while (levels.at(-1)!.length) {
    const known = new Map(levels.at(-1)!.map((s) => [s.parts.join(), s])),
      next: Signature[] = [];
    for (const s of levels.at(-1)!)
      for (const t of single) {
        const add = t.parts[0];
        if (
          add <= s.parts.at(-1)! ||
          s.parts.some((i) => intervals[i].dim === intervals[add].dim)
        )
          continue;
        const parts = [...s.parts, add],
          inside = new Set(t.ids),
          ids = s.ids.filter((i) => inside.has(i));
        const significant = parts.every((i) => {
          const parent = known.get(parts.filter((v) => v !== i).join());
          return (
            parent &&
            exceeds(ids.length, parent.ids.length, intervals[i].width, level)
          );
        });
        if (significant) next.push({ parts, ids });
      }
    total += next.length;
    if (total > 20000)
      throw new Error("구간 조합이 너무 많습니다. 유의 수준을 낮추세요.");
    levels.push(next);
  }
  return levels.slice(0, -1);
}
/** A signature is a cluster core when no further interval is significant given it. */
export function coresOf(
  levels: Signature[][],
  intervals: Interval[],
  level: number,
): Signature[] {
  return levels.flat().filter((s) => {
    const inside = new Set(s.ids);
    return !intervals.some(
      (v) =>
        !s.parts.some((i) => intervals[i].dim === v.dim) &&
        exceeds(
          v.ids.filter((i) => inside.has(i)).length,
          s.ids.length,
          v.width,
          level,
        ),
    );
  });
}
interface Gaussian {
  weight: number;
  mean: number[];
  /** Eigenvectors scaled by 1/sqrt(eigenvalue): distance² = |W (x - mean)|². */
  whiten: number[][];
  logDet: number;
}
function fit(rows: number[][], weights: number[], ridge: number): Gaussian {
  const total = Math.max(
      1e-300,
      weights.reduce((a, b) => a + b, 0),
    ),
    d = rows[0].length;
  const mean = rows[0].map(
    (_, j) => rows.reduce((s, v, i) => s + weights[i] * v[j], 0) / total,
  );
  const cov = Array.from({ length: d }, () => Array(d).fill(0) as number[]);
  for (let a = 0; a < d; a++)
    for (let b = a; b < d; b++) {
      let s = a === b ? ridge : 0;
      rows.forEach(
        (v, i) =>
          (s += (weights[i] * (v[a] - mean[a]) * (v[b] - mean[b])) / total),
      );
      cov[a][b] = cov[b][a] = s;
    }
  const { values, vectors } = symmetricEigen(cov),
    safe = values.map((v) => Math.max(v, ridge));
  return {
    weight: total / rows.length,
    mean,
    whiten: safe.map((v, j) => vectors.map((row) => row[j] / Math.sqrt(v))),
    logDet: safe.reduce((s, v) => s + Math.log(v), 0),
  };
}
const mahalanobis = (g: Gaussian, row: number[]) =>
  g.whiten.reduce((s, e) => {
    let v = 0;
    for (let j = 0; j < row.length; j++) v += e[j] * (row[j] - g.mean[j]);
    return s + v * v;
  }, 0);

export const p3c: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    level = o.significance,
    bins = binCount(n),
    project = projector(points, rows),
    say = narrator(r);
  const low = rows[0].map((_, j) => Math.min(...rows.map((v) => v[j]))),
    high = rows[0].map((_, j) => Math.max(...rows.map((v) => v[j])));
  const binOf = (v: number, j: number) =>
    Math.min(bins - 1, Math.floor(((v - low[j]) / (high[j] - low[j])) * bins));
  const edge = (j: number, bin: number) =>
    low[j] + ((high[j] - low[j]) * bin) / bins;
  let labels = rows.map(() => -2);
  say(
    "initialize",
    "start",
    `점 ${n}개를 축마다 ${bins}칸으로 나누어 어디에 몰렸는지 봅니다.`,
    { labels },
    { facts: { 점: n, 축: d, "축별 칸": bins } },
  );
  /** Rectangle on the first two axes; an axis without interval is left open. */
  const rectangle = (
    range: Map<number, [number, number]>,
    label?: number,
  ): Cell => {
    const side = (j: number, end: 0 | 1) =>
      range.get(j)?.[end] ?? (end ? high[j] : low[j]);
    const a = project(low.map((_, j) => side(j, 0))),
      b = project(low.map((_, j) => side(j, 1)));
    return {
      x: a.x,
      y: d > 1 ? a.y : a.y - 0.02,
      w: b.x - a.x,
      h: d > 1 ? b.y - a.y : 0.04,
      weight: 0.35,
      ...(label !== undefined ? { label } : {}),
    };
  };
  const histogram = (ids: number[], j: number) => {
    const counts = Array(bins).fill(0) as number[];
    for (const i of ids) counts[binOf(rows[i][j], j)]++;
    return counts;
  };
  const all = rows.map((_, i) => i),
    intervals: Interval[] = [];
  const flat: number[] = [];
  for (let j = 0; j < d; j++) {
    if (!(high[j] > low[j])) continue;
    const counts = histogram(all, j),
      marked = markBins(counts);
    const mine: Interval[] = [];
    for (let from = 0; from < bins; from++) {
      if (!marked[from]) continue;
      let to = from;
      while (marked[to + 1]) to++;
      mine.push({
        dim: j,
        from,
        to,
        width: (to - from + 1) / bins,
        ids: all.filter((i) => {
          const b = binOf(rows[i][j], j);
          return b >= from && b <= to;
        }),
      });
      from = to;
    }
    if (!mine.length) flat.push(j);
    intervals.push(...mine);
    say(
      "test",
      "intervals",
      mine.length
        ? `${axes([j])}에는 점이 고르지 않게 몰린 구간이 ${mine.length}개 있습니다.`
        : `${axes([j])}에는 점이 고르게 퍼져 있어 단서로 쓰지 않습니다.`,
      {},
      {
        bars: {
          title: `${axes([j])}의 칸별 점 수 (색: 몰린 구간)`,
          values: counts,
          labels: counts.map((_, b) =>
            mine.findIndex((v) => b >= v.from && b <= v.to),
          ),
        },
        cells:
          j < 2
            ? mine.map((v) =>
                rectangle(new Map([[j, [edge(j, v.from), edge(j, v.to + 1)]]])),
              )
            : [],
      },
    );
  }
  const rangeOf = (s: Signature) =>
    new Map<number, [number, number]>(
      s.parts.map((i) => {
        const v = intervals[i];
        return [v.dim, [edge(v.dim, v.from), edge(v.dim, v.to + 1)]];
      }),
    );
  const dimsOf = (s: Signature) => s.parts.map((i) => intervals[i].dim);
  const levels = signatures(intervals, level);
  levels.forEach((found, i) => {
    say(
      "dimension",
      "signatures",
      i
        ? `구간 ${i + 1}개를 겹쳐도 우연보다 점이 훨씬 많은 조합은 ${found.length}개입니다.`
        : `축마다 몰린 구간 ${found.length}개를 조합의 재료로 씁니다.`,
      {},
      {
        cells: found.slice(0, 40).map((s) => rectangle(rangeOf(s))),
        facts: { "겹친 구간": i + 1, 조합: found.length },
        table: {
          title: "우연보다 점이 많은 구간 조합",
          columns: ["축", "점", "우연히 기대한 점"],
          rows: found
            .slice(0, 20)
            .map((s) => [
              axes(dimsOf(s)),
              s.ids.length,
              n * s.parts.reduce((p, i) => p * intervals[i].width, 1),
            ]),
        },
      },
    );
  });
  const cores = coresOf(levels, intervals, level).sort(
    (a, b) => b.parts.length - a.parts.length || b.ids.length - a.ids.length,
  );
  if (!cores.length) {
    say(
      "finish",
      "done",
      "우연보다 뚜렷하게 몰린 곳이 없어 모든 점을 노이즈로 둡니다.",
      { labels: rows.map(() => -1) },
      { cells: [] },
      { clusters: 0 },
    );
    return;
  }
  const k = cores.length,
    owners = rows.map(() => [] as number[]);
  cores.forEach((s, c) => {
    for (const i of s.ids) owners[i].push(c);
    labels = labels.map((l, i) => ((owners[i][0] ?? -1) === c ? c : l));
    say(
      "core",
      "cores",
      `${axes(dimsOf(s))}의 조합은 더 좁힐 구간이 없어 ${c + 1}번째 군집 핵이 됩니다. 점은 ${s.ids.length}개입니다.`,
      { labels },
      {
        cells: cores.slice(0, c + 1).map((v, i) => rectangle(rangeOf(v), i)),
        facts: { "군집 핵": c + 1, "이 핵의 점": s.ids.length },
      },
    );
  });
  const relevant = [...new Set(cores.flatMap(dimsOf))].sort((a, b) => a - b),
    x = rows.map((v) => relevant.map((j) => v[j])),
    span = relevant.reduce((s, j) => s + (high[j] - low[j]) ** 2, 0),
    ridge = (1e-6 * span) / relevant.length;
  const models = (member: number[][]) =>
    cores.map((_, c) =>
      fit(
        x,
        member.map((v) => v[c]),
        ridge,
      ),
    );
  let member = owners.map((v) =>
    cores.map((_, c) => (v.includes(c) ? 1 / v.length : 0)),
  );
  let g = models(member);
  member = member.map((v, i) => {
    if (owners[i].length) return v;
    const far = g.map((m) => mahalanobis(m, x[i])),
      best = far.indexOf(Math.min(...far));
    return v.map((_, c) => +(c === best));
  });
  g = models(member);
  const hard = () => member.map((v) => v.indexOf(Math.max(...v)));
  const centers = () =>
    g.flatMap((m, c) => {
      const ids = labels.flatMap((l, i) => (l === c ? [i] : []));
      return ids.length
        ? [{ ...spread(points, ids), id: c, label: c, weight: m.weight }]
        : [];
    });
  labels = hard();
  say(
    "assign",
    "refine",
    "핵에 들지 못한 점은 퍼진 모양까지 고려해 가장 가까운 핵에 넣습니다.",
    { labels, centers: centers() },
    { cells: [], facts: { "군집 핵": k, "관련 축": axes(relevant) } },
  );
  let before = -Infinity;
  for (let it = 1; it <= o.iterations; it++) {
    let likelihood = 0;
    member = x.map((row) => {
      const logs = g.map(
          (m) =>
            Math.log(Math.max(1e-300, m.weight)) -
            (mahalanobis(m, row) +
              m.logDet +
              relevant.length * Math.log(2 * Math.PI)) /
              2,
        ),
        top = Math.max(...logs),
        sum = logs.reduce((s, v) => s + Math.exp(v - top), 0);
      likelihood += (top + Math.log(sum)) / n;
      return logs.map((v) => Math.exp(v - top) / sum);
    });
    g = models(member);
    labels = hard();
    say(
      "expectation",
      "refine",
      `소속 확률과 군집 모양을 번갈아 고칩니다. ${it}번째 평균 로그가능도는 ${likelihood.toFixed(3)}입니다.`,
      {
        labels,
        centers: centers(),
        metric: [...r.state.metric, likelihood],
        metricName: "평균 로그가능도",
      },
      { facts: { "군집 핵": k, "관련 축": axes(relevant), 반복: it } },
    );
    if (likelihood - before < 1e-6 * Math.max(1, Math.abs(likelihood))) break;
    before = likelihood;
  }
  labels = labels.map((c, i) =>
    chiSquareTail(mahalanobis(g[c], x[i]), relevant.length) < UNIFORM_LEVEL
      ? -1
      : c,
  );
  const used = [...new Set(labels.filter((l) => l >= 0))].sort((a, b) => a - b);
  labels = labels.map((l) => (l < 0 ? l : used.indexOf(l)));
  g = used.map((c) => g[c]);
  const outliers = labels.filter((l) => l < 0).length;
  say(
    "prune",
    "outliers",
    `군집의 퍼진 정도에 비해 너무 먼 점 ${outliers}개를 노이즈로 뺍니다.`,
    { labels, centers: centers() },
    { facts: { 군집: used.length, 노이즈: outliers } },
  );
  const result = used.map((c, label) => {
    const ids = labels.flatMap((l, i) => (l === label ? [i] : [])),
      core = dimsOf(cores[c]);
    const dims = low.flatMap((_, j) =>
      core.includes(j) ||
      (high[j] > low[j] && markBins(histogram(ids, j)).some(Boolean))
        ? [j]
        : [],
    );
    const range = new Map<number, [number, number]>(
      dims.map((j) => {
        const v = ids.map((i) => rows[i][j]);
        return [j, [Math.min(...v), Math.max(...v)]];
      }),
    );
    return { ids, dims, range };
  });
  say(
    "finish",
    "done",
    `군집 ${used.length}개와 군집마다 다른 관련 축을 찾았습니다. 노이즈는 ${outliers}개입니다.`,
    { labels },
    {
      cells: result.map((c, i) => rectangle(c.range, i)),
      table: {
        title: "군집별 관련 축과 값의 범위",
        columns: ["군집", "점", "축", "범위"],
        rows: result.map((c, i) => [
          i + 1,
          c.ids.length,
          axes(c.dims),
          c.dims
            .map((j) =>
              c.range
                .get(j)!
                .map((v) => v.toFixed(2))
                .join("~"),
            )
            .join(", "),
        ]),
      },
    },
    { clusters: used.length },
  );
};
