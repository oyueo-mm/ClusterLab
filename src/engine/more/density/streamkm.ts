/**
 * StreamKM++: Ackermann et al. (2012), StreamKM++: A Clustering Algorithm for Data Streams.
 * Coreset trees choose weighted representatives by adaptive sampling; buckets of coresets
 * are merged and reduced; k-means++ with five starts runs on the final coreset.
 * Reduced: the coreset size is a small free parameter (the paper uses 200K), and the answer
 * is also asked for after every block so that the replay shows it changing.
 */
import type { MoreEngine } from "../spec";
import type { Edge, TreeNode } from "../../types";
import { random } from "../../math";
import { compactLabels, narrator, sqDist, UNSEEN } from "../kit";
import { keepNumbers, streamOf, whole } from "./common";

/** A representative: a real point of the stream standing for `w` points. */
export interface Weighted {
  i: number;
  w: number;
}
interface Leaf {
  id: number;
  members: Weighted[];
  rep: number;
  cost: number;
  parent?: number;
  kids?: [Leaf, Leaf];
}
const costOf = (rows: number[][], members: Weighted[], rep: number) =>
  members.reduce((s, m) => s + m.w * sqDist(rows[m.i], rows[rep]), 0);
/** Picks an item with probability proportional to `share`. */
function draw<T>(items: T[], share: (v: T) => number, rng: () => number): T {
  const total = items.reduce((s, v) => s + share(v), 0);
  let left = rng() * total;
  return (
    items.find((v) => (left -= share(v)) < 0) ??
    items.reduce((a, b) => (share(b) > share(a) ? b : a))
  );
}
/** The coreset tree: at most m representatives whose weights add up to the input's. */
export function coreset(
  rows: number[][],
  items: Weighted[],
  m: number,
  rng: () => number,
  onSplit?: (leaves: Leaf[], fresh: Leaf, all: Leaf[]) => void,
): Weighted[] {
  if (items.length <= m) return items;
  const start = draw(items, (v) => v.w, rng).i,
    root: Leaf = {
      id: 0,
      members: items,
      rep: start,
      cost: costOf(rows, items, start),
    };
  const leaves = [root],
    all = [root];
  while (leaves.length < m && root.cost > 0) {
    // Walk down: each child is taken with probability cost(child) / cost(parent).
    let node = root;
    const path = [root];
    while (node.kids) {
      node = draw(node.kids, (v) => v.cost, rng);
      path.push(node);
    }
    if (!(node.cost > 0)) break;
    const fresh = draw(
      node.members,
      (v) => v.w * sqDist(rows[v.i], rows[node.rep]),
      rng,
    ).i;
    const stays: Weighted[] = [],
      moves: Weighted[] = [];
    for (const v of node.members)
      (sqDist(rows[v.i], rows[fresh]) < sqDist(rows[v.i], rows[node.rep])
        ? moves
        : stays
      ).push(v);
    const kid = (members: Weighted[], rep: number): Leaf => {
      const v = {
        id: all.length,
        members,
        rep,
        cost: costOf(rows, members, rep),
        parent: node.id,
      };
      all.push(v);
      return v;
    };
    node.kids = [kid(stays, node.rep), kid(moves, fresh)];
    leaves.splice(leaves.indexOf(node), 1, ...node.kids);
    for (const v of path.reverse()) v.cost = v.kids![0].cost + v.kids![1].cost;
    onSplit?.(leaves, node.kids[1], all);
  }
  return leaves.map((v) => ({
    i: v.rep,
    w: v.members.reduce((s, u) => s + u.w, 0),
  }));
}
/** Buckets as in merge-and-reduce: bucket 0 collects, the others hold m or nothing. */
export class Buckets {
  full: Weighted[][] = [[]];
  constructor(readonly m: number) {}
  /** Empties a full bucket 0 upwards; `reduce` turns 2m representatives into m. */
  carry(reduce: (items: Weighted[], level: number) => Weighted[]) {
    if (this.full[0].length < this.m) return;
    let moving = this.full[0],
      level = 1;
    this.full[0] = [];
    while (this.full[level]?.length) {
      moving = reduce([...this.full[level], ...moving], level);
      this.full[level] = [];
      level++;
    }
    this.full[level] = moving;
  }
  get items() {
    return this.full.flat();
  }
}
/** Weighted k-means++ seeding and Lloyd steps, best of `starts`. */
export function weightedPlusPlus(
  rows: number[][],
  items: Weighted[],
  k: number,
  rng: () => number,
  starts = 5,
) {
  let best: { cost: number; centers: number[][] } | undefined;
  for (let s = 0; s < starts; s++) {
    let centers = [rows[draw(items, (v) => v.w, rng).i]];
    const near = (row: number[]) => {
      let at = 0,
        d = Infinity;
      centers.forEach((c, j) => {
        const v = sqDist(row, c);
        if (v < d) [at, d] = [j, v];
      });
      return { at, d };
    };
    while (centers.length < k) {
      const share = new Map(items.map((v) => [v, v.w * near(rows[v.i]).d]));
      if (![...share.values()].some((v) => v > 0)) break;
      centers.push(rows[draw(items, (v) => share.get(v)!, rng).i]);
    }
    let cost = Infinity;
    for (let turn = 0; turn < 100; turn++) {
      const own = items.map((v) => near(rows[v.i])),
        next = items.reduce((a, v, i) => a + v.w * own[i].d, 0);
      if (!(next < cost - 1e-12)) break;
      cost = next;
      centers = centers.map((c, j) => {
        const mine = items.filter((_, i) => own[i].at === j),
          w = mine.reduce((a, v) => a + v.w, 0);
        return w > 0
          ? c.map(
              (_, q) => mine.reduce((a, v) => a + v.w * rows[v.i][q], 0) / w,
            )
          : c;
      });
    }
    if (!best || cost < best.cost) best = { cost, centers };
  }
  return best!;
}
export const streamkm: MoreEngine = (points, o, r, input) => {
  const { rows, project } = streamOf(points, input),
    n = rows.length,
    k = whole(o.k, 1, "군집 수 K"),
    m = whole(o.sampleSize, 2, "코어셋 크기"),
    rng = random(o.seed),
    say = narrator(r);
  if (m < k) throw new Error("코어셋 크기는 군집 수 K 이상이어야 합니다.");
  const buckets = new Buckets(m);
  let labels = rows.map(() => UNSEEN),
    seen = 0,
    reductions = 0;
  const table = () => ({
    title: "바구니에 든 대표점",
    columns: ["바구니", "대표점", "대표하는 점"],
    rows: buckets.full.map((b, i) => [
      i,
      b.length,
      b.reduce((s, v) => s + v.w, 0),
    ]),
  });
  const roles = () => {
    const kept = new Set(buckets.items.map((v) => v.i));
    return rows.map((_, i) =>
      i >= seen ? "unvisited" : kept.has(i) ? "core" : "border",
    );
  };
  say(
    "initialize",
    "seed",
    `점을 온 순서대로 읽고, 대표점 ${m}개짜리 바구니에 담습니다.`,
    { labels },
    { table: table() },
  );
  const reduce = (items: Weighted[], level: number) => {
    reductions++;
    const detailed = reductions === 1,
      before = items.reduce((s, v) => s + v.w, 0);
    say(
      "merge",
      "union",
      level
        ? `바구니 ${level}도 차 있어, 두 바구니의 대표점 ${items.length}개를 합칩니다.`
        : `남은 바구니를 모두 모아 대표점 ${items.length}개를 놓습니다.`,
      { focus: items.map((v) => v.i), edges: [] },
    );
    const star = (leaves: Leaf[]): Edge[] =>
      leaves.flatMap((v) =>
        v.members.flatMap((u) =>
          u.i === v.rep ? [] : [{ a: v.rep, b: u.i, weight: u.w }],
        ),
      );
    let splits = 0;
    const small = coreset(rows, items, m, rng, (leaves, fresh, all) => {
      splits++;
      if (
        detailed
          ? splits <= 24 || splits === m - 1
          : splits === Math.ceil(m / 3) || splits === m - 1
      )
        say(
          "split",
          "coreset",
          `멀리 떨어진 점 ${fresh.rep + 1}을 새 대표로 뽑아 조각 ${leaves.length}개로 나눕니다.`,
          {
            focus: [fresh.rep],
            edges: star(leaves),
            ...(detailed
              ? {
                  tree: all.map((v): TreeNode => ({
                    id: v.id,
                    parent: v.parent,
                    size: v.members.length,
                    height: v.cost,
                  })),
                }
              : {}),
          },
          {
            facts: {
              "합친 대표점": items.length,
              조각: leaves.length,
              "대표하는 점": before,
              "남은 오차": all[0].cost,
            },
          },
        );
    });
    return small;
  };
  const answer = (items: Weighted[], last: boolean) => {
    const found = weightedPlusPlus(rows, items, k, rng);
    const raw = rows.map((row, i) =>
      i >= seen
        ? UNSEEN
        : found.centers.reduce(
            (a, c, j) =>
              sqDist(row, c) < sqDist(row, found.centers[a]) ? j : a,
            0,
          ),
    );
    const names = keepNumbers(
      found.centers.map((_, c) => labels.filter((_, i) => raw[i] === c)),
    );
    labels = raw.map((l) => (l >= 0 ? names[l] : l));
    if (last) {
      const plain = compactLabels(labels),
        rename = new Map(labels.map((l, i) => [l, plain[i]]));
      names.forEach((l, c) => (names[c] = rename.get(l) ?? c));
      labels = plain;
    }
    const cost = rows
      .slice(0, seen)
      .reduce(
        (s, row) => s + Math.min(...found.centers.map((c) => sqDist(row, c))),
        0,
      );
    say(
      last ? "extract" : "assign",
      "answer",
      last
        ? `마지막 대표점에 K-Means++를 다섯 번 돌려 가장 좋은 답을 씁니다.`
        : `대표점 ${items.length}개만으로 군집 ${found.centers.length}개를 구해 지금까지의 점에 칠합니다.`,
      {
        labels,
        roles: roles(),
        focus: [],
        edges: [],
        centers: found.centers.map((c, i) => ({
          ...project(c),
          id: names[i],
          label: names[i],
        })),
      },
      {
        facts: {
          "읽은 점": seen,
          대표점: items.length,
          "대표점 오차": found.cost,
          "실제 오차": cost,
        },
      },
    );
    return cost;
  };
  while (seen < n) {
    const block = Math.min(m, n - seen);
    for (let i = seen; i < seen + block; i++) buckets.full[0].push({ i, w: 1 });
    const from = seen;
    seen += block;
    say(
      "insert",
      "block",
      `새 점 ${block}개가 바구니 0에 들어옵니다.`,
      {
        focus: Array.from({ length: block }, (_, i) => from + i),
        roles: roles(),
      },
      { table: table() },
    );
    if (buckets.full[0].length === m) {
      buckets.carry(reduce);
      say(
        "aggregate",
        "carry",
        "꽉 찬 바구니를 다음 빈 바구니로 옮깁니다.",
        { roles: roles(), focus: [], edges: [] },
        { table: table() },
      );
    }
    if (seen < n) answer(buckets.items, false);
  }
  const all = buckets.items,
    final = all.length > m ? reduce(all, 0) : all;
  if (final !== all) buckets.full = [[], final];
  const cost = answer(final, true),
    count = new Set(labels).size;
  say(
    "finish",
    "done",
    `점 ${n}개를 대표점 ${final.length}개로 줄여 군집 ${count}개를 얻었습니다.`,
    {},
    { table: table() },
    { clusters: count, cost },
  );
};
