/**
 * CSPA, Cluster-based Similarity Partitioning Algorithm: A. Strehl, J. Ghosh (2002),
 * Cluster Ensembles – A Knowledge Reuse Framework for Combining Multiple Partitions.
 * JMLR 3, 583–617. S = HHᵀ/r is the share of base clusterings that put two rows
 * together; the graph with these weights is cut into K parts of nearly equal size.
 * Differences: the base clusterings are K-Means runs made here; METIS is replaced by the
 * small multilevel partitioner of partition.ts.
 */
import type { MoreEngine } from "../spec";
import { narrator, rowsOf, wholeK } from "../kit";
import {
  agreement,
  baseClusterings,
  format,
  matched,
  replay,
  showBases,
  slackOf,
  strongest,
} from "./common";
import { graphNet, partition } from "./partition";

/** Number of base clusterings in which two rows share a cluster. */
export function coassociation(bases: number[][]): Float64Array[] {
  const n = bases[0].length,
    s = Array.from({ length: n }, () => new Float64Array(n));
  for (const labels of bases)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) if (labels[i] === labels[j]) s[i][j]++;
  return s;
}
export const cspa: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    slack = slackOf(o),
    say = narrator(r),
    bases = baseClusterings(rows, o);
  showBases(say, bases);
  const runs = bases.length,
    s = coassociation(bases);
  const edges = strongest((i, j) => s[i][j] / runs, n);
  say(
    "connect",
    "similarity",
    "두 점이 함께 묶인 비율을 유사도로 삼아 모든 점을 잇습니다. 화면에는 강한 연결만 그립니다.",
    { labels: rows.map(() => -2), edges },
    n <= 64
      ? {
          matrix: {
            title: "함께 묶인 비율",
            values: s.map((row) => [...row].map((v) => v / runs)),
          },
        }
      : {},
  );
  const solved = partition(graphNet(s), k, slack, o.seed);
  const raw = replay(
    solved,
    n,
    {
      unit: "점",
      cut: (v) => `끊긴 유사도 ${format(v / runs)}`,
      value: (v) => v / runs,
    },
    (kind, phase, text, labels, focus, cut) =>
      say(
        kind,
        phase,
        text,
        {
          labels,
          focus,
          ...(cut === undefined
            ? {}
            : {
                metric: [...r.state.metric, cut / runs],
                metricName: "끊긴 유사도 합",
              }),
        },
        cut === undefined
          ? {}
          : {
              facts: {
                "모은 분할": runs,
                "끊긴 유사도 합": cut / runs,
                "조각 최대 크기": solved.capacity,
              },
            },
      ),
  );
  const labels = matched(raw, r.state.labels),
    fit = agreement(bases, labels);
  say(
    "finish",
    "done",
    `모은 분할과 평균 ${(100 * fit.mean).toFixed(0)}% 닮은 군집 ${new Set(labels).size}개로 마칩니다.`,
    {
      labels,
      focus: [],
      edges: edges.filter((e) => labels[e.a] === labels[e.b]),
    },
    {
      bars: { title: "분할마다 결과와 닮은 정도 NMI", values: fit.values },
      facts: {
        "모은 분할": runs,
        "끊긴 유사도 합": solved.cut / runs,
        "조각 최대 크기": solved.capacity,
        "평균 NMI": fit.mean,
      },
    },
    { cut: solved.cut, agreement: fit.mean },
  );
};
