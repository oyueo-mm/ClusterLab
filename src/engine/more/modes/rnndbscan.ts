/**
 * RNN-DBSCAN: Bryant & Cios (2018), A density-based clustering algorithm using reverse
 * nearest neighbor density estimates.
 * A point is a core point when at least k points name it among their k nearest. A cluster
 * grows over the k nearest neighbours of a core point and the core points that name it.
 * Left-over points then join the cluster of their nearest core neighbour, if that neighbour
 * is no farther than the longest core-to-core link inside its cluster.
 * The rules were checked against two public implementations (scikit-learn-contrib/sklearn-ann
 * in Python and tvannoy/matlab-rnn-dbscan), read and not copied. The cluster's longest link
 * counts core pairs only, as in the MATLAB version; sklearn-ann also counts border points.
 * Neighbours come from a full scan.
 */
import type { MoreEngine } from "../spec";
import { dist, NOISE, rowsOf, UNSEEN } from "../kit";
import { nearest } from "../density/common";
import { fixed, pacer, teller, whole } from "./common";

export const rnndbscan: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = Math.min(whole(o.neighbors, 1, "이웃 수"), n - 1),
    say = teller(r);
  const labels = rows.map(() => UNSEEN),
    roles = rows.map(() => "unvisited");
  say(
    "initialize",
    "seed",
    `점마다 가까운 이웃을 ${k}개씩 지목하게 합니다.`,
    { labels: [...labels] },
    { facts: { "이웃 수": k } },
  );
  const near = nearest(rows, k).map((v) => v.ids),
    named: number[][] = rows.map(() => []);
  const order = rows.map((_, i) => i),
    listed = pacer(n, 30);
  const chart = () => {
    const sorted = [...order].sort(
      (a, b) => named[b].length - named[a].length || a - b,
    );
    return {
      title: "지목받은 횟수",
      values: sorted.map((i) => named[i].length),
      labels: sorted.map((i) => labels[i]),
      threshold: k,
    };
  };
  near.forEach((ids, i) => {
    for (const j of ids) named[j].push(i);
    if (listed(i))
      say(
        "neighbors",
        "name",
        `점 ${i + 1}이 가까운 점 ${ids.length}개를 지목합니다.`,
        { focus: [i, ...ids], edges: ids.map((b) => ({ a: i, b })) },
        { bars: chart() },
      );
  });
  const core = named.map((v) => v.length >= k);
  core.forEach((v, i) => (roles[i] = v ? "core" : "border"));
  say(
    "core",
    "count",
    `${k}번 이상 지목받은 점 ${core.filter(Boolean).length}개가 핵심점입니다.`,
    {
      roles: [...roles],
      focus: order.filter((i) => core[i]),
      edges: [],
    },
    { bars: chart() },
  );

  const around = (i: number) => [
    ...new Set([...near[i], ...named[i].filter((j) => core[j])]),
  ];
  const links: { a: number; b: number }[] = [],
    reach: number[] = [],
    grown = pacer(n, 120);
  let steps = 0;
  for (const start of order) {
    if (!core[start] || labels[start] >= 0) continue;
    const cluster = reach.length;
    reach.push(0);
    labels[start] = cluster;
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      if (!core[i]) continue;
      const fresh: number[] = [];
      for (const j of around(i)) {
        // A core point always arrives here before any of its own neighbours is closed off.
        if (core[j])
          reach[cluster] = Math.max(reach[cluster], dist(rows[i], rows[j]));
        // The first step of a cluster may take a border point from an earlier one.
        if (labels[j] < 0 || (!q && labels[j] !== cluster)) {
          labels[j] = cluster;
          links.push({ a: i, b: j });
          fresh.push(j);
          queue.push(j);
        }
      }
      if (grown(steps++) || !q)
        say(
          "expand",
          "grow",
          !q
            ? `핵심점 ${i + 1}에서 군집 ${cluster + 1}을 시작합니다.`
            : fresh.length
              ? `점 ${i + 1}과 이웃 관계인 점 ${fresh.length}개를 군집 ${cluster + 1}에 넣습니다.`
              : `점 ${i + 1}의 이웃은 이미 모두 군집에 있습니다.`,
          {
            labels: [...labels],
            edges: links.filter((e) => labels[e.a] === labels[e.b]),
            focus: [i, ...fresh],
          },
          {
            bars: chart(),
            facts: { "이웃 수": k, "가장 긴 핵심점 연결": reach[cluster] },
          },
        );
    }
  }

  const left = order.filter((i) => labels[i] < 0),
    settled = [...labels],
    paced = pacer(left.length, 40);
  left.forEach((i, q) => {
    const to = near[i].find(
        (j) => core[j] && dist(rows[i], rows[j]) <= reach[settled[j]],
      ),
      closest = near[i].find((j) => core[j]);
    labels[i] = to === undefined ? NOISE : settled[to];
    roles[i] = to === undefined ? "noise" : "border";
    if (paced(q))
      say(
        "assign",
        "extend",
        to !== undefined
          ? `남은 점 ${i + 1}은 핵심점 ${to + 1}까지의 거리가 ${fixed(dist(rows[i], rows[to]))}로 짧아 그 군집에 듭니다.`
          : closest === undefined
            ? `남은 점 ${i + 1}은 이웃에 핵심점이 없어 노이즈입니다.`
            : `남은 점 ${i + 1}은 핵심점까지의 거리가 군집 안의 연결보다 길어 노이즈입니다.`,
        {
          labels: [...labels],
          roles: [...roles],
          focus: to === undefined ? [i] : [i, to],
        },
        { bars: chart() },
      );
  });
  say(
    "finish",
    "done",
    `이웃 수 ${k} 하나로 군집 ${reach.length}개를 찾았습니다.`,
    { focus: [] },
    { bars: chart() },
    { clusters: reach.length, noise: labels.filter((l) => l < 0).length },
  );
};
