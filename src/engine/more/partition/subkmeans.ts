/**
 * SubKmeans: Mautz, Ye, Plant & Böhm (2017), Towards an Optimal Subspace for K-Means,
 * KDD, 365–373. The space is rotated and split into m axes that carry the clusters
 * and a noise space where all rows share one center. K-Means runs on the first part;
 * the eigenvectors of Σₖ Sₖ − S_D then give the next rotation, and the number of
 * negative eigenvalues gives m. Compared with the ClustPy implementation (without its
 * MDL extensions). Starts from a random rotation with m = ⌊d/2⌋ and k-means++
 * centers; an empty cluster keeps its center. The least cost of several starts is
 * replayed.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { symmetricEigen } from "../../linalg";
import { meanOf, narrator, normals, plusPlus, rowsOf, wholeK } from "../kit";
import { count, means, range } from "../centroid/common";
import {
  closeGaps,
  firstPass,
  homes,
  project,
  randomBasis,
  scatter,
  seedOf,
  within,
} from "./common";

interface Round {
  labels: number[];
  centers: number[][];
  /** Rotation after this round, clustered axes first. */
  axes: number[][];
  m: number;
  values: number[];
  cost: number;
}
export function subspaceRun(
  rows: number[][],
  startAxes: number[][],
  startM: number,
  startCenters: number[][],
  limit: number,
) {
  const n = rows.length,
    ids = range(n),
    total = scatter(rows, ids, meanOf(rows, ids)),
    size = Math.max(
      1e-300,
      total.reduce((s, row, j) => s + row[j], 0),
    );
  let axes = startAxes,
    m = startM,
    centers = startCenters,
    settled = false;
  const rounds: Round[] = [];
  while (rounds.length < limit && !settled) {
    const used = axes.slice(0, m),
      labels = homes(project(rows, used), project(centers, used)),
      before = rounds.at(-1)?.labels;
    settled = before !== undefined && count(labels, before) === 0;
    centers = means(rows, labels, centers);
    const own = within(rows, labels, centers),
      { values, vectors } = symmetricEigen(
        own.map((row, a) => row.map((v, b) => v - total[a][b])),
      );
    // Σₖ Sₖ − S_D is minus the between scatter: at most K−1 values are below zero.
    m = Math.max(1, values.filter((v) => v < -1e-9 * size).length);
    axes = values.map((_, j) => vectors.map((row) => row[j]));
    const cost = size + values.slice(0, m).reduce((s, v) => s + v, 0);
    rounds.push({ labels, centers, axes, m, values, cost });
  }
  return { rounds, settled };
}
export const subKMeans: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    d = rows[0].length,
    k = wholeK(o, rows.length),
    say = narrator(r);
  let best:
    | {
        run: number;
        axes: number[][];
        m: number;
        seeds: number[];
        result: ReturnType<typeof subspaceRun>;
      }
    | undefined;
  const costs: number[] = [];
  for (let run = 0; run < o.runs; run++) {
    const seed = seedOf(o.seed, run),
      axes = randomBasis(d, normals(random(seed))),
      m = Math.max(1, Math.floor(d / 2)),
      seeds = plusPlus(project(rows, axes.slice(0, m)), k, seed),
      result = subspaceRun(
        rows,
        axes,
        m,
        seeds.map((i) => rows[i]),
        o.iterations,
      ),
      cost = result.rounds.at(-1)!.cost;
    costs.push(cost);
    if (!best || cost < best.result.rounds.at(-1)!.cost - 1e-12)
      best = { run, axes, m, seeds, result };
  }
  const { rounds, settled } = best!.result;
  /** Centers live in the learned space only. The second axis is a noise axis when m = 1. */
  const view = (axes: number[][], centers: number[][]) => ({
    embedding: project(rows, axes.slice(0, 2)),
    embeddingCenters: project(centers, axes.slice(0, 2)),
  });
  const first = best!.seeds.map((i) => rows[i]);
  say(
    "initialize",
    "seed",
    o.runs > 1
      ? `시작점 ${o.runs}벌 가운데 비용이 가장 작은 ${best!.run + 1}번째입니다. 축을 무작위로 돌려놓고 시작합니다.`
      : "축을 무작위로 돌려놓고 중심을 고릅니다.",
    { focus: best!.seeds },
    {
      ...view(best!.axes, first),
      embeddingTitle: "군집 공간의 처음 두 축",
      facts: { "군집 축": best!.m, "잡음 축": d - best!.m },
    },
  );
  let axes = best!.axes;
  rounds.forEach((p, t) => {
    if (!t)
      firstPass(p.labels, (labels, batch) =>
        say(
          "assign",
          "assign",
          "군집 축에서만 거리를 재어 가까운 중심에 넣습니다.",
          {
            labels,
            focus: batch,
          },
        ),
      );
    else {
      const moved = count(p.labels, rounds[t - 1].labels);
      say(
        "assign",
        "assign",
        moved
          ? `새 축에서 거리를 다시 재니 점 ${moved}개가 옮겨 갑니다.`
          : "새 축에서도 옮겨 가는 점이 없습니다.",
        {
          labels: p.labels,
          focus: p.labels.flatMap((l, i) =>
            l !== rounds[t - 1].labels[i] ? [i] : [],
          ),
        },
      );
    }
    say(
      "move",
      "mean",
      "중심을 군집의 평균으로 옮깁니다.",
      { focus: [] },
      view(axes, p.centers),
    );
    axes = p.axes;
    say(
      "eigen",
      "rotate",
      `군집이 가장 잘 갈리는 쪽으로 축을 돌립니다. 군집 축은 ${p.m}개, 나머지 ${d - p.m}개는 잡음 축입니다.`,
      { metric: [...r.state.metric, p.cost], metricName: "비용" },
      {
        ...view(axes, p.centers),
        bars: {
          title: "축마다의 고윳값, 0보다 작으면 군집 축",
          values: p.values,
        },
        facts: {
          반복: t + 1,
          "군집 축": p.m,
          "잡음 축": d - p.m,
          비용: p.cost,
        },
      },
    );
  });
  const last = rounds.at(-1)!,
    { kept, labels } = closeGaps(last.labels),
    centers = kept.map((c) => last.centers[c]);
  say(
    "finish",
    "done",
    settled
      ? `소속이 더 바뀌지 않습니다. ${d}개 축 가운데 ${last.m}개만으로 군집이 갈립니다.`
      : "반복 한도에 이르러 끝냅니다.",
    { labels, focus: [] },
    view(axes, centers),
    { cost: last.cost, dimensions: last.m },
  );
};
