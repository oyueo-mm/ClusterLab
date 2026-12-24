/**
 * CluStream: Aggarwal, Han, Wang & Yu (2003), A Framework for Clustering Evolving Data
 * Streams. Online: q micro-clusters as additive feature vectors, with a pyramidal store of
 * snapshots. Offline: the horizon is cut out by subtraction, then weighted k-means runs on
 * the micro-clusters.
 * Reduced: the 2q first points initialise the micro-clusters, m = 10 recent points define
 * the relevance stamp, ticks without data take no snapshot, and the offline k-means keeps
 * the best of five starts. The offline step is also asked for at a few moments on the way.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { random } from "../../math";
import {
  compactLabels,
  meanOf,
  narrator,
  NOISE,
  plusPlus,
  sqDist,
  UNSEEN,
} from "../kit";
import { keepNumbers, pacer, positive, streamOf, whole } from "./common";

/** Cluster feature vector: sums that can be added and subtracted. */
export interface Micro {
  ids: number[];
  n: number;
  linear: number[];
  square: number[];
  time: number;
  timeSquare: number;
}
export const centre = (m: Micro) => m.linear.map((v) => v / m.n);
export function deviation(m: Micro) {
  let s = 0;
  m.linear.forEach(
    (v, j) => (s += Math.max(0, m.square[j] / m.n - (v / m.n) ** 2)),
  );
  return Math.sqrt(s);
}
const combine = (a: Micro, b: Micro, sign: 1 | -1): Micro => ({
  ids:
    sign > 0 ? [...a.ids, ...b.ids] : a.ids.filter((id) => !b.ids.includes(id)),
  n: a.n + sign * b.n,
  linear: a.linear.map((v, j) => v + sign * b.linear[j]),
  square: a.square.map((v, j) => v + sign * b.square[j]),
  time: a.time + sign * b.time,
  timeSquare: a.timeSquare + sign * b.timeSquare,
});
/** Upper-tail standard normal quantile (Abramowitz & Stegun 26.2.23). */
function upperQuantile(p: number) {
  const t = Math.sqrt(-2 * Math.log(Math.min(p, 1 - p))),
    z =
      t -
      (2.515517 + 0.802853 * t + 0.010328 * t * t) /
        (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t ** 3);
  return p < 0.5 ? z : -z;
}
const RECENT = 10;
/** Estimated arrival time of the most recent points. */
export function relevance(m: Micro) {
  const mean = m.time / m.n;
  if (m.n < 2 * RECENT) return mean;
  const sigma = Math.sqrt(Math.max(0, m.timeSquare / m.n - mean * mean));
  return mean + sigma * upperQuantile(RECENT / (2 * m.n));
}
export class CluStreamModel {
  micros: Micro[] = [];
  /** Snapshots by order: order i keeps the newest ones taken at multiples of 2^i. */
  private frames: { time: number; micros: Micro[] }[][] = [];
  private nextId = 0;
  constructor(
    readonly capacity: number,
    readonly boundary: number,
    readonly recency: number,
  ) {}
  single(row: number[], time: number): Micro {
    return {
      ids: [this.nextId++],
      n: 1,
      linear: [...row],
      square: row.map((v) => v * v),
      time,
      timeSquare: time * time,
    };
  }
  /** Micro-clusters from k-means groups of the first points. */
  start(rows: number[][], times: number[], owner: number[]) {
    const made: Micro[] = [];
    rows.forEach((row, i) => {
      const one = this.single(row, times[i]),
        old = made[owner[i]];
      made[owner[i]] = old
        ? { ...combine(old, one, 1), ids: old.ids }
        : { ...one };
    });
    this.micros = made;
    return made.map((m) => m.ids[0]);
  }
  insert(row: number[], time: number) {
    let near = 0;
    const middles = this.micros.map(centre);
    middles.forEach((c, i) => {
      if (sqDist(row, c) < sqDist(row, middles[near])) near = i;
    });
    const m = this.micros[near],
      gap = Math.sqrt(sqDist(row, middles[near]));
    const reach =
      m.n > 1
        ? this.boundary * deviation(m)
        : Math.min(
            ...middles.flatMap((c, i) =>
              i === near ? [] : [Math.sqrt(sqDist(c, middles[near]))],
            ),
          );
    if (gap <= reach) {
      const one = { ...this.single(row, time), ids: [] };
      this.micros[near] = combine(m, one, 1);
      return { kind: "absorb" as const, id: m.ids[0], gap, reach };
    }
    const made = this.single(row, time);
    let removed: Micro | undefined,
      merged = false;
    if (this.micros.length >= this.capacity) {
      const stamps = this.micros.map(relevance),
        oldest = stamps.indexOf(Math.min(...stamps));
      if (stamps[oldest] < time - this.recency)
        [removed] = this.micros.splice(oldest, 1);
      else if (this.micros.length > 1) {
        let best = [0, 1],
          least = Infinity;
        for (let a = 0; a < middles.length; a++)
          for (let b = a + 1; b < middles.length; b++) {
            const v = sqDist(middles[a], middles[b]);
            if (v < least) {
              least = v;
              best = [a, b];
            }
          }
        const [a, b] = best;
        merged = true;
        this.micros[a] = combine(this.micros[a], this.micros[b], 1);
        this.micros.splice(b, 1);
      }
    }
    this.micros.push(made);
    return {
      kind: "create" as const,
      id: made.ids[0],
      gap,
      reach,
      removed,
      merged,
    };
  }
  store(tick: number, keep = 5) {
    if (tick < 1) return;
    let order = 0;
    while (tick % 2 ** (order + 1) === 0) order++;
    const frame = (this.frames[order] ??= []);
    if (frame.at(-1)?.time === tick) frame.pop();
    frame.push({ time: tick, micros: [...this.micros] });
    if (frame.length > keep) frame.shift();
  }
  get stored() {
    return this.frames.reduce((s, f) => s + (f?.length ?? 0), 0);
  }
  /** Micro-clusters of the points that came after the last snapshot before `time`. */
  since(time: number) {
    const past = this.frames
      .flat()
      .filter((s) => s && s.time <= time)
      .reduce<{ time: number; micros: Micro[] } | undefined>(
        (a, b) => (!a || b.time > a.time ? b : a),
        undefined,
      );
    if (!past) return { from: -Infinity, micros: [...this.micros] };
    return {
      from: past.time,
      micros: this.micros.flatMap((m) => {
        const own = new Set(m.ids);
        let rest = m;
        for (const old of past.micros)
          if (own.has(old.ids[0]))
            rest = { ...combine(rest, old, -1), ids: m.ids };
        return rest.n > 0.5 ? [rest] : [];
      }),
    };
  }
}
/** k-means on weighted centres; seeds are drawn in proportion to the weights. */
export function weightedKMeans(
  rows: number[][],
  weights: number[],
  k: number,
  rng: () => number,
) {
  let best: { cost: number; centers: number[][]; owner: number[] } | undefined;
  for (let start = 0; start < 5; start++) {
    const left = rows.map((_, i) => i),
      centers: number[][] = [];
    while (centers.length < k && left.length) {
      let v = rng() * left.reduce((s, i) => s + weights[i], 0),
        at = left.findIndex((i) => (v -= weights[i]) < 0);
      if (at < 0) at = left.length - 1;
      centers.push(rows[left.splice(at, 1)[0]]);
    }
    let owner: number[] = [];
    for (let turn = 0; turn < 50; turn++) {
      const next = rows.map((row) => {
        let near = 0;
        centers.forEach((c, j) => {
          if (sqDist(row, c) < sqDist(row, centers[near])) near = j;
        });
        return near;
      });
      if (next.every((v, i) => v === owner[i])) break;
      owner = next;
      centers.forEach((_, c) => {
        const ids = rows.flatMap((_, i) => (owner[i] === c ? [i] : [])),
          total = ids.reduce((s, i) => s + weights[i], 0);
        if (total > 0)
          centers[c] = rows[0].map(
            (_, j) =>
              ids.reduce((s, i) => s + weights[i] * rows[i][j], 0) / total,
          );
      });
    }
    const cost = rows.reduce(
      (s, row, i) => s + weights[i] * sqDist(row, centers[owner[i]]),
      0,
    );
    if (!best || cost < best.cost) best = { cost, centers, owner };
  }
  return best!;
}
export const clustream: MoreEngine = (points, o, r, input) => {
  const { rows, times, project } = streamOf(points, input),
    n = rows.length,
    q = whole(o.maxClusters, 2, "미소군집 수"),
    k = whole(o.k, 1, "군집 수 K"),
    horizon = positive(o.maxAge, "살펴볼 기간"),
    recency = positive(o.minSize, "최근성 한도"),
    boundary = positive(o.scaleCoefficient, "경계 배수"),
    rng = random(o.seed),
    say = narrator(r);
  const model = new CluStreamModel(q, boundary, recency),
    clock = times.map((t) => t - times[0] + 1);
  let labels = rows.map(() => UNSEEN);
  /** First id of the micro-cluster that took each point; ids survive merging. */
  const owner: number[] = [],
    named = new Map<number, number>();
  const holder = () => {
    const at = new Map<number, Micro>();
    for (const m of model.micros) for (const id of m.ids) at.set(id, m);
    return at;
  };
  const circles = () =>
    model.micros.map((m) => {
      const c = project(centre(m)),
        // Canvas size of one deviation, never too small to see.
        size = deviation(m) / Math.sqrt(rows[0].length),
        edge = project(centre(m).map((v) => v + size)),
        rx = Math.max(0.008, Math.abs(edge.x - c.x)),
        ry = Math.max(0.008, Math.abs(edge.y - c.y));
      return {
        label: named.get(m.ids[0]),
        points: Array.from({ length: 17 }, (_, i): Point => {
          const a = (i * Math.PI) / 8;
          return { x: c.x + rx * Math.cos(a), y: c.y + ry * Math.sin(a) };
        }),
      };
    });
  const facts = (time: number) => ({
    시각: times[0] + time - 1,
    미소군집: model.micros.length,
    "보관한 스냅숏": model.stored,
  });
  say(
    "initialize",
    "seed",
    `점을 모두 저장하지 않고 미소군집 ${q}개까지로 요약합니다.`,
    { labels },
  );
  const first = Math.min(n, 2 * q),
    head = rows.slice(0, first);
  let centers = plusPlus(head, Math.min(q, first), o.seed).map((i) => head[i]),
    group: number[] = [];
  for (let turn = 0; turn < 20; turn++) {
    group = head.map((row) =>
      centers.reduce(
        (a, c, j) => (sqDist(row, c) < sqDist(row, centers[a]) ? j : a),
        0,
      ),
    );
    centers = centers.map((c, j) => {
      const ids = group.flatMap((g, i) => (g === j ? [i] : []));
      return ids.length ? meanOf(head, ids) : c;
    });
  }
  group = compactLabels(group);
  const born = model.start(head, clock, group);
  group.forEach((g, i) => (owner[i] = born[g]));
  labels = labels.map((l, i) => (i < first ? NOISE : l));
  model.store(Math.floor(clock[first - 1]));
  say(
    "prototype",
    "micro",
    `먼저 온 점 ${first}개로 미소군집 ${model.micros.length}개를 만듭니다.`,
    { labels, focus: head.map((_, i) => i) },
    { curves: circles(), facts: facts(clock[first - 1]) },
  );
  const macro = (count: number, last: boolean) => {
    const time = clock[count - 1],
      { from, micros } = model.since(time - horizon);
    say(
      "aggregate",
      "horizon",
      Number.isFinite(from)
        ? `지금 요약에서 시각 ${times[0] + from - 1}의 요약을 빼, 그 뒤에 온 점만 남깁니다.`
        : "아직 기간이 짧아 지금까지의 요약을 모두 씁니다.",
      { focus: [] },
      {
        facts: {
          ...facts(time),
          "기간 안의 점": Math.round(micros.reduce((s, m) => s + m.n, 0)),
        },
      },
    );
    const found = weightedKMeans(
      micros.map(centre),
      micros.map((m) => m.n),
      k,
      rng,
    );
    const at = holder(),
      group = new Map(micros.map((m, i) => [m.ids[0], found.owner[i]]));
    const raw = rows.map((_, i) => {
      if (i >= count) return UNSEEN;
      const m = clock[i] > from ? at.get(owner[i]) : undefined;
      return m ? (group.get(m.ids[0]) ?? NOISE) : NOISE;
    });
    const names = keepNumbers(
      found.centers.map((_, c) => labels.filter((_, i) => raw[i] === c)),
    );
    labels = raw.map((l) => (l >= 0 ? names[l] : l));
    if (last) {
      const plain = compactLabels(labels),
        rename = new Map(labels.map((l, i) => [l, plain[i]]));
      names.forEach((l, c) => (names[c] = rename.get(l) ?? NOISE));
      labels = plain;
    }
    named.clear();
    group.forEach((c, id) => named.set(id, names[c]));
    say(
      last ? "extract" : "maximization",
      "macro",
      `미소군집을 무게만큼 셈에 넣어 군집 ${found.centers.length}개로 묶습니다.`,
      {
        labels,
        focus: [],
        centers: found.centers.map((c, i) => ({
          ...project(c),
          id: names[i],
          label: names[i],
        })),
      },
      { curves: circles() },
    );
  };
  macro(first, first === n);
  const rest = n - first,
    shown = pacer(rest, 90, 6),
    every = Math.max(1, Math.ceil(rest / 5));
  for (let i = first; i < n; i++) {
    const time = clock[i],
      done = model.insert(rows[i], time);
    owner[i] = done.id;
    model.store(Math.floor(time));
    const label = named.get(
      model.micros.find((m) => m.ids.includes(done.id))!.ids[0],
    );
    labels = [...labels];
    labels[i] = label ?? NOISE;
    const big = done.kind === "create" && (done.removed || done.merged);
    if (shown(i - first) || (big && n <= 240))
      say(
        done.kind === "absorb"
          ? "insert"
          : done.removed
            ? "prune"
            : done.merged
              ? "merge"
              : "insert",
        done.kind === "absorb"
          ? "absorb"
          : done.removed
            ? "forget"
            : done.merged
              ? "join"
              : "create",
        done.kind === "absorb"
          ? `점 ${i + 1}은 가장 가까운 미소군집의 경계 안이라 거기에 더합니다.`
          : done.removed
            ? `점 ${i + 1}로 새 미소군집을 만들고, 오래 조용하던 것을 지웁니다.`
            : done.merged
              ? `점 ${i + 1}로 새 미소군집을 만들고, 가장 가까운 두 개를 합칩니다.`
              : `점 ${i + 1}은 어느 경계에도 들지 않아 새 미소군집이 됩니다.`,
        { labels, focus: [i] },
        { curves: circles(), facts: facts(time) },
      );
    if ((i - first + 1) % every === 0 && i + 1 < n) macro(i + 1, false);
  }
  if (first < n) macro(n, true);
  const count = new Set(labels.filter((l) => l >= 0)).size;
  say(
    "finish",
    "done",
    `최근 기간의 군집 ${count}개입니다. 그 전에 온 점은 셈에서 뺐습니다.`,
    { labels },
    {},
    { clusters: count, micros: model.micros.length },
  );
};
