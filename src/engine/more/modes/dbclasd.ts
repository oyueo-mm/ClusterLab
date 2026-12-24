/**
 * DBCLASD: Xu, Ester, Kriegel & Sander (1998), A distribution-based clustering algorithm for
 * mining in large spatial databases.
 * Inside a cluster points are taken as uniformly spread, so the distance to the nearest member
 * follows F(x) = 1 − (1 − πx²/A)^N. A cluster starts from a point and its 29 nearest neighbours.
 * A candidate joins when the nearest-neighbour distances of the enlarged cluster still pass a
 * chi-square test against F. Refused candidates are kept and tried again after the cluster grew,
 * and a candidate may leave an earlier cluster. The area A is the number of occupied grid cells
 * times the cell area; the cell side is the largest nearest-neighbour distance in the cluster.
 * The paper itself was not available; this follows the published descriptions from memory,
 * checked for structure against the Python version by S. Palacio (read, not copied), whose test
 * uses cell counts instead of F.
 * Own decisions: ten equally likely classes at most, at least five expected members each; the
 * members, not the whole data, supply the nearest neighbour; candidates are taken from 1.5 times
 * the paper's radius and asked for again after every pass; a start whose first set already
 * fails the test is given up, and points left over are noise. Two dimensions only.
 */
import type { MoreEngine } from "../spec";
import { compactLabels, dist, NOISE, UNSEEN } from "../kit";
import { chiSquareTail } from "../grid/common";
import { nearest } from "../density/common";
import { fixed, pacer, teller, whole } from "./common";

/** Occupied cells of a grid with the given side, anchored at the lower left member. */
function occupied(rows: number[][], side: number) {
  const x = Math.min(...rows.map((v) => v[0])),
    y = Math.min(...rows.map((v) => v[1])),
    cells = new Map<string, { x: number; y: number; w: number; h: number }>();
  for (const v of rows) {
    const i = Math.floor((v[0] - x) / side),
      j = Math.floor((v[1] - y) / side);
    cells.set(`${i},${j}`, {
      x: x + i * side,
      y: y + j * side,
      w: side,
      h: side,
    });
  }
  return [...cells.values()];
}
/** Chi-square test of the nearest-neighbour distances against a uniform spread on area A. */
export function fitsUniform(gaps: number[], area: number) {
  const n = gaps.length,
    classes = Math.max(2, Math.min(10, Math.floor(n / 5))),
    seen = new Array<number>(classes).fill(0);
  for (const g of gaps) {
    const inside = Math.min(1, (Math.PI * g * g) / area),
      u = 1 - (1 - inside) ** n;
    seen[Math.min(classes - 1, Math.floor(u * classes))]++;
  }
  const expected = n / classes,
    chi = seen.reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
  return { chi, p: chiSquareTail(chi, classes - 1), seen, expected };
}
export const areaOf = (rows: number[][], side: number) =>
  side > 0 ? occupied(rows, side).length * side * side : 0;

