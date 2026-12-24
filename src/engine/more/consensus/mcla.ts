/**
 * MCLA, Meta-CLustering Algorithm: A. Strehl, J. Ghosh (2002), Cluster Ensembles.
 * JMLR 3, 583–617. The base clusters themselves are grouped: a meta-graph joins two base
 * clusters by the Jaccard overlap of their rows and is cut into K meta-clusters; each
 * row then goes to the meta-cluster that contains it most often on average.
 * Differences: the base clusterings are K-Means runs made here; METIS is replaced by the
 * small multilevel partitioner of partition.ts with at most five percent imbalance in the
 * number of base clusters. Ties between meta-clusters are broken by the seed, as in the
 * paper. A meta-cluster may win no row, so fewer than K clusters can remain.
 */
import type { Point } from "../../types";
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { compactLabels, narrator, NOISE, rowsOf, UNSEEN, wholeK } from "../kit";
import { batches, range } from "../centroid/common";
import {
  agreement,
  baseClusterings,
  centroid,
  format,
  hyperedges,
  replay,
  showBases,
} from "./common";
import { graphNet, partition } from "./partition";

/** Shared rows divided by all rows of both clusters. */
export function jaccard(a: number[], b: number[]) {
  const inA = new Set(a),
    shared = b.reduce((s, i) => s + +inA.has(i), 0);
  return shared / (a.length + b.length - shared);
}
/** Share of each meta-cluster's base clusters that contain a row. */
export function associations(
  clusters: number[][],
  meta: number[],
  k: number,
  n: number,
) {
  const size = Array(k).fill(0) as number[],
    a = Array.from({ length: n }, () => Array(k).fill(0) as number[]);
  meta.forEach((m) => size[m]++);
  clusters.forEach((ids, c) =>
    ids.forEach((i) => (a[i][meta[c]] += 1 / size[meta[c]])),
  );
  return a;
}
/** Moves markers that would hide each other onto a small spiral; for drawing only. */
export function fanned(places: Point[], points: Point[]): Point[] {
  const span = (key: "x" | "y") => {
      const v = points.map((p) => p[key]);
      return Math.max(...v) - Math.min(...v);
    },
    unit = Math.max(span("x"), span("y")) * 0.014,
    first: { at: Point; used: number }[] = [];
  return places.map((p) => {
    const near = first.find(
      ({ at }) => Math.hypot(at.x - p.x, at.y - p.y) < 1.5 * unit,
    );
    if (!near) {
      first.push({ at: p, used: 0 });
      return p;
    }
    const j = ++near.used,
      angle = j * 2.399963;
    return {
      x: near.at.x + unit * Math.sqrt(j) * Math.cos(angle),
      y: near.at.y + unit * Math.sqrt(j) * Math.sin(angle),
    };
  });
}
export const mcla: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    wanted = wholeK(o, n),
    say = narrator(r),
    bases = baseClusterings(rows, o),
    clusters = hyperedges(bases),
    count = clusters.length,
    k = Math.min(wanted, count);
  showBases(say, bases, true);
  const overlap = clusters.map((a, i) =>
    Float64Array.from(clusters, (b, j) =>
      i === j ? 0 : jaccard(a.ids, b.ids),
    ),
  );
  const places = fanned(
    clusters.map((c) => centroid(points, c.ids)),
    points,
  );
  const centers = (labels: number[]) =>
    places.map((p, id) => ({
      ...p,
      id,
      // A negative label is drawn in the neutral colour.
      label: Math.max(NOISE, labels[id]),
    }));
  const links = range(count)
    .flatMap((b) => range(b).map((a) => ({ a, b, weight: overlap[a][b] })))
    .filter((e) => e.weight >= 0.3);
  const base = { "모은 분할": bases.length, "모은 군집": count };
  say(
    "prototype",
    "meta",
    `여러 분할의 군집 ${count}개를 한자리에 놓습니다. 작은 점 하나가 군집 하나의 평균 위치이고, 겹치면 조금 벌려 그립니다.`,
    {
      labels: rows.map(() => UNSEEN),
      centers: centers(clusters.map(() => UNSEEN)),
    },
    { facts: base },
  );
  say(
    "connect",
    "overlap",
    "점을 많이 나눠 가진 군집끼리 강하게 잇습니다. 화면에는 30% 이상 겹친 쌍만 그립니다.",
    { edges: links },
    count <= 64
      ? {
          matrix: {
            title: "군집끼리 겹친 비율",
            values: overlap.map((row, i) =>
              [...row].map((v, j) => (i === j ? 1 : v)),
            ),
          },
        }
      : {},
  );
  const solved = partition(graphNet(overlap), k, 0.05, o.seed);
  let meta = replay(
    solved,
    count,
    {
      unit: "군집",
      cut: (v) => `끊긴 겹침 ${format(v)}`,
    },
    (kind, phase, text, labels, focus, cut) => {
      void focus;
      say(
        kind,
        phase,
        text,
        {
          centers: centers(labels),
          ...(cut === undefined
            ? {}
            : {
                metric: [...r.state.metric, cut],
                metricName: "끊긴 겹침의 합",
              }),
        },
        cut === undefined ? {} : { facts: { ...base, "끊긴 겹침": cut } },
      );
    },
  );
  const share = associations(
      clusters.map((c) => c.ids),
      meta,
      k,
      n,
    ),
    rng = random(o.seed),
    winner = share.map((row) => {
      const top = Math.max(...row),
        tied = range(k).filter((m) => row[m] > top - 1e-9);
      return tied.length > 1 ? tied[Math.floor(rng() * tied.length)] : tied[0];
    }),
    sure = share.map((row, i) => row[winner[i]]);
  // Meta-clusters that win nobody disappear; the others are numbered by first row.
  const names = compactLabels(winner),
    rename = new Map(winner.map((m, i) => [m, names[i]]));
  const lost = k - rename.size;
  meta = meta.map((m) => rename.get(m) ?? UNSEEN);
  const inside = (labels: number[]) =>
    links.filter((e) => labels[e.a] === labels[e.b]);
  say(
    "aggregate",
    "collapse",
    `같은 묶음의 군집을 평균 내어 점마다 소속 비율을 구합니다. 묶음 ${k}개`,
    { centers: centers(meta), edges: inside(meta) },
    {
      facts: {
        ...base,
        "끊긴 겹침": solved.cut,
        "비율이 1인 점": sure.filter((v) => v > 1 - 1e-9).length,
      },
    },
  );
  let labels = rows.map(() => UNSEEN);
  const order = range(n).sort((a, b) => sure[b] - sure[a] || a - b);
  for (const ids of batches(order, 24)) {
    labels = [...labels];
    for (const i of ids) labels[i] = names[i];
    say(
      "assign",
      "compete",
      `소속 비율이 가장 큰 묶음에 점을 넣습니다. 비율 ${sure[ids[0]].toFixed(2)}`,
      { labels, focus: ids },
    );
  }
  const fit = agreement(bases, labels);
  say(
    "finish",
    "done",
    `${lost ? `묶음 ${lost}개는 점을 얻지 못했습니다. ` : ""}모은 분할과 평균 ${(100 * fit.mean).toFixed(0)}% 닮은 군집 ${rename.size}개로 마칩니다.`,
    { focus: [] },
    {
      bars: {
        title: "점마다 이긴 묶음의 소속 비율, 큰 값부터",
        values: order.map((i) => sure[i]),
        labels: order.map((i) => labels[i]),
      },
      facts: {
        ...base,
        "끊긴 겹침": solved.cut,
        "평균 NMI": fit.mean,
      },
    },
    { cut: solved.cut, agreement: fit.mean },
  );
};
