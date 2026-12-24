/**
 * TRACLUS: J.-G. Lee, J. Han & K.-Y. Whang (2007), Trajectory Clustering: A
 * Partition-and-Group Framework. SIGMOD, 593–604.
 * Rows are (x, y, path number, time). Every path is cut where a longer straight piece would
 * need more bits than the raw points (approximate MDL); the pieces are grouped by density
 * under a distance made of a perpendicular, a parallel and an angular part; a sweep across
 * each group draws its representative path. Written from the paper as remembered, next to two
 * public Python versions (apolcyn/traclus_impl, traclus-python).
 * Choices made here: the three distance parts weigh the same; logarithms count from a
 * precision δ, and a deviation below it costs nothing; the bits of the deviations are added
 * piece by piece; a cut may have to save `cost` more bits; neighbours come from a full scan.
 * The paper labels pieces, not points: a point takes the label of the piece that covers it,
 * and a point where two pieces meet takes the later one unless only the earlier one is in a
 * cluster.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { NOISE, narrator, projector, rowsOf, UNSEEN } from "../kit";
import { pacer, positive, whole } from "../density/common";

export interface Segment {
  a: Point;
  b: Point;
  /** Path number and the positions of both ends on it. */
  path: number;
  from: number;
  to: number;
}
const span = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
type Line = Pick<Segment, "a" | "b">;
/** Perpendicular, parallel and angular distance; the shorter line is measured from the longer. */
export function lineDistances(one: Line, two: Line) {
  const [l, s] =
      span(one.a, one.b) >= span(two.a, two.b) ? [one, two] : [two, one],
    long = span(l.a, l.b),
    short = span(s.a, s.b);
  if (!(long > 0))
    return { perpendicular: span(l.a, s.a), parallel: 0, angular: 0 };
  const ux = (l.b.x - l.a.x) / long,
    uy = (l.b.y - l.a.y) / long;
  const along = (p: Point) => (p.x - l.a.x) * ux + (p.y - l.a.y) * uy,
    off = (p: Point) => Math.abs((p.y - l.a.y) * ux - (p.x - l.a.x) * uy),
    p = off(s.a),
    q = off(s.b);
  // From a projected end to the nearer end of the longer line.
  const side = (t: number) => Math.min(Math.abs(t), Math.abs(t - long));
  const dx = s.b.x - s.a.x,
    dy = s.b.y - s.a.y,
    ahead = dx * ux + dy * uy > 0;
  return {
    perpendicular: p + q > 0 ? (p * p + q * q) / (p + q) : 0,
    parallel: Math.min(side(along(s.a)), side(along(s.b))),
    angular: ahead ? Math.abs(dy * ux - dx * uy) : short,
  };
}
export function lineDistance(one: Line, two: Line) {
  const d = lineDistances(one, two);
  return d.perpendicular + d.parallel + d.angular;
}
/**
 * Bits for one straight piece and the deviations from it, or for the raw points.
 * A length v costs log₂(v/δ), nothing below the precision δ.
 */
