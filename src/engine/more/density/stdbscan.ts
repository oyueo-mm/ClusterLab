/**
 * ST-DBSCAN: Birant & Kut (2007), ST-DBSCAN: An algorithm for clustering
 * spatial–temporal data.
 * Rows are (x, y, time) or (x, y, time, value). Neighbours lie within Eps1 in space and
 * Eps2 in value, among the objects of nearby times only. While a cluster grows, an object
 * joins only if its value stays within Δε of the cluster's current mean.
 * Reduced: neighbours come from a full scan, not from the paper's filtered R-tree.
 */
import type { MoreEngine } from "../spec";
import { NOISE, narrator, rowsOf, UNSEEN } from "../kit";
import { pacer, positive, scaleOf, whole } from "./common";

export const stdbscan: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length;
  if (d < 3)
    throw new Error(
      "가로 위치, 세로 위치, 시각 순서로 열이 3개 이상 필요합니다. 넷째 열은 측정값입니다.",
    );
  const eps1 = positive(o.epsilon, "공간 반경"),
    eps2 = o.epsilon2,
    window = o.maxAge,
    delta = o.delta,
    minPts = whole(o.minPts, 1, "MinPts");
  if (!(eps2 >= 0) || !(window >= 0) || !(delta >= 0))
    throw new Error("값 차이와 시각 차이 한도는 0 이상이어야 합니다.");
  const value = rows.map((v) => v[3] ?? 0),
    say = narrator(r),
    scale = scaleOf(points, rows);
  const labels = rows.map(() => UNSEEN),
    roles = rows.map(() => "unvisited");
  const byTime = rows
    .map((_, i) => i)
    .sort((a, b) => rows[a][2] - rows[b][2] || a - b);
  const low = Math.min(0, ...value),
    chart = () =>
      d > 3
        ? {
            title: "시각 순서로 본 측정값",
            values: byTime.map((i) => value[i] - low),
            labels: byTime.map((i) => labels[i]),
          }
        : {
            title: "순서대로 본 시각",
            values: byTime.map((i) => rows[i][2] - rows[byTime[0]][2]),
            labels: byTime.map((i) => labels[i]),
          };
  say(
    "initialize",
    "seed",
    "위치가 가깝고 시각과 측정값도 비슷해야 이웃으로 봅니다.",
    { labels: [...labels] },
    { bars: chart() },
  );
  const shown = pacer(n, 110);
  let asked = 0,
    cluster = 0,
    refused = 0;
  const query = (i: number) => {
    const inTime = rows.flatMap((v, j) =>
        Math.abs(v[2] - rows[i][2]) <= window ? [j] : [],
      ),
      ids = inTime.filter(
        (j) =>
          Math.hypot(rows[j][0] - rows[i][0], rows[j][1] - rows[i][1]) <=
            eps1 && Math.abs(value[j] - value[i]) <= eps2,
      );
    if (shown(asked++))
      say(
        "neighbors",
        ids.length >= minPts ? "dense" : "thin",
        `점 ${i + 1}과 비슷한 시각의 점 ${inTime.length}개 가운데 이웃은 ${ids.length}개입니다.`,
        {
          focus: [i, ...ids.filter((j) => j !== i)],
          radius: eps1 * Math.max(scale.x, scale.y),
        },
      );
    return ids;
  };
  for (let start = 0; start < n; start++) {
    if (labels[start] !== UNSEEN) continue;
    const seeds = query(start);
    if (seeds.length < minPts) {
      labels[start] = NOISE;
      roles[start] = "noise";
      say(
        "assign",
        "noise",
        `점 ${start + 1}은 이웃이 ${minPts}개보다 적어 우선 노이즈로 둡니다.`,
        { labels: [...labels], roles: [...roles] },
        { bars: chart() },
      );
      continue;
    }
    // The whole first neighbourhood joins, then a stack is worked off as in the paper.
    let sum = 0,
      size = 0;
    const stack: number[] = [];
    const add = (j: number) => {
      labels[j] = cluster;
      if (roles[j] !== "core") roles[j] = "border";
      sum += value[j];
      size++;
      if (j !== start) stack.push(j);
    };
    seeds.filter((j) => labels[j] < 0).forEach(add);
    roles[start] = "core";
    const facts = () => ({
      "군집 크기": size,
      ...(d > 3 ? { "군집 평균 값": sum / size, "평균에서 허용": delta } : {}),
    });
    say(
      "core",
      "start",
      `점 ${start + 1}과 이웃 ${size - 1}개로 군집 ${cluster + 1}을 시작합니다.`,
      {
        labels: [...labels],
        roles: [...roles],
        focus: [start, ...seeds.filter((j) => j !== start)],
      },
      { bars: chart(), facts: facts() },
    );
    while (stack.length) {
      const i = stack.pop()!,
        ids = query(i);
      if (ids.length < minPts) continue;
      roles[i] = "core";
      const fresh: number[] = [],
        far: number[] = [];
      for (const j of ids) {
        if (labels[j] >= 0) continue;
        if (Math.abs(sum / size - value[j]) <= delta) {
          add(j);
          fresh.push(j);
        } else far.push(j);
      }
      if (fresh.length)
        say(
          "expand",
          "grow",
          `점 ${i + 1}의 이웃 ${fresh.length}개가 군집 ${cluster + 1}에 들어옵니다.`,
          { labels: [...labels], roles: [...roles], focus: [i, ...fresh] },
          { bars: chart(), facts: facts() },
        );
      if (far.length && refused++ < 12)
        say(
          "defer",
          "refuse",
          `이웃 ${far.length}개는 군집 평균 ${(sum / size).toFixed(2)}에서 값이 멀어 넣지 않습니다.`,
          { roles: [...roles], focus: [i, ...far] },
          { facts: facts() },
        );
    }
    cluster++;
  }
  say(
    "finish",
    "done",
    `공간과 시간에서 함께 이어진 군집 ${cluster}개를 찾았습니다.`,
    { labels: [...labels], roles: [...roles], focus: [], radius: 0 },
    { bars: chart() },
    { clusters: cluster },
  );
};
