/**
 * NR-Kmeans: D. Mautz, W. Ye, C. Plant, C. Böhm (2018), Discovering Non-Redundant K-means
 * Clusterings in Optimal Subspaces. KDD, 1973–1982. Several K-Means clusterings share one
 * orthogonal rotation V; each owns some of its axes. Rows are assigned inside the own axes,
 * then every pair of clusterings splits its joint axes again by the eigenvalues of
 * Vᵀ(S₁ − S₂)V: a negative value gives the axis to the first one.
 * Update order, empty clusters and empty subspaces follow ClustPy (clustpy.alternative).
 * Reduced here: two clusterings, plus an optional space with a single cluster for axes
 * without structure; no MDL search for the numbers of clusters or for outliers.
 */
import type { MoreEngine } from "../spec";
import { symmetricEigen } from "../../linalg";
import { random } from "../../math";
import { meanOf, narrator, normals, plusPlus, rowsOf, wholeK } from "../kit";
import { nearest, range } from "../centroid/common";
import { nmi } from "./common";

type Matrix = number[][];
export interface Grouping {
  /** Columns of V that belong to this clustering. */
  axes: number[];
  labels: number[];
  /** Full-dimensional centers. */
  centers: Matrix;
  scatter: Matrix;
}
export interface Start {
  /** Orthogonal matrix; V[i][a] is coordinate i of axis a. */
  rotation: Matrix;
  axes: number[][];
  centers: Matrix[];
}
export interface Moment {
  phase: "assign" | "rotate";
  round: number;
  rotation: Matrix;
  groupings: Grouping[];
  /** Which clustering was assigned; for "rotate" the pair that shared its axes. */
  at: number;
  other?: number;
  eigenvalues?: number[];
  cost: number;
}
export const project = (rows: Matrix, v: Matrix, axes: number[]) =>
  rows.map((row) =>
    axes.map((a) => row.reduce((s, x, i) => s + x * v[i][a], 0)),
  );
function scatterOf(rows: Matrix, labels: number[], centers: Matrix): Matrix {
  const d = rows[0].length,
    s = range(d).map(() => Array(d).fill(0) as number[]);
  rows.forEach((row, i) => {
    const e = row.map((x, j) => x - centers[labels[i]][j]);
    for (let a = 0; a < d; a++)
      for (let b = 0; b <= a; b++) s[a][b] += e[a] * e[b];
  });
  for (let a = 0; a < d; a++) for (let b = 0; b < a; b++) s[b][a] = s[a][b];
  return s;
}
/** Σ over clusterings of the squared error inside their own axes. */
export const costOf = (v: Matrix, groupings: Grouping[]) =>
  groupings.reduce(
    (sum, g) =>
      sum +
      g.axes.reduce(
        (s, a) =>
          s +
          v.reduce(
            (t, row, i) =>
              t + row[a] * v.reduce((u, r, j) => u + g.scatter[i][j] * r[a], 0),
            0,
          ),
        0,
      ),
    0,
  );