export function mdl(
  path: Point[],
  from: number,
  to: number,
  cut: boolean,
  precision = 1,
) {
  const bits = (v: number) => Math.log2(Math.max(1, v / precision));
  let raw = 0,
    pieces = bits(span(path[from], path[to]));
  for (let i = from; i < to; i++) {
    const step = { a: path[i], b: path[i + 1] };
    raw += bits(span(step.a, step.b));
    const d = lineDistances({ a: path[from], b: path[to] }, step);
    pieces += bits(d.perpendicular) + bits(d.angular);
  }
  return cut ? pieces : raw;
}
/** Positions of the characteristic points, both ends included. */
export function characteristic(path: Point[], precision = 1, slack = 0) {
  const kept = [0];
  let start = 0,
    length = 1;
  while (start + length < path.length) {
    const now = start + length;
    if (
      length > 1 &&
      mdl(path, start, now, true, precision) >
        mdl(path, start, now, false, precision) + slack
    ) {
      kept.push(now - 1);
      start = now - 1;
      length = 1;
    } else length++;
  }
  if (path.length > 1) kept.push(path.length - 1);
  return kept;
}
/** Average path of a group: a line across the main direction sweeps over the ends. */
export function representative(group: Line[], least: number, gap: number) {
  let vx = 0,
    vy = 0;
  for (const s of group) {
    vx += s.b.x - s.a.x;
    vy += s.b.y - s.a.y;
  }
  const size = Math.hypot(vx, vy);
  if (!(size > 0)) return [];
  const c = vx / size,
    s = vy / size;
  const turned = group.map(({ a, b }) => {
    const p = { x: a.x * c + a.y * s, y: a.y * c - a.x * s },
      q = { x: b.x * c + b.y * s, y: b.y * c - b.x * s };
    return p.x <= q.x ? [p, q] : [q, p];
  });
  const stops = turned
    .flat()
    .map((p) => p.x)
    .sort((a, b) => a - b);
  const out: Point[] = [];
  let last = -Infinity;
  for (const x of stops) {
    const hit = turned.filter(([p, q]) => p.x <= x && x <= q.x);
    if (hit.length < least || x - last < gap || x === last) continue;
    last = x;
    const y =
      hit.reduce(
        (sum, [p, q]) =>
          sum +
          (q.x > p.x
            ? p.y + ((q.y - p.y) * (x - p.x)) / (q.x - p.x)
            : (p.y + q.y) / 2),
        0,
      ) / hit.length;
    out.push({ x: x * c - y * s, y: x * s + y * c });
  }
  return out;
}
export const traclus: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length;
  if (rows[0].length < 3)
    throw new Error(
      "가로 위치, 세로 위치, 경로 번호 순서로 열이 3개 이상 필요합니다. 넷째 열은 시각입니다.",
    );
  const radius = positive(o.epsilon, "선분 거리 ε"),
    minLines = whole(o.minPts, 1, "최소 선분 수"),
    precision = positive(o.bandwidth, "위치 정밀도 δ"),
    slack = o.cost,
    gap = o.gamma,
    say = narrator(r),
    project = projector(points, rows);
  if (!(slack >= 0) || !(gap >= 0))
    throw new Error("자르기 여유와 대표 경로 간격은 0 이상이어야 합니다.");
  const byPath = new Map<number, number[]>();
  rows.forEach((v, i) => byPath.set(v[2], [...(byPath.get(v[2]) ?? []), i]));
  const paths = [...byPath.values()].map((ids) =>
      [...ids].sort((a, b) => (rows[a][3] ?? a) - (rows[b][3] ?? b) || a - b),
    ),
    place = (i: number): Point => ({ x: rows[i][0], y: rows[i][1] });
  let labels = rows.map(() => UNSEEN);
  say(
    "initialize",
    "paths",
    `점 ${n}개를 시각 순서로 이어 경로 ${paths.length}개로 읽습니다.`,
    {
      labels,
      edges: paths.flatMap((ids) =>
        ids.slice(1).map((b, i) => ({ a: ids[i], b })),
      ),
    },
    { facts: { 경로: paths.length } },
  );
  const segments: Segment[] = [],
    given: number[] = [];
  const curves = (extra: { points: Point[]; label?: number }[] = []) => [
    ...segments.map((s, i) => ({
      points: [project([s.a.x, s.a.y]), project([s.b.x, s.b.y])],
      ...(given[i] >= 0 ? { label: given[i] } : {}),
    })),
    ...extra,
  ];
  const drawn = pacer(paths.length, 24);
  paths.forEach((ids, p) => {
    const line = ids.map(place),
      kept = characteristic(line, precision, slack);
    for (let q = 1; q < kept.length; q++)
      if (span(line[kept[q - 1]], line[kept[q]]) > 0) {
        segments.push({
          a: line[kept[q - 1]],
          b: line[kept[q]],
          path: p,
          from: kept[q - 1],
          to: kept[q],
        });
        given.push(UNSEEN);
      }
    if (drawn(p))
      say(
        "split",
        "partition",
        `${p + 1}번 경로를 방향이 크게 바뀌는 곳에서 잘라 선분 ${kept.length - 1}개로 줄입니다.`,
        { focus: kept.map((q) => ids[q]) },
        { curves: curves(), facts: { 경로: p + 1, 선분: segments.length } },
      );
  });
  const m = segments.length;
  if (!m) throw new Error("움직인 경로가 하나도 없습니다.");
  const pointLabels = () => {
    const next = rows.map(() => UNSEEN);
    segments.forEach((s, i) => {
      for (let q = s.from; q <= s.to; q++) {
        const id = paths[s.path][q];
        if (given[i] >= 0 || next[id] < 0) next[id] = given[i];
      }
    });
    return next;
  };
  const near = segments.map((s) =>
      segments.flatMap((t, j) => (lineDistance(s, t) <= radius ? [j] : [])),
    ),
    ends = (ids: number[]) => [
      ...new Set(
        ids.flatMap((i) => {
          const s = segments[i];
          return paths[s.path].slice(s.from, s.to + 1);
        }),
      ),
    ],
    show = pacer(m, 90);
  let cluster = 0;
  const draw = () => {
    labels = pointLabels();
    return { labels };
  };
  let asked = 0;
  for (let i = 0; i < m; i++) {
    if (given[i] !== UNSEEN) continue;
    if (near[i].length < minLines) {
      given[i] = NOISE;
      if (show(asked++))
        say(
          "neighbors",
          "thin",
          `선분 ${i + 1}의 ε 안에는 선분이 ${near[i].length}개뿐이라 우선 잡음으로 둡니다.`,
          { ...draw(), focus: ends([i]) },
          { curves: curves(), facts: { 선분: m, 군집: cluster } },
        );
      continue;
    }
    const queue: number[] = [];
    for (const j of near[i]) {
      if (given[j] >= 0) continue;
      given[j] = cluster;
      if (j !== i) queue.push(j);
    }
    asked++;
    say(
      "core",
      "start",
      `선분 ${i + 1} 곁에 선분 ${near[i].length}개가 있어 ${cluster + 1}번 군집을 시작합니다.`,
      { ...draw(), focus: ends([i]) },
      { curves: curves(), facts: { 선분: m, 군집: cluster + 1 } },
    );
    while (queue.length) {
      const j = queue.shift()!;
      if (near[j].length < minLines) continue;
      const fresh = near[j].filter((t) => given[t] < 0);
      for (const t of fresh) {
        // A piece once called noise is not a core, so it need not be asked again.
        if (given[t] === UNSEEN) queue.push(t);
        given[t] = cluster;
      }
      if (fresh.length && show(asked++))
        say(
          "expand",
          "grow",
          `선분 ${j + 1}에서 이어진 선분 ${fresh.length}개가 ${cluster + 1}번 군집에 들어옵니다.`,
          { ...draw(), focus: ends([j]) },
          { curves: curves(), facts: { 선분: m, 군집: cluster + 1 } },
        );
    }
    cluster++;
  }
  // A group made by one or two paths walking back and forth is not a common route.
  let kept = 0;
  for (let c = 0; c < cluster; c++) {
    const own = given.flatMap((l, i) => (l === c ? [i] : [])),
      walkers = new Set(own.map((i) => segments[i].path)).size,
      stays = walkers >= minLines;
    own.forEach((i) => (given[i] = stays ? kept : NOISE));
    if (stays) kept++;
    else
      say(
        "prune",
        "few",
        `선분은 모였지만 지나간 경로가 ${walkers}개뿐이라 군집에서 뺍니다.`,
        { ...draw(), focus: ends(own) },
        { curves: curves() },
      );
  }
  const routes: { points: Point[]; label: number }[] = [];
  for (let c = 0; c < kept; c++) {
    const own = given.flatMap((l, i) => (l === c ? [i] : [])),
      line = representative(
        own.map((i) => segments[i]),
        minLines,
        gap,
      );
    if (line.length > 1)
      routes.push({ points: line.map((p) => project([p.x, p.y])), label: c });
    say(
      "representatives",
      "route",
      line.length > 1
        ? `${c + 1}번 군집의 선분 ${own.length}개를 가로질러 훑으며 평균 위치를 이어 대표 경로를 그립니다.`
        : `${c + 1}번 군집은 선분이 ${minLines}개 이상 겹치는 곳이 짧아 대표 경로가 없습니다.`,
      { ...draw(), focus: ends(own) },
      { curves: curves(routes) },
    );
  }
  labels = pointLabels().map((l) => Math.max(NOISE, l));
  // Points shared by two pieces can hide a group; numbers must have no holes.
  const used = [...new Set(labels.filter((l) => l >= 0))].sort((a, b) => a - b),
    name = (l: number) => (l < 0 ? l : used.indexOf(l));
  labels = labels.map(name);
  given.forEach((l, i) => (given[i] = name(l)));
  say(
    "finish",
    "done",
    kept
      ? `함께 지나간 구간 ${kept}개와 대표 경로를 얻습니다.`
      : "경로 여럿이 함께 지나간 구간이 없습니다.",
    { labels, focus: [] },
    {
      curves: routes.map((v) => ({ ...v, label: name(v.label) })),
      facts: { 선분: m, 군집: kept },
      table: {
        title: "군집마다 지나간 경로",
        columns: ["군집", "선분", "경로"],
        rows: used.map((_, c) => {
          const own = segments.filter((_, i) => given[i] === c);
          return [c + 1, own.length, new Set(own.map((s) => s.path)).size];
        }),
      },
    },
    { clusters: used.length, segments: m },
  );
};
