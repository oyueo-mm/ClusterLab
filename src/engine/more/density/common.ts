import type { Dataset } from "../../dataset";
import type { Point } from "../../types";
import { dist, projector, rowsOf } from "../kit";

/** True for the first few, every stride-th and the last item: keeps loops readable. */
export function pacer(total: number, most: number, first = 4) {
  const stride = Math.max(1, Math.ceil(total / Math.max(1, most)));
  return (i: number) => i < first || i === total - 1 || i % stride === 0;
}
export const fixed = (v: number) =>
  Number.isFinite(v) ? v.toFixed(3) : "무한대";
export function whole(value: number, least: number, name: string) {
  if (!Number.isSafeInteger(value) || value < least)
    throw new Error(`${name}은(는) ${least} 이상의 정수여야 합니다.`);
  return value;
}
export function positive(value: number, name: string) {
  if (!(value > 0) || !Number.isFinite(value))
    throw new Error(`${name}은(는) 0보다 커야 합니다.`);
  return value;
}
/** The k nearest other rows of every row, closest first; ties go to the lower index. */
export function nearest(rows: number[][], k: number) {
  return rows.map((row, i) => {
    const near = rows
      .map((other, j) => ({ j, d: dist(row, other) }))
      .filter((v) => v.j !== i)
      .sort((a, b) => a.d - b.d || a.j - b.j)
      .slice(0, k);
    return { ids: near.map((v) => v.j), radius: near.at(-1)?.d ?? 0 };
  });
}
/** Samples of a stream, or points read in their own order at one per time unit. */
export function streamOf(points: Point[], input?: Dataset) {
  if (input && input.kind !== "stream")
    throw new Error("시각이 있는 스트림 데이터가 필요합니다.");
  const rows = input
      ? rowsOf(points, {
          kind: "numeric",
          values: input.samples.map((s) => s.values),
        })
      : rowsOf(points),
    times = input ? input.samples.map((s) => s.time) : points.map((_, i) => i);
  if (times.some((t, i) => !Number.isFinite(t) || (i && t < times[i - 1])))
    throw new Error("시각은 줄어들지 않는 유한한 수여야 합니다.");
  return { rows, times, project: projector(points, rows) };
}
/** Canvas units per data unit along the first two axes. */
export function scaleOf(points: Point[], rows: number[][]) {
  const project = projector(points, rows),
    base = rows[0],
    zero = project(base),
    one = project(base.map((v) => v + 1));
  return {
    x: Math.abs(one.x - zero.x),
    y: Math.abs(one.y - zero.y),
  };
}
/**
 * Renames groups so that each keeps the number most of its members had before.
 * `weightOf` lists the earlier numbers seen inside every new group.
 */
