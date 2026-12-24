/**
 * Archetypal analysis. A. Cutler & L. Breiman (1994), Archetypal analysis, Technometrics
 * 36(4), 338–347. Archetypes z = Bx are convex mixtures of the points, every point is
 * approximated by a convex mixture Az of the archetypes, and ‖X − ABX‖² is minimised by
 * alternating: all rows of A, then one archetype after another. Reading a cluster as the
 * largest weight is an addition; the method itself gives mixtures.
 * Choices here: the convex least-squares problems are solved exactly by P. Wolfe's nearest
 * point algorithm (1976) rather than by non-negative least squares with a penalty row; the
 * start is distinct random points, the best of `runs` is replayed; columns are not rescaled.
 */
import type { MoreEngine } from "../spec";
import { narrator, projector, rowsOf, sqDist, wholeK } from "../kit";
import { argmax, cholesky, randomRows } from "../mixture/common";
import { changes, keeps, range, ranking, sum } from "./common";

const dot = (a: number[], b: number[]) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
/** Weights (≥ 0, sum 1) of the point of the convex hull of `corners` nearest to `target`. */
export function nearestInHull(corners: number[][], target: number[]): number[] {
  const p = corners.map((c) => c.map((v, j) => v - target[j])),
    sizes = p.map((v) => dot(v, v)),
    slack = 1e-13 * Math.max(...sizes);
  let set = [sizes.indexOf(Math.min(...sizes))],
    w = [1];
  const place = () =>
    p[0].map((_, j) => set.reduce((s, id, q) => s + w[q] * p[id][j], 0));
  for (let turn = 0; turn < 50 * (p.length + 1); turn++) {
    const x = place();
    let best = 0,
      low = Infinity;
    p.forEach((v, i) => {
      const s = dot(x, v);
      if (s < low) [low, best] = [s, i];
    });
    if (low >= dot(x, x) - slack || set.includes(best)) break;
    set.push(best);
    w.push(0);
    let stuck = false;
    for (;;) {
      // Nearest point of the affine hull of the current set.
      const scale = Math.max(...set.map((id) => sizes[id])) || 1;
      let free: number[];
      try {
        const l = cholesky(
          set.map((a) => set.map((b) => 1 + dot(p[a], p[b]) / scale)),
        );
        free = set.map(() => 1);
        for (let i = 0; i < set.length; i++) {
          for (let j = 0; j < i; j++) free[i] -= l[i][j] * free[j];
          free[i] /= l[i][i];
        }
        for (let i = set.length - 1; i >= 0; i--) {
          for (let j = i + 1; j < set.length; j++) free[i] -= l[j][i] * free[j];
          free[i] /= l[i][i];
        }
        const total = sum(free);
        free = free.map((v) => v / total);
      } catch {
        // Numerically dependent corners cannot improve the answer.
        stuck = true;
        break;
      }
      if (free.every((v) => v > 1e-12)) {
        w = free;
        break;
      }
      let step = 1;
      free.forEach((v, i) => {
        if (v <= 1e-12) step = Math.min(step, w[i] / (w[i] - v || 1));
      });
      w = w.map((v, i) => v + step * (free[i] - v));
      const least = Math.min(...w),
        kept = range(set.length).filter((i) => w[i] > Math.max(1e-12, least));
      if (!kept.length) {
        stuck = true;
        break;
      }
      set = kept.map((i) => set[i]);
      const total = sum(kept.map((i) => w[i]));
      w = kept.map((i) => w[i] / total);
    }
    if (stuck) {
      const kept = range(set.length).filter((i) => w[i] > 0),
        total = sum(kept.map((i) => w[i]));
      set = kept.map((i) => set[i]);
      w = kept.map((i) => w[i] / total);
      break;
    }
  }
  const out = Array(corners.length).fill(0) as number[];
  set.forEach((id, q) => (out[id] = w[q]));
  return out;
}
const mixed = (weights: number[], rows: number[][]) =>
  rows[0].map((_, j) =>
    weights.reduce((s, w, i) => (w ? s + w * rows[i][j] : s), 0),
  );
export interface Archetypes {
  /** Mixture of archetypes for every point. */
  a: number[][];
  /** Mixture of points for every archetype. */
  b: number[][];
  z: number[][];
  rss: number;
}
export const rssOf = (rows: number[][], a: number[][], z: number[][]) =>
  sum(rows.map((x, i) => sqDist(x, mixed(a[i], z))));
