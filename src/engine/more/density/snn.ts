/**
 * SNN density-based clustering: Ertöz, Steinbach & Kumar (2003), Finding Clusters
 * of Different Sizes, Shapes, and Densities in Noisy, High Dimensional Data.
 * Links use the plain count of shared neighbours, not the rank-weighted variant.
 * A point is not in its own neighbour list, and a core point needs MinPts others.
 */
import type { MoreEngine } from "../spec";
import { compactLabels, NOISE, narrator, rowsOf, UNSEEN } from "../kit";
import { nearest, pacer, whole } from "./common";

export const snn: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = Math.min(whole(o.neighbors, 1, "이웃 수"), n - 1),
    eps = whole(o.epsilon, 1, "공유 이웃 문턱"),
    minPts = whole(o.minPts, 1, "MinPts"),
    say = narrator(r);
  let labels = rows.map(() => UNSEEN);
  say("initialize", "seed", `점마다 가까운 이웃 ${k}개를 찾을 준비를 합니다.`, {
    labels,
  });
  const near = nearest(rows, k);
  const listed = pacer(n, 16, 3);
  near.forEach(({ ids, radius }, i) => {
    if (listed(i))
      say(
        "neighbors",
        "knn",
        `점 ${i + 1}에서 가장 가까운 ${k}개를 이웃 목록에 적습니다.`,
        { focus: [i, ...ids], radius },
      );
  });
  const member = near.map((v) => new Set(v.ids));
  const links = near.flatMap(({ ids }, a) =>
    ids.flatMap((b) =>
      b > a && member[b].has(a)
        ? [{ a, b, weight: ids.filter((c) => member[b].has(c)).length }]
        : [],
    ),
  );
  const facts = (more: Record<string, number>) => ({
    "이웃 수": k,
    "공유 이웃 문턱": eps,
    ...more,
  });
  say(
    "graph",
    "mutual",
    `서로를 이웃으로 적은 ${links.length}쌍을 잇고, 함께 아는 이웃을 셉니다.`,
    { edges: links, focus: [], radius: 0 },
    { facts: facts({ "상호 이웃 쌍": links.length }) },
  );
  const strong = links.filter((e) => e.weight >= eps);
  say(
    "prune",
    "strong",
    `공유 이웃이 ${eps}개 이상인 ${strong.length}쌍만 남깁니다.`,
    { edges: strong },
    {
      facts: facts({ "상호 이웃 쌍": links.length, "남은 쌍": strong.length }),
    },
  );
  const linked: { j: number; weight: number }[][] = rows.map(() => []);
  for (const { a, b, weight } of strong) {
    linked[a].push({ j: b, weight });
    linked[b].push({ j: a, weight });
  }
  const density = linked.map((v) => v.length),
    core = density.map((v) => v >= minPts);
  const roles: string[] = core.map((c) => (c ? "core" : "border"));
  const chart = () => ({
    title: "점별 SNN 밀도 (남은 연결 수)",
    values: density,
    labels: [...labels],
    threshold: minPts,
  });
  const cores = core.filter(Boolean).length;
  say(
    "core",
    "density",
    `남은 연결이 ${minPts}개 이상인 ${cores}개 점이 핵심점입니다.`,
    { roles },
    { bars: chart() },
  );
  const shown = pacer(cores, 100);
  let label = 0,
    visited = 0;
  for (let start = 0; start < n; start++) {
    if (!core[start] || labels[start] >= 0) continue;
    labels[start] = label;
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q],
        fresh = linked[i]
          .map((v) => v.j)
          .filter((j) => core[j] && labels[j] < 0);
      for (const j of fresh) {
        labels[j] = label;
        queue.push(j);
      }
      if (shown(visited++) || !q)
        say(
          "expand",
          "connect",
          fresh.length
            ? `핵심점 ${i + 1}과 강하게 이어진 핵심점 ${fresh.length}개를 같은 군집에 넣습니다.`
            : `핵심점 ${i + 1}에서 새로 이어질 핵심점이 없습니다.`,
          { labels: [...labels], focus: [i, ...fresh] },
          { bars: chart() },
        );
    }
    label++;
  }
  const outside = core.flatMap((c, i) => (c ? [] : [i]));
  const attached = pacer(outside.length, 40);
  outside.forEach((i, index) => {
    const best = linked[i]
      .filter((v) => core[v.j])
      .reduce<{ j: number; weight: number } | undefined>(
        (a, b) =>
          !a ||
          b.weight > a.weight ||
          (b.weight === a.weight &&
            near[i].ids.indexOf(b.j) < near[i].ids.indexOf(a.j))
            ? b
            : a,
        undefined,
      );
    labels[i] = best ? labels[best.j] : NOISE;
    if (!best) roles[i] = "noise";
    if (attached(index))
      say(
        "assign",
        best ? "border" : "noise",
        best
          ? `점 ${i + 1}은 이웃을 가장 많이 나눈 핵심점 ${best.j + 1}을 따라갑니다.`
          : `점 ${i + 1}은 강하게 이어진 핵심점이 없어 노이즈입니다.`,
        {
          labels: [...labels],
          roles: [...roles],
          focus: best ? [i, best.j] : [i],
        },
        { bars: chart() },
      );
  });
  labels = compactLabels(labels);
  say(
    "finish",
    "done",
    `군집 ${label}개와 노이즈 ${labels.filter((l) => l < 0).length}개로 끝납니다.`,
    { labels, roles: [...roles], focus: [] },
    { bars: chart() },
    { clusters: label },
  );
};
