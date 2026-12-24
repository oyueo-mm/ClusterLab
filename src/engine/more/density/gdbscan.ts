/**
 * GDBSCAN: Sander, Ester, Kriegel & Xu (1998), Density-Based Clustering in Spatial
 * Databases: The Algorithm GDBSCAN and Its Applications.
 * Objects are axis-aligned rectangles (x, y, width, height). NPred: the gap between two
 * rectangles is at most ε, so touching or overlapping ones are always neighbours.
 * wCard: the summed area (or the number) of the neighbours. Rows with two columns are
 * points: zero size and weight 1. The paper's polygons are reduced to rectangles.
 */
import type { MoreEngine } from "../spec";
import { NOISE, narrator, projector, rowsOf, UNSEEN } from "../kit";
import { fixed, pacer } from "./common";

/** Shortest distance between two rectangles given as centre and size; 0 when they meet. */
export const rectangleGap = (a: number[], b: number[]) =>
  Math.hypot(
    Math.max(0, Math.abs(a[0] - b[0]) - ((a[2] ?? 0) + (b[2] ?? 0)) / 2),
    Math.max(0, Math.abs(a[1] - b[1]) - ((a[3] ?? 0) + (b[3] ?? 0)) / 2),
  );
/** Area in units of the mean area, or 1 for every object. */
export function rectangleWeights(rows: number[][], mode: string) {
  const area = rows.map((v) => (v[2] ?? 0) * (v[3] ?? 0)),
    mean = area.reduce((a, b) => a + b, 0) / rows.length;
  return mode === "count" || !(mean > 0)
    ? rows.map(() => 1)
    : area.map((v) => v / mean);
}
export const gdbscan: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    eps = o.epsilon,
    minCard = o.minWeight;
  if (rows[0].length < 2)
    throw new Error("가로 위치와 세로 위치가 있는 데이터가 필요합니다.");
  if (rows.some((v) => (v[2] ?? 0) < 0 || (v[3] ?? 0) < 0))
    throw new Error("셋째·넷째 열은 너비와 높이라서 음수일 수 없습니다.");
  if (!(eps >= 0) || !(minCard > 0))
    throw new Error("틈은 0 이상, 최소 무게는 0보다 커야 합니다.");
  const say = narrator(r),
    project = projector(points, rows),
    weight = rectangleWeights(rows, o.selection),
    heaviest = Math.max(...weight);
  const labels = rows.map(() => UNSEEN),
    roles = rows.map(() => "unvisited");
  const corner = rows.map((v) => {
    const w = v[2] ?? 0,
      h = v[3] ?? 0,
      a = project([v[0] - w / 2, v[1] - h / 2]),
      b = project([v[0] + w / 2, v[1] + h / 2]);
    return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
  });
  const sized = corner.some((c) => c.w > 0 && c.h > 0);
  const cells = () =>
    sized
      ? corner.map((c, i) => ({
          ...c,
          ...(labels[i] >= 0
            ? { label: labels[i] }
            : { weight: (0.6 * weight[i]) / heaviest }),
        }))
      : undefined;
  say(
    "initialize",
    "seed",
    sized
      ? "크기가 있는 물체를 놓고, 넓은 것은 무겁게 봅니다."
      : "크기가 없는 점이라 무게를 모두 1로 봅니다.",
    { labels: [...labels] },
    { cells: cells() },
  );
  const shown = pacer(n, 150),
    noted = pacer(n, 60);
  let cluster = 0,
    asked = 0,
    failed = 0;
  const query = (i: number) => {
    const ids = rows.flatMap((v, j) =>
        rectangleGap(rows[i], v) <= eps ? [j] : [],
      ),
      card = ids.reduce((s, j) => s + weight[j], 0),
      core = card >= minCard;
    if (shown(asked++))
      say(
        "neighbors",
        core ? "heavy" : "light",
        `물체 ${i + 1}의 이웃 ${ids.length}개는 무게 합이 ${card.toFixed(2)}라서 ${core ? "핵심입니다" : "핵심이 아닙니다"}.`,
        { focus: [i, ...ids.filter((j) => j !== i)] },
        { facts: { "이웃 수": ids.length, "무게 합": card, 기준: minCard } },
      );
    return core ? ids : undefined;
  };
  for (let start = 0; start < n; start++) {
    if (labels[start] !== UNSEEN) continue;
    const seeds = query(start);
    if (!seeds) {
      labels[start] = NOISE;
      roles[start] = "noise";
      if (noted(failed++))
        say("assign", "noise", `물체 ${start + 1}은 우선 노이즈로 둡니다.`, {
          labels: [...labels],
          roles: [...roles],
        });
      continue;
    }
    roles[start] = "core";
    const queue: number[] = [];
    const take = (ids: number[], from: number) => {
      const fresh = ids.filter((j) => labels[j] < 0);
      for (const j of fresh) {
        if (labels[j] === UNSEEN) queue.push(j);
        labels[j] = cluster;
        if (roles[j] !== "core") roles[j] = "border";
      }
      if (fresh.length)
        say(
          "expand",
          "grow",
          `핵심 물체 ${from + 1}에서 ${fresh.length}개가 군집 ${cluster + 1}에 들어옵니다.`,
          { labels: [...labels], roles: [...roles], focus: [from, ...fresh] },
          { cells: cells() },
        );
    };
    labels[start] = cluster;
    take(seeds, start);
    if (seeds.length === 1)
      say(
        "core",
        "alone",
        `물체 ${start + 1}은 혼자서도 기준 ${minCard}을 넘어 군집이 됩니다.`,
        { labels: [...labels], roles: [...roles], focus: [start] },
        { cells: cells() },
      );
    for (let q = 0; q < queue.length; q++) {
      const next = query(queue[q]);
      if (!next) continue;
      roles[queue[q]] = "core";
      take(next, queue[q]);
    }
    cluster++;
  }
  say(
    "finish",
    "done",
    `틈 ${fixed(eps)} 이하로 이어진 군집 ${cluster}개를 찾았습니다.`,
    { labels: [...labels], roles: [...roles], focus: [] },
    { cells: cells() },
    { clusters: cluster },
  );
};
