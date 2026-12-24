/** Shared parts of the mixture models: small dense algebra, one EM loop, one replay. */
import type { Center, Params, Point } from "../../types";
import type { Recorder } from "../../trace";
import type { StepsAnalysis } from "../stepsTypes";
import { symmetricEigen } from "../../linalg";
import { random } from "../../math";
import { narrator, plusPlus, shuffle, sqDist } from "../kit";

export const LOG_2PI = Math.log(2 * Math.PI);

// --- special functions -----------------------------------------------------
/** log Γ(x), x > 0: recurrence up to 10, then the Stirling series. */
export function logGamma(x: number): number {
  let shift = 0;
  while (x < 10) shift += Math.log(x++);
  const q = 1 / (x * x);
  return (
    (x - 0.5) * Math.log(x) -
    x +
    0.5 * LOG_2PI +
    (1 / 12 - q * (1 / 360 - q * (1 / 1260 - q * (1 / 1680 - q / 1188)))) / x -
    shift
  );
}
/** ψ(x), x > 0. */
export function digamma(x: number): number {
  let shift = 0;
  while (x < 10) shift += 1 / x++;
  const q = 1 / (x * x);
  return (
    Math.log(x) -
    0.5 / x -
    q * (1 / 12 - q * (1 / 120 - q * (1 / 252 - q * (1 / 240 - q / 132)))) -
    shift
  );
}
/** ψ′(x), x > 0. */
export function trigamma(x: number): number {
  let shift = 0;
  while (x < 10) shift += 1 / (x++) ** 2;
  const q = 1 / (x * x);
  return (
    1 / x +
    q / 2 +
    (q / x) * (1 / 6 - q * (1 / 30 - q * (1 / 42 - q / 30))) +
    shift
  );
}

// --- dense algebra ---------------------------------------------------------
/** Lower Cholesky factor of a positive definite matrix. */
export function cholesky(a: number[][]): number[][] {
  const d = a.length,
    l = a.map(() => Array(d).fill(0) as number[]);
  for (let i = 0; i < d; i++)
    for (let j = 0; j <= i; j++) {
      let s = a[i][j];
      for (let m = 0; m < j; m++) s -= l[i][m] * l[j][m];
      if (i === j) {
        if (!(s > 0)) throw new Error("공분산이 양의 정부호가 아닙니다.");
        l[i][i] = Math.sqrt(s);
      } else l[i][j] = s / l[j][j];
    }
  return l;
}
export const logDetOf = (l: number[][]) =>
  2 * l.reduce((s, row, i) => s + Math.log(row[i]), 0);
/** (x−m)ᵀ A⁻¹ (x−m) from the Cholesky factor of A. */
export function mahalanobis(l: number[][], x: number[], m: number[]): number {
  const d = x.length,
    z = new Float64Array(d);
  let q = 0;
  for (let i = 0; i < d; i++) {
    let s = x[i] - m[i];
    for (let j = 0; j < i; j++) s -= l[i][j] * z[j];
    z[i] = s / l[i][i];
    q += z[i] * z[i];
  }
  return q;
}
export function inverse(a: number[][]): number[][] {
  const l = cholesky(a),
    d = a.length,
    out = a.map(() => Array(d).fill(0) as number[]);
  for (let c = 0; c < d; c++) {
    const z = Array(d).fill(0) as number[];
    for (let i = 0; i < d; i++) {
      let s = i === c ? 1 : 0;
      for (let j = 0; j < i; j++) s -= l[i][j] * z[j];
      z[i] = s / l[i][i];
    }
    for (let i = d - 1; i >= 0; i--) {
      let s = z[i];
      for (let j = i + 1; j < d; j++) s -= l[j][i] * out[j][c];
      out[i][c] = s / l[i][i];
    }
  }
  return out;
}
export const multiply = (a: number[][], b: number[][]) =>
  a.map((row) =>
    b[0].map((_, j) => row.reduce((s, v, m) => s + v * b[m][j], 0)),
  );

