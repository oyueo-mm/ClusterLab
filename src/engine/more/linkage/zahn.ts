/**
 * Zahn (1971), Graph-Theoretical Methods for Detecting and Describing Gestalt Clusters.
 * IEEE Transactions on Computers C-20(1), 68–86. An edge of the minimum spanning tree is
 * inconsistent when it is much longer than the edges near both of its ends; removing all
 * inconsistent edges leaves the clusters.
 *
 * The neighbourhood of an end is every tree edge within `level` steps, on that end's side.
 * "Much longer" combines Zahn's two measures: more than f times the mean, and more than
 * the mean plus c standard deviations, on each side. A side without edges cannot object.
 * All edges are judged on the intact tree. Not from the paper: components smaller than
 * `minSize` are reported as noise (1 switches this off).
 */
import type { MoreEngine } from "../spec";
import { narrator, NOISE, rowsOf } from "../kit";
import { steadyLabels, thinned } from "../hierarchy/common";
import {
  above,
  components,
  growTree,
  integer,
  spanningTree,
  type Link,
} from "./common";

export interface Side {
  edges: number[];
  mean: number;
  deviation: number;
}
/** Edges within `depth` steps of `start`, without crossing edge `skip`. */
export function sideOf(
  links: Link[],
  incident: number[][],
  skip: number,
  start: number,
  depth: number,
): Side {
  const edges: number[] = [];
  let front = [{ at: start, via: skip }];
  for (let step = 0; step < depth; step++) {
    const next: typeof front = [];
    for (const { at, via } of front)
      for (const e of incident[at]) {
        if (e === via) continue;
        edges.push(e);
        next.push({
          at: links[e].a === at ? links[e].b : links[e].a,
          via: e,
        });
      }
    front = next;
  }
  const mean =
    edges.reduce((s, e) => s + links[e].weight, 0) / Math.max(1, edges.length);
  return {
    edges,
    mean,
    deviation: Math.sqrt(
      edges.reduce((s, e) => s + (links[e].weight - mean) ** 2, 0) /
        Math.max(1, edges.length),
    ),
  };
}
export function inconsistent(
  weight: number,
  sides: Side[],
  factor: number,
  sigmas: number,
) {
  const heard = sides.filter((s) => s.edges.length);
  return (
    heard.length > 0 &&
    heard.every(
      (s) =>
        weight > factor * s.mean + 1e-12 &&
        weight > s.mean + sigmas * s.deviation + 1e-12,
    )
  );
}
export const zahn: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    depth = integer(o.level, 1, "살필 깊이는"),
    factor = above(o.scaleCoefficient, "평균의 배수는"),
    least = integer(o.minSize, 1, "최소 군집 크기는"),
    sigmas = o.alpha,
    say = narrator(r);
  if (!Number.isFinite(sigmas) || sigmas < 0)
    throw new Error("표준편차 배수는 0 이상이어야 합니다.");
  say("initialize", "start", "점마다 떨어진 상태에서 시작합니다.");
  const links = spanningTree(rows);
  growTree(say, links);
  say(
    "connect",
    "one",
    "나무 전체를 한 군집으로 두고 어울리지 않는 간선을 찾습니다.",
    { labels: rows.map(() => 0), focus: [] },
  );
  const incident = rows.map(() => [] as number[]);
  links.forEach((l, i) => {
    incident[l.a].push(i);
    incident[l.b].push(i);
  });
  const judged = links
      .map((l, i) => {
        const sides = [
          sideOf(links, incident, i, l.a, depth),
          sideOf(links, incident, i, l.b, depth),
        ];
        return {
          i,
          sides,
          cut: inconsistent(l.weight, sides, factor, sigmas),
          ratio:
            l.weight /
            Math.max(
              1e-12,
              ...sides.filter((s) => s.edges.length).map((s) => s.mean),
            ),
        };
      })
      .sort((x, y) => links[y.i].weight - links[x.i].weight || x.i - y.i),
    kept = new Set(links.map((_, i) => i)),
    shown = thinned(judged.length, 60),
    remaining = () => [...kept].map((i) => links[i]),
    ratios: number[] = [];
  let removed = 0;
  judged.forEach((j, position) => {
    const { a, b, weight } = links[j.i];
    ratios.push(j.ratio);
    if (j.cut) {
      kept.delete(j.i);
      removed++;
    } else if (position >= 24 && !shown(position)) return;
    const facts = {
      "간선 길이": weight,
      "한쪽 평균": j.sides[0].mean,
      "반대쪽 평균": j.sides[1].mean,
      "끊은 간선": removed,
    };
    say(
      "test",
      "look",
      `간선 하나를 양쪽 끝 주변과 비교합니다. 길이 ${weight.toFixed(3)}, 주변 평균의 ${j.ratio.toFixed(1)}배`,
      {
        focus: [
          a,
          b,
          ...j.sides.flatMap((s) =>
            s.edges.flatMap((e) => [links[e].a, links[e].b]),
          ),
        ],
      },
      { facts },
    );
    if (j.cut)
      say(
        "split",
        "cut",
        `양쪽 어디와 비교해도 지나치게 길어 끊습니다. 조각 ${removed + 1}개`,
        {
          edges: remaining(),
          labels: steadyLabels(components(n, remaining()), r.state.labels),
          focus: [a, b],
          metric: [...ratios],
          metricName: "주변 평균 대비 길이",
        },
        { facts },
      );
  });
  const groups = components(n, remaining()),
    big = groups.filter((g) => g.length >= least),
    labels = steadyLabels(big, r.state.labels, true).map((l) =>
      l < 0 ? NOISE : l,
    ),
    stray = labels.filter((l) => l < 0).length;
  say(
    "extract",
    "done",
    stray
      ? `남은 조각이 군집입니다. ${least}개보다 작은 조각의 점 ${stray}개는 잡음으로 둡니다.`
      : `남은 조각 ${big.length}개가 군집입니다.`,
    { labels, focus: [], edges: remaining() },
    {},
    { clusters: big.length, removed },
  );
};
