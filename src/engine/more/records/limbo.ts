/**
 * LIMBO: P. Andritsos, P. Tsaparas, R. J. Miller & K. C. Sevcik (2004), LIMBO: Scalable
 * Clustering of Categorical Data. EDBT, 123–146.
 * A cluster is summarised by its weight p(c) and value distribution p(V|c) (a DCF).
 * Merging costs the information δI = (p₁+p₂)·JS(p(V|c₁), p(V|c₂)).
 * Phase 1 inserts records into a height-balanced DCF tree, joining a leaf entry when the
 * loss is at most φ·I(V;T)/n; phase 2 runs the agglomerative information bottleneck on
 * the leaf entries down to K; phase 3 assigns every record to its cheapest representative.
 * Reduced: the bound is on loss only (LIMBO_φ, not the space-bounded LIMBO_S), I(V;T) is
 * computed from the whole input first, and K is given rather than read from the losses.
 */
import type { MoreEngine } from "../spec";
import { compactLabels, narrator, wholeK } from "../kit";
import { dendrogram, steadyLabels } from "../hierarchy/common";
import { pacer, whole } from "../density/common";
import { membersOf, namesOf, recordsOf, typicalTable } from "./common";

/** Distributional cluster feature. */
export interface Feature {
  weight: number;
  spread: Float64Array;
  ids: number[];
}
/** Bits of information lost when two features become one. */
export function informationLoss(a: Feature, b: Feature) {
  const w = a.weight + b.weight,
    x = a.weight / w,
    y = b.weight / w;
  let s = 0;
  for (let v = 0; v < a.spread.length; v++) {
    const p = a.spread[v],
      q = b.spread[v];
    if (p === q) continue;
    const mean = x * p + y * q;
    if (p > 0) s += x * p * Math.log2(p / mean);
    if (q > 0) s += y * q * Math.log2(q / mean);
  }
  return Math.max(0, w * s);
}
export function fuse(a: Feature, b: Feature): Feature {
  const weight = a.weight + b.weight;
  return {
    weight,
    spread: a.spread.map(
      (p, v) => (a.weight * p + b.weight * b.spread[v]) / weight,
    ),
    ids: [...a.ids, ...b.ids],
  };
}
/** Records as distributions over all "attribute = value" pairs. */
export function featuresOf(rows: string[][]): Feature[] {
  const at = new Map<string, number>();
  for (const row of rows)
    row.forEach((v, j) => {
      const k = `${j}=${v}`;
      if (!at.has(k)) at.set(k, at.size);
    });
  return rows.map((row, i) => {
    const spread = new Float64Array(at.size);
    row.forEach((v, j) => (spread[at.get(`${j}=${v}`)!] = 1 / row.length));
    return { weight: 1 / rows.length, spread, ids: [i] };
  });
}
/** I(V;C) of a partition, in bits. */
export function information(parts: Feature[]) {
  const whole = parts.reduce(fuse).spread;
  return parts.reduce(
    (s, c) =>
      s +
      c.weight *
        c.spread.reduce(
          (t, p, v) => (p > 0 ? t + p * Math.log2(p / whole[v]) : t),
          0,
        ),
    0,
  );
}
interface Branch {
  children?: Branch[];
  feature: Feature;
}
export class FeatureTree {
  top: Branch[] = [];
  splits = 0;
  constructor(
    readonly branching: number,
    readonly bound: number,
  ) {}
  insert(f: Feature) {
    let joined = false,
      split = false;
    const nearest = (list: Branch[], g: Feature) => {
      let best = list[0],
        least = Infinity;
      for (const b of list) {
        const v = informationLoss(b.feature, g);
        if (v < least) {
          least = v;
          best = b;
        }
      }
      return { best, least };
    };
    /** Returns the two halves when the list overflows. */
    const add = (list: Branch[]): [Branch[], Branch[]] | undefined => {
      if (!list.length) {
        list.push({ feature: f });
        return;
      }
      const { best, least } = nearest(list, f);
      if (!best.children) {
        if (least <= this.bound + 1e-12) {
          best.feature = fuse(best.feature, f);
          joined = true;
          return;
        }
        list.push({ feature: f });
      } else {
        const halves = add(best.children);
        if (!halves) {
          best.feature = fuse(best.feature, f);
          return;
        }
        list.splice(list.indexOf(best), 1, ...halves.map(wrap));
      }
      if (list.length <= this.branching) return;
      split = true;
      this.splits++;
      // The two entries that would lose most by merging seed the halves.
      let seeds = [0, 1],
        most = -1;
      for (let a = 0; a < list.length; a++)
        for (let b = a + 1; b < list.length; b++) {
          const v = informationLoss(list[a].feature, list[b].feature);
          if (v > most) {
            most = v;
            seeds = [a, b];
          }
        }
      const halves: [Branch[], Branch[]] = [[list[seeds[0]]], [list[seeds[1]]]];
      list.forEach((b, i) => {
        if (seeds.includes(i)) return;
        const near =
          informationLoss(b.feature, halves[0][0].feature) <=
          informationLoss(b.feature, halves[1][0].feature)
            ? 0
            : 1;
        halves[near].push(b);
      });
      return halves;
    };
    const wrap = (children: Branch[]): Branch => ({
      children,
      feature: children.map((c) => c.feature).reduce(fuse),
    });
    const halves = add(this.top);
    if (halves) this.top = halves.map(wrap);
    return { joined, split };
  }
  leaves(): Feature[] {
    const walk = (list: Branch[]): Feature[] =>
      list.flatMap((b) => (b.children ? walk(b.children) : [b.feature]));
    return walk(this.top);
  }
}
export interface Fusion {
  a: number;
  b: number;
  loss: number;
}
/** Agglomerative information bottleneck; `watch` sees every merge. */
export function bottleneck(
  start: Feature[],
  k: number,
  watch: (merge: Fusion, parts: Feature[]) => void = () => {},
) {
  const parts: (Feature | undefined)[] = [...start],
    loss = start.map((a, i) =>
      Float64Array.from(start, (b, j) => (j < i ? informationLoss(a, b) : 0)),
    );
  for (let left = start.length; left > k; left--) {
    let a = -1,
      b = -1,
      least = Infinity;
    for (let i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      for (let j = 0; j < i; j++)
        if (parts[j] && loss[i][j] < least) {
          least = loss[i][j];
          a = j;
          b = i;
        }
    }
    parts[a] = fuse(parts[a]!, parts[b]!);
    parts[b] = undefined;
    parts.forEach((p, i) => {
      if (p && i !== a)
        loss[Math.max(i, a)][Math.min(i, a)] = informationLoss(p, parts[a]!);
    });
    watch(
      { a, b, loss: least },
      parts.filter((p) => p !== undefined),
    );
  }
  return parts.filter((p) => p !== undefined);
}