// --- weighted statistics ---------------------------------------------------
export function weightedMean(
  rows: number[][],
  w: ArrayLike<number>,
  total: number,
): number[] {
  const m = Array(rows[0].length).fill(0) as number[];
  rows.forEach((row, i) => {
    if (w[i] > 0) for (let j = 0; j < m.length; j++) m[j] += w[i] * row[j];
  });
  return m.map((v) => v / total);
}
/** Σ wᵢ (xᵢ−m)(xᵢ−m)ᵀ / total. */
export function weightedScatter(
  rows: number[][],
  w: ArrayLike<number>,
  m: number[],
  total: number,
): number[][] {
  const d = m.length,
    s = m.map(() => Array(d).fill(0) as number[]);
  rows.forEach((row, i) => {
    if (!(w[i] > 0)) return;
    for (let a = 0; a < d; a++) {
      const u = w[i] * (row[a] - m[a]);
      for (let b = 0; b <= a; b++) s[a][b] += u * (row[b] - m[b]);
    }
  });
  for (let a = 0; a < d; a++)
    for (let b = 0; b <= a; b++) s[a][b] = s[b][a] = s[a][b] / total;
  return s;
}
/**
 * Smallest variance a component may have: 10⁻⁴ of the mean data variance, i.e. a
 * hundredth of the spread. It stops a component from collapsing onto one point.
 */
export function varianceFloor(rows: number[][]): number {
  const ones = rows.map(() => 1),
    m = weightedMean(rows, ones, rows.length);
  const total = rows.reduce((s, r) => s + sqDist(r, m), 0);
  return Math.max(1e-10, (1e-4 * total) / rows.length / m.length);
}
/**
 * Maximizes −log|Σ| − tr(Σ⁻¹S) subject to every eigenvalue of Σ being at least
 * `floor`: the eigenvectors stay and small eigenvalues are raised. Because this is
 * the exact constrained maximum, EM stays monotone.
 */
export function floorCovariance(s: number[][], floor: number): number[][] {
  const { values, vectors } = symmetricEigen(s);
  if (values[0] >= floor) return s;
  return s.map((_, i) =>
    s.map((_, j) =>
      values.reduce(
        (t, v, m) => t + Math.max(v, floor) * vectors[i][m] * vectors[j][m],
        0,
      ),
    ),
  );
}

// --- EM --------------------------------------------------------------------
/** Normalizes rows of log joint densities; returns Σ log p(xᵢ). */
export function posterior(joint: number[][]) {
  let logLikelihood = 0;
  const responsibilities = joint.map((logs) => {
    let top = -Infinity;
    for (const v of logs) if (v > top) top = v;
    if (!Number.isFinite(top))
      throw new Error("수치 불안정: 모든 성분의 확률이 0이 된 행이 있습니다.");
    let z = 0;
    for (const v of logs) z += Math.exp(v - top);
    logLikelihood += top + Math.log(z);
    return logs.map((v) => Math.exp(v - top) / z);
  });
  return { responsibilities, logLikelihood };
}
export const argmax = (row: number[]) =>
  row.reduce((best, v, j) => (v > row[best] ? j : best), 0);
/** Clusters keep a share only while they own at least a trace of the data. */
export const EMPTY = 1e-8;

