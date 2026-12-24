/**
 * A small multilevel k-way partitioner for graphs and hypergraphs, in the spirit of
 * METIS and hMETIS (Karypis & Kumar 1998; Karypis et al. 1999), which the 2002 paper calls:
 * vertices are paired along heavy connections until few are left, the small problem is
 * split by growing K parts, and every level is refined while it is unpacked again.
 * Refinement is a K-way Fiduccia–Mattheyses pass: move the vertex with the best gain, lock
 * it, and keep the best prefix of the moves.
 *
 * It is not the original library: the initial split grows K parts directly instead of
 * bisecting recursively, gains are found by scanning instead of bucket lists, and the
 * whole procedure is repeated a few times with the smallest cut kept.
 */
import { random } from "../../math";
import { shuffle } from "../kit";

/** Bookkeeping of one partition while vertices move; -1 means not placed yet. */
export interface Tracker {
  /** How strongly v is tied to the vertices already in part p. */
  pull(v: number, p: number): number;
  /** Decrease of the cut when v goes to part p. */
  gain(v: number, p: number): number;
  /** Increase of the tie breaker, used only between moves of equal gain. */
  soft(v: number, p: number): number;
  move(v: number, p: number): void;
}
export interface Net {
  /** Number of original vertices inside each vertex. */
  weights: number[];
  /** Connection of v to every vertex, for pairing. */
  affinity(v: number): Float64Array;
  contract(map: Int32Array, count: number): Net;
  cut(part: ArrayLike<number>): number;
  track(part: Int32Array, k: number): Tracker;
}
/** Weighted graph as a dense symmetric matrix; the cut is the weight between parts. */
export function graphNet(w: Float64Array[], weights = w.map(() => 1)): Net {
  const n = w.length;
  return {
    weights,
    affinity: (v) => w[v],
    contract(map, count) {
      const next = Array.from({ length: count }, () => new Float64Array(count)),
        size = Array(count).fill(0) as number[];
      for (let i = 0; i < n; i++) {
        size[map[i]] += weights[i];
        for (let j = 0; j < n; j++)
          if (map[i] !== map[j]) next[map[i]][map[j]] += w[i][j];
      }
      return graphNet(next, size);
    },
    cut(part) {
      let s = 0;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < i; j++) if (part[i] !== part[j]) s += w[i][j];
      return s;
    },
    track(part, k) {
      const tie = Array.from({ length: n }, () => new Float64Array(k));
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          if (i !== j && part[j] >= 0) tie[i][part[j]] += w[i][j];
      return {
        pull: (v, p) => tie[v][p],
        gain: (v, p) => tie[v][p] - tie[v][part[v]],
        soft: () => 0,
        move(v, p) {
          const from = part[v];
          for (let i = 0; i < n; i++) {
            if (i === v) continue;
            if (from >= 0) tie[i][from] -= w[i][v];
            tie[i][p] += w[i][v];
          }
          part[v] = p;
        },
      };
    },
  };
}
/**
 * Unweighted hypergraph; the cut counts nets that touch more than one part, however
 * unevenly. Because one move rarely frees a whole net, equal gains are broken by
 * concentration Σₑ Σₚ (share of e in p)².
 */
export function hyperNet(
  nets: number[][],
  weights: number[],
  sizes = nets.map((e) => e.length),
): Net {
  const n = weights.length,
    on: number[][] = Array.from({ length: n }, () => []);
  nets.forEach((e, i) => e.forEach((v) => on[v].push(i)));
  return {
    weights,
    affinity(v) {
      const s = new Float64Array(n);
      for (const e of on[v])
        for (const u of nets[e]) if (u !== v) s[u] += 1 / (sizes[e] - 1);
      return s;
    },
    contract(map, count) {
      const size = Array(count).fill(0) as number[],
        next: number[][] = [],
        kept: number[] = [];
      weights.forEach((x, v) => (size[map[v]] += x));
      nets.forEach((e, i) => {
        const pins = [...new Set(e.map((v) => map[v]))];
        if (pins.length < 2) return;
        next.push(pins);
        kept.push(sizes[i]);
      });
      return hyperNet(next, size, kept);
    },
    cut: (part) =>
      nets.filter((e) => e.some((v) => part[v] !== part[e[0]])).length,
    track(part, k) {
      const pins = nets.map(() => new Int32Array(k)),
        mass = nets.map(() => new Float64Array(k));
      nets.forEach((e, i) =>
        e.forEach((v) => {
          if (part[v] < 0) return;
          pins[i][part[v]]++;
          mass[i][part[v]] += weights[v];
        }),
      );
      return {
        pull: (v, p) =>
          on[v].reduce(
            (s, e) => s + mass[e][p] / Math.max(1, sizes[e] - weights[v]),
            0,
          ),
        gain(v, p) {
          const from = part[v];
          let s = 0;
          for (const e of on[v]) {
            const all = nets[e].length;
            if (all < 2) continue;
            if (pins[e][from] === all) s--;
            else if (pins[e][p] === all - 1) s++;
          }
          return s;
        },
        soft(v, p) {
          const from = part[v],
            x = weights[v];
          let s = 0;
          for (const e of on[v])
            s += (2 * x * (mass[e][p] - mass[e][from] + x)) / sizes[e] ** 2;
          return s;
        },
        move(v, p) {
          for (const e of on[v]) {
            if (part[v] >= 0) {
              pins[e][part[v]]--;
              mass[e][part[v]] -= weights[v];
            }
            pins[e][p]++;
            mass[e][p] += weights[v];
          }
          part[v] = p;
        },
      };
    },
  };
}
/** What happened, in original vertices, for the run that was kept. */
export interface Stage {
  kind: "coarsen" | "grow" | "refine";
  /** Vertices of the graph at this level. */
  vertices: number;
  /** Original vertices that changed part together, in order. */
  changes: { ids: number[]; to: number }[];
  cut: number;
}
export interface Partition {
  part: number[];
  cut: number;
  /** Largest number of original vertices a part may hold. */
  capacity: number;
  stages: Stage[];
}
/** Best achievable is ⌈n/K⌉; `slack` = 0.05 allows five percent more. */
export const capacityOf = (n: number, k: number, slack: number) =>
  Math.max(Math.ceil(n / k), Math.floor(((1 + slack) * n) / k + 1e-9));