export const limbo: MoreEngine = (points, o, r, input) => {
  const rows = recordsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    names = namesOf(rows[0].length, input),
    phi = o.threshold,
    say = narrator(r);
  if (!Number.isFinite(phi) || phi < 0)
    throw new Error("요약 정도 φ는 0 이상이어야 합니다.");
  const features = featuresOf(rows),
    total = information(features),
    bound = (phi * total) / n,
    tree = new FeatureTree(whole(o.branching, 2, "가지 수"), bound);
  let labels = rows.map(() => -2);
  say(
    "initialize",
    "start",
    `기록을 값의 분포로 바꿉니다. 기록이 값에 대해 알려 주는 정보는 ${total.toFixed(3)}비트입니다.`,
    { labels },
    { facts: { "전체 정보": total, "한 번에 잃어도 되는 정보": bound } },
  );
  const groups = (parts: Feature[], compact = false) =>
    steadyLabels(
      parts.map((p) => p.ids),
      labels,
      compact,
    );
  const shown = pacer(n, 60, 6);
  features.forEach((f, i) => {
    const { joined, split } = tree.insert(f);
    if (!shown(i) && !(split && n <= 200)) return;
    labels = groups(tree.top.map((b) => b.feature));
    say(
      split ? "tree-split" : joined ? "merge" : "insert",
      "tree",
      split
        ? "마디가 넘쳐, 합치면 가장 많이 잃을 두 요약을 갈라 놓습니다."
        : joined
          ? "잃는 정보가 한도 안이어서 가까운 요약에 합칩니다."
          : "합치면 잃는 정보가 커서 새 요약으로 둡니다.",
      { labels, focus: [i] },
      {
        facts: {
          "읽은 기록": i + 1,
          요약: tree.leaves().length,
          분할: tree.splits,
        },
      },
    );
  });
  const leaves = tree.leaves();
  labels = groups(leaves);
  const kept0 = information(leaves);
  say(
    "aggregate",
    "leaves",
    `기록 ${n}개가 요약 ${leaves.length}개로 줄었습니다. 정보는 ${((100 * kept0) / (total || 1)).toFixed(0)}% 남았습니다.`,
    { labels, focus: [], metricName: "남은 정보(비트)", metric: [kept0] },
    {
      facts: { 요약: leaves.length, "남은 정보": kept0, "전체 정보": total },
    },
  );
  const losses: number[] = [],
    drawing = dendrogram(leaves.length),
    node = leaves.map((_, i) => i),
    merges = Math.max(0, leaves.length - k);
  let left = kept0,
    height = 0;
  const parts = bottleneck(leaves, k, ({ a, b, loss }, now) => {
    losses.push(loss);
    left -= loss;
    height += loss;
    node[a] = drawing.join(node[a], node[b], height);
    const at = losses.length;
    // The last merges join whole groups, so none of them is skipped.
    if (at > 4 && merges - at >= 30 && at % Math.ceil(merges / 30)) return;
    labels = groups(now);
    say(
      "merge",
      "bottleneck",
      `정보를 가장 적게 잃는 두 요약을 합칩니다. 잃은 정보 ${loss.toFixed(4)}, 남은 묶음 ${now.length}개`,
      { labels, metric: [...r.state.metric, left], tree: drawing.nodes },
      {
        bars: { title: "합칠 때마다 잃은 정보", values: [...losses] },
        facts: { 묶음: now.length, "남은 정보": left, "전체 정보": total },
      },
    );
  });
  // Phase 3: the representatives stay fixed while the records are read again.
  labels = groups(parts, true);
  const name = parts.map((p) => labels[p.ids[0]]),
    batch = Math.max(1, Math.ceil(n / 6));
  let moved = 0;
  labels = [...labels];
  for (let from = 0; from < n; from += batch) {
    const ids = features.slice(from, from + batch).map((f, q) => {
      let best = 0,
        least = Infinity;
      parts.forEach((p, c) => {
        const v = informationLoss(f, p);
        if (v < least - 1e-15) {
          least = v;
          best = c;
        }
      });
      if (labels[from + q] !== name[best]) moved++;
      labels[from + q] = name[best];
      return from + q;
    });
    say(
      "assign",
      "assign",
      `${from + 1}~${from + ids.length}번째 기록을 다시 읽어 잃는 정보가 가장 적은 대표에 넣습니다.`,
      { labels, focus: ids },
      { facts: { "자리를 바꾼 기록": moved, "남은 정보": left } },
    );
  }
  const final = compactLabels(labels),
    members = membersOf(final),
    result = information(
      members.map((ids) => ids.map((i) => features[i]).reduce(fuse)),
    );
  say(
    "finish",
    "done",
    `군집 ${members.length}개로 전체 정보의 ${((100 * result) / (total || 1)).toFixed(0)}%를 지켰습니다.`,
    { labels: final, focus: [] },
    { table: typicalTable(rows, members, names) },
    { clusters: members.length, information: result },
  );
};
