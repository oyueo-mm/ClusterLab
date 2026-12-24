/**
 * SHADE — Beer, Weber, Miklautz, Leiber, Durani, Böhm & Plant (2024), SHADE: Deep Density-based
 * Clustering. The density-connectivity distance of two rows is the largest step on the best chain
 * of mutual reachability distances between them, i.e. the height at which they join in the
 * single-linkage tree (dc-tree). The autoencoder is trained so that squared latent distances equal
 * these distances of the original rows, plus reconstruction. Clusters and noise are then read from
 * the dc-tree of the latent rows: branches with fewer than minPts rows are cut off, and the
 * most stable remaining nodes become clusters.
 * Follows the authors' code in ClustPy: loss mean (‖z−z'‖² − d_dc)², full dc-tree of the data,
 * no pretraining needed, core distance = distance to the minPts-th row counting the row itself.
 * Simplified: small tanh network; smaller branches than `minSize` are cut (ClustPy: minPts).
 * While training, the tree of the current latent rows is read a few times only to show the
 * clusters it would give at that moment; nothing of that feeds back into training.
 */
import { UNSEEN, sqDist } from "../kit";
import type { MoreEngine } from "../spec";
import type { Edge, TreeNode } from "../../types";
import { batches, createAutoencoder, pretrain, recorded } from "../deep/common";
import { matchLabels } from "../deep/deepcluster";
import {
  adam,
  backward,
  forward,
  outputOf,
  parametersOf,
  squaredError,
  type Matrix,
} from "../deep/nn";
import { clusterMeans, openFlat } from "./common";

