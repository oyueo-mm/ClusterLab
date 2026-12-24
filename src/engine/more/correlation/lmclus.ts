/**
 * LMCLUS: Haralick & Harpaz (2007), Linear manifold clustering in high dimensional
 * spaces by stochastic search (Pattern Recognition 40(10)).
 * A random flat is spanned by k+1 points; the histogram of distances to it is cut by the
 * minimum-error threshold of Kittler & Illingworth (1986). The best cut over all
 * samples is applied again and again, then the flat dimension grows.
 * As in ELKI: goodness is valley depth times the discriminability of both sides, the
 * number of samples is ln(0.2)/ln(1-L^-k) but at most the current size, and points that
 * cannot be separated any more are left as noise.
 * Deviations: equal bins from 0 to the largest distance, at most one per four points
 * (ELKI uses 50 dynamic bins), and 1/12 is added to each side's variance for the width
 * of a bin.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { narrator, NOISE, rowsOf, shuffle, UNSEEN } from "../kit";
import { canvas, dot, flat, members, minus, residual } from "./common";

export interface Cut {
  /** Bins 0..bin lie on the near side. */
  bin: number;
  goodness: number;
}
/**
 * Kittler–Illingworth criterion for every cut after bin t. Values are taken as spread
 * evenly inside their bin (variance 1/12), so a cluster filling one bin is still valid.
 */
export function minimumError(histogram: number[]) {
  const total = histogram.reduce((a, b) => a + b, 0);
  const side = (from: number, to: number) => {
    let p = 0,
      m = 0,
      s = 0;
    for (let b = from; b <= to; b++) {
      p += histogram[b];
      m += histogram[b] * b;
    }
    m /= p;
    for (let b = from; b <= to; b++) s += histogram[b] * (b - m) ** 2;
    return { p: p / total, mean: m, variance: s / p + 1 / 12 };
  };
  return histogram.slice(0, -1).map((_, t) => {
    const a = side(0, t),
      b = side(t + 1, histogram.length - 1);
    if (!(a.p > 0 && b.p > 0)) return { value: Infinity, discriminability: 0 };
    return {
      value:
        1 +
        a.p * Math.log(a.variance) +
        b.p * Math.log(b.variance) -
        2 * (a.p * Math.log(a.p) + b.p * Math.log(b.p)),
      discriminability: (a.mean - b.mean) ** 2 / (a.variance + b.variance),
    };
  });
}
/** Local minimum of the criterion with the best depth times discriminability. */
export function bestCut(histogram: number[]): Cut {
  const j = minimumError(histogram),
    best: Cut = { bin: -1, goodness: -Infinity };
  const at = (t: number) => j[t]?.value ?? Infinity;
  for (let t = 0; t < j.length; t++) {
    const here = at(t);
    if (!Number.isFinite(here) || at(t - 1) < here || at(t + 1) < here)
      continue;
    // Height of the nearest ridge on one side; a side without values sets no limit.
    const ridge = (step: number) => {
      let top = here,
        i = t + step;
      for (; Number.isFinite(at(i)) && at(i) >= top; i += step) top = at(i);
      return i === t + step ? Infinity : top;
    };
    const depth = Math.min(ridge(-1), ridge(1)) - here;
    if (!Number.isFinite(depth)) continue;
    const goodness = depth * j[t].discriminability;
    if (goodness > best.goodness) {
      best.bin = t;
      best.goodness = goodness;
    }
  }
  return best;
}
/** Gram–Schmidt; null when the vectors do not span a new direction each. */
export function orthonormal(vectors: number[][]) {
  const basis: number[][] = [];
  for (const v of vectors) {
    let u = v;
    for (const b of basis) {
      const f = dot(u, b);
      u = u.map((x, j) => x - f * b[j]);
    }
    const length = Math.sqrt(dot(u, u));
    if (!(length > 1e-9 * Math.sqrt(dot(v, v)))) return null;
    basis.push(u.map((x) => x / length));
  }
  return basis;
}
interface Separation extends Cut {
  origin: number[];
  basis: number[][];
  histogram: number[];
  threshold: number;
}

