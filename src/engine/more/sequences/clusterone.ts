/**
 * ClusterONE: T. Nepusz, H. Yu & A. Paccanaro (2012), Detecting Overlapping Protein Complexes
 * in Protein-Protein Interaction Networks. Nature Methods 9, 471–472.
 * From the busiest node without a complex a group grows and shrinks, one greedy step at a
 * time, as long as its cohesiveness w_in/(w_in + w_bound + p·|V|) rises. Small and thin groups
 * are dropped; groups whose overlap score ω = |A∩B|²/(|A||B|) reaches the threshold are
 * joined. Follows the source of the authors' Java program (ntamas/cl1); its output was not compared:
 * equally good nodes enter or leave together, nodes that hold the group together stay, and
 * joined groups are the connected parts of the overlap graph.
 * Left out: haircut, fluffing, k-core filter, the p-value of a complex and the automatic
 * density threshold.
 */
import type { MoreEngine } from "../spec";
import type { SparseGraph } from "../../algorithms/communityCommon";
import { graphIntro, openGraph, pacer } from "../graph/common";
import { cover, coverText, linksInto, strongest } from "../community/common";
import { disjoint, UNSEEN } from "../kit";
import { whole } from "../density/common";

export interface Weights {
  inside: number;
  border: number;
  size: number;
}
export const cohesiveness = (w: Weights, penalty: number) => {
  const all = w.inside + w.border + penalty * w.size;
  return all > 0 ? w.inside / all : 0;
};
export const overlapScore = (a: number[], b: number[]) => {
  const own = new Set(a),
    both = b.filter((i) => own.has(i)).length;
  return (both * both) / (a.length * b.length);
};
export const densityOf = (inside: number, size: number) =>
  size > 1 ? (2 * inside) / (size * (size - 1)) : 0;
