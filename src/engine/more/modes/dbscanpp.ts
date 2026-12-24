/**
 * DBSCAN++: Jang & Jiang (2019), DBSCAN++: Towards fast and scalable density clustering.
 * Densities are measured only at a sample of m points, chosen by farthest-first traversal
 * (K-center) or uniformly; core points of the sample within ε are connected, and every
 * other point follows its nearest core point. The authors' Python code was read, not copied.
 * Kept as in the paper: densities count neighbours in the whole data, not in the sample.
 * Choices: one ε for density and for linking (the code allows two); m = share × n, whereas
 * the code uses p·n^(d/(d+4)); points farther than ε from every core point are noise (the
 * code's `cluster_outliers=False`). Neighbours come from a full scan instead of a k-d tree.
 */
import type { MoreEngine } from "../spec";
import { dist, NOISE, rowsOf, shuffle, UNSEEN } from "../kit";
import { random } from "../../math";
import { fixed, pacer, positive, teller, whole } from "./common";

export const dbscanpp: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    eps = positive(o.epsilon, "ε"),
    minPts = whole(o.minPts, 1, "MinPts"),
    say = teller(r);
  if (!(o.fraction > 0 && o.fraction <= 1))
    throw new Error("표본 비율은 0보다 크고 1 이하여야 합니다.");
  const m = Math.min(n, Math.max(1, Math.ceil(o.fraction * n - 1e-9))),
    rng = random(o.seed),
    farthest = o.initialization !== "uniform";
  const labels = rows.map(() => UNSEEN),
    roles = rows.map(() => "unvisited");
  say(
    "initialize",
    "seed",
    `점 ${n}개 가운데 ${m}개에서만 밀도를 재겠습니다.`,
    { labels: [...labels] },
    { facts: { "전체 점": n, "밀도를 잴 점": m } },
  );

  const sample: number[] = [],
    shown = pacer(m, 40);
  if (farthest) {
    const taken = rows.map(() => false),
      near = rows.map(() => Infinity);
    let next = Math.floor(rng() * n);
    while (sample.length < m) {
      const reach = near[next];
      sample.push(next);
      taken[next] = true;
      rows.forEach(
        (row, i) => (near[i] = Math.min(near[i], dist(row, rows[next]))),
      );
      if (shown(sample.length - 1))
        say(
          "representatives",
          "sample",
          sample.length === 1
            ? "표본의 첫 점을 무작위로 고릅니다."
            : `뽑힌 점들에서 가장 먼 점을 더합니다. 거리 ${fixed(reach)}`,
          { focus: [next, ...sample.slice(0, -1)] },
        );
      next = -1;
      for (let i = 0; i < n; i++)
        if (!taken[i] && (next < 0 || near[i] > near[next])) next = i;
    }
  } else
    for (const i of shuffle(
      rows.map((_, i) => i),
      rng,
    ).slice(0, m)) {
      sample.push(i);
      if (shown(sample.length - 1))
        say(
          "representatives",
          "sample",
          `점 ${i + 1}을 무작위로 표본에 넣습니다.`,
          { focus: [i, ...sample.slice(0, -1)] },
        );
    }

  const core: number[] = [],
    asked = pacer(m, 60);
  sample.forEach((i, q) => {
    const near = rows.flatMap((row, j) =>
        dist(row, rows[i]) <= eps ? [j] : [],
      ),
      dense = near.length >= minPts;
    if (dense) core.push(i);
    roles[i] = dense ? "core" : "border";
    if (asked(q))
      say(
        "density",
        "count",
        dense
          ? `점 ${i + 1} 둘레에 점이 ${near.length}개 있어 핵심점입니다.`
          : `점 ${i + 1} 둘레에는 점이 ${near.length}개뿐이라 핵심점이 아닙니다.`,
        {
          roles: [...roles],
          focus: [i, ...near.filter((j) => j !== i)],
          radius: eps,
        },
        {
          facts: {
            "전체 점": n,
            "밀도를 잰 점": q + 1,
            핵심점: core.length,
          },
        },
      );
  });

  const edges: { a: number; b: number }[] = [],
    order = [...core].sort((a, b) => a - b),
    joined = pacer(core.length, 60);
  let cluster = 0,
    seen = 0;
  for (const start of order) {
    if (labels[start] >= 0) continue;
    labels[start] = cluster;
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q],
        fresh = order.filter(
          (j) => labels[j] < 0 && dist(rows[i], rows[j]) <= eps,
        );
      for (const j of fresh) {
        labels[j] = cluster;
        edges.push({ a: i, b: j });
        queue.push(j);
      }
      if (joined(seen++) || !q)
        say(
          "expand",
          "link",
          fresh.length
            ? `ε 안에 있는 핵심점 ${fresh.length}개를 군집 ${cluster + 1}에 잇습니다.`
            : `점 ${i + 1} 곁에는 새로 이을 핵심점이 없습니다.`,
          {
            labels: [...labels],
            edges: [...edges],
            focus: [i, ...fresh],
            radius: eps,
          },
        );
    }
    cluster++;
  }

  // Ties between equally near core points go to the lower index.
  const rest = rows
    .map((row, i) => {
      let to = -1,
        d = Infinity;
      for (const c of order) {
        const v = dist(row, rows[c]);
        if (v < d) [to, d] = [c, v];
      }
      return { i, to, d };
    })
    .filter(({ i }) => labels[i] < 0)
    .sort((a, b) => a.d - b.d || a.i - b.i);
  const moved = pacer(rest.length, 40, 3);
  let batch: number[] = [];
  rest.forEach(({ i, to, d }, q) => {
    const inside = d <= eps;
    labels[i] = inside ? labels[to] : NOISE;
    roles[i] = inside ? "border" : "noise";
    batch.push(i);
    if (!moved(q)) return;
    say(
      "assign",
      "follow",
      inside
        ? `가장 가까운 핵심점의 군집을 따릅니다. 거리 ${fixed(d)}`
        : to < 0
          ? `핵심점이 하나도 없어 점 ${i + 1}은 노이즈입니다.`
          : `점 ${i + 1}은 가장 가까운 핵심점도 ε보다 멀어 노이즈입니다.`,
      {
        labels: [...labels],
        roles: [...roles],
        focus: [...batch.reverse()],
        radius: 0,
      },
    );
    batch = [];
  });
  say(
    "finish",
    "done",
    `밀도를 ${m}번만 재고 군집 ${cluster}개를 찾았습니다.`,
    { focus: [], radius: 0 },
    {},
    { clusters: cluster, noise: labels.filter((l) => l < 0).length },
  );
};
