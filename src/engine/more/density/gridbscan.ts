/**
 * GriDBSCAN: Mahran & Mahar (2008), Using Grid for Accelerating Density-Based Clustering.
 * The space is cut into cells, each cell is widened by ε, DBSCAN runs inside each widened
 * cell, and local clusters that share a core point are merged.
 * The merge rule follows from the definition of density reachability: a point is judged
 * core only in its home cell, where its whole ε-neighbourhood is present.
 * Any cell width works here; the usual advice is a width of about ten times ε.
 */
import type { MoreEngine } from "../spec";
import {
  compactLabels,
  disjoint,
  dist,
  NOISE,
  narrator,
  rowsOf,
  UNSEEN,
} from "../kit";
import { boundsOf, outline, pacer, positive, whole, type Box } from "./common";

export const gridbscan: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    eps = positive(o.epsilon, "반경 ε"),
    minPts = whole(o.minPts, 1, "MinPts"),
    bins = whole(o.gridBins, 1, "칸 수"),
    say = narrator(r);
  const area = boundsOf(points),
    // A flat axis still needs a cell of some width.
    w = area.w / bins || 1,
    h = area.h / bins || 1;
  const place = (v: number, low: number, size: number) =>
    Math.max(0, Math.min(bins - 1, Math.floor((v - low) / size)));
  const home = rows.map(
    ([x, y]) => place(y, area.y, h) * bins + place(x, area.x, w),
  );
  const boxes: Box[] = Array.from({ length: bins * bins }, (_, c) => ({
    x: area.x + (c % bins) * w,
    y: area.y + Math.floor(c / bins) * h,
    w,
    h,
  }));
  const wide = (b: Box): Box => ({
    x: b.x - eps,
    y: b.y - eps,
    w: b.w + 2 * eps,
    h: b.h + 2 * eps,
  });
  // A hair of slack keeps rounding from dropping a neighbour at distance ε exactly.
  const slack = 1e-9 * (1 + eps + Math.abs(area.x) + Math.abs(area.y));
  const members = boxes.map((b) => {
    const v = wide(b);
    return rows.flatMap(([x, y], i) =>
      x >= v.x - slack &&
      x <= v.x + v.w + slack &&
      y >= v.y - slack &&
      y <= v.y + v.h + slack
        ? [i]
        : [],
    );
  });
  const used = boxes.flatMap((_, c) => (home.includes(c) ? [c] : []));
  // Lines rather than filled cells, so that the clusters stay visible below.
  const lines = Array.from({ length: bins + 1 }, (_, i) => i).flatMap((i) => [
    {
      points: [
        { x: area.x + i * w, y: area.y },
        { x: area.x + i * w, y: area.y + bins * h },
      ],
    },
    {
      points: [
        { x: area.x, y: area.y + i * h },
        { x: area.x + bins * w, y: area.y + i * h },
      ],
    },
  ]);
  const frame = (c: number) => ({
    points: outline(wide(boxes[c])),
    dashed: true,
  });
  let labels = rows.map(() => UNSEEN);
  const roles = rows.map(() => "unvisited");
  say("initialize", "seed", "점 전체를 한 번에 보지 않고 칸으로 나눕니다.", {
    labels,
  });
  let compared = 0;
  const facts = () => ({
    "점이 있는 칸": used.length,
    "잰 거리": compared,
    "모든 쌍": n * n,
  });
  say(
    "grid",
    "grid",
    `가로세로 ${bins}칸으로 나눕니다. 점이 있는 칸은 ${used.length}개입니다.`,
    {},
    { curves: lines, facts: facts() },
  );
  /** Local label of every point in every cell where it appears. */
  const seen: { cell: number; label: number }[][] = rows.map(() => []);
  const core = rows.map(() => false);
  const shown = pacer(n, 100, 3);
  let next = 0,
    grown = 0;
  for (const cell of used) {
    const ids = members[cell],
      local = new Map<number, number>();
    say(
      "neighbors",
      "widen",
      `칸을 ε만큼 넓혀 점 ${ids.length}개를 모읍니다. 원래 칸의 점은 ${ids.filter((i) => home[i] === cell).length}개입니다.`,
      { focus: ids, radius: 0 },
      {
        curves: [...lines, frame(cell)],
        facts: facts(),
      },
    );
    const query = (i: number) => {
      compared += ids.length;
      const near = ids.filter((j) => dist(rows[i], rows[j]) <= eps);
      if (home[i] === cell) {
        core[i] = near.length >= minPts;
        roles[i] = core[i] ? "core" : "border";
      }
      return near;
    };
    for (const start of ids) {
      if (local.has(start)) continue;
      const first = query(start);
      if (first.length < minPts) {
        local.set(start, NOISE);
        continue;
      }
      const label = next++;
      local.set(start, label);
      const queue = [start];
      for (let q = 0; q < queue.length; q++) {
        const i = queue[q],
          near = q ? query(i) : first;
        if (near.length < minPts) continue;
        const fresh = near.filter((j) => (local.get(j) ?? NOISE) < 0);
        for (const j of fresh) {
          if (!local.has(j)) queue.push(j);
          local.set(j, label);
        }
        labels = labels.map((l, j) =>
          home[j] === cell ? (local.get(j) ?? l) : l,
        );
        if (fresh.length && shown(grown++))
          say(
            "expand",
            "local",
            `이 칸 안에서 점 ${i + 1}의 이웃 ${fresh.length}개를 같은 군집으로 묶습니다.`,
            { labels, roles: [...roles], focus: [i, ...fresh], radius: eps },
          );
      }
    }
    for (const i of ids) seen[i].push({ cell, label: local.get(i)! });
    labels = labels.map((l, j) => (home[j] === cell ? local.get(j)! : l));
    say(
      "assign",
      "cell",
      `이 칸의 군집화를 마쳤습니다. 지금까지 칸별 군집은 ${next}개입니다.`,
      { labels, roles: [...roles], focus: [], radius: 0 },
      { facts: facts() },
    );
  }
  const groups = disjoint(next),
    own = rows.map(
      (_, i) => seen[i].find((v) => v.cell === home[i])?.label ?? NOISE,
    );
  const settle = () =>
    rows.map((_, i) => {
      const label =
        own[i] >= 0
          ? own[i]
          : (seen[i].find((v) => v.label >= 0)?.label ?? NOISE);
      return label < 0 ? NOISE : groups.find(label);
    });
  rows.forEach((_, i) => {
    if (!core[i]) return;
    for (const { cell, label } of seen[i])
      if (label >= 0 && groups.union(own[i], label)) {
        const before = labels;
        labels = settle();
        if (labels.some((l, j) => l !== before[j]))
          say(
            "merge",
            "merge",
            `핵심점 ${i + 1}이 두 칸의 군집에 함께 있어 둘을 합칩니다.`,
            { labels, focus: [i] },
            {
              curves: [...lines, frame(home[i]), frame(cell)],
            },
          );
      }
  });
  labels = compactLabels(settle());
  labels.forEach((l, i) => {
    if (l < 0) roles[i] = "noise";
  });
  const count = new Set(labels.filter((l) => l >= 0)).size;
  say(
    "finish",
    "done",
    `군집 ${count}개. 거리는 모든 쌍의 ${Math.round((100 * compared) / (n * n))}%만 쟀습니다.`,
    { labels, roles: [...roles], focus: [] },
    { curves: [], facts: facts() },
    { clusters: count, distances: compared },
  );
};
