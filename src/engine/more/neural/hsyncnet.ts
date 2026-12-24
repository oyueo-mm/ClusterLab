/**
 * HSyncNet: PyClustering's hierarchical Sync, after Shao, He, Böhm, Yang & Plant (2013),
 * Synchronization-inspired partitioning and hierarchical clustering. SyncNet is run to
 * rest again and again while the coupling radius grows, until at most K groups remain.
 * The radius is the mean distance to the m nearest neighbours; m grows by a fixed share
 * of n, and by the same share of the radius once m reaches n. Phases carry over.
 * Reduced: the paper picks the level by description length; here, as in PyClustering,
 * the user gives K. Phase locking follows oscillators.ts.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { compactLabels, narrator, rowsOf, wholeK } from "../kit";
import {
  assertSize,
  drawnEdges,
  hands,
  nameGroups,
  pairs,
  phaseBars,
  quietEdges,
  synchronize,
  type Frame,
} from "./oscillators";

const ORDER = 0.998;
/** Mean distance from a point to its m nearest others, over all points. */
export function neighborRadius(sorted: Float64Array[], m: number) {
  let s = 0;
  for (const row of sorted) for (let j = 0; j < m; j++) s += row[j];
  return s / (m * sorted.length);
}
export const hsyncnet: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    say = narrator(r),
    rng = random(o.seed);
  assertSize(n);
  if (!(o.fraction > 0)) throw new Error("반경 증가율은 0보다 커야 합니다.");
  const all = pairs(rows),
    sorted = rows.map(() => new Float64Array(n - 1)),
    filled = rows.map(() => 0);
  // Pairs come shortest first, so each row is filled in ascending order.
  for (const { a, b, weight } of all) {
    sorted[a][filled[a]++] = weight;
    sorted[b][filled[b]++] = weight;
  }
  const grow = Math.max(1, Math.floor(n * o.fraction)),
    start = rows.map(() => rng() * 2 * Math.PI),
    none = Array(n).fill(-2) as number[];
  // Simulate every level first; names of groups are settled over the whole history.
  const levels: {
    radius: number;
    edges: number;
    frames: Frame[];
    groups: number;
  }[] = [];
  let m = Math.min(Math.max(1, Math.trunc(o.neighbors)), n - 1),
    radius = neighborRadius(sorted, m),
    theta = start;
  for (;;) {
    let edges = 0;
    while (edges < all.length && all[edges].weight <= radius) edges++;
    const { frames } = synchronize(
      all.slice(0, edges),
      theta,
      ORDER,
      o.iterations,
      1.6,
    );
    theta = frames.at(-1)!.theta;
    const groups = new Set(frames.at(-1)!.roots).size;
    levels.push({ radius, edges, frames, groups });
    if (groups <= k || edges === all.length) break;
    m += grow;
    // A zero radius (many duplicates) could never grow by a share of itself.
    radius =
      m < n
        ? neighborRadius(sorted, m)
        : Math.max(radius * (1 + o.fraction), all[edges].weight);
  }
  const history = levels.flatMap((l) => l.frames),
    names = nameGroups(
      history.map((f) => f.roots),
      (f) => (f === history.length - 1 ? 1 : 3),
    );
  say(
    "initialize",
    "phases",
    "점마다 진동자를 하나 두고 위상을 무작위로 정합니다. 바늘이 위상입니다.",
    {},
    { curves: hands(points, start, none), bars: phaseBars(start, none) },
  );
  const summary: number[][] = [];
  let f = 0;
  levels.forEach((level, index) => {
    say(
      "neighbors",
      "radius",
      index
        ? `무리가 ${levels[index - 1].groups}개라 연결 반경을 ${level.radius.toFixed(3)}로 넓힙니다.`
        : `가까운 점끼리만 연결합니다. 반경 ${level.radius.toFixed(3)}`,
      {
        focus: [0],
        radius: level.radius,
        edges: drawnEdges(all.slice(0, level.edges)),
      },
      { facts: { "연결 반경": level.radius, "연결 수": level.edges } },
    );
    level.frames.forEach((frame, at) => {
      const labels = names[f++],
        ending = at === level.frames.length - 1;
      if (ending)
        summary.push([index + 1, level.radius, level.edges, level.groups]);
      say(
        ending ? "merge" : "messages",
        ending ? "level" : "pull",
        ending
          ? `이 반경에서 동기화를 마쳤습니다. 무리는 ${level.groups}개입니다.`
          : `연결된 진동자가 서로의 위상을 끌어당깁니다. 동기화 정도 ${frame.order.toFixed(3)}`,
        {
          labels,
          focus: [],
          radius: 0,
          ...quietEdges(level.edges, n),
          ...(ending
            ? {
                metric: [...r.state.metric, level.groups],
                metricName: "무리 수",
              }
            : {}),
        },
        {
          curves: hands(points, frame.theta, labels),
          bars: phaseBars(frame.theta, labels),
          ...(ending
            ? {
                table: {
                  title: "반경과 무리 수",
                  columns: ["단계", "반경", "연결", "무리"],
                  rows: summary,
                },
              }
            : {}),
        },
      );
    });
  });
  const groups = levels.at(-1)!.groups;
  say(
    "finish",
    "done",
    groups === k
      ? `무리가 ${k}개가 되어 멈춥니다.`
      : groups < k
        ? `무리가 한꺼번에 합쳐져 ${groups}개에서 멈춥니다.`
        : `모든 점을 연결했지만 적분 한도에 닿아 ${groups}개가 남았습니다.`,
    { labels: compactLabels(names.at(-1)!) },
    {},
    { groups, radius: levels.at(-1)!.radius },
  );
};