const EPS = 1e-9;
function refine(
  net: Net,
  part: Int32Array,
  k: number,
  capacity: number,
  order: number[],
) {
  const n = net.weights.length,
    moved: { v: number; to: number }[][] = [];
  const load = Array(k).fill(0) as number[];
  part.forEach((p, v) => (load[p] += net.weights[v]));
  const excess = () => load.reduce((s, x) => s + Math.max(0, x - capacity), 0);
  for (let pass = 0; pass < 12; pass++) {
    const tracker = net.track(part, k),
      locked = new Uint8Array(n),
      log: { v: number; from: number; to: number }[] = [];
    let gained = 0,
      extra = 0,
      over = excess(),
      best = { over, gained: 0, extra: 0, length: 0 };
    while (log.length < n && log.length - best.length < Math.max(60, n / 4)) {
      let pick = -1,
        to = -1,
        high = -Infinity,
        soft = -Infinity;
      for (const v of order) {
        if (locked[v]) continue;
        const from = part[v],
          x = net.weights[v];
        // An overfull part has to give vertices away before anything else moves.
        if (over > 0 && load[from] <= capacity) continue;
        for (let p = 0; p < k; p++) {
          // Full parts may overflow by one vertex for one move, or nothing could ever
          // be exchanged; the kept prefix always ends within the capacity again.
          if (p === from || (over > 0 && load[p] + x > capacity)) continue;
          const g = tracker.gain(v, p);
          if (g < high - EPS) continue;
          const s = tracker.soft(v, p);
          if (g > high + EPS || s > soft + EPS) {
            pick = v;
            to = p;
            high = g;
            soft = s;
          }
        }
      }
      if (pick < 0) break;
      const from = part[pick];
      tracker.move(pick, to);
      load[from] -= net.weights[pick];
      load[to] += net.weights[pick];
      locked[pick] = 1;
      gained += high;
      extra += soft;
      over = excess();
      log.push({ v: pick, from, to });
      if (
        over < best.over ||
        (over === best.over &&
          (gained > best.gained + EPS ||
            (gained > best.gained - EPS && extra > best.extra + EPS)))
      )
        best = { over, gained, extra, length: log.length };
    }
    for (const m of log.splice(best.length).reverse()) {
      part[m.v] = m.from;
      load[m.to] -= net.weights[m.v];
      load[m.from] += net.weights[m.v];
    }
    if (!log.length) break;
    moved.push(log);
  }
  return moved;
}
/** K parts grown side by side: the lightest one takes the vertex tied to it most. */
function grow(net: Net, k: number, capacity: number, order: number[]) {
  const n = net.weights.length,
    part = new Int32Array(n).fill(-1),
    tracker = net.track(part, k),
    load = Array(k).fill(0) as number[],
    log: { v: number; to: number }[] = [];
  const put = (v: number, p: number) => {
    tracker.move(v, p);
    load[p] += net.weights[v];
    log.push({ v, to: p });
  };
  for (let p = 0; p < Math.min(k, n); p++) {
    // Each part starts from a vertex tied as little as possible to the earlier ones.
    let seed = -1,
      low = Infinity;
    for (const v of order) {
      if (part[v] >= 0) continue;
      let s = 0;
      for (let q = 0; q < p; q++) s += tracker.pull(v, q);
      if (s < low - EPS) {
        low = s;
        seed = v;
      }
    }
    put(seed, p);
  }
  while (log.length < n) {
    const p = load.indexOf(Math.min(...load));
    let pick = -1,
      high = -Infinity;
    for (const v of order) {
      if (part[v] >= 0) continue;
      const s =
        tracker.pull(v, p) - (load[p] + net.weights[v] > capacity ? 1e9 : 0);
      if (s > high + EPS) {
        high = s;
        pick = v;
      }
    }
    put(pick, p);
  }
  return { part, log };
}
/** Pairs every vertex with the free neighbour it is tied to most. */
function pairUp(net: Net, heaviest: number, order: number[]) {
  const n = net.weights.length,
    map = new Int32Array(n).fill(-1);
  let count = 0;
  for (const v of order) {
    if (map[v] >= 0) continue;
    const tie = net.affinity(v);
    let mate = -1;
    for (const u of order)
      if (
        u !== v &&
        map[u] < 0 &&
        tie[u] > 0 &&
        net.weights[u] + net.weights[v] <= heaviest &&
        (mate < 0 || tie[u] > tie[mate] + EPS)
      )
        mate = u;
    map[v] = count;
    if (mate >= 0) map[mate] = count;
    count++;
  }
  return { map, count };
}
function once(
  net: Net,
  k: number,
  capacity: number,
  rng: () => number,
): Omit<Partition, "capacity"> & { over: number } {
  const size = (v: Net) => v.weights.length,
    mixed = (v: Net) =>
      shuffle(
        v.weights.map((_, i) => i),
        rng,
      ),
    n = size(net),
    small = Math.max(24, 6 * k),
    levels = [{ net, members: net.weights.map((_, i) => [i]) }],
    maps: Int32Array[] = [],
    stages: Stage[] = [];
  for (;;) {
    const { net: fine, members } = levels.at(-1)!;
    if (size(fine) <= small) break;
    const { map, count } = pairUp(
      fine,
      Math.max(2, Math.ceil((1.5 * n) / small)),
      mixed(fine),
    );
    if (count > 0.95 * size(fine)) break;
    const joined: number[][] = Array.from({ length: count }, () => []);
    members.forEach((ids, v) => joined[map[v]].push(...ids));
    maps.push(map);
    levels.push({ net: fine.contract(map, count), members: joined });
    stages.push({ kind: "coarsen", vertices: count, changes: [], cut: 0 });
  }
  const top = levels.at(-1)!;
  let part = new Int32Array(0),
    lowest = { over: Infinity, cut: Infinity };
  let first: Stage[] = [];
  const total = (load: ArrayLike<number>, v: Net) => {
    const sums = Array(k).fill(0) as number[];
    v.weights.forEach((x, i) => (sums[load[i]] += x));
    return sums.reduce((s, x) => s + Math.max(0, x - capacity), 0);
  };
  const stage = (
    kind: Stage["kind"],
    at: (typeof levels)[number],
    log: { v: number; to: number }[],
    cut: number,
  ): Stage => ({
    kind,
    vertices: size(at.net),
    changes: log.map((m) => ({ ids: at.members[m.v], to: m.to })),
    cut,
  });
  for (let start = 0; start < 6; start++) {
    const order = mixed(top.net),
      grown = grow(top.net, k, capacity, order),
      before = top.net.cut(grown.part),
      current = stage("grow", top, grown.log, before),
      moves = refine(top.net, grown.part, k, capacity, order),
      cut = top.net.cut(grown.part),
      over = total(grown.part, top.net);
    if (
      over < lowest.over ||
      (over === lowest.over && cut < lowest.cut - EPS)
    ) {
      lowest = { over, cut };
      part = grown.part;
      first = [current];
      if (moves.length) first.push(stage("refine", top, moves.flat(), cut));
    }
  }
  stages.push(...first);
  for (let level = levels.length - 2; level >= 0; level--) {
    const at = levels[level],
      coarse = part;
    part = maps[level].map((c) => coarse[c]);
    const moves = refine(at.net, part, k, capacity, mixed(at.net));
    stages.push(stage("refine", at, moves.flat(), at.net.cut(part)));
  }
  return {
    part: [...part],
    cut: net.cut(part),
    stages,
    over: total(part, net),
  };
}
/** Smallest cut over a few complete runs; every part stays within the capacity. */
export function partition(
  net: Net,
  wanted: number,
  slack: number,
  seed: number,
  runs = 4,
): Partition {
  const n = net.weights.length,
    k = Math.min(wanted, n),
    capacity = capacityOf(
      net.weights.reduce((a, b) => a + b, 0),
      k,
      slack,
    ),
    rng = random(seed);
  let best: ReturnType<typeof once> | undefined;
  for (let run = 0; run < runs; run++) {
    const next = once(net, k, capacity, rng);
    if (
      !best ||
      next.over < best.over ||
      (next.over === best.over && next.cut < best.cut - EPS)
    )
      best = next;
  }
  const { part, cut, stages } = best!;
  return { part, cut, stages, capacity };
}