export interface Fit<M> {
  /** Row ids of the first prototypes, when the start used some. */
  seeds: number[];
  first: number[][];
  models: M[];
  posteriors: number[][][];
  objective: number[];
  converged: boolean;
  run: number;
}
export interface Mixture<M> {
  /** Initial responsibilities and the rows that defined them. */
  start(seed: number): { seeds: number[]; responsibilities: number[][] };
  maximize(responsibilities: number[][], previous?: M): M;
  /** log(weight × density) for each row and component. */
  joint(model: M): number[][];
  /** Added to the log-likelihood, e.g. minus the KL terms of a variational bound. */
  penalty?(model: M): number;
}
const seedOf = (seed: number, run: number) => (seed + run * 7919) >>> 0;
/** EM from `runs` starts; the start with the highest final objective is returned. */
export function fit<M>(
  mixture: Mixture<M>,
  o: Pick<Params, "seed" | "iterations" | "tolerance">,
  runs = 1,
): Fit<M> {
  let best: Fit<M> | undefined;
  for (let run = 0; run < runs; run++) {
    const { seeds, responsibilities: first } = mixture.start(
      seedOf(o.seed, run),
    );
    const f: Fit<M> = {
      seeds,
      first,
      models: [mixture.maximize(first)],
      posteriors: [],
      objective: [],
      converged: false,
      run,
    };
    for (;;) {
      const model = f.models.at(-1)!,
        e = posterior(mixture.joint(model)),
        value = e.logLikelihood + (mixture.penalty?.(model) ?? 0),
        before = f.objective.at(-1);
      f.posteriors.push(e.responsibilities);
      f.objective.push(value);
      if (
        before !== undefined &&
        Math.abs(value - before) <= o.tolerance * first.length
      ) {
        f.converged = true;
        break;
      }
      if (f.models.length > o.iterations) break;
      f.models.push(mixture.maximize(e.responsibilities, model));
    }
    // Starts that stop at the same optimum differ by the tolerance; keep the earliest.
    if (
      !best ||
      f.objective.at(-1)! >
        best.objective.at(-1)! + 10 * o.tolerance * first.length
    )
      best = f;
  }
  return best!;
}
/** k distinct rows drawn at random, or fewer when there are fewer distinct rows. */
export function randomRows(rows: number[][], k: number, seed: number) {
  const chosen: number[] = [];
  for (const i of shuffle(
    rows.map((_, j) => j),
    random(seed),
  )) {
    if (chosen.length === k) break;
    if (chosen.every((c) => sqDist(rows[c], rows[i]) > 0)) chosen.push(i);
  }
  return chosen;
}
/** Hard start: k prototypes, each row to its nearest one. */
export function nearestStart(rows: number[][], k: number, pick = plusPlus) {
  return (seed: number) => {
    const seeds = pick(rows, k, seed);
    return {
      seeds,
      responsibilities: rows.map((row) => {
        let near = 0;
        seeds.forEach((id, j) => {
          if (sqDist(row, rows[id]) < sqDist(row, rows[seeds[near]])) near = j;
        });
        return seeds.map((_, j) => (j === near ? 1 : 0));
      }),
    };
  };
}

// --- replay ----------------------------------------------------------------
type Extra = Partial<Omit<StepsAnalysis, "kind" | "phase">>;
export interface View {
  centers?: Center[];
  extra?: Extra;
  focus?: number[];
}
export interface Story<M> {
  /** Number of clusters; further posterior columns are noise. */
  k: number;
  metricName: string;
  /** Opening line and view. */
  opening: string;
  openingView?: View;
  /** Line for the hard start; omitted when the start is soft. */
  assign?: string;
  describeE?: (t: number, moved: number, value: number) => string;
  describeM: (t: number, moved: number) => string;
  /** Draws a model; `order[new] = old` component number, longest-lived first. */
  view(model: M, t: number, order: number[], alive: number[]): View;
  viewE?(
    posterior: number[][],
    t: number,
    order: number[],
    model: M,
  ): Extra | undefined;
  closing: (clusters: number, noise: number, f: Fit<M>) => string;
  result?: (f: Fit<M>) => Record<string, number | string>;
}
/** Early iterations in full, then ever sparser ones; the last is always kept. */
const recorded = (t: number, last: number) =>
  t < 12 || t === last || (t < 60 ? t % 4 === 0 : t % 20 === 0);
/**
 * Emits the recorded iterations of one fit. Component numbers are arbitrary, so the
 * components that own points at the end come first and labels are compact without
 * recolouring anything at the last step.
 */
