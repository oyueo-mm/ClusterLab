/** Shared by the fuzzy group: memberships, alternating optimization, one replay. */
import type { Center } from "../../types";
import type { Recorder } from "../../trace";
import type { StepsAnalysis } from "../stepsTypes";
import { milestone, narrator, plusPlus, sqDist, UNSEEN } from "../kit";

export const argmax = (row: number[]) =>
  row.reduce((best, v, j) => (v > row[best] ? j : best), 0);
/** log d², with −∞ for a zero distance. */
export const logOf = (d: number) => (d > 0 ? Math.log(d) : -Infinity);

/**
 * u_ij = d²_ij^(−1/(m−1)) / Σ_h d²_ih^(−1/(m−1)), from log d². A row at distance zero
 * from some prototypes belongs to those alone, in equal parts.
 */
export function membershipsOf(logD: number[][], m: number): number[][] {
  return logD.map((row) => {
    const zeros = row.filter((v) => v === -Infinity).length;
    if (zeros) return row.map((v) => (v === -Infinity ? 1 / zeros : 0));
    const logs = row.map((v) => -v / (m - 1)),
      top = Math.max(...logs);
    if (!Number.isFinite(top))
      throw new Error("수치 불안정: 퍼지 거리가 유한하지 않습니다.");
    const w = logs.map((v) => Math.exp(v - top)),
      sum = w.reduce((a, b) => a + b, 0);
    return w.map((v) => v / sum);
  });
}
/** Σ_i Σ_j u_ij^m d²_ij. */
export function objectiveOf(u: number[][], logD: number[][], m: number) {
  let sum = 0;
  u.forEach((row, i) =>
    row.forEach((v, j) => {
      if (v > 0) sum += Math.exp(m * Math.log(v) + logD[i][j]);
    }),
  );
  return sum;
}
/** Weights u_ij^m of one cluster and their sum. */
export function clusterWeight(u: number[][], j: number, m: number) {
  const w = u.map((row) => row[j] ** m);
  return { w, total: w.reduce((a, b) => a + b, 0) };
}
/** Weighted means; a cluster without any weight stays where it was. */
export function weightedCenters(
  rows: number[][],
  u: number[][],
  m: number,
  k: number,
  old?: number[][],
): number[][] {
  return Array.from({ length: k }, (_, j) => {
    const { w, total } = clusterWeight(u, j, m);
    if (!(total > 1e-300)) return old?.[j] ?? [...rows[0]];
    return rows[0].map(
      (_v, a) => rows.reduce((s, row, i) => s + w[i] * row[a], 0) / total,
    );
  });
}
export const euclidLogs = (rows: number[][], centers: number[][]) =>
  rows.map((row) => centers.map((c) => logOf(sqDist(row, c))));
/** Seeds by k-means++, then `passes` rounds of ordinary Fuzzy C-Means. */
export function fuzzyStart(
  rows: number[][],
  k: number,
  seed: number,
  m: number,
  passes = 0,
) {
  const seeds = plusPlus(rows, k, seed);
  let centers = seeds.map((i) => [...rows[i]]),
    u = membershipsOf(euclidLogs(rows, centers), m);
  for (let t = 0; t < passes; t++) {
    centers = weightedCenters(rows, u, m, centers.length, centers);
    u = membershipsOf(euclidLogs(rows, centers), m);
  }
  return { seeds, centers, u };
}
export function checkFuzziness(m: number) {
  if (!(Number.isFinite(m) && m > 1))
    throw new Error("퍼지 지수 m은 1보다 커야 합니다.");
}

/** What one round produced: a model built from memberships, and the new memberships. */
export interface Round<M> {
  model: M;
  u: number[][];
  objective: number;
  /** Largest membership change against the round before. */
  shift: number;
}
export interface Run<M> {
  first: number[][];
  rounds: Round<M>[];
  converged: boolean;
}
/** Alternates model and memberships until no membership moves by more than `tolerance`. */
export function alternate<M>(
  first: number[][],
  m: number,
  limit: { iterations: number; tolerance: number },
  build: (u: number[][], old?: M) => M,
  logDistances: (model: M) => number[][],
): Run<M> {
  const rounds: Round<M>[] = [];
  let u = first,
    converged = false;
  while (rounds.length < Math.max(1, limit.iterations)) {
    const model = build(u, rounds.at(-1)?.model),
      logD = logDistances(model),
      next = membershipsOf(logD, m);
    let shift = 0;
    next.forEach((row, i) =>
      row.forEach((v, j) => (shift = Math.max(shift, Math.abs(v - u[i][j])))),
    );
    u = next;
    rounds.push({ model, u, objective: objectiveOf(u, logD, m), shift });
    if (shift <= limit.tolerance) {
      converged = true;
      break;
    }
  }
  return { first, rounds, converged };
}

