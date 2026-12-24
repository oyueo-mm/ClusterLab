/**
 * Border-Peeling: Averbuch-Elor, Bar & Cohen-Or (2020), Border-Peeling Clustering, TPAMI 42(7).
 * In every round the remaining points are scored by how many others count them among their k
 * nearest neighbours, each vote weakened by exp(−d²/σ²) with σ = distance to the voter's k-th
 * neighbour. The lowest tenth is the border: it is peeled off and every peeled point is linked
 * to its nearest point that stays, if that is within the point's own reach. The reach of the
 * remaining points follows from the link lengths peeled close to them. When peeling stops, core
 * points within reach of each other are joined and every link chain follows its core.
 * The authors' Python 2 code (github.com/nadavbar/BorderPeelingClustering) was read, not copied,
 * and is the oracle of the tests.
 * Difference: when cores are joined, the authors' code never looks at a core point's very nearest
 * neighbour (an off-by-one of the neighbour list); here it is included, as the paper describes.
 * Shown but not part of the method: the labels of the running state are what the method would
 * answer if peeling stopped at that moment.
 */
import type { MoreEngine } from "../spec";
import { disjoint, dist, NOISE, rowsOf, UNSEEN } from "../kit";
import {
  fixed,
  groupsOf,
  nearest,
  positive,
  range,
  steadyLabels,
  teller,
  whole,
} from "./common";

/** Votes for every row of `rows` from the rows that have it among their k nearest. */
export function borderValues(rows: number[][], k: number) {
  const value = rows.map(() => 0);
  nearest(rows, Math.min(k, rows.length - 1)).forEach(({ ids, radius }, i) => {
    for (const j of ids)
      value[j] +=
        radius > 0 ? Math.exp(-((dist(rows[i], rows[j]) / radius) ** 2)) : 1;
  });
  return value;
}
/** Mean plus standard deviation of all distances to the k nearest neighbours. */
export function firstReach(rows: number[][], k: number) {
  const d = nearest(rows, Math.min(k, rows.length - 1)).flatMap(({ ids }, i) =>
      ids.map((j) => dist(rows[i], rows[j])),
    ),
    mean = d.reduce((a, b) => a + b, 0) / d.length;
  return (
    mean + Math.sqrt(d.reduce((s, v) => s + (v - mean) ** 2, 0) / d.length)
  );
}
const ROUNDS = 100,
  LEAST_ROUNDS = 3,
  /** Peeling also ends when less than this share of the points is left. */
  LEFT = 0.01;

