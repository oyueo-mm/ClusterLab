/**
 * Fuzzy C-Shells: Davé (1990), Fuzzy shell-clustering and applications to circle
 * detection in digital images, Int. J. General Systems 16(4). The prototype of a cluster
 * is a circle (sphere) with center c and radius ρ, and the distance is taken to its
 * outline: d² = (|x−c| − ρ)². Memberships are those of Fuzzy C-Means.
 * The prototype has no closed form. e1071::cshell (read) minimizes numerically; here the
 * weighted algebraic circle of Krishnapuram, Nasraoui & Frigui (1992) is one candidate,
 * the present circle the other, and the better one is refined by the fixed-point steps
 * ρ = mean|x−c|, c = mean(x − ρ(x−c)/|x−c|), which never raise the objective.
 * Added here: many starts, because the method often stops in poor optima. A start draws
 * its circles one by one through rows picked near a row that no circle explains yet.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { dist, projector, rowsOf, sqDist, wholeK } from "../kit";
import { screen } from "../mixture/common";
import {
  alternate,
  bestOf,
  checkFuzziness,
  logOf,
  membershipsOf,
  pickedLine,
  play,
} from "../fuzzy/common";
import { linearSolve, ring } from "./common";

export interface Shell {
  center: number[];
  radius: number;
}
/** Σ w (|x−c| − ρ)². */
export const shellError = (rows: number[][], w: ArrayLike<number>, s: Shell) =>
  rows.reduce(
    (t, x, i) =>
      w[i] > 0 ? t + w[i] * (dist(x, s.center) - s.radius) ** 2 : t,
    0,
  );
