/**
 * STREAM: S. Guha, N. Mishra, R. Motwani & L. O'Callaghan (2000), Clustering Data
 * Streams, FOCS; L. O'Callaghan et al. (2002), Streaming-Data Algorithms for High-Quality
 * Clustering, ICDE.
 * The stream is read in chunks of m points. Each chunk is reduced to between K and 2K
 * weighted medians by LSEARCH, the points are dropped, and when a level holds more than m
 * medians they are reduced to the next level. A final LSEARCH gives K medians.
 * LSEARCH: facility location by local search (open a point, close what it replaces) at a
 * facility price z, with a binary search over z until the number of medians fits.
 * Follows the structure of the authors' method as found in the PARSEC streamcluster kernel.
 * Choices made here: plain Euclidean distance; at most 40 prices; if the search ends with
 * too many medians the cheapest ones are closed one by one. The answer after each chunk is
 * computed for display from the medians kept so far; it does not feed back.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { compactLabels, dist, narrator, NOISE, shuffle, UNSEEN } from "../kit";
import { keepNumbers, streamOf, whole } from "../density/common";
import { ringMaker } from "./common";

export interface Weighted {
  row: number[];
  weight: number;
}
export interface Solution {
  /** Positions of the medians. */
  open: number[];
  /** Median that serves every point. */
  owner: number[];
  /** Σ weight · distance, without the facility price. */
  cost: number;
}
const near = (items: Weighted[], open: number[], i: number) =>
  open.reduce((a, c) =>
    dist(items[i].row, items[c].row) < dist(items[i].row, items[a].row) ? c : a,
  );
export function solutionOf(items: Weighted[], open: number[]): Solution {
  const owner = items.map((_, i) => near(items, open, i));
  return {
    open: [...open],
    owner,
    cost: owner.reduce(
      (s, c, i) => s + items[i].weight * dist(items[i].row, items[c].row),
      0,
    ),
  };
}
/**
 * What opening x saves at price z: points that are nearer to x switch, and a median whose
 * remaining points cost less to move to x than its price is closed.
 */
