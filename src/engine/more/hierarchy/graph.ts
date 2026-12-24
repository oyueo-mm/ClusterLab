import { random } from "../../math";
import { sqDist } from "../kit";

export interface WeightedGraph {
  n: number;
  neighbours: Map<number, number>[];
  /** Mean edge weight, used where a cluster has no inner edge to measure. */
  mean: number;
}
/** Symmetric k-nearest-neighbour graph; weight 1/(1+d/σ), σ the mean edge length. */
export function knnGraph(rows: number[][], k: number): WeightedGraph {
  const n = rows.length,
    pairs = new Map<number, number>();
  rows.forEach((row, i) => {
    const near = rows
      .map((other, j) => ({ j, d: sqDist(row, other) }))
      .filter((v) => v.j !== i)
      .sort((a, b) => a.d - b.d || a.j - b.j)
      .slice(0, k);
    for (const { j, d } of near)
      pairs.set(Math.min(i, j) * n + Math.max(i, j), Math.sqrt(d));
  });
  const lengths = [...pairs.values()],
    scale = lengths.reduce((a, b) => a + b, 0) / Math.max(1, lengths.length),
    neighbours = rows.map(() => new Map<number, number>());
  let total = 0;
  for (const [key, d] of pairs) {
    const a = Math.floor(key / n),
      b = key % n,
      w = scale > 0 ? 1 / (1 + d / scale) : 1;
    neighbours[a].set(b, w);
    neighbours[b].set(a, w);
    total += w;
  }
  return { n, neighbours, mean: total / Math.max(1, pairs.size) };
}
export interface Cut {
  parts: [number[], number[]];
  weight: number;
  count: number;
}
/**
 * Balanced min-cut bisection: greedy graph growing from several start points followed
 * by Fiduccia–Mattheyses passes (move the best vertex, lock it, keep the best prefix).
 * Each side keeps at least `share` of the vertices.
 */
export function bisect(
  g: WeightedGraph,
  ids: number[],
  share: number,
  seed: number,
  starts = 4,
): Cut {
  const s = ids.length,
    smallest = Math.max(1, Math.floor(s * share)),
    index = new Map(ids.map((id, i) => [id, i])),
    adjacent = ids.map((id) =>
      [...g.neighbours[id]].flatMap(([j, w]) =>
        index.has(j) ? [[index.get(j)!, w] as const] : [],
      ),
    ),
    rng = random(seed);
  const weigh = (side: Uint8Array) => {
    let weight = 0,
      count = 0;
    adjacent.forEach((row, i) =>
      row.forEach(([j, w]) => {
        if (j > i && side[i] !== side[j]) {
          weight += w;
          count++;
        }
      }),
    );
    return { weight, count };
  };
  /** The vertex reached last by a breadth-first walk: a good place to start growing. */
  const far = (from: number) => {
    const seen = new Uint8Array(s),
      queue = [from];
    seen[from] = 1;
    for (let q = 0; q < queue.length; q++)
      for (const [j] of adjacent[queue[q]])
        if (!seen[j]) {
          seen[j] = 1;
          queue.push(j);
        }
    return queue.at(-1)!;
  };
  let best: { side: Uint8Array; weight: number; count: number } | undefined;
  for (let start = 0; start < Math.min(starts, s); start++) {
    const side = new Uint8Array(s),
      pull = new Float64Array(s);
    let next = far(Math.floor(rng() * s));
    for (let size = 0; size < Math.floor(s / 2); size++) {
      side[next] = 1;
      for (const [j, w] of adjacent[next]) pull[j] += 2 * w;
      let top = -Infinity;
      for (let i = 0; i < s; i++) {
        if (side[i]) continue;
        // Prefer vertices tied to the grown side and loosely tied to the rest.
        const degree = adjacent[i].reduce((t, [, w]) => t + w, 0),
          score = pull[i] > 0 ? pull[i] - degree : -1e9 - degree;
        if (score > top) {
          top = score;
          next = i;
        }
      }
    }
    for (let pass = 0; pass < 12; pass++) {
      const trial = side.slice(),
        locked = new Uint8Array(s),
        gain = adjacent.map((row, i) =>
          row.reduce((t, [j, w]) => t + (trial[i] === trial[j] ? -w : w), 0),
        ),
        moves: number[] = [];
      let ones = trial.reduce((a, b) => a + b, 0),
        sum = 0,
        record = 1e-9,
        keep = 0;
      for (;;) {
        let pick = -1;
        for (let i = 0; i < s; i++) {
          if (locked[i]) continue;
          const after = trial[i] ? ones - 1 : ones + 1;
          if (after < smallest || s - after < smallest) continue;
          if (pick < 0 || gain[i] > gain[pick]) pick = i;
        }
        if (pick < 0) break;
        sum += gain[pick];
        ones += trial[pick] ? -1 : 1;
        trial[pick] ^= 1;
        locked[pick] = 1;
        moves.push(pick);
        for (const [j, w] of adjacent[pick])
          gain[j] += trial[j] === trial[pick] ? -2 * w : 2 * w;
        if (sum > record) {
          record = sum;
          keep = moves.length;
        }
      }
      if (!keep) break;
      for (const i of moves.slice(0, keep)) side[i] ^= 1;
    }
    const value = weigh(side);
    if (!best || value.weight < best.weight - 1e-12) best = { side, ...value };
  }
  return {
    parts: [
      ids.filter((_, i) => !best!.side[i]),
      ids.filter((_, i) => best!.side[i]),
    ],
    weight: best!.weight,
    count: best!.count,
  };
}
