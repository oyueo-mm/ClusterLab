/**
 * Quick Shift: Vedaldi & Soatto (2008), Quick shift and kernel methods for mode seeking.
 * Every point gets a Parzen (Gaussian) density and one link to the nearest point of higher
 * density. The links form one tree; cutting those longer than τ leaves one tree per mode.
 * VLFeat's documentation was read; its image version searches a window of radius τ, whereas
 * here all pairs are compared, as in the paper.
 * Choice: of two points with equal density the one that comes first counts as denser, so
 * repeated coordinates share one mode.
 */
import type { MoreEngine } from "../spec";
import { compactLabels, dist, projector, rowsOf, UNSEEN } from "../kit";
import { fixed, kernelDensity, pacer, positive, teller } from "./common";

export const quickshift: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    width = positive(o.bandwidth, "커널 폭"),
    tau = positive(o.threshold, "자르는 길이 τ"),
    project = projector(points, rows),
    say = teller(r);
  const labels = rows.map(() => UNSEEN);
  say(
    "initialize",
    "seed",
    "점마다 둘레의 점을 가까울수록 크게 세어 밀도를 잽니다.",
    { labels: [...labels] },
  );
  const f = kernelDensity(rows, width),
    order = rows.map((_, i) => i).sort((a, b) => f[b] - f[a] || a - b);
  say(
    "density",
    "parzen",
    "가장 촘촘한 점의 밀도를 1로 두고 밀도순으로 줄을 세웁니다.",
    { focus: [order[0]] },
    { bars: { title: "밀도, 높은 점부터", values: order.map((i) => f[i]) } },
  );

  const parent = rows.map((_, i) => i),
    length = rows.map(() => 0),
    links: { a: number; b: number }[] = [],
    shown = pacer(n, 160, 6);
  labels[order[0]] = 0;
  order.forEach((i, rank) => {
    if (!rank) return;
    let best = order[0],
      d = Infinity;
    for (let q = 0; q < rank; q++) {
      const v = dist(rows[i], rows[order[q]]);
      if (v < d) [best, d] = [order[q], v];
    }
    parent[i] = best;
    length[i] = d;
    links.push({ a: i, b: best });
    labels[i] = 0;
    if (shown(rank))
      say(
        "connect",
        "link",
        `점 ${i + 1}을 자기보다 촘촘한 점 가운데 가장 가까운 점 ${best + 1}에 잇습니다. 길이 ${fixed(d)}`,
        { labels: [...labels], edges: [...links], focus: [i, best] },
      );
  });

  const long = order
      .slice(1)
      .sort((a, b) => length[b] - length[a] || a - b)
      .slice(0, Math.min(n - 1, 80)),
    cuts = order
      .slice(1)
      .filter((i) => length[i] > tau)
      .sort((a, b) => length[b] - length[a] || a - b);
  const chart = () => ({
    title: "연결 길이, 긴 것부터",
    values: long.map((i) => length[i]),
    labels: long.map((i) => labels[i]),
    threshold: tau,
  });
  say(
    "rank",
    "lengths",
    `모든 점이 한 나무로 이어졌습니다. τ=${fixed(tau)}보다 긴 연결은 ${cuts.length}개입니다.`,
    { labels: [...labels], edges: [...links], focus: [] },
    { bars: chart() },
  );
  const kids: number[][] = rows.map(() => []);
  for (const i of order.slice(1)) kids[parent[i]].push(i);
  const cut = new Set<number>(),
    roots = [order[0]],
    paced = pacer(cuts.length, 60, 8),
    peaks = () =>
      roots.map((i) => ({ ...project(rows[i]), id: i, label: labels[i] }));
  cuts.forEach((i, q) => {
    cut.add(i);
    const own = roots.push(i) - 1,
      stack = [i];
    // Everything still hanging below the cut end moves to the new tree.
    while (stack.length) {
      const j = stack.pop()!;
      labels[j] = own;
      stack.push(...kids[j].filter((c) => !cut.has(c)));
    }
    if (paced(q))
      say(
        "split",
        "cut",
        `길이 ${fixed(length[i])}인 연결을 끊어 점 ${i + 1}을 새 봉우리로 둡니다.`,
        {
          labels: [...labels],
          edges: links.filter((e) => !cut.has(e.a)),
          centers: peaks(),
          focus: [i],
        },
        { bars: chart(), facts: { "남은 나무": roots.length } },
      );
  });
  const names = compactLabels(labels);
  say(
    "finish",
    "done",
    `봉우리 ${roots.length}개에 매달린 점들이 군집입니다.`,
    {
      labels: names,
      centers: roots.map((i) => ({
        ...project(rows[i]),
        id: i,
        label: names[i],
      })),
      focus: [],
    },
    {
      bars: { ...chart(), labels: long.map((i) => names[i]) },
      facts: { "남은 나무": roots.length },
    },
    { clusters: roots.length },
  );
};
