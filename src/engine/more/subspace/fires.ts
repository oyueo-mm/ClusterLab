/**
 * FIRES: Kriegel, Kröger, Renz & Wurst (2005), A Generic Framework for Efficient Subspace
 * Clustering of High-Dimensional Data, ICDM. Three stages: clusters on every single axis
 * (base clusters); a k-nearest-neighbour graph of the base clusters, where similarity is the
 * number of shared points, whose dense parts are cluster approximations; pruning and
 * refinement of each approximation.
 *
 * The generic parts are filled as in the OpenSubspace implementation: DBSCAN for the base
 * clusters and for the refinement, base clusters below 25 % of the average size dropped, a
 * base cluster split when both halves keep 0.66 of the average size, one more common
 * neighbour counted for a mutual pair, and score sqrt(size)·axes² for pruning. Differences:
 * a base cluster without shared points is never a neighbour, minClu is fixed to 1, and the
 * refinement radius is a parameter of its own instead of a formula of the first radius.
 */
import type { MoreEngine } from "../spec";
import { disjoint, narrator, projector, rowsOf } from "../kit";
import { axes as named } from "../grid/common";
import { dbscanIn } from "../grid/subclu";
import { range } from "../centroid/common";
import {
  colouring,
  finalLabels,
  regionCell,
  type Cell,
  type Found,
} from "./common";

const SMALLEST = 0.25,
  SPLIT = 0.66;
export interface Base {
  axis: number;
  ids: number[];
}
export const shared = (a: Base, b: Base) => {
  const own = new Set(a.ids);
  return b.ids.reduce((s, i) => s + +own.has(i), 0);
};
/** A base cluster that holds two clusters is cut along its most similar partner. */
export function splitBase(bases: Base[], average: number) {
  const out = [...bases];
  let cuts = 0;
  for (let i = 0; i < out.length; i++) {
    let best = -1,
      top = 0;
    out.forEach((other, j) => {
      const s = j === i ? 0 : shared(out[i], other);
      if (s >= top && s > 0) {
        top = s;
        best = j;
      }
    });
    if (best < 0) continue;
    const { axis, ids } = out[i],
      partner = new Set(out[best].ids);
    if (top < SPLIT * average || ids.length - top < SPLIT * average) continue;
    out.splice(
      i,
      1,
      { axis, ids: ids.filter((v) => partner.has(v)) },
      { axis, ids: ids.filter((v) => !partner.has(v)) },
    );
    cuts++;
    // The parts and everything compared with the old cluster are looked at again.
    i = -1;
  }
  return { bases: out, cuts };
}
/** The k base clusters sharing most points with each one. */
export const similar = (bases: Base[], k: number) =>
  bases.map((a, i) =>
    range(bases.length)
      .map((j) => ({ j, s: j === i ? 0 : shared(a, bases[j]) }))
      .filter((v) => v.s > 0)
      .sort((p, q) => q.s - p.s || p.j - q.j)
      .slice(0, k)
      .map((v) => v.j),
  );
/** Best-merge candidates: enough common neighbours, a mutual pair counting as one more. */
export const candidatesOf = (near: number[][], mu: number) =>
  near.map((own, i) =>
    range(near.length).filter((j) => {
      if (j === i) return false;
      const mutual = own.includes(j) && near[j].includes(i);
      return own.filter((v) => near[j].includes(v)).length + +mutual >= mu;
    }),
  );
const common = (bases: Base[]) =>
  bases.reduce<number[]>((ids, b, i) => {
    if (!i) return b.ids;
    const own = new Set(b.ids);
    return ids.filter((v) => own.has(v));
  }, []);
export const score = (bases: Base[]) =>
  Math.sqrt(common(bases).length) * bases.length ** 2;
/** Leaves out one base cluster after the other while the score does not fall. */
export function prune(group: Base[]) {
  let kept = group;
  while (kept.length > 1) {
    const trials = kept.map((_, q) => kept.filter((_, i) => i !== q)),
      values = trials.map(score),
      top = Math.max(...values);
    if (top < score(kept)) break;
    kept = trials[values.indexOf(top)];
  }
  return kept;
}