export function gainOf(items: Weighted[], s: Solution, x: number, z: number) {
  const extra = new Map(s.open.map((c) => [c, 0]));
  let gain = s.open.includes(x) ? 0 : -z;
  const switching: number[] = [];
  items.forEach((p, i) => {
    const c = s.owner[i],
      change =
        p.weight * (dist(p.row, items[x].row) - dist(p.row, items[c].row));
    if (change < 0) {
      gain -= change;
      switching.push(i);
    } else extra.set(c, extra.get(c)! + change);
  });
  const closed = s.open.filter((c) => c !== x && z > extra.get(c)!);
  for (const c of closed) gain += z - extra.get(c)!;
  return { gain, closed, switching };
}
function open(items: Weighted[], s: Solution, x: number, z: number) {
  const { gain, closed, switching } = gainOf(items, s, x, z);
  if (!(gain > 1e-12)) return 0;
  const gone = new Set(closed),
    moving = new Set(switching);
  s.owner = s.owner.map((c, i) => (moving.has(i) || gone.has(c) ? x : c));
  s.owner[x] = x;
  s.open = [...new Set([...s.open.filter((c) => !gone.has(c)), x])];
  s.cost = items.reduce(
    (t, p, i) => t + p.weight * dist(p.row, items[s.owner[i]].row),
    0,
  );
  return gain;
}
/** Weighted medians, between `least` and `most` of them. */
export function localSearch(
  items: Weighted[],
  least: number,
  most: number,
  rng: () => number,
  watch: (
    s: Solution,
    price: number,
    phase: "seed" | "search",
  ) => void = () => {},
): Solution {
  const n = items.length;
  const distinct = items.flatMap((p, i) =>
    items.findIndex((q) => dist(p.row, q.row) === 0) === i ? [i] : [],
  );
  if (distinct.length <= most) return solutionOf(items, distinct);
  let high = items.reduce(
      (s, p) => s + p.weight * dist(p.row, items[0].row),
      0,
    ),
    low = 0,
    z = high / 2;
  // Meyerson's pass: a point far from every median is likely to open one itself.
  const seed = () => {
    const order = shuffle(
        items.map((_, i) => i),
        rng,
      ),
      chosen = [order[0]];
    for (const i of order.slice(1)) {
      const away =
        items[i].weight *
        Math.min(...chosen.map((c) => dist(items[i].row, items[c].row)));
      if (rng() < away / z) chosen.push(i);
    }
    return solutionOf(items, chosen);
  };
  let s = seed();
  for (let tries = 1; s.open.length < least && tries < 60; tries++) {
    if (tries % 10 === 0) {
      high = z;
      z = (high + low) / 2;
    }
    s = seed();
  }
  watch(s, z, "seed");
  // Only a sample may become a median; each good cluster is likely to be in it.
  const wanted = Math.max(
    3 * most,
    Math.floor(3 * most * Math.log(Math.max(2, most))),
  );
  let sample = items.map((_, i) => i);
  if (wanted < n) {
    const total = items.reduce((t, p) => t + p.weight, 0);
    sample = Array.from({ length: wanted }, () => {
      let v = rng() * total;
      const at = items.findIndex((p) => (v -= p.weight) < 0);
      return at < 0 ? n - 1 : at;
    });
  }
  const settle = (price: number, enough: number) => {
    for (let round = 0; round < 60; round++) {
      let change = 0;
      for (const x of shuffle(sample, rng)) change += open(items, s, x, price);
      if (change <= enough * (s.cost + price * s.open.length)) break;
    }
  };
  for (let turn = 0; turn < 40; turn++) {
    settle(z, 0.1);
    if (s.open.length <= most + 2 && s.open.length >= least - 2)
      settle(z, 0.001);
    watch(s, z, "search");
    if (s.open.length > most) low = z;
    else if (s.open.length < least) high = z;
    else break;
    if (low >= 0.999 * high) break;
    z = (low + high) / 2;
  }
  while (s.open.length > most) {
    const options = s.open.map((c) =>
      solutionOf(
        items,
        s.open.filter((q) => q !== c),
      ),
    );
    s = options.reduce((a, b) => (b.cost < a.cost ? b : a));
  }
  // Every point goes to its nearest median, not only to the last one opened.
  return solutionOf(items, s.open);
}
interface Kept extends Weighted {
  /** Points behind this median; only for colouring. */
  ids: number[];
}
export const streamKMedian: MoreEngine = (points, o, r, input) => {
  const { rows, project } = streamOf(points, input),
    n = rows.length,
    k = whole(o.k, 1, "군집 수 K"),
    m = whole(o.batchSize, 2, "묶음 크기"),
    rng = random(o.seed),
    ring = ringMaker(points, rows, project),
    say = narrator(r);
  if (m <= 2 * k)
    throw new Error("묶음 크기는 군집 수 K의 두 배보다 커야 합니다.");
  const levels: Kept[][] = [[]];
  let labels = rows.map(() => UNSEEN),
    answer: { centers: number[][]; names: number[] } | undefined,
    read = 0;
  const kept = () => levels.flat();
  const side = Math.max(
    1e-9,
    ...rows[0].map((_, j) => {
      const column = rows.map((row) => row[j]);
      return Math.max(...column) - Math.min(...column);
    }),
  );
  /** Rings grow with the number of points a median stands for. */
  const rings = (list: Weighted[]) =>
    list.map((p) => ({
      points: ring(p.row, 0.14 * side * Math.sqrt(p.weight / n)),
      dashed: true,
    }));
  const facts = () => ({
    "읽은 점": read,
    "보관한 중앙점": kept().length,
    층: levels.length,
  });
  /** Reduces a list to weighted medians that remember how many points they replace. */
  const reduce = (list: Kept[], what: string): Kept[] => {
    let told = 0;
    const s = localSearch(list, k, 2 * k, rng, (now, price, phase) => {
      if (told++ > 3) return;
      say(
        phase === "seed" ? "representatives" : "swap",
        phase,
        phase === "seed"
          ? `${what}을 훑으며 먼 점일수록 높은 확률로 중앙점 후보로 엽니다. ${now.open.length}개`
          : `중앙점을 열고 닫아 비용을 줄입니다. 하나의 값 ${price.toFixed(2)}, 중앙점 ${now.open.length}개`,
        {
          focus: list.flatMap((p) => p.ids).slice(0, 400),
          metric: [],
          metricName: "",
        },
        {
          curves: [
            ...rings(kept()),
            ...list.flatMap((p, i) =>
              now.owner[i] === i
                ? []
                : [
                    {
                      points: [project(p.row), project(list[now.owner[i]].row)],
                    },
                  ],
            ),
          ],
          facts: { ...facts(), "중앙점 하나의 값": price, 비용: now.cost },
        },
      );
    });
    return s.open.map((c) => {
      const own = list.filter((_, i) => s.owner[i] === c);
      return {
        row: list[c].row,
        weight: own.reduce((t, p) => t + p.weight, 0),
        ids: own.flatMap((p) => p.ids),
      };
    });
  };
  const solve = (last: boolean) => {
    const all = kept(),
      s = localSearch(all, Math.min(k, all.length), k, rng),
      group = s.owner.map((c) => s.open.indexOf(c)),
      raw: number[] = rows.map(() => (last ? NOISE : UNSEEN));
    all.forEach((p, i) => p.ids.forEach((id) => (raw[id] = group[i])));
    const names = keepNumbers(
      s.open.map((_, c) => labels.filter((_, i) => raw[i] === c)),
    );
    labels = raw.map((l) => (l >= 0 ? names[l] : l));
    if (last) {
      const plain = compactLabels(labels),
        rename = new Map(labels.map((l, i) => [l, plain[i]]));
      names.forEach((l, c) => (names[c] = rename.get(l) ?? l));
      labels = plain;
    }
    answer = { centers: s.open.map((c) => all[c].row), names };
    return s.cost;
  };
  const drawn = () =>
    answer!.centers.map((c, i) => ({
      ...project(c),
      id: answer!.names[i],
      label: answer!.names[i],
    }));
  say(
    "initialize",
    "start",
    `점을 ${m}개씩 끊어 읽고, 묶음마다 중앙점 ${k}~${2 * k}개만 남깁니다.`,
    { labels },
    { facts: facts() },
  );
  for (let from = 0; from < n; from += m) {
    const ids = rows.map((_, i) => i).slice(from, from + m),
      part = Math.ceil(ids.length / 3);
    for (let q = 0; q < ids.length; q += part) {
      const now = ids.slice(q, q + part);
      labels = [...labels];
      // Until the chunk is reduced, a point is shown with the nearest known median.
      for (const i of now) {
        const c = answer?.centers.reduce(
          (a, v, j) =>
            dist(rows[i], v) < dist(rows[i], answer!.centers[a]) ? j : a,
          0,
        );
        labels[i] = c === undefined ? NOISE : answer!.names[c];
      }
      read += now.length;
      say(
        "insert",
        "read",
        `${now[0] + 1}~${now.at(-1)! + 1}번째 점을 읽어 묶음에 담습니다.`,
        { labels, focus: now },
        { facts: facts(), curves: rings(kept()) },
      );
    }
    const chunk = ids.map((i) => ({ row: rows[i], weight: 1, ids: [i] }));
    const made = reduce(chunk, "묶음");
    levels[0].push(...made);
    say(
      "aggregate",
      "compress",
      `점 ${ids.length}개를 버리고 무게를 단 중앙점 ${made.length}개만 남깁니다.`,
      { focus: [] },
      { facts: facts(), curves: rings(kept()) },
    );
    for (let l = 0; l < levels.length; l++) {
      if (levels[l].length <= m) continue;
      const full = levels[l];
      levels[l] = [];
      const up = reduce(full, "모인 중앙점");
      (levels[l + 1] ??= []).push(...up);
      say(
        "aggregate",
        "level",
        `중앙점이 ${m}개를 넘어 ${full.length}개를 다시 ${up.length}개로 줄입니다.`,
        { focus: [] },
        { facts: facts(), curves: rings(kept()) },
      );
    }
    const last = from + m >= n,
      cost = solve(last);
    say(
      last ? "extract" : "assign",
      "answer",
      last
        ? `남은 중앙점 ${kept().length}개를 무게대로 묶어 군집 ${answer!.centers.length}개를 정합니다.`
        : `지금까지의 중앙점 ${kept().length}개로 군집을 구합니다.`,
      { labels, focus: [], centers: drawn() },
      {
        curves: rings(kept()),
        facts: { ...facts(), "중앙점들의 비용": cost },
      },
    );
  }
  const cost = rows.reduce(
    (s, row) => s + Math.min(...answer!.centers.map((c) => dist(row, c))),
    0,
  );
  say(
    "finish",
    "done",
    `점 ${n}개를 한 번 읽고 중앙점 ${kept().length}개만 남겨 군집 ${answer!.centers.length}개를 얻었습니다.`,
    { labels },
    { facts: { ...facts(), "모든 점의 비용": cost } },
    { clusters: answer!.centers.length, cost },
  );
};