const BATCH = 60;
export interface DcNode {
  id: number;
  height: number;
  members: number[];
  children?: [DcNode, DcNode];
}
export interface DcTree {
  root: DcNode;
  edges: Edge[];
}
/** Prim's spanning tree on mutual reachability, joined from the shortest edge up. */
export function dcTree(rows: Matrix, minPts: number): DcTree {
  const n = rows.length,
    m = Math.min(minPts, n),
    distance = rows.map((a) => rows.map((b) => Math.sqrt(sqDist(a, b)))),
    core = distance.map((row) => [...row].sort((a, b) => a - b)[m - 1]),
    near = new Array<number>(n).fill(Infinity),
    from = new Array<number>(n).fill(0),
    done = new Array<boolean>(n).fill(false),
    edges: Edge[] = [];
  let u = 0;
  done[0] = true;
  for (let t = 1; t < n; t++) {
    let next = -1;
    for (let v = 0; v < n; v++) {
      if (done[v]) continue;
      const reach = Math.max(distance[u][v], core[u], core[v]);
      if (reach < near[v]) {
        near[v] = reach;
        from[v] = u;
      }
      if (next < 0 || near[v] < near[next]) next = v;
    }
    edges.push({ a: from[next], b: next, weight: near[next] });
    done[next] = true;
    u = next;
  }
  edges.sort((a, b) => a.weight! - b.weight!);
  const node: DcNode[] = rows.map((_, i) => ({
    id: i,
    height: 0,
    members: [i],
  }));
  let root = node[0];
  edges.forEach(({ a, b, weight }, t) => {
    const children: [DcNode, DcNode] = [node[a], node[b]];
    root = {
      id: n + t,
      height: weight!,
      members: [...children[0].members, ...children[1].members],
      children,
    };
    root.members.forEach((i) => (node[i] = root));
  });
  return { root, edges };
}
/** Height at which each pair joins: the density-connectivity distance. */
export function dcDistances({ root }: DcTree): Matrix {
  const n = root.members.length,
    out = Array.from({ length: n }, () => new Array<number>(n).fill(0)),
    stack = [root];
  while (stack.length) {
    const { children, height } = stack.pop()!;
    if (!children) continue;
    for (const i of children[0].members)
      for (const j of children[1].members) out[i][j] = out[j][i] = height;
    stack.push(...children);
  }
  return out;
}
interface Branch {
  id: number;
  /** Where the branch appears, going down, and where it splits or falls apart. */
  birth: number;
  members: number[];
  height: number;
  stability: number;
  children: Branch[];
}
/** Cuts off small branches, then keeps the set of disjoint branches with the largest stability. */
export function extractClusters(tree: DcTree, minSize: number) {
  const n = tree.root.members.length,
    inverse = (h: number) => 1 / Math.max(h, 1e-9);
  const condense = (start: DcNode, birth: number): Branch => {
    let node = start;
    // Follow the only large side while the other one is too small to count.
    while (node.children) {
      const large = node.children.filter((c) => c.members.length >= minSize);
      if (large.length !== 1) break;
      node = large[0];
    }
    const split = node.children?.every((c) => c.members.length >= minSize),
      branch: Branch = {
        id: start.id,
        birth,
        members: start.members,
        height: node.height,
        stability: Number.isFinite(birth)
          ? (inverse(node.height) - inverse(birth)) * start.members.length
          : 0,
        children: split
          ? node.children!.map((c) => condense(c, node.height))
          : [],
      };
    return branch;
  };
  const top = condense(tree.root, Infinity);
  const choose = (b: Branch): { score: number; kept: Branch[] } => {
    const below = b.children.map(choose),
      score = below.reduce((s, c) => s + c.score, 0);
    // ClustPy compares with the children's own stabilities; the best sum below is HDBSCAN's rule.
    return !below.length || b.stability >= score
      ? { score: b.stability, kept: [b] }
      : { score, kept: below.flatMap((c) => c.kept) };
  };
  const kept = n < minSize ? [] : choose(top).kept,
    labels = new Array<number>(n).fill(kept.length ? -1 : 0);
  kept.forEach((b, c) => b.members.forEach((i) => (labels[i] = c)));
  const nodes: TreeNode[] = [];
  const list = (b: Branch, parent?: number) => {
    nodes.push({
      id: b.id,
      parent,
      size: b.members.length,
      height: b.height,
      stability: b.stability,
      selected: kept.includes(b),
      members: b.members,
    });
    b.children.forEach((c) => list(c, b.id));
  };
  list(top);
  return { labels, nodes, count: Math.max(1, kept.length) };
}
/** mean over all pairs (‖z_i−z_j‖² − target_ij)². Returns dL/dz. */
export function densityLoss(
  z: Matrix,
  target: (i: number, j: number) => number,
) {
  const n = z.length,
    width = z[0].length,
    scale = 2 / (n * n),
    dz = z.map(() => new Array<number>(width).fill(0));
  let loss = 0;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const gap = sqDist(z[i], z[j]) - target(i, j),
        slope = 4 * scale * gap;
      loss += scale * gap * gap;
      for (let a = 0; a < width; a++) {
        const g = slope * (z[i][a] - z[j][a]);
        dz[i][a] += g;
        dz[j][a] -= g;
      }
    }
  return { loss, dz };
}
export const shade: MoreEngine = (points, o, recorder, input) => {
  if (!Number.isSafeInteger(o.minPts) || o.minPts < 1)
    throw new Error("이웃 수는 1 이상의 정수여야 합니다.");
  if (!Number.isSafeInteger(o.minSize) || o.minSize < 2)
    throw new Error("최소 군집 크기는 2 이상의 정수여야 합니다.");
  if (!(o.lambda >= 0))
    throw new Error("밀도 손실 비중은 0 이상이어야 합니다.");
  const session = openFlat(points, o, recorder, input),
    { x, n, d, rng, say } = session,
    ae = createAutoencoder(d, o.hidden, o.latent, rng);
  pretrain(session, ae, o);
  const tree = dcTree(x, o.minPts),
    target = dcDistances(tree),
    heights = tree.edges.map((e) => e.weight!);
  let labels = x.map(() => UNSEEN),
    z = outputOf(ae.encoder, x);
  const chunk = Math.max(1, Math.ceil(tree.edges.length / 8));
  for (let shown = chunk; ; shown += chunk) {
    const edges = tree.edges.slice(0, shown);
    say(
      "mst",
      "tree",
      `원본에서 빽빽한 곳부터 점을 이어 갑니다. 지금까지 가장 긴 다리는 ${edges.at(-1)!.weight!.toFixed(2)}입니다.`,
      { edges },
      {
        embedding: z,
        facts: {
          "이은 다리": edges.length,
          "가장 긴 다리": edges.at(-1)!.weight!,
        },
        bars: { title: "원본에서 이은 다리 길이", values: heights },
      },
    );
    if (shown >= tree.edges.length) break;
  }
  const optimizer = adam(parametersOf(ae.encoder, ae.decoder), o.learningRate),
    losses: number[] = [];
  const read = () => {
    const now = dcTree(z, o.minPts),
      { labels: fresh, nodes, count } = extractClusters(now, o.minSize);
    let next = fresh;
    if (labels.some((l) => l >= 0)) {
      const size = Math.max(count, ...labels.map((l) => l + 1)),
        name = matchLabels(fresh, labels, size);
      next = fresh.map((l) => (l < 0 ? l : name.get(l)!));
    }
    labels = next;
    return { now, nodes, count };
  };
  for (let epoch = 1; epoch <= o.epochs; epoch++) {
    let density = 0,
      copy = 0;
    for (const ids of batches(n, rng, BATCH)) {
      const rows = ids.map((i) => x[i]),
        encoded = forward(ae.encoder, rows),
        code = encoded[encoded.length - 1],
        decoded = forward(ae.decoder, code),
        rebuilt = squaredError(rows, decoded[decoded.length - 1]),
        { loss, dz } = densityLoss(code, (i, j) => target[ids[i]][ids[j]]);
      const back = backward(ae.decoder, decoded, rebuilt.grad);
      dz.forEach((row, i) =>
        row.forEach((v, a) => (row[a] = o.lambda * v + back[i][a])),
      );
      backward(ae.encoder, encoded, dz);
      optimizer.step();
      density += (loss * ids.length) / n;
      copy += (rebuilt.loss * ids.length) / n;
    }
    losses.push(copy + o.lambda * density);
    if (!recorded(epoch, o.epochs, 30)) continue;
    z = outputOf(ae.encoder, x);
    const before = labels,
      { now, count } = read(),
      moved = labels.reduce((s, l, i) => s + Number(l !== before[i]), 0);
    say(
      moved ? "condense" : "embedding",
      "train",
      moved
        ? `잠재 거리를 다리 길이에 맞춥니다. 지금 나무에서 뽑으면 군집 ${count}개입니다.`
        : "빽빽하게 이어진 점은 가까이, 빈 곳을 건너야 하는 점은 멀리 놓습니다.",
      {
        labels,
        edges: now.edges,
        metric: [...losses],
        metricName: "복원 오차 + 밀도 거리 오차",
      },
      {
        embedding: z,
        facts: {
          "학습 횟수": epoch,
          "밀도 거리 오차": density,
          "복원 오차": copy,
          잡음: labels.filter((l) => l < 0).length,
        },
        bars: {
          title: "잠재 공간에서 이은 다리 길이",
          values: now.edges.map((e) => e.weight!),
        },
      },
    );
  }
  const { now, nodes, count } = read();
  say(
    "condense",
    "condense",
    `${o.minSize}개보다 작은 가지를 잘라 내고 남은 가지의 안정성을 비교합니다.`,
    { tree: nodes, edges: now.edges },
  );
  const used = [...new Set(labels.filter((l) => l >= 0))].sort((a, b) => a - b),
    result = labels.map((l) => (l < 0 ? l : used.indexOf(l)));
  say(
    "finish",
    "done",
    `군집 ${count}개를 얻고 점 ${result.filter((l) => l < 0).length}개는 잡음으로 남깁니다.`,
    { labels: result, edges: [] },
    { embeddingCenters: clusterMeans(z, result, count) },
    { clusters: count },
  );
};
