/**
 * CACTUS: V. Ganti, J. Gehrke & R. Ramakrishnan (1999), CACTUS – Clustering Categorical
 * Data Using Summaries. KDD, 73–83.
 * Summaries: value pairs seen together more than α times the count expected under
 * independence are strongly connected. Clustering: on every attribute, value sets
 * strongly connected to a common set of another attribute (cluster-projections), then
 * intersected over the other attributes, then joined attribute by attribute into
 * candidate regions C1 × … × Cm. Validation: a candidate needs α times the records
 * expected in its region.
 * Choices made here: the distinguishing number κ is 2 (a projection is recovered from any
 * two of its values); a value that belongs to no pair stands as a projection by itself;
 * clusters span all attributes (no subspace clusters); summaries stay in memory.
 * With one weak pair inside a cluster the κ assumption fails and the cluster can be missed.
 * Records outside every region stay noise, as the definition of a cluster says.
 */
import type { MoreEngine } from "../spec";
import { compactLabels, narrator, NOISE } from "../kit";
import { steadyLabels } from "../hierarchy/common";
import { membersOf, namesOf, recordsOf } from "./common";

export interface Summaries {
  n: number;
  domains: string[][];
  /** Records as value positions. */
  codes: number[][];
  /** counts[i][j][a][b]: records with value a on attribute i and b on j. */
  counts: number[][][][];
  /** Pairs above α times the expected count. */
  strong: boolean[][][][];
}
export const expected = (n: number, a: number, b: number) => n / (a * b);
export function summarise(rows: string[][], alpha: number): Summaries {
  const n = rows.length,
    m = rows[0].length,
    domains = rows[0].map((_, j) => [...new Set(rows.map((r) => r[j]))].sort()),
    at = domains.map((d) => new Map(d.map((v, i) => [v, i]))),
    codes = rows.map((r) => r.map((v, j) => at[j].get(v)!));
  const counts = domains.map((di) =>
    domains.map((dj) => di.map(() => Array(dj.length).fill(0) as number[])),
  );
  for (const c of codes)
    for (let i = 0; i < m; i++)
      for (let j = 0; j < m; j++) if (i !== j) counts[i][j][c[i]][c[j]]++;
  const strong = counts.map((row, i) =>
    row.map((table, j) =>
      table.map((line) =>
        line.map(
          (v) =>
            i !== j &&
            v > alpha * expected(n, domains[i].length, domains[j].length),
        ),
      ),
    ),
  );
  return { n, domains, codes, counts, strong };
}
const key = (set: number[]) => set.join(",");
const unique = (sets: number[][]) => [
  ...new Map(sets.map((s) => [key(s), s])).values(),
];
/** Single values only matter when no larger set already covers them. */
const tidy = (sets: number[][]) => {
  const all = unique(sets.filter((s) => s.length));
  return all.filter(
    (s) => s.length > 1 || !all.some((t) => t.length > 1 && t.includes(s[0])),
  );
};
/** Projections on attribute i of the clusters over the pair (i, j). */
export function projections(strong: boolean[][]): number[][] {
  const partners = strong.map((line) => line.flatMap((v, b) => (v ? [b] : [])));
  /** All values connected with everything the given values are connected with. */
  const extend = (seed: number[]) => {
    const common = partners[seed[0]].filter((b) =>
      seed.every((a) => strong[a][b]),
    );
    return common.length
      ? strong.flatMap((line, a) => (common.every((b) => line[b]) ? [a] : []))
      : [];
  };
  const found: number[][] = [];
  for (let a = 0; a < strong.length; a++) {
    if (partners[a].length) found.push(extend([a]).length > 1 ? [] : [a]);
    for (let b = a + 1; b < strong.length; b++) found.push(extend([a, b]));
  }
  return tidy(found);
}
/** Sets that lie in a projection of both lists. */
export const meet = (a: number[][], b: number[][]) =>
  tidy(a.flatMap((s) => b.map((t) => s.filter((v) => t.includes(v)))));
export type Region = number[][];
/** Adds one attribute to every candidate whose sets all connect strongly with it. */
export function widen(
  regions: Region[],
  sets: number[][],
  strong: boolean[][][][],
  j: number,
): Region[] {
  return regions.flatMap((region) =>
    sets
      .filter((set) =>
        region.every((own, i) =>
          own.every((a) => set.every((b) => strong[i][j][a][b])),
        ),
      )
      .map((set) => [...region, set]),
  );
}
export const inside = (region: Region, code: number[]) =>
  region.every((set, j) => set.includes(code[j]));
export function regionExpected(s: Summaries, region: Region) {
  return region.reduce(
    (v, set, j) => (v * set.length) / s.domains[j].length,
    s.n,
  );
}
const LIMIT = 4000;

