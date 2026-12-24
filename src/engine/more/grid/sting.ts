/**
 * STING: Wang, Yang & Muntz (1997), STING: A Statistical Information Grid Approach
 * to Spatial Data Mining. Quadtree of cell statistics, a top-down density query and
 * breadth-first region growing on the bottom level.
 * Simplifications: the points carry no other attribute, so the stored statistics are
 * those of the two coordinates and the query has a density condition only. The
 * distribution type and the confidence interval on attribute ranges are therefore
 * unused; upper cells are tested with a deterministic bound (enough points for one
 * dense bottom cell), which never drops a dense bottom cell.
 */
import type { MoreEngine } from "../spec";
import { narrator } from "../kit";
import { cellIndex, square, type Cell } from "./common";

export interface CellStatistics {
  n: number;
  mean: [number, number];
  /** Population standard deviation. */
  deviation: [number, number];
  min: [number, number];
  max: [number, number];
}
const emptyCell = (): CellStatistics => ({
  n: 0,
  mean: [0, 0],
  deviation: [0, 0],
  min: [Infinity, Infinity],
  max: [-Infinity, -Infinity],
});
/** Parent parameters from child parameters only, as in section 3 of the paper. */
export function combine(parts: CellStatistics[]): CellStatistics {
  const out = emptyCell();
  out.n = parts.reduce((s, c) => s + c.n, 0);
  if (!out.n) return out;
  for (const j of [0, 1]) {
    for (const c of parts) {
      out.mean[j] += (c.mean[j] * c.n) / out.n;
      out.min[j] = Math.min(out.min[j], c.min[j]);
      out.max[j] = Math.max(out.max[j], c.max[j]);
    }
    let variance = 0;
    for (const c of parts)
      if (c.n)
        variance +=
          ((c.deviation[j] ** 2 + (c.mean[j] - out.mean[j]) ** 2) * c.n) /
          out.n;
    out.deviation[j] = Math.sqrt(variance);
  }
  return out;
}
export const sting: MoreEngine = (points, o, r) => {
  const depth = Math.max(1, Math.min(7, o.level)),
    m = 2 ** depth,
    n = points.length,
    box = square(points),
    side = box.side / m,
    say = narrator(r);
  const density = (o.densityThreshold * n) / box.side ** 2,
    enough = density * side ** 2;
  const home = points.map(
    (p) =>
      cellIndex(p.y, box.y, box.side, m) * m +
      cellIndex(p.x, box.x, box.side, m),
  );
  const pyramid: CellStatistics[][] = [];
  const bottom: CellStatistics[][] = Array.from({ length: m * m }, () => []);
  points.forEach((p, i) =>
    bottom[home[i]].push({
      n: 1,
      mean: [p.x, p.y],
      deviation: [0, 0],
      min: [p.x, p.y],
      max: [p.x, p.y],
    }),
  );
  pyramid[depth] = bottom.map(combine);
  let labels = points.map(() => -2);
  const draw = (
    level: number,
    keep: (cell: number) => boolean,
    tag?: (cell: number) => number,
  ): Cell[] => {
    const w = 2 ** level,
      size = box.side / w,
      most = Math.max(...pyramid[level].map((c) => c.n));
    return pyramid[level].flatMap((c, i) =>
      keep(i)
        ? [
            {
              x: box.x + (i % w) * size,
              y: box.y + Math.floor(i / w) * size,
              w: size,
              h: size,
              ...(tag && tag(i) >= 0 ? { label: tag(i) } : {}),
              weight: c.n / most,
            },
          ]
        : [],
    );
  };
  const summary = (level: number) => {
    const w = 2 ** level;
    return {
      title: `${level}층에서 점이 많은 칸의 통계`,
      columns: ["칸", "점", "평균 x", "평균 y", "편차 x", "편차 y"],
      rows: pyramid[level]
        .map((c, i) => ({ c, i }))
        .filter(({ c }) => c.n)
        .sort((a, b) => b.c.n - a.c.n || a.i - b.i)
        .slice(0, 6)
        .map(({ c, i }) => [
          `${(i % w) + 1}, ${Math.floor(i / w) + 1}`,
          c.n,
          ...c.mean,
          ...c.deviation,
        ]),
    };
  };
  say(
    "initialize",
    "bottom",
    `평면을 ${m}×${m}칸으로 나누고 칸마다 점의 통계를 냅니다.`,
    { labels },
    {
      cells: draw(depth, (i) => pyramid[depth][i].n > 0),
      facts: { "맨 아래층": `${m}×${m}`, "기준 밀도": density },
      table: summary(depth),
    },
  );
  for (let level = depth - 1; level >= 0; level--) {
    const w = 2 ** level;
    pyramid[level] = Array.from({ length: w * w }, (_, i) => {
      const x = (i % w) * 2,
        y = Math.floor(i / w) * 2,
        below = pyramid[level + 1];
      return combine([
        below[y * 2 * w + x],
        below[y * 2 * w + x + 1],
        below[(y + 1) * 2 * w + x],
        below[(y + 1) * 2 * w + x + 1],
      ]);
    });
    say(
      "aggregate",
      "summaries",
      `네 칸의 통계를 합쳐 ${w}×${w}칸짜리 위층을 만듭니다.`,
      {},
      {
        cells: draw(level, (i) => pyramid[level][i].n > 0),
        table: summary(level),
      },
    );
  }
  let relevant = [0];
  for (let level = 0; level <= depth; level++) {
    const w = 2 ** level,
      seen = relevant.length;
    relevant = relevant.filter((i) => pyramid[level][i].n >= enough - 1e-9);
    const kept = new Set(relevant);
    say(
      "grid",
      "query",
      level < depth
        ? `${w}×${w}층의 ${seen}칸을 검사해 ${kept.size}칸만 아래로 내려갑니다.`
        : `맨 아래층 ${seen}칸 가운데 ${kept.size}칸이 기준 밀도를 넘습니다.`,
      {},
      {
        cells: draw(level, (i) => kept.has(i)),
        facts: {
          "맨 아래층": `${m}×${m}`,
          "기준 밀도": density,
          "검사한 칸": seen,
          "남은 칸": kept.size,
        },
      },
    );
    if (level < depth)
      relevant = relevant.flatMap((i) => {
        const x = (i % w) * 2,
          y = Math.floor(i / w) * 2;
        return [0, 1].flatMap((dy) =>
          [0, 1].map((dx) => (y + dy) * 2 * w + x + dx),
        );
      });
  }
  relevant.sort((a, b) => a - b);
  // d = max(l, sqrt(f / (c π))): a disc that holds f points at the query density.
  const reach = Math.max(side, Math.sqrt(o.minPts / (density * Math.PI))),
    steps = Math.floor(reach / side + 1e-9),
    disc: [number, number][] = [];
  for (let dy = -steps; dy <= steps; dy++)
    for (let dx = -steps; dx <= steps; dx++)
      if (Math.hypot(dx, dy) * side <= reach * (1 + 1e-9)) disc.push([dx, dy]);
  const region = new Map(relevant.map((i) => [i, -1]));
  const around = (cell: number) =>
    disc.flatMap(([dx, dy]) => {
      const x = (cell % m) + dx,
        y = Math.floor(cell / m) + dy;
      return x >= 0 && y >= 0 && x < m && y < m ? [y * m + x] : [];
    });
  const count = (cell: number) =>
    around(cell).reduce((s, i) => s + pyramid[depth][i].n, 0);
  const required = density * side ** 2 * disc.length;
  const dense = (cell: number) => count(cell) >= required - 1e-9;
  const picture = () =>
    draw(
      depth,
      (i) => region.has(i),
      (i) => region.get(i)!,
    );
  const every = Math.max(1, Math.ceil(relevant.length / 90));
  let regions = 0,
    processed = 0;
  const paint = () => {
    labels = home.map((cell, i) =>
      (region.get(cell) ?? -1) >= 0 ? region.get(cell)! : labels[i],
    );
    return labels;
  };
  for (const start of relevant) {
    if (region.get(start)! >= 0 || !dense(start)) continue;
    const id = regions++,
      queue = [start];
    region.set(start, id);
    say(
      "expand",
      "region",
      `둘레 원의 평균 밀도가 기준을 넘는 칸에서 ${id + 1}번째 영역을 시작합니다.`,
      { labels: paint(), focus: [home.indexOf(start)] },
      {
        cells: picture(),
        facts: {
          "살피는 거리 d": reach,
          "원 안 필요한 점": required,
          영역: regions,
        },
      },
    );
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      processed++;
      if (!dense(cell)) continue;
      const added = around(cell).filter((i) => region.get(i) === -1);
      for (const i of added) {
        region.set(i, id);
        queue.push(i);
      }
      if (added.length && processed % every === 0)
        say(
          "expand",
          "region",
          `이 칸 둘레에 점이 ${count(cell)}개 있어 이웃 칸 ${added.length}개를 더합니다.`,
          { labels: paint(), focus: [home.indexOf(cell)] },
          { cells: picture() },
        );
    }
    say(
      "connect",
      "region",
      `더 이을 칸이 없습니다. ${id + 1}번째 영역은 ${queue.length}칸입니다.`,
      { labels: paint(), focus: [] },
      { cells: picture() },
    );
  }
  labels = labels.map((l) => Math.max(l, -1));
  say(
    "finish",
    "done",
    `영역 ${regions}개를 찾았습니다. 나머지 점 ${labels.filter((l) => l < 0).length}개는 노이즈입니다.`,
    { labels, focus: [] },
    {},
    { regions },
  );
};