/** Least squares of |x|² = 2c·x + (ρ²−|c|²): the exact circle for d+1 rows. */
export function algebraicShell(
  rows: number[][],
  w: ArrayLike<number>,
): Shell | undefined {
  const d = rows[0].length;
  let total = 0;
  const origin = Array(d).fill(0) as number[];
  rows.forEach((x, i) => {
    total += w[i];
    for (let a = 0; a < d; a++) origin[a] += w[i] * x[a];
  });
  if (!(total > 0)) return undefined;
  for (let a = 0; a < d; a++) origin[a] /= total;
  const m = Array.from(
      { length: d + 1 },
      () => Array(d + 1).fill(0) as number[],
    ),
    b = Array(d + 1).fill(0) as number[];
  rows.forEach((x, i) => {
    if (!(w[i] > 0)) return;
    const z = [...x.map((v, a) => v - origin[a]), 1],
      square = sqDist(x, origin);
    for (let p = 0; p <= d; p++) {
      b[p] += w[i] * z[p] * square;
      for (let q = 0; q <= d; q++) m[p][q] += w[i] * z[p] * z[q];
    }
  });
  const s = linearSolve(m, b);
  if (!s) return undefined;
  const c = s.slice(0, d).map((v) => v / 2),
    square = s[d] + c.reduce((t, v) => t + v * v, 0);
  if (!(square > 0) || !Number.isFinite(square)) return undefined;
  return { center: c.map((v, a) => v + origin[a]), radius: Math.sqrt(square) };
}
/** Fixed-point steps on Σ w (|x−c| − ρ)²; every step lowers it or leaves it alone. */
export function refineShell(
  rows: number[][],
  w: ArrayLike<number>,
  start: Shell,
  turns = 8,
): Shell {
  const total = rows.reduce((t, _, i) => t + w[i], 0);
  if (!(total > 0)) return start;
  const d = rows[0].length,
    n = rows.length;
  let center = start.center;
  /** Weighted mean distance to the present center, and the center that follows. */
  const step = () => {
    const far = new Float64Array(n),
      next = Array(d).fill(0) as number[];
    let radius = 0;
    for (let i = 0; i < n; i++) {
      far[i] = dist(rows[i], center);
      radius += w[i] * far[i];
    }
    radius /= total;
    for (let i = 0; i < n; i++) {
      const pull = far[i] > 0 ? radius / far[i] : 0;
      for (let a = 0; a < d; a++)
        next[a] += w[i] * (rows[i][a] - pull * (rows[i][a] - center[a]));
    }
    return { radius, next: next.map((v) => v / total) };
  };
  for (let t = 0; t < turns; t++) {
    const { next } = step(),
      moved = sqDist(next, center);
    center = next;
    if (moved < 1e-20) break;
  }
  return { center, radius: step().radius };
}
export function fitShell(rows: number[][], w: ArrayLike<number>, old: Shell) {
  const guess = algebraicShell(rows, w),
    from =
      guess && shellError(rows, w, guess) < shellError(rows, w, old)
        ? guess
        : old,
    next = refineShell(rows, w, from);
  return shellError(rows, w, next) <= shellError(rows, w, from) ? next : from;
}
/** Circles for a start, each through d+1 rows near a so far unexplained one. */
export function drawShells(rows: number[][], k: number, seed: number) {
  const rng = random(seed),
    n = rows.length,
    d = rows[0].length,
    low = rows[0].map((_, a) => Math.min(...rows.map((x) => x[a]))),
    high = rows[0].map((_, a) => Math.max(...rows.map((x) => x[a]))),
    widest = dist(low, high) / 2,
    shells: Shell[] = [];
  const open = rows.map(() => 1);
  while (shells.length < k) {
    const total = open.reduce((a, b) => a + b, 0);
    let left = rng() * total,
      first = total > 0 ? open.findIndex((v) => (left -= v) < 0) : 0;
    if (first < 0) first = 0;
    const near = rows
      .map((x, i) => ({ i, v: dist(x, rows[first]) }))
      .sort((a, b) => a.v - b.v || a.i - b.i)
      .map(({ i }) => i);
    let best: Shell | undefined,
      most = -1;
    // The circle that passes close to most rows, out of a few draws.
    for (let t = 0; t < 25; t++) {
      const pool = Math.max(
          d + 1,
          Math.min(n - 1, Math.ceil((n / k) * (0.3 + 1.2 * rng()))),
        ),
        ids = [first];
      for (let a = 0; a < d; a++)
        ids.push(near[Math.min(n - 1, 1 + Math.floor(rng() * pool))]);
      const picked = ids.map((i) => rows[i]),
        shell = algebraicShell(
          picked,
          picked.map(() => 1),
        );
      if (!shell || shell.radius > widest) continue;
      const score = rows.reduce(
        (s, x, i) =>
          s +
          open[i] /
            (1 +
              ((dist(x, shell.center) - shell.radius) / (0.03 * widest)) ** 2),
        0,
      );
      if (score > most) {
        most = score;
        best = shell;
      }
    }
    // Rows on a line, or all alike: a circle around the drawn row.
    best ??= {
      center: rows[first],
      radius: rows.reduce((s, x) => s + dist(x, rows[first]), 0) / n / k,
    };
    shells.push(best);
    rows.forEach((x, i) => {
      const off = (dist(x, best.center) - best.radius) / (0.06 * widest || 1);
      open[i] *= (off * off) / (1 + off * off);
    });
  }
  return shells;
}
export const fuzzyShells: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    k = wholeK(o, rows.length),
    m = o.fuzziness;
  checkFuzziness(m);
  const project = projector(points, rows),
    view = screen(points, rows, project);
  const logs = (shells: Shell[]) =>
    rows.map((x) =>
      shells.map((s) => logOf((dist(x, s.center) - s.radius) ** 2)),
    );
  const solve = (seed: number) => {
    const opening = drawShells(rows, k, seed),
      run = alternate<Shell[]>(
        membershipsOf(logs(opening), m),
        m,
        o,
        (u, old) =>
          (old ?? opening).map((s, j) =>
            fitShell(
              rows,
              u.map((row) => row[j] ** m),
              s,
            ),
          ),
        logs,
      );
    return { opening, run };
  };
  const { best, chosen, tries } = bestOf(
      o.runs,
      o.seed,
      solve,
      ({ run }) => run.rounds.at(-1)!.objective,
    ),
    { opening, run } = best;
  const circles = (shells: Shell[], order: number[]) =>
    order.map((j, label) => ({
      label,
      points: ring(
        project(shells[j].center),
        view.sx * shells[j].radius,
        view.sy * shells[j].radius,
        72,
      ),
    }));
  const table = (shells: Shell[], order: number[]) => ({
    title: "원의 중심과 반지름",
    columns: ["군집", "가로", "세로", "반지름"],
    rows: order.map((j, label) => [
      label + 1,
      shells[j].center[0].toFixed(3),
      (shells[j].center[1] ?? 0).toFixed(3),
      shells[j].radius.toFixed(3),
    ]),
  });
  play(r, run, {
    k,
    metricName: "목적함수",
    opening: [
      {
        text: `점을 몇 개씩 골라 그 점들을 지나는 원 ${k}개로 시작합니다.${pickedLine(tries, chosen)}`,
        centers: opening.map((s) => view.center(s.center)),
      },
    ],
    openingAssign:
      "점마다 원의 중심이 아니라 테두리까지의 거리로 소속도를 나눕니다.",
    build: (shells, _t, order) => [
      {
        text: `소속도가 큰 점들에 맞춰 원을 다시 그립니다. 반지름 ${order.map((j) => shells[j].radius.toFixed(3)).join(", ")}`,
        centers: order.map((j) => view.center(shells[j].center)),
        extra: { curves: circles(shells, order), table: table(shells, order) },
      },
    ],
    closing: (c) => `원 ${c}개의 테두리로 점을 나눴습니다.`,
  });
};
