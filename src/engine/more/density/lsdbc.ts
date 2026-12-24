/**
 * LSDBC: Biçici & Yuret (2007), Locally Scaled Density Based Clustering.
 * Density is judged by the distance to the k-th neighbour. The expansion rule was
 * checked against ELKI's description (Java, not copied); neighbours come from brute force.
 */
import type { MoreEngine } from "../spec";
import { NOISE, narrator, rowsOf, UNSEEN } from "../kit";
import { fixed, nearest, pacer, whole } from "./common";

export const lsdbc: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = Math.min(whole(o.neighbors, 1, "이웃 수"), n - 1),
    say = narrator(r);
  if (!(o.alpha >= 0)) throw new Error("α는 0 이상이어야 합니다.");
  const factor = 2 ** (o.alpha / rows[0].length);
  const labels = rows.map(() => UNSEEN),
    roles = rows.map(() => "unvisited");
  say(
    "initialize",
    "seed",
    `이웃 ${k}개를 품는 데 필요한 반경으로 밀도를 잽니다.`,
    { labels: [...labels] },
  );
  const near = nearest(rows, k),
    eps = near.map((v) => v.radius);
  const listed = pacer(n, 16, 3);
  near.forEach(({ ids, radius }, i) => {
    if (listed(i))
      say(
        "neighbors",
        "knn",
        `점 ${i + 1}은 반경 ${fixed(radius)} 안에 이웃 ${k}개가 있습니다.`,
        { focus: [i, ...ids], radius },
      );
  });
  const order = rows.map((_, i) => i).sort((a, b) => eps[a] - eps[b] || a - b);
  const chart = (threshold?: number) => ({
    title: "촘촘한 점부터 늘어놓은 반경",
    values: order.map((i) => eps[i]),
    labels: order.map((i) => labels[i]),
    threshold,
  });
  say(
    "rank",
    "sort",
    "반경이 작은 점, 곧 촘촘한 점부터 줄을 세웁니다.",
    { focus: [order[0]], radius: eps[order[0]] },
    { bars: chart() },
  );
  const grown = pacer(n, 110),
    passed = pacer(n, 24, 2);
  let cluster = 0,
    expanded = 0,
    skipped = 0;
  for (const start of order) {
    if (labels[start] >= 0) continue;
    const denser = near[start].ids.find((j) => eps[j] < eps[start]);
    if (denser !== undefined) {
      labels[start] = NOISE;
      roles[start] = "noise";
      if (passed(skipped++))
        say(
          "visit",
          "slope",
          `점 ${start + 1}은 이웃 ${denser + 1}이 더 촘촘해 출발점이 되지 못합니다.`,
          {
            labels: [...labels],
            focus: [start, denser],
            radius: eps[start],
          },
          { bars: chart() },
        );
      continue;
    }
    const limit = factor * eps[start];
    say(
      "core",
      "peak",
      `점 ${start + 1}은 이웃보다 촘촘해 군집 ${cluster + 1}의 출발점입니다. 반경 ${fixed(limit)}까지 넓힙니다.`,
      { focus: [start], radius: eps[start] },
      {
        bars: chart(limit),
        facts: { "출발점 반경": eps[start], "허용 반경": limit },
      },
    );
    labels[start] = cluster;
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      const dense = eps[i] <= limit;
      roles[i] = dense ? "core" : "border";
      const fresh = dense ? near[i].ids.filter((j) => labels[j] < 0) : [];
      for (const j of fresh) {
        labels[j] = cluster;
        queue.push(j);
      }
      if (grown(expanded++) || !q)
        say(
          "expand",
          dense ? "grow" : "edge",
          !dense
            ? `점 ${i + 1}의 반경 ${fixed(eps[i])}은 한계를 넘어 여기서 멈춥니다.`
            : fresh.length
              ? `점 ${i + 1}의 이웃 ${fresh.length}개를 군집 ${cluster + 1}에 넣습니다.`
              : `점 ${i + 1}의 이웃은 이미 모두 군집에 있습니다.`,
          {
            labels: [...labels],
            roles: [...roles],
            focus: [i, ...fresh],
            radius: eps[i],
          },
          { bars: chart(limit) },
        );
    }
    cluster++;
  }
  say(
    "finish",
    "done",
    `밀도 봉우리 ${cluster}개에서 자란 군집으로 끝납니다.`,
    { labels: [...labels], roles: [...roles], focus: [], radius: 0 },
    { bars: chart() },
    { clusters: cluster },
  );
};