export interface Move {
  members: number[];
  nodes: number[];
  added: boolean;
  before: number;
  after: number;
}
/** Group grown from one node, with every accepted move reported. */
export function growComplex(
  g: SparseGraph,
  seed: number,
  penalty: number,
  minDensity: number,
  onMove?: (move: Move) => void,
) {
  const own = new Set([seed]),
    into = new Map<number, number>(),
    loopless = g.adjacency.map((row, i) => {
      let s = 0;
      row.forEach((w, j) => (s += j === i ? 0 : w));
      return s;
    });
  const state: Weights = { inside: 0, border: loopless[seed], size: 1 };
  const touch = (i: number, sign: number) =>
    g.adjacency[i].forEach((w, j) => {
      if (j !== i) into.set(j, (into.get(j) ?? 0) + sign * w);
    });
  touch(seed, 1);
  const after = (i: number, sign: 1 | -1): Weights => {
    const w = into.get(i) ?? 0;
    return {
      inside: state.inside + sign * w,
      // Links into the group stop being border links, the others start to be.
      border: state.border + sign * (loopless[i] - 2 * w),
      size: state.size + sign,
    };
  };
  /** Would the group fall apart without this node? */
  const holds = (i: number) => {
    const rest = [...own].filter((j) => j !== i),
      seen = new Set(rest.slice(0, 1)),
      stack = [...seen];
    while (stack.length)
      g.adjacency[stack.pop()!].forEach((_, j) => {
        if (j !== i && own.has(j) && !seen.has(j)) {
          seen.add(j);
          stack.push(j);
        }
      });
    return seen.size < rest.length;
  };
  for (let budget = 20 * g.adjacency.length + 100; budget > 0; budget--) {
    const now = cohesiveness(state, penalty),
      needed = (minDensity * (state.size + 1) * state.size) / 2 - state.inside;
    let best = now,
      nodes: number[] = [],
      added = true;
    const border = [...into]
      .filter(([j, w]) => !own.has(j) && w > 1e-12)
      .map(([j]) => j)
      .sort((a, b) => a - b);
    for (const j of border) {
      if (state.size >= 4 && into.get(j)! < needed) continue;
      const v = cohesiveness(after(j, 1), penalty);
      if (v > best + 1e-12) {
        best = v;
        nodes = [j];
      } else if (v > now + 1e-12 && Math.abs(v - best) <= 1e-12) nodes.push(j);
    }
    if (own.size > 1)
      for (const i of [...own].sort((a, b) => a - b)) {
        const v = cohesiveness(after(i, -1), penalty);
        if (v < now + 1e-12 || v < best - 1e-12 || holds(i)) continue;
        // Leaving wins a tie against joining.
        if (v > best + 1e-12 || added) {
          best = Math.max(best, v);
          nodes = [];
          added = false;
        }
        nodes.push(i);
      }
    if (!nodes.length) break;
    for (const i of nodes) {
      Object.assign(state, after(i, added ? 1 : -1));
      if (added) own.add(i);
      else own.delete(i);
      touch(i, added ? 1 : -1);
    }
    const reached = cohesiveness(state, penalty);
    onMove?.({ members: [...own], nodes, added, before: now, after: reached });
    if (!own.size) break;
  }
  return {
    members: [...own].sort((a, b) => a - b),
    density: densityOf(state.inside, own.size),
    cohesion: cohesiveness(state, penalty),
  };
}
/** Unions of the groups that are linked by overlap scores of at least `threshold`. */
export function joinOverlapping(groups: number[][], threshold: number) {
  const sets = disjoint(groups.length);
  groups.forEach((a, x) =>
    groups.slice(0, x).forEach((b, y) => {
      const v = overlapScore(a, b);
      if (v > 0 && v >= threshold) sets.union(x, y);
    }),
  );
  const parts = new Map<number, number[]>();
  groups.forEach((_, x) =>
    parts.set(sets.find(x), [...(parts.get(sets.find(x)) ?? []), x]),
  );
  return [...parts.values()].map((from) => ({
    from,
    members: [...new Set(from.flatMap((x) => groups[x]))].sort((a, b) => a - b),
  }));
}
export const clusterOne: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    least = whole(o.minSize, 1, "최소 노드 수"),
    { cost: penalty, threshold, densityThreshold } = o;
  if (!(penalty >= 0) || !(threshold >= 0) || !(densityThreshold >= 0))
    throw new Error("벌점, 밀도, 겹침 기준은 0 이상이어야 합니다.");
  const links = graph.adjacency.map(
      (row, i) => [...row.keys()].filter((j) => j !== i).length,
    ),
    order = links.map((_, i) => i).sort((a, b) => links[b] - links[a] || a - b),
    show = pacer(n, 90),
    covered = new Set<number>();
  let groups: number[][] = [],
    labels = Array(n).fill(UNSEEN) as number[],
    thin = 0;
  const facts = () => ({
    복합체: groups.length,
    "복합체에 든 노드": covered.size,
    "버린 모임": thin,
  });
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  for (const seed of order) {
    if (covered.has(seed)) continue;
    const c = groups.length;
    if (show())
      say(
        "initialize",
        "seed",
        `아직 복합체에 들지 않은 노드 가운데 이웃이 가장 많은 ${seed + 1}번(${links[seed]}개)에서 시작합니다.`,
        {
          labels: labels.map((l, i) => (i === seed ? c : l)),
          focus: [seed],
        },
        { facts: { ...facts(), 응집도: 0 } },
      );
    const grown = growComplex(
      graph,
      seed,
      penalty,
      densityThreshold,
      ({ members, nodes, added, before, after }) => {
        if (!show()) return;
        const view = [...labels];
        members.forEach((i) => (view[i] = c));
        const names = nodes.map((i) => i + 1).join(", ");
        say(
          added ? "expand" : "prune",
          added ? "grow" : "leave",
          added
            ? `응집도를 가장 많이 올리는 ${names}번 노드를 넣습니다. ${before.toFixed(3)} → ${after.toFixed(3)}`
            : `빼면 응집도가 더 오르는 ${names}번 노드를 내보냅니다. ${before.toFixed(3)} → ${after.toFixed(3)}`,
          { labels: view, focus: members },
          { facts: { ...facts(), 응집도: after, 크기: members.length } },
        );
      },
    );
    const small = grown.members.length < least,
      kept = !small && grown.density >= densityThreshold;
    if (kept) {
      groups.push(grown.members);
      grown.members.forEach((i) => covered.add(i));
      covered.add(seed);
    } else thin++;
    labels = strongest(groups, n, linksInto(graph, groups), UNSEEN);
    if (kept || show())
      say(
        kept ? "extract" : "defer",
        kept ? "complex" : "drop",
        kept
          ? `더 나아지지 않아 노드 ${grown.members.length}개를 ${groups.length}번째 복합체로 둡니다. 응집도 ${grown.cohesion.toFixed(3)}, 밀도 ${grown.density.toFixed(2)}`
          : small
            ? `노드가 ${grown.members.length}개에서 멈춰 복합체로 보지 않습니다.`
            : `밀도 ${grown.density.toFixed(2)}가 기준보다 낮아 버립니다.`,
        { labels, focus: grown.members },
        { facts: facts() },
      );
  }
  const joined = joinOverlapping(groups, threshold);
  if (joined.length < groups.length)
    for (const { from, members } of joined) {
      if (from.length < 2) continue;
      say(
        "merge",
        "overlap",
        `겹침 점수가 ${threshold} 이상인 복합체 ${from.length}개를 노드 ${members.length}개짜리 하나로 합칩니다.`,
        {
          labels: labels.map((l) => (from.includes(l) ? from[0] : l)),
          focus: members,
        },
        { facts: facts() },
      );
      labels = labels.map((l) => (from.includes(l) ? from[0] : l));
    }
  groups = joined.map((v) => v.members);
  const result = cover(groups, n, linksInto(graph, groups));
  say(
    "finish",
    "done",
    coverText(result),
    {
      labels: result.labels,
      responsibilities: result.responsibilities,
      focus: [],
    },
    {
      table: result.table,
      facts: {
        복합체: groups.length,
        "둘 이상에 속함": result.shared,
        미소속: result.outside,
      },
    },
    { complexes: groups.length, overlapping: result.shared },
  );
};
