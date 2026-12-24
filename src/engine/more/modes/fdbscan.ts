/**
 * FDBSCAN: Kriegel & Pfeifle (2005), Density-based clustering of uncertain data.
 * Every object is a cloud of possible positions. P(d ≤ ε) of two objects is the share of sample
 * pairs that lie within ε. The core probability of o is the chance that at least MinPts objects
 * lie within ε of it, taking the objects as independent (a Poisson-binomial tail). The chance that
 * p is reached from o is the core probability of o without p, for MinPts − 1, times P(d ≤ ε).
 * DBSCAN then runs with "core probability ≥ t" and "reachability probability ≥ t".
 * The definitions were written from memory of the paper; ELKI's FDBSCANNeighborPredicate was read
 * for the sampling and the box test, but it decides per pair and leaves the core probability out.
 * Model chosen here: normal errors, the same in all coordinates, standard deviation in the last
 * column. A core object from which no other object is reached opens no cluster. The tail is computed exactly by dynamic programming. No index structure.
 */
import type { MoreEngine } from "../spec";
import { NOISE, normals, projector, rowsOf, UNSEEN } from "../kit";
import { random } from "../../math";
import { scaleOf } from "../density/common";
import { pacer, positive, ring, teller, whole } from "./common";

/** P(at least `least` of the independent events happen). */
export function atLeast(chances: number[], least: number): number {
  if (least <= 0) return 1;
  // state[c] = P(exactly c so far), the last cell gathers everything ≥ least.
  const state = new Array<number>(least + 1).fill(0);
  state[0] = 1;
  for (const p of chances) {
    if (!(p > 0)) continue;
    state[least] += state[least - 1] * p;
    for (let c = least - 1; c > 0; c--)
      state[c] = state[c] * (1 - p) + state[c - 1] * p;
    state[0] *= 1 - p;
  }
  return Math.min(1, state[least]);
}
/** Share of sample pairs within ε, for every pair of objects. */
export function pairChances(
  centers: number[][],
  sigma: number[],
  eps: number,
  draws: number,
  seed: number,
): number[][] {
  const normal = normals(random(seed)),
    n = centers.length,
    clouds = centers.map((c, i) =>
      Array.from({ length: sigma[i] > 0 ? draws : 1 }, () =>
        c.map((v) => v + (sigma[i] > 0 ? sigma[i] * normal() : 0)),
      ),
    ),
    boxes = clouds.map((cloud) =>
      cloud[0].map((_, j) => [
        Math.min(...cloud.map((s) => s[j])),
        Math.max(...cloud.map((s) => s[j])),
      ]),
    ),
    chance = centers.map(() => new Array<number>(n).fill(0)),
    limit = eps * eps;
  for (let a = 0; a < n; a++) {
    chance[a][a] = 1;
    for (let b = 0; b < a; b++) {
      const far = boxes[a].reduce(
        (s, [lo, hi], j) =>
          s + Math.max(0, lo - boxes[b][j][1], boxes[b][j][0] - hi) ** 2,
        0,
      );
      if (far > limit) continue;
      let close = 0;
      for (const p of clouds[a])
        for (const q of clouds[b]) {
          let s = 0;
          for (let j = 0; j < p.length; j++) s += (p[j] - q[j]) ** 2;
          if (s <= limit) close++;
        }
      chance[a][b] = chance[b][a] =
        close / (clouds[a].length * clouds[b].length);
    }
  }
  return chance;
}
const percent = (p: number) =>
  p >= 1 ? "100%" : p > 0.995 ? "99% 이상" : `${Math.round(100 * p)}%`;