export function keepNumbers(earlier: number[][]): number[] {
  const votes = earlier.flatMap((old, group) => {
    const count = new Map<number, number>();
    for (const l of old) if (l >= 0) count.set(l, (count.get(l) ?? 0) + 1);
    return [...count].map(([label, n]) => ({ group, label, n }));
  });
  votes.sort((a, b) => b.n - a.n || a.label - b.label || a.group - b.group);
  const names = earlier.map(() => -1),
    used = new Set<number>();
  for (const v of votes)
    if (names[v.group] < 0 && !used.has(v.label)) {
      names[v.group] = v.label;
      used.add(v.label);
    }
  let next = 0;
  return names.map((name) => {
    if (name >= 0) return name;
    while (used.has(next)) next++;
    used.add(next);
    return next;
  });
}
/** Binary min-heap; equal keys leave in the order they came. */
export function heap<T>() {
  const items: { key: number; order: number; value: T }[] = [];
  let order = 0;
  const before = (a: number, b: number) =>
    items[a].key < items[b].key ||
    (items[a].key === items[b].key && items[a].order < items[b].order);
  const swap = (a: number, b: number) => {
    [items[a], items[b]] = [items[b], items[a]];
  };
  return {
    get size() {
      return items.length;
    },
    push(key: number, value: T) {
      items.push({ key, order: order++, value });
      for (let i = items.length - 1; i > 0;) {
        const up = (i - 1) >> 1;
        if (!before(i, up)) break;
        swap(i, up);
        i = up;
      }
    },
    pop() {
      const top = items[0],
        last = items.pop()!;
      if (items.length) {
        items[0] = last;
        for (let i = 0; ;) {
          let least = i;
          for (const c of [2 * i + 1, 2 * i + 2])
            if (c < items.length && before(c, least)) least = c;
          if (least === i) break;
          swap(i, least);
          i = least;
        }
      }
      return top;
    },
  };
}
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export function boundsOf(points: Point[], margin = 0): Box {
  let x = Infinity,
    y = Infinity,
    right = -Infinity,
    top = -Infinity;
  for (const p of points) {
    x = Math.min(x, p.x);
    y = Math.min(y, p.y);
    right = Math.max(right, p.x);
    top = Math.max(top, p.y);
  }
  return {
    x: x - margin,
    y: y - margin,
    w: right - x + 2 * margin,
    h: top - y + 2 * margin,
  };
}
export const outline = (b: Box): Point[] => [
  { x: b.x, y: b.y },
  { x: b.x + b.w, y: b.y },
  { x: b.x + b.w, y: b.y + b.h },
  { x: b.x, y: b.y + b.h },
  { x: b.x, y: b.y },
];
/** Marching squares: the lines where `value` crosses `level`, joined into polylines. */
export function contour(
  value: (x: number, y: number) => number,
  box: Box,
  level: number,
  cells = 48,
): Point[][] {
  const w = box.w / cells,
    h = box.h / cells,
    side = cells + 1;
  const grid = new Float64Array(side * side);
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++)
      grid[j * side + i] = value(box.x + i * w, box.y + j * h) - level;
  const at = new Map<number, Point>(),
    links = new Map<number, number[]>();
  // Every grid edge has one id: horizontal edges are even, vertical ones odd.
  const cross = (i: number, j: number, vertical: boolean) => {
    const id = 2 * (j * side + i) + (vertical ? 1 : 0);
    if (!at.has(id)) {
      const a = grid[j * side + i],
        b = vertical ? grid[(j + 1) * side + i] : grid[j * side + i + 1],
        t = a / (a - b);
      at.set(id, {
        x: box.x + (i + (vertical ? 0 : t)) * w,
        y: box.y + (j + (vertical ? t : 0)) * h,
      });
    }
    return id;
  };
  const link = (a: number, b: number) => {
    links.set(a, [...(links.get(a) ?? []), b]);
    links.set(b, [...(links.get(b) ?? []), a]);
  };
  for (let j = 0; j < cells; j++)
    for (let i = 0; i < cells; i++) {
      const corner = [
          grid[j * side + i],
          grid[j * side + i + 1],
          grid[(j + 1) * side + i + 1],
          grid[(j + 1) * side + i],
        ],
        inside = corner.map((v) => v > 0);
      const edges = [
        () => cross(i, j, false),
        () => cross(i + 1, j, true),
        () => cross(i, j + 1, false),
        () => cross(i, j, true),
      ];
      const cut = [0, 1, 2, 3].filter((e) => inside[e] !== inside[(e + 1) % 4]);
      if (cut.length === 2) link(edges[cut[0]](), edges[cut[1]]());
      else if (cut.length === 4) {
        const joined = corner.reduce((a, b) => a + b, 0) > 0 === inside[0];
        const pairs = joined
          ? [
              [0, 1],
              [2, 3],
            ]
          : [
              [3, 0],
              [1, 2],
            ];
        for (const [a, b] of pairs) link(edges[a](), edges[b]());
      }
    }
  const lines: Point[][] = [],
    used = new Set<number>();
  const follow = (start: number) => {
    const line = [at.get(start)!];
    used.add(start);
    let here = start;
    for (;;) {
      const next = links.get(here)!.find((id) => !used.has(id));
      if (next === undefined) break;
      used.add(next);
      line.push(at.get(next)!);
      here = next;
    }
    if (line.length > 2 && links.get(here)!.includes(start)) line.push(line[0]);
    lines.push(line);
  };
  for (const [id, next] of links)
    if (next.length === 1 && !used.has(id)) follow(id);
  for (const id of links.keys()) if (!used.has(id)) follow(id);
  return lines;
}