/** Alternates assignment and rotation from a given start until no label changes. */
export function nrKMeans(
  rows: Matrix,
  start: Start,
  iterations: number,
  watch?: (m: Moment) => void,
) {
  const d = rows[0].length;
  let v = start.rotation.map((row) => [...row]),
    groupings: Grouping[] = start.axes.map((axes, i) => ({
      axes,
      centers: start.centers[i],
      labels: rows.map(() => 0),
      scatter: range(d).map(() => Array(d).fill(0) as number[]),
    }));
  const costs: number[] = [];
  let old = "",
    rounds = 0,
    settled = false;
  for (let round = 1; round <= iterations; round++) {
    rounds = round;
    for (const [at, g] of groupings.entries()) {
      const own = project(rows, v, g.axes),
        centers = project(g.centers, v, g.axes),
        chosen = own.map((row) => nearest(row, centers)),
        kept = range(centers.length).filter((c) => chosen.includes(c));
      const labels = chosen.map((c) => kept.indexOf(c)),
        members = kept.map((c) =>
          chosen.flatMap((x, i) => (x === c ? [i] : [])),
        );
      const next = members.map((ids) => meanOf(rows, ids));
      groupings = groupings.with(at, {
        axes: g.axes,
        labels,
        centers: next,
        scatter: scatterOf(rows, labels, next),
      });
      watch?.({
        phase: "assign",
        round,
        rotation: v,
        groupings,
        at,
        cost: costOf(v, groupings),
      });
    }
    costs.push(costOf(v, groupings));
    const now = JSON.stringify(groupings.map((g) => g.labels));
    if (now === old) {
      settled = true;
      break;
    }
    old = now;
    for (let a = 0; a < groupings.length; a++)
      for (let b = a + 1; b < groupings.length; b++) {
        const one = groupings[a],
          two = groupings[b],
          joint = [...one.axes, ...two.axes];
        if (!joint.length) continue;
        const apart = one.scatter.map((row, i) =>
            row.map((x, j) => x - two.scatter[i][j]),
          ),
          half = joint.map((q) =>
            v.map((_, i) => v.reduce((s, r, j) => s + apart[i][j] * r[q], 0)),
          ),
          small = joint.map((p, i) =>
            joint.map((q, j) => {
              const dot = (axis: number, w: number[]) =>
                v.reduce((s, r, t) => s + r[axis] * w[t], 0);
              return (dot(p, half[j]) + dot(q, half[i])) / 2;
            }),
          );
        const { values, vectors } = symmetricEigen(small),
          before = v;
        v = v.map((row, i) => {
          const next = [...row];
          joint.forEach(
            (q, e) =>
              (next[q] = joint.reduce(
                (s, p, t) => s + before[i][p] * vectors[t][e],
                0,
              )),
          );
          return next;
        });
        // Directions without any difference go to the space without structure.
        const least = two.centers.length === 1 ? -1e-7 : 0,
          negative = values.filter((x) => x < least).length;
        groupings = groupings
          .with(a, { ...one, axes: joint.slice(0, negative) })
          .with(b, { ...two, axes: joint.slice(negative).reverse() });
        watch?.({
          phase: "rotate",
          round,
          rotation: v,
          groupings,
          at: a,
          other: b,
          eigenvalues: values,
          cost: costOf(v, groupings),
        });
      }
  }
  return {
    rotation: v,
    groupings,
    costs,
    cost: costOf(v, groupings),
    rounds,
    settled,
  };
}
/** Random orthogonal matrix: Gram–Schmidt on Gaussian columns. */
export function randomRotation(d: number, rng: () => number): Matrix {
  const normal = normals(rng),
    axes: number[][] = [];
  while (axes.length < d) {
    let w = range(d).map(() => normal());
    for (let twice = 0; twice < 2; twice++)
      for (const u of axes) {
        const s = w.reduce((t, x, i) => t + x * u[i], 0);
        w = w.map((x, i) => x - s * u[i]);
      }
    const length = Math.hypot(...w);
    if (length > 1e-8) axes.push(w.map((x) => x / length));
  }
  return range(d).map((i) => axes.map((u) => u[i]));
}
export function startOf(rows: Matrix, ks: number[], seed: number): Start {
  const rng = random(seed),
    d = rows[0].length,
    axes: number[][] = ks.map(() => []);
  // As even as possible; the first clusterings get what is left over.
  range(d).forEach((a) => axes[a % ks.length].push(a));
  return {
    rotation: randomRotation(d, rng),
    axes,
    centers: ks.map((k) =>
      plusPlus(rows, k, Math.floor(rng() * 2 ** 31)).map((i) => rows[i]),
    ),
  };
}
export const nrkmeans: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    say = narrator(r),
    first = wholeK(o, n);
  if (d < 2)
    throw new Error("서로 다른 두 공간을 나누려면 특성이 2개 이상 필요합니다.");
  if (!Number.isSafeInteger(o.maxClusters) || o.maxClusters < 1)
    throw new Error("둘째 분할의 군집 수는 1 이상의 정수여야 합니다.");
  if (!Number.isSafeInteger(o.runs) || o.runs < 1)
    throw new Error("다시 시작하는 횟수는 1 이상의 정수여야 합니다.");
  const spare = o.selection === "noise" && d >= 3,
    ks = [first, Math.min(o.maxClusters, n), ...(spare ? [1] : [])],
    names = ["첫째 분할", "둘째 분할", "남는 공간"];
  say(
    "initialize",
    "start",
    `특성 ${d}개를 둘로 나누어 군집 ${ks[0]}개와 ${ks[1]}개인 서로 다른 두 분할을 찾습니다.`,
    {},
    { facts: { "특성 수": d } },
  );
  const seeds = range(o.runs).map((run) => o.seed + 7919 * run),
    solved = seeds.map((seed) =>
      nrKMeans(rows, startOf(rows, ks, seed), o.iterations),
    );
  // A start that lost a whole clustering is used only when every start did.
  const whole = (s: (typeof solved)[number]) =>
    s.groupings.slice(0, 2).every((g) => g.axes.length > 0);
  const best = solved.reduce(
    (b, s, i) =>
      +whole(s) > +whole(solved[b]) ||
      (whole(s) === whole(solved[b]) && s.cost < solved[b].cost - 1e-12)
        ? i
        : b,
    0,
  );
  if (o.runs > 1)
    say(
      "rank",
      "restarts",
      `시작 방향을 바꾸어 ${o.runs}번 풀고, 오차가 가장 작은 ${best + 1}번째를 다시 봅니다.`,
      {},
      {
        bars: {
          title: "시작마다 끝난 뒤의 오차",
          values: solved.map((s) => s.cost),
          labels: solved.map((_, i) => (i === best ? 0 : -1)),
        },
      },
    );
  const scene = (groupings: Grouping[], rotation: Matrix, at: number) => {
    const g = groupings[at],
      own = g.axes.length ? g.axes : [0];
    return {
      patch: {
        labels: g.labels,
        focus: [],
      },
      extra: {
        embedding: project(rows, rotation, own.slice(0, 2)),
        embeddingCenters: project(g.centers, rotation, own.slice(0, 2)).map(
          (c) => [c[0], c[1] ?? 0],
        ),
        embeddingTitle: `${names[at]}의 공간`,
      },
    };
  };
  const axisTable = (rotation: Matrix, groupings: Grouping[]) => ({
    title: "특성이 각 공간에 실린 비율",
    columns: ["특성", ...groupings.map((_, i) => names[i])],
    rows: range(d).map((j) => [
      input?.kind === "numeric" && input.featureNames?.[j]
        ? input.featureNames[j]
        : `특성 ${j + 1}`,
      ...groupings.map((g) =>
        Number(g.axes.reduce((s, a) => s + rotation[j][a] ** 2, 0).toFixed(3)),
      ),
    ]),
  });
  const facts = (m: Pick<Moment, "groupings" | "cost">, at: number) => ({
    "지금 보는 분할": names[at],
    "공간의 차원": m.groupings.map((g) => g.axes.length).join(" / "),
    "오차 합": m.cost,
  });
  const result = nrKMeans(
    rows,
    startOf(rows, ks, seeds[best]),
    o.iterations,
    (m) => {
      if (m.phase === "assign") {
        const g = m.groupings[m.at];
        if (g.centers.length < 2 && ks[m.at] < 2) return;
        const { patch, extra } = scene(m.groupings, m.rotation, m.at);
        say(
          "assign",
          `assign-${m.at}`,
          `${names[m.at]}: 자기 공간에서 가장 가까운 중심에 점을 넣고 중심을 옮깁니다. ${m.round}회차`,
          {
            ...patch,
            metric: [...r.state.metric, m.cost],
            metricName: "오차 합",
          },
          { ...extra, bars: undefined, facts: facts(m, m.at) },
        );
        return;
      }
      const values = m.eigenvalues!,
        taken = m.groupings[m.at].axes.length;
      const { patch, extra } = scene(m.groupings, m.rotation, m.at);
      say(
        "eigen",
        "rotate",
        `좌표축을 돌려 ${names[m.at]}에 유리한 축 ${taken}개와 ${names[m.other!]}에 유리한 축 ${values.length - taken}개로 나눕니다.`,
        {
          ...patch,
          metric: [...r.state.metric, m.cost],
          metricName: "오차 합",
        },
        {
          ...extra,
          bars: {
            title: `축마다 두 오차의 차이, 음수는 ${names[m.at]}의 몫`,
            values,
            labels: values.map((_, i) => (i < taken ? 0 : 1)),
          },
          table: axisTable(m.rotation, m.groupings),
          facts: facts(m, m.at),
        },
      );
    },
  );
  const two = result.groupings[1],
    one = result.groupings[0],
    alike = nmi(one.labels, two.labels),
    end = { groupings: result.groupings, cost: result.cost };
  const second = scene(result.groupings, result.rotation, 1);
  say(
    "extract",
    "second",
    two.axes.length
      ? `둘째 분할입니다. 같은 점을 군집 ${two.centers.length}개로 달리 묶습니다.`
      : "둘째 분할은 축을 하나도 얻지 못해 사라졌습니다.",
    second.patch,
    { ...second.extra, bars: undefined, facts: facts(end, 1) },
  );
  const main = scene(result.groupings, result.rotation, 0);
  const groupsA = one.centers.map((_, a) =>
    one.labels.flatMap((l, i) => (l === a ? [i] : [])),
  );
  say(
    "finish",
    "done",
    `${result.settled ? "" : "반복 한도에 이르렀습니다. "}첫째 분할로 돌아와 마칩니다. 두 분할이 닮은 정도 ${alike.toFixed(2)}`,
    main.patch,
    {
      ...main.extra,
      facts: { ...facts(end, 0), "두 분할의 NMI": alike },
      table: {
        title: "두 분할에 함께 속한 점의 수",
        columns: ["", ...two.centers.map((_, b) => `둘째 ${b + 1}`)],
        rows: groupsA.map((ids, a) => [
          `첫째 ${a + 1}`,
          ...two.centers.map(
            (_, b) => ids.filter((i) => two.labels[i] === b).length,
          ),
        ]),
      },
    },
    { cost: result.cost, rounds: result.rounds, similarity: alike },
  );
};
