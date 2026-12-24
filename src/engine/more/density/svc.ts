/**
 * Support Vector Clustering: Ben-Hur, Horn, Siegelmann & Vapnik (2001), JMLR 2, 125–137.
 * The smallest sphere around the Gaussian-kernel images is found by sequential minimal
 * optimisation on the dual; its pull-back gives the contours; two points share a cluster
 * when the segment between them never leaves the sphere.
 * Reduced: the segment is sampled (20 places, as suggested in the paper), so a very thin
 * gap may be missed, and bounded support vectors are left as noise instead of being
 * attached to the nearest cluster.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import {
  compactLabels,
  milestone,
  NOISE,
  narrator,
  rowsOf,
  sqDist,
  UNSEEN,
} from "../kit";
import { boundsOf, contour, pacer, positive } from "./common";

const SAMPLES = 20;
/** Minimises βᵀKβ subject to Σβ = 1 and 0 ≤ β ≤ C (K has a unit diagonal). */
export function sphere(
  rows: number[][],
  q: number,
  cap: number,
  onStep?: (step: number, beta: number[], i: number, j: number) => void,
) {
  const n = rows.length,
    kernel = (a: number[], b: number[]) => Math.exp(-q * sqDist(a, b));
  const gram = rows.map((a) => Float64Array.from(rows, (b) => kernel(a, b)));
  const beta = Array(n).fill(0) as number[];
  // A feasible start: fill points up to the cap until the sum is one.
  for (let i = 0, left = 1; left > 0 && i < n; i++) {
    beta[i] = Math.min(cap, left);
    left -= beta[i];
    if (left < 1e-15) left = 0;
  }
  const grad = gram.map((row) => {
    let s = 0;
    for (let j = 0; j < n; j++) s += row[j] * beta[j];
    return 2 * s;
  });
  let steps = 0;
  for (; steps < 200 * n + 10000; steps++) {
    let up = -1,
      down = -1;
    for (let i = 0; i < n; i++) {
      if (beta[i] < cap && (up < 0 || grad[i] < grad[up])) up = i;
      if (beta[i] > 0 && (down < 0 || grad[i] > grad[down])) down = i;
    }
    if (up < 0 || down < 0 || grad[down] - grad[up] < 1e-7) break;
    const bend = Math.max(1e-12, 2 - 2 * gram[up][down]);
    let move = (grad[down] - grad[up]) / (2 * bend);
    const room = Math.min(cap - beta[up], beta[down]);
    if (move >= room) {
      move = room;
      // Exact bounds keep the active set clean.
      if (room === beta[down]) {
        beta[down] = 0;
        beta[up] = Math.min(cap, beta[up] + move);
      } else {
        beta[up] = cap;
        beta[down] -= move;
      }
    } else {
      beta[up] += move;
      beta[down] -= move;
    }
    for (let i = 0; i < n; i++)
      grad[i] += 2 * move * (gram[i][up] - gram[i][down]);
    onStep?.(steps + 1, beta, up, down);
  }
  return { beta, steps, model: decision(rows, q, cap, beta) };
}
/** Squared distance from the sphere's centre, and the radius read at free vectors. */
export function decision(
  rows: number[][],
  q: number,
  cap: number,
  beta: number[],
) {
  const support = beta.flatMap((b, i) => (b > 1e-9 ? [i] : []));
  const cross = (x: number[]) => {
    let s = 0;
    for (const j of support) s += beta[j] * Math.exp(-q * sqDist(x, rows[j]));
    return s;
  };
  const inner = support.map((i) => cross(rows[i])),
    norm = support.reduce((s, i, a) => s + beta[i] * inner[a], 0);
  const free = support.flatMap((i, a) =>
    beta[i] < cap * (1 - 1e-6) ? [inner[a]] : [],
  );
  // Without a free vector any value between the two active bounds is valid.
  let level: number;
  if (free.length) level = free.reduce((a, b) => a + b, 0) / free.length;
  else {
    const outside = rows.flatMap((x, i) =>
      support.includes(i) ? [] : [cross(x)],
    );
    level = outside.length
      ? (Math.max(...inner) + Math.min(...outside)) / 2
      : Math.min(...inner);
  }
  return {
    support,
    cross,
    level,
    radius: 1 - 2 * level + norm,
    /** Inside or on the sphere, up to the solver's tolerance. */
    inside: (x: number[]) => cross(x) >= level - 1e-6,
  };
}
/** Van der Corput order visits the middle of a segment first, where gaps usually lie. */
const places = Array.from(
  { length: SAMPLES },
  (_, i) => (i + 1) / (SAMPLES + 1),
)
  .map((t, i) => ({ t, rank: Math.abs(i - SAMPLES / 2) }))
  .sort((a, b) => a.rank - b.rank)
  .map((v) => v.t);