export const borderPeeling: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = whole(o.neighbors, 1, "이웃 수"),
    share = o.fraction,
    factor = positive(o.expansion, "연결 길이 배수"),
    jump = positive(o.threshold, "멈춤 기준"),
    least = whole(o.minSize, 1, "최소 군집 크기"),
    say = teller(r);
  if (!(share > 0 && share < 1))
    throw new Error("벗길 비율은 0과 1 사이여야 합니다.");
  const reach = firstReach(rows, k),
    limit = rows.map(() => reach),
    order = rows.map((a, i) =>
      range(n)
        .filter((j) => j !== i)
        .map((j) => ({ j, d: dist(a, rows[j]) }))
        .sort((x, y) => x.d - y.d || x.j - y.j),
    ),
    sets = disjoint(n),
    links: { a: number; b: number }[] = [],
    /** Peeled points that found nothing to hold on to; they wait for the final joining. */
    stranded: number[] = [],
    peeled: number[] = [];
  let left = range(n);

  /** Clusters if peeling stopped now: join what is within reach, drop small groups. */
  const answer = () => {
    const now = disjoint(n),
      core = [...left, ...stranded],
      inside = new Set(core);
    for (const l of links) now.union(l.a, l.b);
    for (const i of core)
      for (const { j, d } of order[i]) {
        if (d > limit[i]) break;
        if (inside.has(j)) now.union(i, j);
      }
    return groupsOf(range(n).map((i) => now.find(i)));
  };
  const shown = () => {
      const groups = answer().filter((g) => g.length >= least);
      return steadyLabels(groups, r.state.labels);
    },
    roles = () => {
      const inside = new Set(left);
      return range(n).map((i) => (inside.has(i) ? "core" : "border"));
    };
  say(
    "initialize",
    "reach",
    `점마다 이웃 ${Math.min(k, n - 1)}개까지의 거리를 재어 처음 연결 한도를 ${fixed(reach)}로 둡니다.`,
    { labels: shown(), roles: roles() },
    { facts: { "남은 점": n, "연결 한도": reach } },
  );
  const averages: number[] = [];
  let stopped = "";
  for (let round = 0; round < ROUNDS && left.length > 1; round++) {
    const value = borderValues(
        left.map((i) => rows[i]),
        k,
      ),
      sorted = [...value].sort((a, b) => a - b),
      cut = sorted[Math.floor(value.length * share)],
      border = left.filter((_, q) => value[q] <= cut),
      core = left.filter((_, q) => value[q] > cut);
    averages.push(
      value.filter((v) => v <= cut).reduce((a, b) => a + b, 0) / border.length,
    );
    const [c, b, a] = averages.slice(-3).reverse(),
      change = a === undefined ? 0 : c / b - b / a;
    const places = new Map(left.map((i, q) => [i, value[q]]));
    say(
      "density",
      "border",
      `${round + 1}번째 껍질입니다. 이웃에게 적게 지목받은 점 ${border.length}개가 가장자리입니다.`,
      { focus: border, metric: averages, metricName: "벗긴 점의 평균 밀도" },
      {
        bars: {
          title: "지목받은 정도, 작은 점부터",
          values: sorted,
          labels: [...places]
            .sort((x, y) => x[1] - y[1])
            .map(([i]) => r.state.labels[i]),
          threshold: cut,
        },
        facts: { 껍질: round + 1, "남은 점": left.length, 기준: cut },
      },
    );
    if (round >= LEAST_ROUNDS && averages.length > 2 && change > jump) {
      stopped = `이번 가장자리는 앞의 껍질보다 갑자기 촘촘합니다. 벗기지 않고 멈춥니다. 변화 ${fixed(change)}`;
      break;
    }
    const stays = new Set(core);
    let found = 0;
    for (const i of border) {
      const next = order[i].find(({ j, d }) => d > limit[i] || stays.has(j));
      if (next && next.d <= limit[i]) {
        sets.union(i, next.j);
        links.push({ a: i, b: next.j });
        limit[i] = next.d;
        found++;
      } else stranded.push(i);
      peeled.push(i);
    }
    left = core;
    if (peeled.length >= k)
      for (const i of left) {
        // The k peeled points closest to i tell how far apart points are around it.
        let sum = 0,
          count = 0;
        const gone = new Set(peeled);
        for (const { j } of order[i])
          if (gone.has(j)) {
            sum += limit[j];
            if (++count === k) break;
          }
        limit[i] = Math.min(reach, (factor * sum) / count);
      }
    say(
      "prune",
      "peel",
      found === border.length
        ? `가장자리를 벗기고 안쪽의 가장 가까운 점에 잇습니다. 남은 점 ${left.length}개`
        : `가장자리를 벗깁니다. ${found}개는 안쪽 점에 잇고, ${border.length - found}개는 닿는 점이 없어 따로 둡니다. 남은 점 ${left.length}개`,
      { labels: shown(), edges: [...links], focus: border, roles: roles() },
      {
        facts: { 껍질: round + 1, "남은 점": left.length, 연결: links.length },
      },
    );
    if (left.length < LEFT * n) break;
  }
  say(
    "core",
    "cores",
    stopped ||
      `더 벗길 점이 없어 멈춥니다. 남은 중심부는 점 ${left.length}개입니다.`,
    { focus: left, roles: roles() },
  );
  const groups = answer(),
    kept = groups.filter((g) => g.length >= least),
    colours = steadyLabels(kept, r.state.labels, true),
    labels = colours.map((l) => (l === UNSEEN ? NOISE : l));
  say(
    "merge",
    "join",
    "서로 닿는 중심부를 합치고, 벗긴 점은 이어 둔 연결을 따라 중심부의 군집에 들어갑니다.",
    { labels, focus: [] },
    { facts: { 군집: kept.length, "작은 묶음": groups.length - kept.length } },
  );
  say(
    "finish",
    "done",
    `군집 ${kept.length}개입니다. ${least}개보다 작은 묶음의 점 ${labels.filter((l) => l < 0).length}개는 노이즈입니다.`,
    { labels, focus: [] },
    {},
    {
      clusters: kept.length,
      noise: labels.filter((l) => l < 0).length,
      core: left.length,
    },
  );
};
