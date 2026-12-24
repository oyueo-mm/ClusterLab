/**
 * Hartigan's dip with what its gradient needs: the modal interval and the "modal triangle"
 of the DipEncoder paper, the three order statistics that fix the value. With b < v < e in the
 * triangle, 2n·dip = |(v−b) − (e−b)(x_v−x_b)/(x_e−x_b)| + 1, so the dip is differentiable in x
 * almost everywhere. Same envelope contraction as `hartiganDip`; the tests compare the two and
 * check interval and triangle against ClustPy.
 */
export interface Dip {
  value: number;
  /** Ranks of the first and last value of the modal interval. */
  interval: [number, number];
  /** Ranks b < v < e, or null when the value is constant (0 or 1/2n). */
  triangle: [number, number, number] | null;
}
/** `x` must be sorted in ascending order. */
export function sortedDip(x: number[]): Dip {
  const n = x.length;
  if (n < 4 || x[0] === x[n - 1])
    return { value: 0, interval: [0, n - 1], triangle: null };
  let low = 0,
    high = n - 1,
    bound = 0,
    triangle: Dip["triangle"] = null;
  /** Indices of the largest convex minorant or the least concave majorant of rank over x. */
  const envelope = (minorant: boolean) => {
    const chain: number[] = [];
    for (let c = low; c <= high; c++) {
      while (chain.length > 1) {
        const a = chain[chain.length - 2],
          b = chain[chain.length - 1],
          turn = (x[b] - x[a]) * (c - b) - (b - a) * (x[c] - x[b]);
        if (minorant ? turn > 0 : turn < 0) break;
        chain.pop();
      }
      chain.push(c);
    }
    return chain;
  };
  const chord = (a: number, b: number, v: number) =>
    a + ((x[v] - x[a]) * (b - a)) / (x[b] - x[a]);
  const segment = (chain: number[], v: number) => {
    let s = 0;
    while (s + 2 < chain.length && chain[s + 1] < v) s++;
    return [chain[s], chain[s + 1]];
  };
  for (let round = 0; round < n; round++) {
    const lower = envelope(true),
      upper = envelope(false);
    if (lower.length < 3 && upper.length < 3) break;
    // Where the two envelopes are farthest apart: the next, smaller interval.
    let gap = 0,
      from = low,
      to = high;
    for (const v of upper.slice(1, -1)) {
      const [a, b] = segment(lower, v),
        d = x[b] > x[a] ? v - chord(a, b, v) + 1 : -1;
      if (d >= gap) [gap, from, to] = [d, a, v];
    }
    for (const v of lower.slice(1, -1)) {
      const [a, b] = segment(upper, v),
        d = x[b] > x[a] ? chord(a, b, v) - v + 1 : -1;
      if (d >= gap) [gap, from, to] = [d, v, b];
    }
    if (gap < bound) break;
    // Outside that interval each envelope must stay within the dip of the data.
    const outside = (a: number, b: number, side: number) => {
      let most = 1,
        at = -1;
      if (x[b] > x[a])
        for (let v = a; v <= b; v++) {
          const d = side * (v - chord(a, b, v)) + 1;
          if (d > most) [most, at] = [d, v];
        }
      if (most > bound) {
        bound = most;
        triangle = at < 0 ? null : [a, at, b];
      }
    };
    for (let s = 0; s + 1 < lower.length && lower[s] < from; s++)
      outside(lower[s], lower[s + 1], 1);
    for (let s = 0; s + 1 < upper.length; s++)
      if (upper[s + 1] > to) outside(upper[s], upper[s + 1], -1);
    if (from === low && to === high) break;
    low = from;
    high = to;
  }
  return { value: bound / (2 * n), interval: [low, high], triangle };
}
/** Dip of any values and its derivative for each of them. */
export function dipGradient(values: number[]) {
  const n = values.length,
    order = values.map((_, i) => i).sort((a, b) => values[a] - values[b]),
    dip = sortedDip(order.map((i) => values[i])),
    slope = new Array<number>(n).fill(0);
  if (dip.triangle) {
    const [b, v, e] = dip.triangle,
      [i, j, k] = [order[b], order[v], order[e]],
      width = values[k] - values[i],
      part = (values[j] - values[i]) / width,
      scale = ((e - b) / (2 * n)) * (v - b - (e - b) * part > 0 ? -1 : 1);
    slope[i] = (scale * (part - 1)) / width;
    slope[j] = scale / width;
    slope[k] = (-scale * part) / width;
  }
  return { ...dip, slope };
}
/**
 * Modal interval of one cluster, found on the data joined with its mirror image (ClustPy's fix
 * for a dip that ends its interval too early at a one-sided tail). Returns coordinates.
 */
export function mirroredInterval(values: number[]): [number, number] {
  const x = [...values].sort((a, b) => a - b),
    n = x.length;
  if (n < 4) {
    const mean = x.reduce((s, v) => s + v / n, 0);
    return [mean, mean];
  }
  const last = n - 1,
    left = [...x.slice(1).map((v) => 2 * x[0] - v)].reverse().concat(x),
    right = x.concat([...x.slice(0, -1).map((v) => 2 * x[last] - v)].reverse()),
    a = sortedDip(left),
    b = sortedDip(right),
    onLeft = a.value > b.value,
    [low, high] = (onLeft ? a : b).interval;
  // The interval covers the seam between data and mirror image: use the plain one.
  if (low < n && high >= n) {
    const [p, q] = sortedDip(x).interval;
    return [x[p], x[q]];
  }
  const back = (i: number) => {
    if (onLeft) return i >= n ? i - last : last - i;
    return i < n ? i : 2 * last - i;
  };
  const ends = [back(low), back(high)].sort((p, q) => p - q);
  return [x[ends[0]], x[ends[1]]];
}