export const dbclasd: MoreEngine = (points, o, r) => {
  const rows = points.map((p) => [p.x, p.y]),
    n = rows.length,
    first = Math.min(n, whole(o.sampleSize, 3, "시작 점 수")),
    alpha = o.significance,
    say = teller(r);
  if (!(alpha > 0 && alpha < 1))
    throw new Error("유의수준은 0보다 크고 1보다 작아야 합니다.");
  const labels = rows.map(() => UNSEEN),
    clusters: number[][] = [];
  say(
    "initialize",
    "seed",
    `한 점과 가까운 점을 합쳐 ${first}개로 군집을 시작합니다.`,
    { labels: [...labels] },
  );
  const near = nearest(rows, n - 1).map((v) => v.ids);
  /** Distance of every listed point to its nearest companion in the list. */
  const gapsOf = (ids: number[]) =>
    ids.map((i) =>
      ids.reduce(
        (d, j) => (j === i ? d : Math.min(d, dist(rows[i], rows[j]))),
        Infinity,
      ),
    );
  const judge = (ids: number[], gaps: number[]) => {
    const side = gaps.reduce((a, b) => Math.max(a, b), 0);
    if (!(side > 0)) return undefined;
    const own = ids.map((i) => rows[i]),
      area = areaOf(own, side);
    return { side, area, ...fitsUniform(gaps, area) };
  };
  type Verdict = NonNullable<ReturnType<typeof judge>>;
  const panel = (v: Verdict, ids: number[]) => ({
    bars: {
      title: "가장 가까운 점까지의 거리, 기대 빈도로 나눈 구간별 개수",
      values: v.seen,
      threshold: v.expected,
    },
    facts: {
      "카이제곱 p값": v.p,
      구성원: ids.length,
      "추정 넓이": v.area,
    },
    cells: occupied(
      ids.map((i) => rows[i]),
      v.side,
    ),
  });

  const joined = pacer(n, 130),
    told = pacer(n, 30, 4);
  let added = 0,
    refusedCount = 0,
    failed = 0;
  for (let start = 0; start < n; start++) {
    if (labels[start] >= 0) continue;
    const free = near[start].filter((j) => labels[j] < 0).slice(0, first - 1);
    if (free.length + 1 < Math.min(first, 3)) continue;
    let members = [start, ...free],
      gaps = gapsOf(members),
      verdict = judge(members, gaps);
    if (members.length < first || !verdict || verdict.p < alpha) {
      if (told(failed++))
        say(
          "test",
          "reject",
          members.length < first
            ? `점 ${start + 1} 둘레에 남은 점이 ${members.length}개뿐이라 군집을 시작하지 않습니다.`
            : `점 ${start + 1}과 이웃의 간격은 고르게 퍼진 점들의 간격과 달라 시작하지 않습니다.`,
          { focus: members },
          verdict ? panel(verdict, members) : {},
        );
      continue;
    }
    const id = clusters.length;
    for (const i of members) labels[i] = id;
    say(
      "initialize",
      "start",
      `점 ${start + 1}과 가까운 ${members.length - 1}개로 군집 ${id + 1}을 시작합니다.`,
      { labels: [...labels], focus: members },
      panel(verdict, members),
    );
    const processed = new Set(members);
    let candidates: number[] = [];
    // Beyond this radius fewer than one member is expected to lack a neighbour; the
    // factor 1.5 makes up for the area, which the grid underestimates in small clusters.
    const retrieve = (i: number) => {
      const N = members.length,
        m = 1.5 * Math.sqrt((verdict!.area / Math.PI) * (1 - N ** (-1 / N)));
      for (const j of near[i]) {
        if (dist(rows[i], rows[j]) > m) break;
        if (processed.has(j)) continue;
        processed.add(j);
        candidates.push(j);
      }
    };
    for (let change = true; change;) {
      change = false;
      // The estimates improve as the cluster grows, so every member asks again.
      members.forEach(retrieve);
      const refused: number[] = [];
      while (candidates.length) {
        const c = candidates.shift()!;
        let own = Infinity;
        const next = gaps.map((g, q) => {
          const d = dist(rows[c], rows[members[q]]);
          own = Math.min(own, d);
          return Math.min(g, d);
        });
        next.push(own);
        const grown = [...members, c],
          trial = judge(grown, next);
        if (trial && trial.p >= alpha) {
          const from = labels[c];
          members = grown;
          gaps = next;
          verdict = trial;
          labels[c] = id;
          change = true;
          retrieve(c);
          if (joined(added++) || from >= 0)
            say(
              "expand",
              "accept",
              from >= 0
                ? `점 ${c + 1}이 군집 ${from + 1}에서 옮겨 와도 간격의 분포가 맞습니다.`
                : `점 ${c + 1}을 넣어도 간격의 분포가 맞아 군집 ${id + 1}에 넣습니다.`,
              { labels: [...labels], focus: [c] },
              panel(verdict, members),
            );
        } else {
          refused.push(c);
          if (told(refusedCount++))
            say(
              "defer",
              "refuse",
              `점 ${c + 1}을 넣으면 간격의 분포가 어긋나 미뤄 둡니다. p=${fixed(trial?.p ?? 0)}`,
              { focus: [c] },
              trial ? panel(trial, grown) : {},
            );
        }
      }
      candidates = refused;
    }
    clusters.push(members);
    say(
      "stability",
      "closed",
      `더 넣을 점이 없어 군집 ${id + 1}을 ${members.length}개로 마칩니다.`,
      { labels: [...labels], focus: members },
      panel(verdict, members),
    );
  }
  const left = labels.filter((l) => l < 0).length;
  const final = compactLabels(labels.map((l) => (l < 0 ? NOISE : l)));
  const found = new Set(final.filter((l) => l >= 0)).size;
  say(
    "finish",
    "done",
    `점이 고르게 퍼진 군집 ${found}개를 찾았습니다.`,
    { labels: final, focus: [] },
    { cells: [] },
    { clusters: found, noise: left },
  );
};
