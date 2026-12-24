/**
 * Subtractive Clustering: Chiu (1994), Fuzzy model identification based on cluster
 * estimation, Journal of Intelligent & Fuzzy Systems 2(3). Every row is a candidate
 * center with potential P_i = Σ_j exp(−4|x_i−x_j|²/r_a²). The highest one becomes a
 * center and P_i falls by P*·exp(−4|x_i−x*|²/r_b²), r_b = squash·r_a. Later candidates
 * are accepted above ε̄P₁, rejected below ε̲P₁, and in between accepted when
 * (d_min/r_a) + (P* ÷ P₁) ≥ 1; otherwise that candidate alone is dropped.
 * Columns are first scaled to [0, 1], as in the paper. Names and defaults follow MATLAB's
 * subclust. The paper ends with the centers; the labels here are added: rows within r_a
 * of a center follow the nearest one at once, the others at the end.
 */
import type { MoreEngine } from "../spec";
import { milestone, narrator, projector, rowsOf, sqDist, UNSEEN } from "../kit";
import { nearest } from "../centroid/common";
import { closeGaps } from "../partition/common";
import { ring } from "./common";

export type Verdict = "accept" | "reject" | "skip";
/** The test of one candidate: `ratio` = P* ÷ P₁, `distance` = d_min/r_a. */
export const judge = (
  ratio: number,
  distance: number,
  accept: number,
  reject: number,
): Verdict =>
  ratio > accept
    ? "accept"
    : ratio < reject
      ? "reject"
      : distance + ratio >= 1
        ? "accept"
        : "skip";
