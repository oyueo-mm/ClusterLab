/**
 * Minimax linkage: J. Bien, R. Tibshirani (2011), Hierarchical Clustering With Prototypes
 * via Minimax Linkage. JASA 106(495), 1075–1084. The distance between two clusters is the
 * radius of the smallest ball centred at one of their own points that covers both.
 *
 * The closest pair is merged directly; the authors' protoclust package finds the same merges
 * through a nearest-neighbour chain. With tied distances the two may differ.
 */
import type { MoreEngine } from "../spec";
import { narrator, projector, rowsOf, wholeK } from "../kit";
import { dendrogram, steadyLabels, thinned } from "../hierarchy/common";
import { ball, distanceMatrix, range } from "./common";

export interface MinimaxMerge {
  /** Slots of the merged clusters; the union stays in slot `a`. */
  a: number;
  b: number;
  height: number;
  prototype: number;
  members: number[];
}
export function minimaxTree(rows: number[][]): MinimaxMerge[] {
  const n = rows.length,
    // far[c][i]: distance from point i to the farthest member of cluster c.
    far = distanceMatrix(rows),
    link = far.map((row) => Float64Array.from(row)),
    members = range(n).map((i) => [i]),
    alive = range(n),
    near = new Int32Array(n).fill(-1),
    merges: MinimaxMerge[] = [];
  const radius = (a: number, b: number) => {
    let best = Infinity,
      who = -1;
    const fa = far[a],
      fb = far[b];
    for (const side of [members[a], members[b]])
      for (const i of side) {
        const v = fa[i] > fb[i] ? fa[i] : fb[i];
        if (v < best || (v === best && i < who)) {
          best = v;
          who = i;
        }
      }
    return { best, who };
  };
  const closest = (a: number) => {
    let best = -1;
    for (const b of alive)
      if (b !== a && (best < 0 || link[a][b] < link[a][best])) best = b;
    near[a] = best;
  };
  alive.forEach(closest);
  while (alive.length > 1) {
    let a = alive[0];
    for (const c of alive) if (link[c][near[c]] < link[a][near[a]]) a = c;
    let b = near[a];
    if (b < a) [a, b] = [b, a];
    const { best, who } = radius(a, b);
    members[a] = [...members[a], ...members[b]];
    members[b] = [];
    for (let i = 0; i < n; i++) far[a][i] = Math.max(far[a][i], far[b][i]);
    alive.splice(alive.indexOf(b), 1);
    merges.push({
      a,
      b,
      height: best,
      prototype: who,
      members: members[a],
    });
    for (const c of alive)
      if (c !== a) link[a][c] = link[c][a] = radius(a, c).best;
    for (const c of alive)
      if (c === a || near[c] === a || near[c] === b) closest(c);
      else if (link[c][a] < link[c][near[c]]) near[c] = a;
  }
  return merges;
}
export const minimax: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    at = projector(points, rows),
    say = narrator(r),
    byHeight = o.selection === "height";
  if (byHeight && !(o.epsilon >= 0))
    throw new Error("자를 반경은 0 이상이어야 합니다.");
  say("initialize", "start", "점마다 자기 자신이 대표인 군집으로 시작합니다.");
  const merges = minimaxTree(rows),
    tree = dendrogram(n),
    node = range(n),
    shown = thinned(merges.length, n > 200 ? 60 : 120);
  /** Clusters after `steps` merges, with their prototypes and radii. */
  const after = (steps: number) => {
    const now = new Map(
      range(n).map((i) => [i, { ids: [i], prototype: i, height: 0 }]),
    );
    for (const m of merges.slice(0, steps)) {
      now.delete(m.b);
      now.set(m.a, {
        ids: m.members,
        prototype: m.prototype,
        height: m.height,
      });
    }
    return [...now.values()];
  };
  const picture = (groups: ReturnType<typeof after>, labels: number[]) => ({
    centers: groups.map((g) => ({
      ...at(rows[g.prototype]),
      id: g.prototype,
      label: labels[g.prototype],
    })),
    curves: groups
      .filter((g) => g.height > 0)
      .sort((x, y) => y.height - x.height)
      .slice(0, 32)
      .map((g) => ({
        points: ball(rows[g.prototype], g.height, at),
        label: labels[g.prototype],
      })),
  });
  merges.forEach((m, i) => {
    node[m.a] = tree.join(node[m.a], node[m.b], m.height);
    if (!shown(i)) return;
    const groups = after(i + 1).filter((g) => g.ids.length > 1),
      labels = steadyLabels(
        groups.map((g) => g.ids),
        r.state.labels,
      ),
      { centers, curves } = picture(groups, labels);
    say(
      "merge",
      "ball",
      `가장 작은 공으로 덮이는 두 군집을 합칩니다. 반경 ${m.height.toFixed(3)}`,
      {
        labels,
        centers,
        focus: [m.prototype],
        tree: tree.nodes,
        metric: merges.slice(0, i + 1).map((v) => v.height),
        metricName: "병합 높이(덮는 반경)",
      },
      {
        curves,
        facts: {
          군집: n - i - 1,
          "덮는 반경": m.height,
          "묶인 점": m.members.length,
        },
      },
    );
  });
  const steps = byHeight
      ? merges.filter((m) => m.height <= o.epsilon).length
      : n - wholeK(o, n),
    groups = after(steps),
    labels = steadyLabels(
      groups.map((g) => g.ids),
      r.state.labels,
      true,
    ),
    { centers, curves } = picture(groups, labels),
    widest = Math.max(...groups.map((g) => g.height));
  say(
    "extract",
    "cut",
    `나무를 군집 ${groups.length}개에서 자릅니다. 모든 점이 자기 대표에서 ${widest.toFixed(3)} 안에 있습니다.`,
    { labels, centers, focus: [] },
    {
      curves,
      facts: { 군집: groups.length, "가장 큰 반경": widest },
      table: {
        title: "군집의 대표점",
        columns: ["군집", "대표 행", "크기", "반경"],
        rows: groups
          .map((g) => [
            labels[g.prototype] + 1,
            g.prototype + 1,
            g.ids.length,
            +g.height.toFixed(4),
          ])
          .sort((x, y) => x[0] - y[0])
          .slice(0, 24),
      },
    },
    { clusters: groups.length, radius: widest },
  );
};
