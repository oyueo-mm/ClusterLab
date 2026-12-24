/**
 * COBWEB: D. H. Fisher (1987), Knowledge Acquisition Via Incremental Conceptual
 * Clustering. Machine Learning 2, 139–172.
 * Each row descends the concept tree; at every node the four operators insert, create,
 * merge and split are scored by category utility and the best one is applied. Nodes keep
 * attribute-value counts only. A row identical to a leaf is counted in that leaf
 * instead of growing a chain of equal leaves. There is no cutoff or numeric acuity
 * (that is CLASSIT). The flat clusters are the concepts at a chosen depth.
 */
import type { MoreEngine } from "../spec";
import type { Dataset } from "../../dataset";
import type { Point, TreeNode } from "../../types";
import { narrator } from "../kit";
import { random } from "../../math";
import { shuffle } from "../kit";
import { steadyLabels, thinned } from "./common";

export interface Concept {
  id: number;
  ids: number[];
  counts: Map<string, number>[];
  children: Concept[];
}
const countsOf = (rows: string[][], ids: number[]) =>
  rows[0].map((_, j) => {
    const m = new Map<string, number>();
    for (const i of ids) m.set(rows[i][j], (m.get(rows[i][j]) ?? 0) + 1);
    return m;
  });
type Stat = Pick<Concept, "counts"> & { size: number };
/** Σ over attributes and values of P(A=v | concept)². */
const guess = ({ counts, size }: Stat) => {
  let s = 0;
  for (const m of counts) for (const c of m.values()) s += (c / size) ** 2;
  return s;
};
/** Category utility of splitting `parent` into `parts`. */
export function categoryUtility(parent: Stat, parts: Stat[]) {
  const base = guess(parent);
  return (
    parts.reduce((s, p) => s + (p.size / parent.size) * (guess(p) - base), 0) /
    parts.length
  );
}
const stat = (c: Concept): Stat => ({ counts: c.counts, size: c.ids.length });
const plus = (a: Stat, b: Stat): Stat => ({
  size: a.size + b.size,
  counts: a.counts.map((m, j) => {
    const sum = new Map(m);
    for (const [v, c] of b.counts[j]) sum.set(v, (sum.get(v) ?? 0) + c);
    return sum;
  }),
});
export type Operation = "insert" | "create" | "merge" | "split" | "leaf";
export type Observer = (
  operation: Operation,
  scores: Partial<Record<Operation, number>>,
  concept: Concept,
  depth: number,
) => void;
/** The incremental learner, separate from recording so tests can inspect the tree. */
export function cobwebTree(rows: string[][]) {
  let serial = 0;
  const make = (ids: number[], children: Concept[] = []): Concept => ({
    id: serial++,
    ids,
    counts: countsOf(rows, ids),
    children,
  });
  let root: Concept | undefined;
  const include = (c: Concept, i: number) => {
    c.ids.push(i);
    rows[i].forEach((v, j) =>
      c.counts[j].set(v, (c.counts[j].get(v) ?? 0) + 1),
    );
  };
  const add = (i: number, watch: Observer = () => {}) => {
    if (!root) {
      root = make([i]);
      watch("leaf", {}, root, 0);
      return;
    }
    let node = root,
      depth = 0;
    const single: Stat = { counts: countsOf(rows, [i]), size: 1 };
    for (;;) {
      if (!node.children.length) {
        // A leaf holds equal rows; a different row turns it into a small concept.
        if (rows[node.ids[0]].every((v, j) => v === rows[i][j]))
          include(node, i);
        else {
          node.children = [make([...node.ids]), make([i])];
          include(node, i);
        }
        watch("leaf", {}, node, depth);
        return;
      }
      include(node, i);
      for (;;) {
        const kids = node.children,
          stats = kids.map(stat),
          whole = stat(node),
          hosted = stats.map((s, c) =>
            categoryUtility(
              whole,
              stats.map((t, d) => (d === c ? plus(s, single) : t)),
            ),
          ),
          order = hosted
            .map((_, c) => c)
            .sort((a, b) => hosted[b] - hosted[a] || a - b),
          [one, two] = order,
          scores: Partial<Record<Operation, number>> = {
            insert: hosted[one],
            create: categoryUtility(whole, [...stats, single]),
          };
        // With only two children a merge would just repeat the parent.
        if (kids.length > 2)
          scores.merge = categoryUtility(whole, [
            ...stats.filter((_, c) => c !== one && c !== two),
            plus(plus(stats[one], stats[two]), single),
          ]);
        if (kids[one].children.length)
          scores.split = categoryUtility(whole, [
            ...stats.filter((_, c) => c !== one),
            // The row still has to find a host among the promoted children.
            ...bestHost(kids[one].children.map(stat), single, whole, [
              ...stats.filter((_, c) => c !== one),
            ]),
          ]);
        const choice = (["insert", "create", "merge", "split"] as const).reduce(
          (b, op) => ((scores[op] ?? -Infinity) > scores[b]! + 1e-12 ? op : b),
          "insert" as "insert" | "create" | "merge" | "split",
        );
        if (choice === "split") {
          node.children = [
            ...kids.filter((_, c) => c !== one),
            ...kids[one].children,
          ];
          watch("split", scores, node, depth);
          continue;
        }
        if (choice === "create") {
          const fresh = make([i]);
          node.children = [...kids, fresh];
          watch("create", scores, fresh, depth);
          return;
        }
        let next = kids[one];
        if (choice === "merge") {
          next = make(
            [...kids[one].ids, ...kids[two].ids],
            [kids[one], kids[two]],
          );
          node.children = [
            ...kids.filter((_, c) => c !== one && c !== two),
            next,
          ];
        }
        watch(choice, scores, next, depth);
        node = next;
        depth++;
        break;
      }
    }
  };
  return { add, root: () => root! };
}
/** Children of a split concept after the new row joins the one that suits it best. */
function bestHost(parts: Stat[], single: Stat, whole: Stat, others: Stat[]) {
  let best: Stat[] = parts,
    top = -Infinity;
  parts.forEach((p, c) => {
    const trial = parts.map((q, d) => (d === c ? plus(p, single) : q)),
      value = categoryUtility(whole, [...others, ...trial]);
    if (value > top) {
      top = value;
      best = trial;
    }
  });
  return best;
}
/** Concepts at `depth` below the root; shallower leaves count as concepts too. */
export function conceptsAt(root: Concept, depth: number): Concept[] {
  return depth === 0 || !root.children.length
    ? [root]
    : root.children.flatMap((c) => conceptsAt(c, depth - 1));
}
function rowsFrom(points: Point[], input?: Dataset): string[][] {
  const rows =
    input?.kind === "categorical"
      ? input.values
      : points.map((p) => p.features);
  if (
    rows.length !== points.length ||
    rows.some((r) => !r?.length || r.length !== rows[0]!.length)
  )
    throw new Error("모든 행에 같은 개수의 범주형 속성이 필요합니다.");
  return rows as string[][];
}
const said: Record<Exclude<Operation, "leaf">, string> = {
  insert: "가장 잘 맞는 개념에 넣습니다.",
  create: "맞는 개념이 없어 새 개념을 만듭니다.",
  merge: "잘 맞는 두 개념을 하나로 합치고 그 안에 넣습니다.",
  split: "잘 맞는 개념을 없애고 그 하위 개념을 위로 올립니다.",
};
export const cobweb: MoreEngine = (points, o, r, input) => {
  const rows = rowsFrom(points, input),
    n = rows.length,
    say = narrator(r),
    tree = cobwebTree(rows),
    order = rows.map((_, i) => i),
    sequence =
      o.selection === "shuffle" ? shuffle(order, random(o.seed)) : order,
    shown = thinned(n, 100);
  if (!Number.isSafeInteger(o.level) || o.level < 1)
    throw new Error("깊이는 1 이상의 정수여야 합니다.");
  const labels = (compact = false) =>
    steadyLabels(
      conceptsAt(tree.root(), o.level).map((c) => c.ids),
      r.state.labels,
      compact,
    );
  const drawn = () => {
    const nodes: TreeNode[] = [];
    const walk = (c: Concept, parent?: number): number => {
      const node: TreeNode = {
        id: c.id,
        size: c.ids.length,
        height: 0,
        ...(parent === undefined ? {} : { parent }),
      };
      nodes.push(node);
      for (const child of c.children)
        node.height = Math.max(node.height, walk(child, c.id) + 1);
      return node.height;
    };
    walk(tree.root());
    return nodes;
  };
  const quality = () => {
    const root = tree.root();
    return root.children.length
      ? categoryUtility(stat(root), root.children.map(stat))
      : 0;
  };
  sequence.forEach((i, step) => {
    const counts: Record<string, number> = {},
      visible = shown(step) || step < 6;
    tree.add(i, (operation, scores, concept, depth) => {
      counts[operation] = (counts[operation] ?? 0) + 1;
      // The top level decides the clusters; deeper levels are recorded at the leaf.
      if (!visible || operation === "leaf" || depth >= o.level) return;
      const names = {
        insert: "넣기",
        create: "만들기",
        merge: "합치기",
        split: "쪼개기",
      };
      const other = concept.ids.filter((j) => j !== i);
      say(
        operation === "create" ? "expand" : operation,
        operation,
        `${said[operation]} 효용 ${scores[operation]!.toFixed(3)}`,
        {
          focus: [i, ...other],
          ...(operation === "split" ? { labels: labels() } : {}),
        },
        {
          table: {
            title: "네 가지 선택의 범주 효용",
            columns: ["선택", "효용"],
            rows: (Object.keys(names) as (keyof typeof names)[]).map((op) => [
              names[op],
              scores[op] === undefined ? "해당 없음" : scores[op]!,
            ]),
          },
        },
      );
    });
    if (!visible) return;
    const root = tree.root();
    say(
      step ? "assign" : "initialize",
      "placed",
      step
        ? `${step + 1}번째 행이 자리를 잡았습니다. 맨 위 개념 ${Math.max(1, root.children.length)}개`
        : "첫 행으로 개념 하나를 만듭니다.",
      {
        labels: labels(),
        focus: [i],
        tree: drawn(),
        metric: [...r.state.metric, quality()],
        metricName: "맨 위 분할의 범주 효용",
      },
      { facts: { "읽은 행": step + 1, "맨 위 개념": root.children.length } },
    );
  });
  const concepts = conceptsAt(tree.root(), o.level);
  const typical = (c: Concept, j: number) => {
    const [value, count] = [...c.counts[j]].sort((a, b) => b[1] - a[1])[0];
    return `${value} ${Math.round((100 * count) / c.ids.length)}%`;
  };
  say(
    "finish",
    "done",
    `깊이 ${o.level}의 개념 ${concepts.length}개를 군집으로 읽습니다.`,
    { labels: labels(true), focus: [] },
    {
      table: {
        title: "개념마다 가장 흔한 값",
        columns: [
          "크기",
          ...rows[0].slice(0, 6).map((_, j) => `속성 ${j + 1}`),
        ],
        rows: concepts.map((c) => [
          c.ids.length,
          ...rows[0].slice(0, 6).map((_, j) => typical(c, j)),
        ]),
      },
    },
    { concepts: concepts.length },
  );
};