export const subtractive: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    ra = o.epsilon,
    rb = o.expansion * ra;
  if (!(ra > 0) || !(o.expansion > 0))
    throw new Error("반경과 넓힘 배율은 0보다 커야 합니다.");
  if (!(o.upperThreshold >= o.threshold))
    throw new Error("받아들일 비율은 버릴 비율보다 작을 수 없습니다.");
  const low = rows[0].map((_, j) => Math.min(...rows.map((v) => v[j]))),
    span = low.map((v, j) => Math.max(...rows.map((x) => x[j])) - v),
    unit = rows.map((row) =>
      row.map((v, j) => (span[j] > 0 ? (v - low[j]) / span[j] : 0)),
    );
  const place = projector(points, rows),
    say = narrator(r);
  // One unit of the scaled space on the canvas.
  const corner = place(low),
    far = place(low.map((v, j) => v + span[j])),
    sx = far.x - corner.x,
    sy = d > 1 ? far.y - corner.y : sx;
  const field = (at: number[], centers: Center[]) =>
    unit.reduce((s, x) => s + Math.exp((-4 * sqDist(at, x)) / ra ** 2), 0) -
    centers.reduce(
      (s, c) =>
        s + c.potential * Math.exp((-4 * sqDist(at, unit[c.row])) / rb ** 2),
      0,
    );
  interface Center {
    row: number;
    potential: number;
  }
  const chosen: Center[] = [],
    potential = unit.map((x) => field(x, [])),
    log: (string | number)[][] = [];
  let peak = 0;
  const bins = 26,
    wide = 1.12 / bins,
    flat = d === 2 && span.every((v) => v > 0);
  /** The remaining potential over the canvas, two columns only. */
  const surface = () =>
    flat
      ? Array.from({ length: bins * bins }, (_, i) => {
          const u = -0.06 + wide * (i % bins),
            v = -0.06 + wide * Math.floor(i / bins);
          return {
            x: corner.x + sx * u,
            y: corner.y + sy * v,
            w: sx * wide,
            h: sy * wide,
            weight:
              Math.max(0, field([u + wide / 2, v + wide / 2], chosen)) / peak,
          };
        }).filter((c) => c.weight > 0.03)
      : undefined;
  const circles = () =>
    chosen.map(({ row }, label) => ({
      label,
      dashed: true,
      points: ring(points[row], Math.abs(sx) * ra, Math.abs(sy) * ra),
    }));
  const best = () =>
    potential.reduce((b, v, i) => (v > potential[b] ? i : b), 0);
  const centers = () =>
    chosen.map(({ row }, label) => ({ ...points[row], id: row, label }));
  const bars = () => ({
    title: "점마다 남은 전위",
    values: [...potential],
    threshold: o.threshold * peak,
  });
  const table = () => ({
    title: "후보의 판정",
    columns: ["점", "전위 비율", "가까운 중심까지", "판정"],
    rows: log.slice(-12),
  });
  let labels = rows.map(() => UNSEEN);
  peak = potential[best()];
  say(
    "initialize",
    "candidates",
    "모든 점이 중심의 후보입니다. 열마다 값을 0과 1 사이로 맞춥니다.",
    { labels },
  );
  say(
    "density",
    "potential",
    `둘레에 점이 많을수록 전위가 높습니다. 가장 높은 값은 ${peak.toFixed(2)}입니다.`,
    { focus: [best()] },
    { cells: surface(), bars: bars() },
  );
  let skipped = 0,
    turn = 0;
  while (chosen.length < n) {
    const at = best(),
      value = potential[at];
    if (!(value > 0)) break;
    const ratio = value / peak,
      distance = chosen.length
        ? Math.sqrt(
            Math.min(...chosen.map((c) => sqDist(unit[at], unit[c.row]))),
          ) / ra
        : Infinity,
      verdict = judge(ratio, distance, o.upperThreshold, o.threshold);
    turn++;
    log.push([
      at + 1,
      ratio.toFixed(3),
      Number.isFinite(distance) ? `${distance.toFixed(2)} r` : "—",
      { accept: "중심", reject: "멈춤", skip: "건너뜀" }[verdict],
    ]);
    if (verdict === "reject") {
      say(
        "stability",
        "stop",
        `남은 전위의 최댓값이 처음의 ${ratio.toFixed(2)}배뿐이라 더 고르지 않습니다.`,
        { focus: [at] },
        { table: table() },
      );
      break;
    }
    if (verdict === "skip") {
      potential[at] = 0;
      skipped++;
      if (milestone(skipped, 4))
        say(
          "prune",
          "skip",
          `전위 비율 ${ratio.toFixed(2)}인 후보가 기존 중심에서 반경의 ${distance.toFixed(2)}배 거리라 건너뜁니다.`,
          { focus: [at] },
          { table: table(), bars: bars() },
        );
      continue;
    }
    chosen.push({ row: at, potential: value });
    say(
      "prototype",
      "accept",
      ratio > o.upperThreshold
        ? `전위가 가장 높은 점 ${at + 1}번을 ${chosen.length}번째 중심으로 삼습니다. 비율 ${ratio.toFixed(2)}`
        : `전위 비율은 ${ratio.toFixed(2)}이지만 기존 중심에서 충분히 멀어 ${chosen.length}번째 중심으로 삼습니다.`,
      { focus: [at], centers: centers() },
      { table: table(), curves: circles() },
    );
    unit.forEach(
      (x, i) =>
        (potential[i] -=
          value * Math.exp((-4 * sqDist(x, unit[at])) / rb ** 2)),
    );
    const seeds = chosen.map((c) => unit[c.row]);
    labels = unit.map((x) => {
      const j = nearest(x, seeds);
      return sqDist(x, seeds[j]) <= ra * ra ? j : UNSEEN;
    });
    say(
      "decay",
      "subtract",
      "그 중심이 설명한 만큼 둘레의 전위를 깎습니다. 반경 안의 점은 이 중심을 따릅니다.",
      {
        labels,
        metric: [...r.state.metric, ratio],
        metricName: "중심의 전위 비율",
      },
      {
        cells: surface(),
        bars: bars(),
        facts: { 중심: chosen.length, "살핀 후보": turn, 건너뜀: skipped },
      },
    );
  }
  const seeds = chosen.map((c) => unit[c.row]),
    late = labels.filter((l) => l < 0).length;
  // Coinciding rows cannot both be centers, so every center owns at least itself.
  labels = closeGaps(unit.map((x) => nearest(x, seeds))).labels;
  if (late)
    say(
      "assign",
      "rest",
      `어느 반경에도 들지 않은 점 ${late}개를 가장 가까운 중심에 넣습니다.`,
      { labels, focus: [] },
    );
  say(
    "finish",
    "done",
    `후보 ${turn}개를 살펴 중심 ${chosen.length}개를 찾았습니다.`,
    { labels, focus: [] },
    { cells: undefined },
    { clusters: chosen.length, skipped },
  );
};