export const svc: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    q = positive(o.gamma, "커널 폭 q"),
    p = o.fraction;
  if (!(p >= 0 && p <= 1))
    throw new Error("허용 이상치 비율은 0과 1 사이여야 합니다.");
  // Σβ = 1 needs C ≥ 1/n; C ≥ 1 already means that no point can be bounded.
  const cap = p > 0 ? Math.min(1, 1 / (n * p)) : 1,
    say = narrator(r);
  let labels = rows.map(() => UNSEEN);
  const box = boundsOf(points, Math.min(0.35, 1.5 / Math.sqrt(q)));
  const lines = (m: ReturnType<typeof decision>, cells = 40) =>
    contour((x, y) => m.cross([x, y]), box, m.level, cells);
  const picture = (beta: number[]) => {
    const m = decision(rows, q, cap, beta);
    return {
      curves: lines(m).map((line) => ({ points: line })),
      bars: { title: "점별 가중치 β", values: [...beta], threshold: cap },
      facts: {
        "서포트 벡터": m.support.length,
        "구의 반지름²": m.radius,
        "가중치 상한 C": cap,
      },
    };
  };
  const roles = (beta: number[]) =>
    beta.map((b) =>
      b >= cap * (1 - 1e-6) && cap < 1 ? "noise" : b > 1e-9 ? "core" : "border",
    );
  say("initialize", "seed", "점을 커널 공간으로 옮겨 감싸는 구를 찾습니다.", {
    labels,
  });
  const solved = sphere(rows, q, cap, (step, beta, i, j) => {
    if (!milestone(step, 4) && step % 40) return;
    if (step > 1200) return;
    say(
      "move",
      "smo",
      `점 ${j + 1}의 가중치를 점 ${i + 1}로 옮겨 구를 더 조입니다.`,
      { focus: [i, j], roles: roles(beta) },
      picture(beta),
    );
  });
  const { beta, model } = solved,
    bounded = beta.map((b) => cap < 1 && b >= cap * (1 - 1e-6)),
    outside = bounded.map((b, i) => b && !model.inside(rows[i]));
  labels = labels.map((l, i) => (outside[i] ? NOISE : l));
  say(
    "extract",
    "sphere",
    `구가 정해졌습니다. 경계의 점 ${model.support.filter((i) => !outside[i]).length}개가 모양을 만들고, 바깥 점 ${outside.filter(Boolean).length}개는 노이즈입니다.`,
    { labels, roles: roles(beta), focus: [] },
    picture(beta),
  );
  const joined = (a: number[], b: number[]) =>
    places.every((t) => model.inside(a.map((v, j) => v + t * (b[j] - v))));
  const waiting = new Set(
      rows.map((_, i) => i).filter((i) => labels[i] === UNSEEN),
    ),
    shown = pacer(waiting.size, 90);
  let count = 0,
    visited = 0;
  for (let start = 0; start < n; start++) {
    if (!waiting.delete(start)) continue;
    labels = [...labels];
    labels[start] = count;
    const queue = [start];
    for (let at = 0; at < queue.length; at++) {
      const i = queue[at],
        fresh = [...waiting].filter((j) => joined(rows[i], rows[j]));
      if (fresh.length) labels = [...labels];
      for (const j of fresh) {
        waiting.delete(j);
        labels[j] = count;
        queue.push(j);
      }
      if (fresh.length || !at || shown(visited))
        say(
          "connect",
          fresh.length ? "segment" : "blocked",
          fresh.length
            ? `점 ${i + 1}에서 선분이 구를 벗어나지 않는 점 ${fresh.length}개를 군집 ${count + 1}에 넣습니다.`
            : `점 ${i + 1}에서 남은 점으로 가는 선분은 모두 구를 벗어납니다.`,
          {
            labels,
            focus: [i, ...fresh],
            edges: fresh.map((b) => ({ a: i, b })),
          },
        );
      visited++;
    }
    count++;
  }
  labels = compactLabels(labels);
  // A closed line belongs to the cluster of the nearest member.
  const nameOf = (line: Point[]) => {
    let best = -1,
      least = Infinity;
    rows.forEach((row, i) => {
      if (labels[i] < 0) return;
      for (const v of line) {
        const d = sqDist(row, [v.x, v.y]);
        if (d < least) [best, least] = [labels[i], d];
      }
    });
    return best;
  };
  say(
    "finish",
    "done",
    `구를 원래 평면으로 되돌린 경계가 군집 ${count}개를 감쌉니다.`,
    { labels, focus: [], edges: [] },
    {
      curves: lines(model, 72).map((line) => ({
        points: line,
        label: nameOf(line),
      })),
      bars: {
        title: "점별 가중치 β",
        values: beta,
        labels,
        threshold: cap,
      },
    },
    { clusters: count, steps: solved.steps },
  );
};
