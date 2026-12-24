/**
 * HGPA, HyperGraph Partitioning Algorithm: A. Strehl, J. Ghosh (2002), Cluster
 * Ensembles. JMLR 3, 583–617. Every base cluster is one hyperedge of weight 1 over its
 * rows; the rows are cut into K parts of nearly equal size so that as few hyperedges as
 * possible are cut. A hyperedge counts as cut once, however unevenly it is split.
 * Differences: the base clusterings are K-Means runs made here; hMETIS is replaced by the
 * small multilevel partitioner of partition.ts, which moves rows by the number of
 * hyperedges freed and breaks ties towards parts that already hold most of a hyperedge.
 */
import type { MoreEngine } from "../spec";
import { narrator, rowsOf, wholeK } from "../kit";
import {
  agreement,
  baseClusterings,
  hyperedges,
  matched,
  replay,
  showBases,
  slackOf,
} from "./common";
import { hyperNet, partition } from "./partition";

export const hgpa: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    slack = slackOf(o),
    say = narrator(r),
    bases = baseClusterings(rows, o),
    nets = hyperedges(bases);
  showBases(say, bases);
  const stride = Math.max(1, Math.floor(nets.length / 5));
  nets
    .filter((_, i) => i % stride === 0)
    .slice(0, 5)
    .forEach((net, i) =>
      say(
        "connect",
        "hyperedge",
        `${net.run + 1}번째 분할의 군집 하나를 끈 하나로 묶습니다. 점 ${net.ids.length}개`,
        {
          labels: i ? r.state.labels : rows.map(() => -2),
          focus: net.ids,
        },
        { facts: { "모은 분할": bases.length, "끈의 수": nets.length } },
      ),
    );
  const solved = partition(
    hyperNet(
      nets.map((e) => e.ids),
      rows.map(() => 1),
    ),
    k,
    slack,
    o.seed,
  );
  /** Largest share of each hyperedge inside one part; 1 means it is not cut. */
  const whole = (labels: number[]) =>
    nets.map(({ ids }) => {
      const size = new Map<number, number>();
      for (const i of ids) size.set(labels[i], (size.get(labels[i]) ?? 0) + 1);
      return Math.max(...size.values()) / ids.length;
    });
  const view = (labels: number[]) => ({
    bars: {
      title: "끈마다 한 조각에 남은 비율, 1이면 안 잘림",
      values: whole(labels),
      threshold: 1,
    },
  });
  const raw = replay(
    solved,
    n,
    { unit: "점", cut: (v) => `잘린 끈 ${v}개` },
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
                metric: [...r.state.metric, cut],
                metricName: "잘린 끈의 수",
              }),
        },
        cut === undefined
          ? {}
          : {
              ...view(labels),
              facts: {
                "모은 분할": bases.length,
                "끈의 수": nets.length,
                "잘린 끈": cut,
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
    `끈 ${nets.length}개 가운데 ${solved.cut}개만 자르고 군집 ${new Set(labels).size}개로 마칩니다.`,
    { labels, focus: [] },
    {
      ...view(labels),
      facts: {
        "모은 분할": bases.length,
        "끈의 수": nets.length,
        "잘린 끈": solved.cut,
        "조각 최대 크기": solved.capacity,
        "평균 NMI": fit.mean,
      },
    },
    { cut: solved.cut, agreement: fit.mean },
  );
};