export const cactus: MoreEngine = (points, o, r, input) => {
  const rows = recordsOf(points, input),
    n = rows.length,
    m = rows[0].length,
    names = namesOf(m, input),
    alpha = o.alpha,
    say = narrator(r);
  if (!(alpha >= 1) || !Number.isFinite(alpha))
    throw new Error("강한 연결의 배수는 1 이상이어야 합니다.");
  if (m < 2) throw new Error("속성이 둘 이상이어야 합니다.");
  const s = summarise(rows, alpha),
    words = (set: number[], j: number) =>
      set.map((a) => s.domains[j][a]).join("·");
  say(
    "initialize",
    "start",
    `기록 ${n}개를 한 번 읽어, 두 값이 함께 나온 횟수만 요약합니다.`,
    { labels: rows.map(() => -2) },
    { facts: { 기록: n, 속성: m, "배수 α": alpha } },
  );
  const pairs: [number, number][] = [];
  for (let i = 0; i < m; i++)
    for (let j = i + 1; j < m; j++) pairs.push([i, j]);
  let links = 0;
  pairs.forEach(([i, j], at) => {
    links += s.strong[i][j].flat().filter(Boolean).length;
    if (at >= 15 && at < pairs.length - 1) return;
    const e = expected(n, s.domains[i].length, s.domains[j].length);
    say(
      "graph",
      "summary",
      `속성 두 개(${names[i]}, ${names[j]})에서 기대 횟수 ${e.toFixed(1)}의 ${alpha}배보다 자주 만난 값을 강하게 잇습니다.`,
      {},
      {
        matrix: {
          title: `${names[i]}(행) × ${names[j]}(열) 함께 나온 횟수`,
          values: s.counts[i][j],
        },
        facts: {
          "기대 횟수": e,
          "강한 연결 기준": alpha * e,
          "강한 연결": links,
        },
      },
    );
  });
  /** A coarse view: every record sits in the first set or region that holds it. */
  const paint = (holds: ((code: number[]) => boolean)[]) => {
    const owner = s.codes.map((code) => holds.findIndex((f) => f(code))),
      labels = steadyLabels(
        membersOf(owner),
        r.state.labels.map((l) => (l < 0 ? -1 : l)),
      );
    return labels.map((l) => (l < 0 ? NOISE : l));
  };
  const sets: number[][][] = [];
  for (let i = 0; i < m; i++) {
    let own: number[][] | undefined;
    for (let j = 0; j < m; j++) {
      if (i === j) continue;
      const seen = projections(s.strong[i][j]);
      own = own ? meet(own, seen) : seen;
      if (own.length > LIMIT)
        throw new Error("값 묶음의 후보가 너무 많습니다. 배수를 키워 보세요.");
    }
    sets.push(own!);
    say(
      "neighbors",
      "projection",
      own!.length
        ? `${names[i]}의 값은 다른 속성에서 같은 짝과 이어지는 묶음 ${own!.length}개로 나뉩니다.`
        : `${names[i]}에는 함께 묶이는 값이 없습니다.`,
      { labels: paint(own!.map((set) => (code) => set.includes(code[i]))) },
      {
        matrix: undefined,
        table: {
          title: `${names[i]}의 값 묶음`,
          columns: ["묶음", "값"],
          rows: own!.map((set, c) => [c + 1, words(set, i)]),
        },
      },
    );
  }
  let regions: Region[] = sets[0].map((set) => [set]);
  const listing = (list: Region[]) => ({
    title: "후보 영역",
    columns: names.slice(0, list[0]?.length ?? 1),
    rows: list.map((region) => region.map((set, j) => words(set, j))),
  });
  for (let j = 1; j < m; j++) {
    regions = widen(regions, sets[j], s.strong, j);
    if (regions.length > LIMIT)
      throw new Error("후보 영역이 너무 많습니다. 배수를 키워 보세요.");
    say(
      "expand",
      "synthesis",
      `서로 강하게 이어진 묶음만 골라 ${names[j]}까지 붙입니다. 후보 ${regions.length}개`,
      { labels: paint(regions.map((g) => (code) => inside(g, code))) },
      { table: listing(regions) },
    );
  }
  // A cluster is maximal: drop regions that lie inside another one.
  regions = regions.filter(
    (a, x) =>
      !regions.some(
        (b, y) =>
          x !== y &&
          a.every((set, j) => set.every((v) => b[j].includes(v))) &&
          (x > y || !b.every((set, j) => set.every((v) => a[j].includes(v)))),
      ),
  );
  const kept: { region: Region; support: number }[] = [];
  regions.forEach((region, c) => {
    const ids = s.codes.flatMap((code, i) => (inside(region, code) ? [i] : [])),
      least = alpha * regionExpected(s, region),
      passed = ids.length > least;
    if (passed) kept.push({ region, support: ids.length });
    if (c < 60)
      say(
        "test",
        "validation",
        `후보 ${c + 1} 안의 기록은 ${ids.length}개, 기준은 ${least.toFixed(1)}개입니다. ${passed ? "군집으로 남깁니다." : "버립니다."}`,
        { focus: ids },
        {
          facts: {
            "실제 기록": ids.length,
            "기준 기록": least,
            군집: kept.length,
          },
        },
      );
  });
  // Regions may share records; the larger one is shown.
  kept.sort((a, b) => b.support - a.support);
  const raw = paint(kept.map((k) => (code) => inside(k.region, code))),
    labels = compactLabels(raw),
    noise = labels.filter((l) => l < 0).length;
  say(
    "finish",
    "done",
    kept.length
      ? `군집 ${kept.length}개를 찾았습니다. 어느 영역에도 들지 않은 기록은 ${noise}개입니다.`
      : "강하게 이어진 영역이 없어 군집이 없습니다.",
    { labels, focus: [] },
    { table: { ...listing(kept.map((k) => k.region)), title: "군집의 영역" } },
    { clusters: kept.length, outside: noise },
  );
};