/** Runs `solve` from several seeds; the smallest value wins, the earliest on a tie. */
export function bestOf<T>(
  runs: number,
  seed: number,
  solve: (seed: number) => T,
  value: (run: T, all: T[]) => number,
) {
  const all = Array.from({ length: Math.max(1, runs) }, (_, t) =>
      solve((seed + 7919 * t) >>> 0),
    ),
    values = all.map((run) => value(run, all)),
    chosen = values.reduce(
      (b, v, t) => (v < values[b] - 1e-9 * Math.abs(values[b]) ? t : b),
      0,
    );
  return { best: all[chosen], chosen, tries: all.length };
}
export const pickedLine = (tries: number, chosen: number) =>
  tries > 1
    ? ` 시작점을 바꿔 ${tries}번 풀어 가장 좋았던 ${chosen + 1}번째 풀이입니다.`
    : "";

type Extra = Partial<Omit<StepsAnalysis, "kind" | "phase">>;
interface View {
  text: string;
  centers?: Center[];
  focus?: number[];
  extra?: Extra;
}
export interface Story<M> {
  /** Real clusters, one opening centre each; a further membership column is the noise cluster. */
  k: number;
  metricName: string;
  metric?: (round: Round<M>) => number;
  opening: View[];
  openingAssign: string;
  /** One or more steps that show how round t built its model. `order[new] = old`. */
  build: (model: M, t: number, order: number[]) => View[];
  assigned?: (round: Round<M>, t: number, order: number[]) => Extra | undefined;
  closing: (clusters: number, noise: number) => string;
  result?: Record<string, number | string>;
}
/** Early rounds in full, later ones thinned; the last is always kept. */
const kept = (t: number, last: number) =>
  t < 10 || t === last || (t < 40 ? t % 3 === 0 : milestone(t) || t % 20 === 0);
/**
 * Emits a finished run. Prototype numbers are arbitrary, so those that own points at
 * the end are numbered first: final labels have no gaps and nothing is recoloured.
 */
export function play<M>(r: Recorder, run: Run<M>, story: Story<M>) {
  const say = narrator(r),
    { k } = story,
    last = run.rounds.length - 1,
    metric = story.metric ?? ((x: Round<M>) => x.objective);
  const crisp = (u: number[][]) =>
    u.map((row) => {
      const j = argmax(row);
      return j < k ? j : -1;
    });
  const hard = run.rounds.map((x) => crisp(x.u)),
    seen = Array.from({ length: k }, (_, j) =>
      hard.findLastIndex((labels) => labels.includes(j)),
    ),
    order = seen.map((_, j) => j).sort((a, b) => seen[b] - seen[a] || a - b),
    rank = seen.map((_, j) => order.indexOf(j));
  const relabel = (labels: number[]) =>
    labels.map((l) => (l < 0 ? l : rank[l]));
  const shares = (u: number[][], labels: number[]) =>
    u.map((row, i) => {
      // Rows held by the noise cluster are drawn in the noise colour.
      if (labels[i] < 0) return [];
      const own = order.map((j) => row[j]),
        total = own.reduce((a, b) => a + b, 0);
      return own.map((v) => v / total);
    });
  const show = (kind: "initialize" | "maximization", phase: string, v: View) =>
    say(
      kind,
      phase,
      v.text,
      {
        ...(v.centers ? { centers: v.centers } : {}),
        focus: v.focus ?? [],
      },
      v.extra,
    );
  for (const v of story.opening)
    show("initialize", "start", {
      ...v,
      centers: v.centers && order.map((j) => v.centers![j]),
    });
  let labels = run.first.map(() => UNSEEN);
  const metrics: number[] = [];
  labels = relabel(crisp(run.first));
  say("assign", "first-memberships", story.openingAssign, {
    labels,
    responsibilities: shares(run.first, labels),
    focus: [],
  });
  run.rounds.forEach((round, t) => {
    metrics.push(metric(round));
    if (!kept(t, last)) return;
    for (const v of story.build(round.model, t, order))
      show("maximization", "prototypes", v);
    const next = relabel(hard[t]),
      moved = next.filter((l, i) => l !== labels[i]).length;
    labels = next;
    say(
      "assign",
      "memberships",
      `거리의 비율로 소속도를 다시 나눕니다. ${moved ? `가장 큰 소속이 바뀐 점 ${moved}개` : "가장 큰 소속은 그대로입니다"}. ${story.metricName} ${metrics[t].toPrecision(4)}`,
      {
        labels,
        responsibilities: shares(round.u, labels),
        focus: [],
        metric: [...metrics],
        metricName: story.metricName,
      },
      story.assigned?.(round, t, order),
    );
  });
  const clusters = new Set(labels.filter((l) => l >= 0)).size,
    noise = labels.filter((l) => l < 0).length,
    end = run.rounds[last];
  say(
    "finish",
    "done",
    `${story.closing(clusters, noise)} ${run.converged ? `${last + 1}번 만에 소속도가 멈췄습니다.` : "반복 한도에 이르러 끝냅니다."}`,
    { focus: [] },
    {},
    {
      objective: end.objective,
      iterations: last + 1,
      converged: String(run.converged),
      ...story.result,
    },
  );
}