export const fdbscan: MoreEngine = (points, o, r, input) => {
  const table = rowsOf(points, input),
    n = table.length,
    d = table[0].length - 1;
  if (d < 1)
    throw new Error("위치 열과, 마지막에 불확실성(표준편차) 열이 필요합니다.");
  const rows = table.map((v) => v.slice(0, d)),
    sigma = table.map((v) => v[d]);
  if (sigma.some((v) => v < 0))
    throw new Error("마지막 열인 불확실성은 0 이상이어야 합니다.");
  const eps = positive(o.epsilon, "ε"),
    minPts = whole(o.minPts, 1, "MinPts"),
    draws = whole(o.sampleSize, 1, "표본 수"),
    t = o.threshold,
    say = teller(r),
    project = projector(points, table),
    scale = scaleOf(points, table);
  if (!(t > 0 && t <= 1))
    throw new Error("확률 기준은 0보다 크고 1 이하여야 합니다.");
  const labels = rows.map(() => UNSEEN),
    roles = rows.map(() => "unvisited"),
    order = rows.map((_, i) => i);
  const flat = d > 1 ? scale.y : 0,
    // Two standard deviations; only objects that visibly spread get a circle.
    cloudsOf = (rows: number[]) =>
      rows
        .filter((i) => sigma[i] * scale.x > 0.004)
        .slice(0, 400)
        .map((i) => ({
          points: ring(
            project(table[i]),
            2 * sigma[i] * scale.x,
            2 * sigma[i] * flat,
            20,
          ),
        }));
  say(
    "initialize",
    "seed",
    "점마다 있을 수 있는 범위를 원으로 그립니다. 큰 원일수록 위치를 믿기 어렵습니다.",
    { labels: [...labels] },
    { curves: cloudsOf(order) },
  );
  const chance = pairChances(rows, sigma, eps, draws, o.seed),
    heard = pacer(n, 24, 3),
    asked = pacer(n, 60);
  order.forEach((i) => {
    if (!heard(i)) return;
    const near = order.filter((j) => j !== i && chance[i][j] > 0),
      sure = near.filter((j) => chance[i][j] >= 1).length;
    say(
      "distance",
      "pairs",
      `점 ${i + 1}에서 ε 안에 확실히 드는 점은 ${sure}개, 그럴 수도 있는 점은 ${near.length - sure}개입니다.`,
      { focus: [i, ...near], radius: eps },
      { curves: cloudsOf([i]) },
    );
  });
  const core = chance.map((row) => atLeast(row, minPts)),
    sorted = [...order].sort((a, b) => core[b] - core[a] || a - b);
  const chart = () => ({
    title: "핵심점일 확률, 높은 점부터",
    values: sorted.map((i) => core[i]),
    labels: sorted.map((i) => labels[i]),
    threshold: t,
  });
  order.forEach((i) => {
    roles[i] = core[i] >= t ? "core" : "border";
    if (asked(i))
      say(
        "core",
        "chance",
        `점 ${i + 1} 둘레에 ${minPts}개 이상 모일 확률은 ${percent(core[i])}${core[i] >= t ? "여서 핵심점입니다." : "라서 핵심점이 아닙니다."}`,
        { roles: [...roles], focus: [i], radius: eps },
        { bars: chart(), curves: cloudsOf([i]) },
      );
  });

  /** Chance that p is reached from o: o stays a core object without p, and p lies within ε. */
  const reached = (from: number, p: number) =>
    chance[from][p] < t
      ? 0
      : chance[from][p] *
        atLeast(
          chance[from].filter((_, j) => j !== p),
          minPts - 1,
        );
  const links: { a: number; b: number }[] = [],
    grown = pacer(n, 120);
  let cluster = 0,
    steps = 0;
  for (const start of order) {
    if (labels[start] >= 0 || core[start] < t) continue;
    // Many vague chances can add up to a core object that reaches nobody by itself.
    if (minPts > 1 && !order.some((j) => j !== start && reached(start, j) >= t))
      continue;
    labels[start] = cluster;
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q],
        fresh = order.filter((j) => labels[j] < 0 && reached(i, j) >= t);
      for (const j of fresh) {
        labels[j] = cluster;
        links.push({ a: i, b: j });
        if (core[j] >= t) queue.push(j);
      }
      if (grown(steps++) || !q)
        say(
          "expand",
          "reach",
          fresh.length
            ? `점 ${i + 1}에서 닿을 확률이 ${percent(t)} 이상인 점 ${fresh.length}개를 군집 ${cluster + 1}에 넣습니다.`
            : `점 ${i + 1}에서 기준 확률로 새로 닿는 점은 없습니다.`,
          {
            labels: [...labels],
            edges: [...links],
            focus: [i, ...fresh],
            radius: eps,
          },
          { bars: chart(), curves: cloudsOf([i]) },
        );
    }
    cluster++;
  }
  const left = order.filter((i) => labels[i] < 0),
    closed = pacer(left.length, 20, 3);
  left.forEach((i, q) => {
    labels[i] = NOISE;
    roles[i] = "noise";
    if (closed(q))
      say(
        "assign",
        "noise",
        `점 ${i + 1}은 어느 핵심점에서도 기준 확률로 닿지 않아 노이즈입니다.`,
        { labels: [...labels], roles: [...roles], focus: [i], radius: 0 },
        { bars: chart(), curves: cloudsOf([i]) },
      );
  });
  say(
    "finish",
    "done",
    `위치의 불확실성을 따져 군집 ${cluster}개를 찾았습니다.`,
    { focus: [], radius: 0 },
    { bars: chart(), curves: [] },
    { clusters: cluster, noise: left.length },
  );
};