export const fires: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    all = range(n),
    project = projector(points, rows),
    say = narrator(r);
  if (!(o.epsilon > 0) || !(o.epsilon2 > 0))
    throw new Error("이웃 반경은 0보다 커야 합니다.");
  const low = range(d).map((j) => Math.min(...rows.map((v) => v[j]))),
    high = range(d).map((j) => Math.max(...rows.map((v) => v[j])));
  const bands = (bases: Base[], label?: number): Cell[] => {
    const bounds = new Map<number, [number, number]>();
    for (const b of bases) {
      const values = b.ids.map((i) => rows[i][b.axis]);
      bounds.set(b.axis, [Math.min(...values), Math.max(...values)]);
    }
    return [regionCell(points, project, low, high, bounds, label) ?? []].flat();
  };
  say("initialize", "start", `축 ${d}개를 하나씩 떼어 놓고 군집을 찾습니다.`, {
    labels: rows.map(() => -2),
  });
  let bases: Base[] = [];
  for (let axis = 0; axis < d; axis++) {
    const { clusters } = dbscanIn(rows, all, [axis], o.epsilon, o.minPts);
    const labels = rows.map(() => -2);
    clusters.forEach((ids, c) => ids.forEach((i) => (labels[i] = c)));
    bases.push(...clusters.map((ids) => ({ axis, ids })));
    say(
      "density",
      "base",
      clusters.length
        ? `축 ${axis + 1}만 보면 점이 몰린 곳이 ${clusters.length}군데입니다.`
        : `축 ${axis + 1}만 보면 점이 몰린 곳이 없습니다.`,
      { labels },
      {
        cells:
          axis < 2
            ? clusters.flatMap((ids, c) => bands([{ axis, ids }], c))
            : [],
        facts: { "축마다 찾은 군집": bases.length },
      },
    );
  }
  const name = (b: Base) => {
    const values = b.ids.map((i) => rows[i][b.axis]);
    return `축 ${b.axis + 1}: ${Math.min(...values).toFixed(2)}–${Math.max(...values).toFixed(2)}`;
  };
  const average = bases.length
      ? bases.reduce((s, b) => s + b.ids.length, 0) / bases.length
      : 0,
    small = bases.filter((b) => b.ids.length < SMALLEST * average).length;
  bases = bases.filter((b) => b.ids.length >= SMALLEST * average);
  const cut = splitBase(bases, average);
  bases = cut.bases;
  say(
    "prune",
    "filter",
    cut.cuts
      ? `너무 작은 것 ${small}개를 버리고, 두 군집이 겹친 것 ${cut.cuts}개를 둘로 나눕니다.`
      : `너무 작은 것 ${small}개를 버리고 ${bases.length}개를 남깁니다.`,
    { labels: rows.map(() => -2) },
    {
      cells: [],
      facts: { "축마다 찾은 군집": bases.length },
      table: {
        title: "축마다 찾은 군집",
        columns: ["위치", "점"],
        rows: bases.map((b) => [name(b), b.ids.length]),
      },
    },
  );
  const near = similar(bases, Math.max(1, Math.floor(o.neighbors))),
    partners = candidatesOf(near, Math.max(1, Math.floor(o.level)));
  bases.slice(0, 60).forEach((b, i) =>
    say(
      "neighbors",
      "similar",
      near[i].length
        ? `${name(b)}의 점을 가장 많이 나눠 가진 군집은 ${name(bases[near[i][0]])}이고, ${shared(b, bases[near[i][0]])}개가 같습니다.`
        : `${name(b)}은 다른 축의 군집과 나눠 가진 점이 없습니다.`,
      { focus: b.ids },
      {
        cells: bands([b]),
        ...(i
          ? {}
          : {
              matrix: {
                title: "축마다 찾은 군집끼리 나눠 가진 점의 수",
                values: bases.map((a) => bases.map((c) => shared(a, c))),
              },
            }),
      },
    ),
  );
  // Best-merge clusters that are candidates of each other join, with all their candidates.
  const sets = disjoint(bases.length);
  partners.forEach((own, i) =>
    own.forEach((j) => {
      if (partners[j].length) sets.union(i, j);
    }),
  );
  const groups = new Map<number, Set<number>>();
  partners.forEach((own, i) => {
    if (!own.length) return;
    const root = sets.find(i),
      group = groups.get(root) ?? new Set<number>();
    for (const j of [i, ...own]) group.add(j);
    groups.set(root, group);
  });
  const found: Found[] = [];
  const paint = () => {
    const { labels, shown } = colouring(n, found);
    return { labels, shown };
  };
  const table = (shown: number[]) => ({
    title: "부분공간 군집",
    columns: ["축", "점", "화면 색"],
    rows: found.map((c, i) => [
      named(c.dims),
      c.ids.length,
      shown.includes(i) ? "표시" : "겹침",
    ]),
  });
  for (const group of groups.values()) {
    const members = [...group].sort((a, b) => a - b).map((i) => bases[i]),
      union = [...new Set(members.flatMap((b) => b.ids))].sort((a, b) => a - b),
      dims = (list: Base[]) =>
        [...new Set(list.map((b) => b.axis))].sort((a, b) => a - b);
    say(
      "merge",
      "approximation",
      `점을 많이 나눠 가진 군집 ${members.length}개를 묶어 ${named(dims(members))}의 밑그림을 만듭니다.`,
      { focus: union },
      { cells: members.flatMap((b) => bands([b])) },
    );
    const kept = prune(members),
      axes = dims(kept),
      pool = [...new Set(kept.flatMap((b) => b.ids))].sort((a, b) => a - b);
    if (kept.length < members.length)
      say(
        "prune",
        "prune",
        `함께 나눠 가진 점을 줄이던 군집 ${members.length - kept.length}개를 밑그림에서 뺍니다.`,
        { focus: pool },
        { cells: bands(kept) },
      );
    const { clusters } = dbscanIn(rows, pool, axes, o.epsilon2, o.minPts),
      ids = clusters.reduce((a, b) => (b.length > a.length ? b : a), []);
    if (!ids.length) {
      say(
        "refine",
        "refine",
        `${named(axes)}을 함께 보면 촘촘한 곳이 없어 이 밑그림을 버립니다.`,
        { focus: [] },
        { cells: [] },
      );
      continue;
    }
    found.push({ dims: axes, ids });
    const { labels, shown } = paint();
    say(
      "refine",
      "refine",
      `밑그림의 점 ${pool.length}개를 ${named(axes)}에서 다시 묶어 촘촘한 ${ids.length}개를 남깁니다.`,
      { labels, focus: ids },
      { cells: [], table: table(shown), matrix: undefined },
    );
  }
  const { shown } = paint();
  say(
    "finish",
    "done",
    found.length
      ? `부분공간 군집 ${found.length}개를 찾았습니다. 나머지 점은 노이즈입니다.`
      : "함께 묶을 축이 없어 모든 점이 노이즈입니다.",
    { labels: finalLabels(n, found), focus: [] },
    { cells: [], table: table(shown), matrix: undefined },
    { subspaceClusters: found.length },
  );
};
