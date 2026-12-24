/**
 * SyncNet: Novikov & Benderskaya (2014), Oscillatory neural networks based on the
 * Kuramoto model for cluster analysis; the data-synchronization idea is from Miyano &
 * Tsutsui (2007). One phase oscillator per point, coupled within a radius.
 * Differences from PyClustering: see oscillators.ts; phases are integrated by RK4 jointly
 * instead of one Euler step of size 1, and an oscillator left alone is noise instead of
 * a cluster of one.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { compactLabels, narrator, rowsOf } from "../kit";
import {
  assertSize,
  drawnEdges,
  hands,
  nameGroups,
  pairs,
  phaseBars,
  quietEdges,
  synchronize,
} from "./oscillators";

export const syncnet: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    say = narrator(r),
    rng = random(o.seed);
  assertSize(n);
  if (!(o.epsilon >= 0)) throw new Error("연결 반경은 0 이상이어야 합니다.");
  if (!(o.fraction > 0 && o.fraction < 1))
    throw new Error("종료 동기화 정도는 0과 1 사이여야 합니다.");
  const start = rows.map(() => rng() * 2 * Math.PI),
    none = Array(n).fill(-2) as number[];
  say(
    "initialize",
    "phases",
    "점마다 진동자를 하나 두고 위상을 무작위로 정합니다. 바늘이 위상입니다.",
    {},
    { curves: hands(points, start, none), bars: phaseBars(start, none) },
  );
  const edges = pairs(rows).filter((e) => e.weight <= o.epsilon);
  for (const i of [0, 1, 2].filter((i) => i < n))
    say(
      "neighbors",
      "radius",
      `반경 ${o.epsilon} 안의 이웃 ${edges.filter((e) => e.a === i || e.b === i).length}개를 연결합니다.`,
      {
        focus: [i],
        radius: o.epsilon,
        edges: drawnEdges(edges.filter((e) => e.a <= i || e.b <= i)),
      },
    );
  say(
    "connect",
    "network",
    `나머지 점도 같은 방법으로 연결합니다. 연결은 모두 ${edges.length}개입니다.`,
    { focus: [], radius: 0, edges: drawnEdges(edges) },
    { facts: { "연결 수": edges.length, "연결 반경": o.epsilon } },
  );
  const { frames, end } = synchronize(edges, start, o.fraction, o.iterations);
  const last = frames.length - 1,
    labels = nameGroups(
      frames.map((f) => f.roots),
      (f) => (f === last ? 2 : 3),
    );
  frames.forEach((frame, f) => {
    const before = f ? labels[f - 1] : none,
      grown = labels[f].filter((l, i) => l !== before[i]).length;
    say(
      grown ? "assign" : "messages",
      grown ? "lock" : "pull",
      grown
        ? `위상이 맞은 이웃끼리 한 무리가 됩니다. 동기화 정도 ${frame.order.toFixed(3)}`
        : `연결된 진동자가 서로의 위상을 끌어당깁니다. 동기화 정도 ${frame.order.toFixed(3)}`,
      {
        labels: labels[f],
        ...quietEdges(edges.length, n),
        metric: [...r.state.metric, frame.order],
        metricName: "국소 동기화 정도",
      },
      {
        curves: hands(points, frame.theta, labels[f]),
        bars: phaseBars(frame.theta, labels[f]),
        facts: {
          "연결 수": edges.length,
          "적분 단계": frame.step,
          "동기화 정도": frame.order,
        },
      },
    );
  });
  const final = compactLabels(labels[last].map((l) => (l < 0 ? -1 : l))),
    groups = new Set(final.filter((l) => l >= 0)).size,
    alone = final.filter((l) => l < 0).length;
  const count = `${groups}개 무리가 동기화되었습니다.${alone ? ` ${alone}개 점은 짝이 없습니다.` : ""}`;
  say(
    "finish",
    "done",
    end === "limit"
      ? `적분 한도에서 멈췄습니다. ${count}`
      : end === "resting"
        ? `위상이 더 움직이지 않습니다. ${count}`
        : count,
    { labels: final },
    {
      curves: hands(points, frames[last].theta, final),
      bars: phaseBars(frames[last].theta, final),
    },
    { groups, order: frames[last].order },
  );
};
