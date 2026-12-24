import { symmetricEigen } from "../../linalg";
import { open } from "../deep/common";
import type { Matrix, Tensor } from "../deep/nn";

export const filled = (rows: number, columns: number): Matrix =>
  Array.from({ length: rows }, () => new Array<number>(columns).fill(0));
/** Adds `more` to `target` in place. */
export function addTo(target: Matrix, more: Matrix, scale = 1) {
  more.forEach((row, i) => row.forEach((v, j) => (target[i][j] += scale * v)));
  return target;
}
/** Means of the rows of each cluster; an empty cluster gets the overall mean. */
export function clusterMeans(z: Matrix, labels: number[], k: number): Matrix {
  return Array.from({ length: k }, (_, c) => {
    const own = z.filter((_, i) => labels[i] === c),
      rows = own.length ? own : z;
    return z[0].map((_, j) => rows.reduce((s, r) => s + r[j], 0) / rows.length);
  });
}
/** Adam with free momentum terms; the shared one is fixed at 0.9 and 0.999. */
export function adamWith(
  tensors: Tensor[],
  rate: number,
  beta1: number,
  beta2: number,
) {
  const slots = tensors.map((t) => ({
    m: new Float64Array(t.value.length),
    v: new Float64Array(t.value.length),
  }));
  let time = 0;
  return {
    step() {
      time++;
      const a = 1 - beta1 ** time,
        b = 1 - beta2 ** time;
      tensors.forEach((t, k) => {
        const { m, v } = slots[k];
        for (let i = 0; i < t.value.length; i++) {
          const g = t.grad[i];
          m[i] = beta1 * m[i] + (1 - beta1) * g;
          v[i] = beta2 * v[i] + (1 - beta2) * g * g;
          t.value[i] -= (rate * (m[i] / a)) / (Math.sqrt(v[i] / b) + 1e-8);
          t.grad[i] = 0;
        }
      });
    },
  };
}
/**
 * The two main directions of a wider space, turned so that they stay as close as possible to the
 * previous view. A rotation or mirror image changes no distance.
 */
export function planarView(rows: Matrix, previous?: Matrix) {
  const n = rows.length,
    width = rows[0].length,
    mean = rows[0].map((_, j) => rows.reduce((s, r) => s + r[j] / n, 0)),
    centered = rows.map((r) => r.map((v, j) => v - mean[j])),
    covariance = mean.map((_, a) =>
      mean.map((_, b) => centered.reduce((s, r) => s + (r[a] * r[b]) / n, 0)),
    ),
    { values, vectors } = symmetricEigen(covariance),
    axes = Array.from({ length: width }, (_, j) => j)
      .sort((a, b) => values[b] - values[a])
      .slice(0, 2),
    project = (r: number[]) => {
      const p = axes.map((j) =>
        r.reduce((s, v, a) => s + (v - mean[a]) * vectors[a][j], 0),
      );
      return [p[0], p[1] ?? 0];
    };
  let view = rows.map(project),
    turn = (p: number[]) => p;
  if (previous) {
    // Best rotation, and best rotation after a mirror; keep whichever fits better.
    const fit = (mirror: number) => {
      let c = 0,
        s = 0;
      view.forEach(([x, y], i) => {
        const [u, v] = previous[i],
          w = mirror * y;
        c += x * u + w * v;
        s += x * v - w * u;
      });
      return { size: Math.hypot(c, s), angle: Math.atan2(s, c), mirror };
    };
    const a = fit(1),
      b = fit(-1),
      { angle, mirror } = a.size >= b.size ? a : b,
      c = Math.cos(angle),
      s = Math.sin(angle);
    turn = ([x, y]) => [c * x - s * mirror * y, s * x + c * mirror * y];
    view = view.map(turn);
  }
  return { view, place: (r: number[]) => turn(project(r)) };
}
/**
 * The shared start, but a latent space wider than two numbers is recorded as its two main
 * directions instead of its first two coordinates. Training never sees this picture.
 */
export function openFlat(
  ...given: Parameters<typeof open>
): ReturnType<typeof open> {
  const session = open(...given),
    { say } = session;
  let previous: Matrix | undefined,
    place = (row: number[]) => row;
  return {
    ...session,
    say(kind, phase, description, state, extra, result) {
      let shown = extra;
      if (extra?.embedding && extra.embedding[0].length > 2) {
        const flat = planarView(extra.embedding, previous);
        previous = flat.view;
        place = flat.place;
        shown = { ...extra, embedding: flat.view };
      } else if (extra?.embedding) place = (row) => row;
      if (shown?.embeddingCenters)
        shown = {
          ...shown,
          embeddingCenters: shown.embeddingCenters.map(place),
        };
      say(kind, phase, description, state, shown, result);
    },
  };
}