export function replay<M>(r: Recorder, f: Fit<M>, story: Story<M>, runs = 1) {
  const say = narrator(r),
    last = f.posteriors.length - 1,
    k = f.first[0].length < story.k ? f.first[0].length : story.k;
  const hard = f.posteriors.map((p) =>
    p.map((row) => {
      const j = argmax(row);
      return j < k ? j : -1;
    }),
  );
  const lastSeen = Array.from({ length: k }, (_, j) =>
    hard.findLastIndex((labels) => labels.includes(j)),
  );
  const order = lastSeen.map((_, j) => j);
  order.sort((a, b) => lastSeen[b] - lastSeen[a] || a - b);
  const rank = order.map((_, j) => order.indexOf(j));
  const relabel = (labels: number[]) =>
    labels.map((l) => (l < 0 ? l : rank[l]));
  const shares = (p: number[][], labels: number[]) =>
    p.map((row, i) => {
      // Rows held by the noise component are drawn in the noise colour.
      if (labels[i] < 0) return [];
      const own = order.map((j) => row[j]),
        total = own.reduce((a, b) => a + b, 0);
      return own.map((v) => v / total);
    });
  const start =
    runs > 1
      ? ` 시작 ${runs}번 가운데 값이 가장 높은 ${f.run + 1}번째 풀이입니다.`
      : "";
  say(
    "initialize",
    "start",
    story.opening + start,
    { focus: f.seeds, centers: story.openingView?.centers ?? [] },
    story.openingView?.extra,
  );
  let labels: number[] = f.first.map(() => -2);
  if (story.assign) {
    labels = relabel(
      f.first.map((row) => {
        const j = argmax(row);
        return j < k ? j : -1;
      }),
    );
    say("assign", "assign", story.assign, { labels, focus: [] });
  }
  const drawModel = (t: number) => {
    const alive = order.filter((j) => lastSeen[j] >= t);
    return story.view(f.models[t], t, order, alive);
  };
  const emitM = (t: number) => {
    const { centers = [], extra, focus = [] } = drawModel(t);
    const old = r.state.centers;
    const moved =
      t > 0 && old.length
        ? Math.max(
            0,
            ...centers.map((c, j) =>
              old[j] ? Math.hypot(c.x - old[j].x, c.y - old[j].y) : 0,
            ),
          )
        : 0;
    say(
      "maximization",
      "maximization",
      story.describeM(t, moved),
      { centers, focus },
      extra,
    );
  };
  emitM(0);
  for (let t = 0; t <= last; t++) {
    const keep = recorded(t, last);
    if (t > 0 && keep) emitM(t);
    if (!keep) continue;
    const next = relabel(hard[t]);
    const moved = next.reduce((s, l, i) => s + +(l !== labels[i]), 0);
    labels = next;
    const value = f.objective[t];
    say(
      "expectation",
      "expectation",
      story.describeE?.(t, moved, value) ??
        `모든 점의 소속 확률을 다시 계산합니다. ${
          moved ? `점 ${moved}개가 군집을 바꿉니다.` : "바뀐 점은 없습니다."
        } ${story.metricName} ${value.toFixed(2)}`,
      {
        labels,
        responsibilities: shares(f.posteriors[t], labels),
        focus: [],
        metric: f.objective.slice(0, t + 1),
        metricName: story.metricName,
      },
      story.viewE?.(f.posteriors[t], t, order, f.models[t]),
    );
  }
  const clusters = new Set(labels.filter((l) => l >= 0)).size,
    noise = labels.filter((l) => l < 0).length;
  say(
    "finish",
    "done",
    story.closing(clusters, noise, f) +
      (f.converged ? "" : " 반복 한도에서 멈췄습니다."),
    { focus: [] },
    {},
    {
      objective: f.objective[last],
      iterations: f.models.length - 1,
      converged: String(f.converged),
      ...story.result?.(f),
    },
  );
}

// --- drawing ---------------------------------------------------------------
/** Maps means and covariances to the canvas, whose axes are the first two columns. */
export function screen(
  points: Point[],
  rows: number[][],
  project: (row: number[]) => Point,
) {
  const d = rows[0].length,
    zero = Array(d).fill(0) as number[],
    origin = project(zero);
  const unit = (j: number) => project(zero.map((_, i) => (i === j ? 1 : 0)));
  const ax = 0,
    ay = Math.min(1, d - 1),
    sx = unit(ax).x - origin.x,
    sy = unit(ay).y - origin.y;
  return {
    sx,
    sy,
    project,
    center(mean: number[], cov?: number[][], weight?: number): Center {
      return {
        ...project(mean),
        ...(cov
          ? {
              cov: [
                sx * sx * cov[ax][ax],
                sx * sy * cov[ax][ay],
                sy * sy * cov[ay][ay],
              ] as [number, number, number],
            }
          : {}),
        ...(weight === undefined ? {} : { weight }),
      };
    },
  };
}
export const percent = (v: number) => `${Math.round(100 * v)}%`;
/** Components that are the most probable one of at least one row. */
export const narrowed = (p: number[][]) => new Set(p.map(argmax)).size;
