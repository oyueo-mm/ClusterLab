/** Online self-organizing map on a rows×cols grid with four-neighbour edges. */
import type { Params, Edge } from "../../types";
import { random } from "../../math";
import { dist, shuffle, sqDist } from "../kit";

export function nearest(weights: number[][], x: number[]) {
  let best = 0,
    low = Infinity;
  weights.forEach((w, j) => {
    const d = sqDist(w, x);
    if (d < low) {
      low = d;
      best = j;
    }
  });
  return best;
}
export function som(data: number[][], rows: number, cols: number, o: Params) {
  const rng = random(o.seed),
    lo = data[0].map((_, j) => Math.min(...data.map((x) => x[j]))),
    hi = data[0].map((_, j) => Math.max(...data.map((x) => x[j]))),
    width = hi.map((v, j) => v - lo[j]),
    wide = Math.max(...width);
  // A chain follows the widest feature; a sheet follows the first two.
  const colAxis = rows === 1 ? width.indexOf(wide) : Math.min(1, lo.length - 1);
  const weights = Array.from({ length: rows * cols }, (_, i) => {
    const w = lo.map((v, j) => (v + hi[j]) / 2);
    const along = (axis: number, at: number, count: number) => {
      if (count > 1) w[axis] = lo[axis] + (width[axis] * at) / (count - 1);
    };
    along(0, Math.floor(i / cols), rows);
    along(colAxis, i % cols, cols);
    return w;
  });
  const edges: Edge[] = weights.flatMap((_, i) => [
    ...(i % cols < cols - 1 ? [{ a: i, b: i + 1 }] : []),
    ...(i + cols < rows * cols ? [{ a: i, b: i + cols }] : []),
  ]);
  /** Both shrink by e over the whole training, as in PyClustering. */
  const schedule = (epoch: number) => {
    const decay = Math.exp(-epoch / o.epochs);
    return { radius: o.radius * decay, rate: o.learningRate * decay };
  };
  return {
    weights,
    edges,
    schedule,
    error: () =>
      data.reduce((s, x) => s + dist(x, weights[nearest(weights, x)]), 0) /
      data.length,
    /** One pass; returns the largest weight change relative to the data range. */
    epoch(
      number: number,
      visit: (row: number, winner: number, distance: number) => void,
    ) {
      const { radius, rate } = schedule(number),
        before = weights.map((w) => [...w]);
      for (const i of shuffle(
        data.map((_, i) => i),
        rng,
      )) {
        const x = data[i],
          winner = nearest(weights, x),
          gap = dist(weights[winner], x);
        weights.forEach((w, j) => {
          const grid =
            (Math.floor(j / cols) - Math.floor(winner / cols)) ** 2 +
            ((j % cols) - (winner % cols)) ** 2;
          if (grid && grid >= radius * radius) return;
          const pull = rate * (grid ? Math.exp(-grid / (2 * radius ** 2)) : 1);
          for (let c = 0; c < w.length; c++) w[c] += pull * (x[c] - w[c]);
        });
        visit(i, winner, gap);
      }
      return (
        Math.max(
          ...weights.map((w, j) =>
            Math.max(...w.map((v, c) => Math.abs(v - before[j][c]))),
          ),
        ) / (wide || 1)
      );
    },
  };
}