export const lmclus: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    top = Math.max(1, d - 1),
    binsFor = (size: number) =>
      Math.max(4, Math.min(o.gridBins, Math.ceil(size / 4))),
    rng = random(o.seed),
    at = canvas(points, rows, input),
    say = narrator(r),
    labels = Array<number>(n).fill(UNSEEN),
    shapes: ReturnType<typeof flat> = [];
  let left = rows.map((_, i) => i),
    clusters = 0,
    tried = 0;
  const away = (i: number, s: Pick<Separation, "origin" | "basis">) =>
    Math.sqrt(residual(minus(rows[i], s.origin), s.basis));
  const draw = (s: Pick<Separation, "origin" | "basis">, ids: number[]) => {
    if (s.basis.length !== 1) return [];
    const t = ids.map((i) => dot(minus(rows[i], s.origin), s.basis[0]));
    return [
      {
        points: [Math.min(...t), Math.max(...t)].map((v) =>
          at(s.origin.map((c, j) => c + v * s.basis[0][j])),
        ),
        dashed: true,
      },
    ];
  };
  const bars = (s: Separation) => ({
    title: "뽑은 직선까지의 거리 분포 (왼쪽이 가까운 쪽, 색칠한 칸까지가 후보)",
    values: s.histogram,
    labels: s.histogram.map((_, b) =>
      s.goodness > o.threshold && b <= s.bin ? clusters : NOISE,
    ),
  });
  /** The clearest cut over the sampled flats of one dimension. */
  const separate = (ids: number[], k: number) => {
    const samples = Math.min(
      ids.length,
      Math.max(
        1,
        Math.ceil(Math.log(0.2) / Math.log1p(-(o.samplingFactor ** -k))),
      ),
    );
    const bins = binsFor(ids.length);
    let best: Separation | undefined,
      retries = 100;
    for (let s = 0; s < samples; s++) {
      const pick = shuffle(ids, rng).slice(0, k + 1),
        origin = rows[pick[0]],
        basis = orthonormal(pick.slice(1).map((i) => minus(rows[i], origin)));
      if (!basis) {
        if (--retries < 0) break;
        s--;
        continue;
      }
      tried++;
      // The spanning points have distance zero by construction, so they do not count.
      const others = ids.filter((i) => !pick.includes(i)),
        far = others.map((i) => away(i, { origin, basis })),
        width = Math.max(0, ...far) / bins;
      const histogram = Array<number>(bins).fill(0);
      if (width > 0)
        far.forEach(
          (v) => histogram[Math.min(bins - 1, Math.floor(v / width))]++,
        );
      const cut =
        width > 0 ? bestCut(histogram) : { bin: -1, goodness: -Infinity };
      const current: Separation = {
        ...cut,
        origin,
        basis,
        histogram,
        threshold: (cut.bin + 1) * width,
      };
      const better = !best || current.goodness > best.goodness;
      if (better) best = current;
      if (tried <= 4 || (better && current.goodness > o.threshold))
        say(
          "test",
          "sample",
          Number.isFinite(cut.goodness)
            ? `점 ${k + 1}개를 지나는 후보를 뽑아 거리 분포를 봅니다. 갈라지는 정도 ${cut.goodness.toFixed(2)}`
            : `점 ${k + 1}개를 지나는 후보를 뽑았지만 거리 분포에 골짜기가 없습니다.`,
          { focus: pick, radius: 0 },
          {
            curves: [...shapes, ...draw(current, ids)],
            bars: bars(current),
            facts: { "뽑은 후보": tried, "남은 점": left.length },
          },
        );
    }
    return best;
  };
  say(
    "initialize",
    "start",
    `점 ${n}개에서 무작위로 직선을 뽑아 점이 몰린 직선을 찾습니다.`,
    { focus: [] },
  );
  while (left.length > o.minSize) {
    let current = left,
      dimension = 1;
    for (let k = 1; k <= top; k++)
      for (;;) {
        const s = separate(current, k);
        if (!s || !(s.goodness > o.threshold)) break;
        const near = current.filter((i) => away(i, s) < s.threshold);
        if (near.length < o.minSize || near.length === current.length) break;
        current = near;
        dimension = k;
        say(
          "split",
          "cut",
          `골짜기에서 잘라 가까운 점 ${near.length}개만 남깁니다. 거리 ${s.threshold.toFixed(3)} 이내`,
          { focus: near },
          { curves: [...shapes, ...draw(s, near)], bars: bars(s) },
        );
      }
    if (current === left) break;
    const label = clusters++;
    current.forEach((i) => (labels[i] = label));
    shapes.push(...flat(rows, current, dimension, at, label));
    const taken = new Set(current);
    left = left.filter((i) => !taken.has(i));
    say(
      "assign",
      "cluster",
      `더 갈라지지 않으므로 점 ${current.length}개를 군집 ${label + 1}로 정하고 덜어 냅니다.`,
      { labels: [...labels], focus: [] },
      {
        curves: [...shapes],
        facts: { 군집: clusters, "뽑은 후보": tried, "남은 점": left.length },
      },
    );
  }
  left.forEach((i) => (labels[i] = NOISE));
  say(
    "assign",
    "rest",
    left.length
      ? `남은 점 ${left.length}개는 뚜렷한 직선으로 갈라지지 않아 노이즈로 둡니다.`
      : "모든 점이 군집에 들어갔습니다.",
    { labels: [...labels], focus: left },
    { curves: [...shapes] },
  );
  say(
    "finish",
    "done",
    `후보 ${tried}개를 뽑아 군집 ${clusters}개를 찾았습니다.`,
    { focus: [] },
    {},
    { clusters, noise: members(labels, NOISE).length },
  );
};
