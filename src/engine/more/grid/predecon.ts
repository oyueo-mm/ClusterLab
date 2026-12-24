/**
 * PreDeCon: Böhm, Kailing, Kriegel & Kröger (2004), Density Connected Clustering with
 * Local Subspace Preferences. Each point prefers the attributes in which its
 * ε-neighbourhood varies by at most δ; differences there are weighted by κ, and a
 * DBSCAN-like expansion uses the larger of the two weighted distances.
 * κ is fixed at 100, the value used throughout the paper. ε and δ are in the original units.
 * All pairs are compared directly instead of using a spatial index.
 */
import type { MoreEngine } from "../spec";
import { milestone, narrator, rowsOf } from "../kit";
import { axes } from "./common";

export const KAPPA = 100;
/** Attributes in which the neighbourhood of p varies by at most δ around p. */
export function preferences(
  rows: number[][],
  p: number,
  epsilon: number,
  delta: number,
) {
  const near = rows.flatMap((q, i) => {
    let s = 0;
    for (let j = 0; j < q.length; j++) s += (q[j] - rows[p][j]) ** 2;
    return s <= epsilon * epsilon ? [i] : [];
  });
  const variance = rows[p].map(
    (v, j) => near.reduce((s, i) => s + (rows[i][j] - v) ** 2, 0) / near.length,
  );
  return {
    near,
    variance,
    dims: variance.flatMap((v, j) => (v <= delta ? [j] : [])),
  };
}
export function weightedSquare(a: number[], b: number[], dims: number[]) {
  let s = 0;
  for (let j = 0; j < a.length; j++)
    s += (dims.includes(j) ? KAPPA : 1) * (a[j] - b[j]) ** 2;
  return s;
}
export const predecon: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    limit = o.epsilon ** 2,
    say = narrator(r);
  const every = Math.max(1, Math.ceil(n / 24));
  let labels = rows.map(() => -2),
    roles = rows.map(() => "unvisited");
  say(
    "initialize",
    "start",
    `점마다 둘레 ${o.epsilon} 안의 이웃이 어느 축에서 모여 있는지 봅니다.`,
    { labels, roles },
    { facts: { 점: n, 축: d, "분산 문턱": o.delta } },
  );
  const prefer = rows.map((_, p) => {
    const v = preferences(rows, p, o.epsilon, o.delta);
    if (p % every === 0)
      say(
        "dimension",
        "preference",
        `이 점의 이웃 ${v.near.length}개는 ${v.dims.length ? `${axes(v.dims)}에서 모여 있습니다.` : "어느 축에서도 모이지 않습니다."}`,
        { focus: [p] },
        {
          bars: {
            title: "축별 이웃 분산과 문턱값",
            values: v.variance,
            threshold: o.delta,
          },
        },
      );
    return v.dims;
  });
  const allowed = prefer.map((v) => v.length <= o.lambda);
  const reach = rows.map((a, p) =>
    rows.flatMap((b, q) =>
      weightedSquare(a, b, prefer[p]) <= limit &&
      weightedSquare(a, b, prefer[q]) <= limit
        ? [q]
        : [],
    ),
  );
  const core = reach.map((v, p) => allowed[p] && v.length >= o.minPts);
  roles = core.map((v) => (v ? "core" : "unvisited"));
  const cores = core.filter(Boolean).length;
  say(
    "core",
    "core",
    `모인 축의 차이를 ${KAPPA}배로 센 뒤에도 이웃이 ${o.minPts}개 이상인 핵심점은 ${cores}개입니다.`,
    { roles, core: core.flatMap((v, i) => (v ? [i] : [])), focus: [] },
    {
      facts: {
        핵심점: cores,
        "모인 축이 너무 많은 점": allowed.filter((v) => !v).length,
      },
      bars: {
        title: "점마다 모인 축의 수",
        values: prefer.map((v) => v.length),
        threshold: o.lambda,
      },
    },
  );
  const step = Math.max(1, Math.ceil(n / 70));
  let clusters = 0;
  for (let start = 0; start < n; start++) {
    if (labels[start] >= 0 || !core[start]) continue;
    const id = clusters++,
      queue = [start];
    labels = [...labels];
    labels[start] = id;
    say(
      "expand",
      "expand",
      `아직 군집이 없는 핵심점에서 ${id + 1}번째 군집을 시작합니다. 모인 축은 ${axes(prefer[start])}입니다.`,
      { labels, focus: [start] },
    );
    let grown = 0;
    for (let head = 0; head < queue.length; head++) {
      const p = queue[head];
      if (!core[p]) continue;
      const added = reach[p].filter((q) => labels[q] < 0 && allowed[q]);
      if (!added.length) continue;
      labels = [...labels];
      for (const q of added) {
        labels[q] = id;
        queue.push(q);
      }
      grown++;
      if (milestone(grown, 4) || grown % step === 0)
        say(
          "expand",
          "expand",
          `가중 거리로 닿는 이웃 ${added.length}개를 같은 군집에 넣습니다.`,
          { labels, focus: [p] },
        );
    }
    say(
      "connect",
      "expand",
      `${id + 1}번째 군집은 더 넓어지지 않습니다. 점은 ${queue.length}개입니다.`,
      { labels, focus: [] },
    );
  }
  labels = labels.map((l) => Math.max(l, -1));
  roles = labels.map((l, i) =>
    core[i] ? "core" : l >= 0 ? "border" : "noise",
  );
  say(
    "finish",
    "done",
    `군집 ${clusters}개를 찾았습니다. 노이즈는 ${labels.filter((l) => l < 0).length}개입니다.`,
    { labels, roles, focus: [] },
    {
      table: {
        title: "군집별로 모인 축 (구성원 절반 이상)",
        columns: ["군집", "점", "모인 축"],
        rows: Array.from({ length: clusters }, (_, c) => {
          const ids = labels.flatMap((l, i) => (l === c ? [i] : []));
          return [
            c + 1,
            ids.length,
            axes(
              rows[0].flatMap((_, j) =>
                ids.filter((i) => prefer[i].includes(j)).length * 2 >=
                ids.length
                  ? [j]
                  : [],
              ),
            ),
          ];
        }),
      },
    },
    { clusters },
  );
};