/** One archetype moves to its best place while the others and all weights stay. */
export function moveArchetype(rows: number[][], s: Archetypes, j: number) {
  const power = sum(s.a.map((row) => row[j] ** 2));
  if (power < 1e-12) return s;
  const target = rows[0].map((_, c) => {
    let t = 0;
    rows.forEach((x, i) => {
      if (!s.a[i][j]) return;
      let rest = x[c];
      s.z.forEach((z, l) => {
        if (l !== j) rest -= s.a[i][l] * z[c];
      });
      t += s.a[i][j] * rest;
    });
    return t / power;
  });
  const weights = nearestInHull(rows, target),
    z = s.z.map((old, l) => (l === j ? mixed(weights, rows) : old));
  return {
    a: s.a,
    b: s.b.map((old, l) => (l === j ? weights : old)),
    z,
    rss: rssOf(rows, s.a, z),
  };
}
export const reweigh = (rows: number[][], s: Archetypes): Archetypes => {
  const a = rows.map((x) => nearestInHull(s.z, x));
  return { ...s, a, rss: rssOf(rows, a, s.z) };
};
export function solveArchetypes(
  rows: number[][],
  seeds: number[],
  iterations: number,
  tolerance: number,
) {
  const mean = mixed(
      rows.map(() => 1 / rows.length),
      rows,
    ),
    spread = sum(rows.map((x) => sqDist(x, mean)));
  let s = reweigh(rows, {
    a: [],
    b: seeds.map((id) => rows.map((_, i) => +(i === id))),
    z: seeds.map((id) => rows[id]),
    rss: 0,
  });
  /** After the start: archetypes moved, then points mixed again. */
  const stages = [s];
  let converged = false;
  for (let t = 0; t < iterations && !converged; t++) {
    const before = s.rss;
    for (let j = 0; j < seeds.length; j++) s = moveArchetype(rows, s, j);
    stages.push(s);
    s = reweigh(rows, s);
    stages.push(s);
    converged = before - s.rss <= tolerance * spread;
  }
  return { stages, converged, spread };
}
/** Corners of the convex hull in order (Andrew's monotone chain). */
function outline(z: { x: number; y: number }[]) {
  const p = [...z].sort((a, b) => a.x - b.x || a.y - b.y);
  const chain = (list: typeof p) => {
    const out: typeof p = [];
    for (const c of list) {
      while (out.length > 1) {
        const [a, b] = out.slice(-2);
        if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 1e-12)
          break;
        out.pop();
      }
      out.push(c);
    }
    return out.slice(0, -1);
  };
  const ring = [...chain(p), ...chain([...p].reverse())];
  return ring.length ? [...ring, ring[0]] : [];
}
export const archetypes: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    k = wholeK(o, rows.length),
    say = narrator(r),
    project = projector(points, rows);
  const tries = range(Math.max(1, Math.trunc(o.runs))).map((run) => {
      const seeds = randomRows(rows, k, (o.seed + run * 7919) >>> 0);
      return {
        seeds,
        ...solveArchetypes(rows, seeds, o.iterations, o.tolerance),
      };
    }),
    end = (t: number) => tries[t].stages.at(-1)!.rss,
    pick = tries.reduce(
      (b, one, t) => (end(t) < end(b) - 1e-6 * one.spread ? t : b),
      0,
    ),
    { stages, seeds, converged, spread } = tries[pick],
    size = seeds.length,
    rank = ranking(stages.at(-1)!.a.map(argmax), size);
  const draw = (s: Archetypes) => {
    const centers = range(size).map((label) => {
      const j = rank.indexOf(label);
      return { ...project(s.z[j]), id: j, label };
    });
    return {
      centers,
      extra: {
        curves: [
          { points: outline(centers) },
          // Which points each archetype is mixed from.
          ...range(size).flatMap((label) => {
            const j = rank.indexOf(label);
            return s.b[j].flatMap((w, i) =>
              w > 1e-3 && sqDist(rows[i], s.z[j]) > 1e-12
                ? [{ points: [centers[label], points[i]], label, dashed: true }]
                : [],
            );
          }),
        ],
        facts: {
          원형: size,
          "남은 오차": s.rss,
          "설명한 퍼짐":
            spread > 0 ? `${(100 * (1 - s.rss / spread)).toFixed(1)}%` : "100%",
        },
      },
    };
  };
  const weigh = (s: Archetypes) => ({
    labels: s.a.map((row) => rank[argmax(row)]),
    responsibilities: s.a.map((row) => {
      const own = Array(size).fill(0) as number[];
      row.forEach((v, j) => (own[rank[j]] = v));
      return own;
    }),
  });
  const first = draw(stages[0]);
  say(
    "initialize",
    "start",
    `점 ${size}개를 무작위로 뽑아 첫 원형으로 삼습니다.${tries.length > 1 ? ` ${tries.length}번 가운데 오차가 가장 작은 ${pick + 1}번째 풀이입니다.` : ""}`,
    { focus: seeds, centers: first.centers, metricName: "남은 오차 제곱합" },
    first.extra,
  );
  let labels: number[] = rows.map(() => -2);
  const last = (stages.length - 1) / 2;
  stages.forEach((s, at) => {
    const t = Math.ceil(at / 2);
    if (!keeps(t, last)) return;
    const view = draw(s);
    if (at % 2) {
      const moved = Math.max(
        ...view.centers.map((c, j) =>
          Math.hypot(c.x - r.state.centers[j].x, c.y - r.state.centers[j].y),
        ),
      );
      say(
        "prototype",
        "archetypes",
        `원형을 점들을 섞어 닿을 수 있는 가장 알맞은 자리로 옮깁니다. 가장 멀리 간 거리 ${moved.toFixed(3)}`,
        {
          centers: view.centers,
          focus: [],
          metric: [...r.state.metric, s.rss],
        },
        view.extra,
      );
      return;
    }
    const next = weigh(s),
      moved = changes(next.labels, labels);
    labels = next.labels;
    say(
      "assign",
      "weights",
      `점마다 원형을 섞는 비율을 구합니다. ${moved ? `점 ${moved}개의 가장 큰 원형이 정해지거나 바뀝니다.` : "가장 큰 원형이 바뀐 점은 없습니다."} 오차 ${s.rss.toPrecision(3)}`,
      { ...next, focus: [], metric: [...r.state.metric, s.rss] },
      view.extra,
    );
  });
  const clusters = new Set(labels).size;
  say(
    "finish",
    "done",
    `원형 ${size}개로 모든 점을 섞어 나타냅니다. 가장 큰 비율로 나누면 ${clusters}개입니다.${converged ? "" : " 반복 한도에서 멈췄습니다."}`,
    { focus: [] },
    {},
    {
      clusters,
      rss: stages.at(-1)!.rss,
      iterations: last,
      converged: String(converged),
    },
  );
};
