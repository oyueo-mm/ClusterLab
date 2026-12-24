/**
 * DeepECT — Mautz, Plant & Böhm (2019/2020), DeepECT: The Deep Embedded Cluster Tree.
 * A binary cluster tree in an autoencoder's latent space, grown while the network trains.
 * Objective = reconstruction + node-center loss (each leaf center moves to the mean of its
 * batch rows; no gradient to the network) + data-compression loss (rows move to their node's
 * center, but only along the line between the node and its sibling, so other structure survives).
 * Inner centers are weighted means of their children, weights follow w ← (w + batch count)/2,
 * and a node whose weight falls below 0.1 is removed. The leaf with the largest squared-distance
 * sum is split by 2-Means. Loss scaling follows the ClustPy version.
 * Simplified: small tanh network, no augmentation, evenly spaced splits over the first half
 * of training. The flat result undoes the latest splits until K leaves remain.
 */
import type { TreeNode } from "../../types";
import { sqDist } from "../kit";
import type { MoreEngine } from "../spec";
import {
  batches,
  changedShare,
  conclude,
  createAutoencoder,
  latentKMeans,
  nearest,
  open,
  pretrain,
  recorded,
} from "./common";
import {
  adam,
  backward,
  forward,
  outputOf,
  parametersOf,
  squaredError,
  tensorOf,
  type Matrix,
  type Tensor,
} from "./nn";

const PRUNE_BELOW = 0.1;
export interface EctNode {
  id: number;
  parent?: EctNode;
  children?: [EctNode, EctNode];
  center: Tensor;
  weight: number;
}
export const leavesOf = (node: EctNode): EctNode[] =>
  node.children ? node.children.flatMap(leavesOf) : [node];
export const splitsOf = (node: EctNode): EctNode[] =>
  node.children ? [node, ...node.children.flatMap(splitsOf)] : [];
export const centerOf = (node: EctNode) => Array.from(node.center.value);

/** Mean over leaves of ‖μ − batch mean‖ for leaves seen in the batch. Fills leaf gradients. */
export function nodeCenterLoss(z: Matrix, leaves: EctNode[], own: number[]) {
  let loss = 0;
  leaves.forEach((leaf, l) => {
    const rows = z.filter((_, i) => own[i] === l);
    if (!rows.length) return;
    const gap = centerOf(leaf).map(
        (v, j) => v - rows.reduce((s, r) => s + r[j], 0) / rows.length,
      ),
      length = Math.hypot(...gap);
    loss += length / leaves.length;
    if (length > 0)
      gap.forEach((v, j) => {
        leaf.center.grad[j] += v / length / leaves.length;
      });
  });
  return loss;
}
/** Σ over inner nodes and their rows of |⟨μ_child − z, unit axis⟩| / (2·splits·rows). */
export function compressionLoss(
  z: Matrix,
  root: EctNode,
  leaves: EctNode[],
  own: number[],
) {
  const splits = splitsOf(root),
    dz = z.map((row) => row.map(() => 0));
  let loss = 0;
  for (const { children } of splits) {
    const [a, b] = children!.map(centerOf),
      length = Math.sqrt(sqDist(a, b));
    if (!(length > 0)) continue;
    const axis = a.map((v, j) => (v - b[j]) / length),
      scale = 1 / (2 * splits.length * z.length);
    children!.forEach((child, side) => {
      const below = new Set(leavesOf(child)),
        center = side ? b : a;
      z.forEach((row, i) => {
        if (!below.has(leaves[own[i]])) return;
        const e = row.reduce((s, v, j) => s + (center[j] - v) * axis[j], 0);
        loss += Math.abs(e) * scale;
        axis.forEach((v, j) => (dz[i][j] -= Math.sign(e) * v * scale));
      });
    });
  }
  return { loss, dz };
}
/** Removes `node`; its sibling takes the parent's place. Returns the root. */
export function pruneNode(root: EctNode, node: EctNode): EctNode {
  const parent = node.parent;
  if (!parent) return root;
  const sibling = parent.children!.find((c) => c !== node)!,
    above = parent.parent;
  sibling.parent = above;
  if (!above) return sibling;
  above.children = above.children!.map((c) => (c === parent ? sibling : c)) as [
    EctNode,
    EctNode,
  ];
  return root;
}
/** Analytic step after every batch: inner centers first (bottom up), then weights. */
export function refreshTree(root: EctNode, leaves: EctNode[], own: number[]) {
  const visit = (node: EctNode): number => {
    let count: number;
    if (node.children) {
      const [a, b] = node.children;
      count = visit(a) + visit(b);
    } else {
      const l = leaves.indexOf(node);
      count = own.reduce((s, v) => s + Number(v === l), 0);
    }
    return count;
  };
  const centers = (node: EctNode) => {
    if (!node.children) return;
    const [a, b] = node.children;
    centers(a);
    centers(b);
    node.center.value.forEach((_, j) => {
      node.center.value[j] =
        (a.weight * a.center.value[j] + b.weight * b.center.value[j]) /
        (a.weight + b.weight);
    });
  };
  centers(root);
  const weigh = (node: EctNode) => {
    if (node.parent) node.weight = 0.5 * node.weight + 0.5 * visit(node);
    node.children?.forEach(weigh);
  };
  weigh(root);
}
export const deepect: MoreEngine = (points, o, recorder, input) => {
  if (!Number.isSafeInteger(o.maxClusters) || o.maxClusters < 1)
    throw new Error("가장 많은 잎 수는 1 이상의 정수여야 합니다.");
  const session = open(points, o, recorder, input),
    { x, n, d, k, rng, say } = session,
    ae = createAutoencoder(d, o.hidden, o.latent, rng);
  pretrain(session, ae, o);
  const network = parametersOf(ae.encoder, ae.decoder),
    optimizer = adam(network, o.learningRate),
    limit = Math.min(n, Math.max(k, o.maxClusters)),
    interval = Math.max(1, Math.floor(o.epochs / 2 / Math.max(1, limit - 1)));
  let z = outputOf(ae.encoder, x),
    nextId = 1;
  const whole = z[0].map((_, j) => z.reduce((s, r) => s + r[j] / n, 0));
  let root: EctNode = { id: 0, center: tensorOf([whole]), weight: 1 };
  /** Leaf ids keep their colour; a split gives the new half the next free number. */
  const colour = new Map<EctNode, number>([[root, 0]]);
  const assignment = () => {
    const leaves = leavesOf(root),
      centers = leaves.map(centerOf);
    return { leaves, own: z.map((row) => nearest(row, centers)) };
  };
  const labelsNow = () => {
    const { leaves, own } = assignment();
    return own.map((l) => colour.get(leaves[l])!);
  };
  const paint = () => {
    const out: Matrix = [];
    leavesOf(root).forEach((leaf) => (out[colour.get(leaf)!] = centerOf(leaf)));
    // Numbers freed by pruning are reused, so gaps are rare; fill them with the root center.
    return Array.from(out, (row) => row ?? centerOf(root));
  };
  const treeNow = (keep?: Set<EctNode>): TreeNode[] => {
    const { leaves, own } = assignment(),
      rows = new Map(
        leaves.map((leaf, l) => [
          leaf,
          own.flatMap((v, i) => (v === l ? [i] : [])),
        ]),
      ),
      nodes: TreeNode[] = [];
    const visit = (node: EctNode) => {
      const members = leavesOf(node).flatMap((leaf) => rows.get(leaf)!),
        mean = centerOf(node).map((_, j) =>
          members.length
            ? members.reduce((s, i) => s + z[i][j], 0) / members.length
            : 0,
        );
      nodes.push({
        id: node.id,
        ...(node.parent ? { parent: node.parent.id } : {}),
        size: members.length,
        // Spread around the mean never grows when a node is divided.
        height: Math.sqrt(members.reduce((s, i) => s + sqDist(z[i], mean), 0)),
        selected: keep ? keep.has(node) : !node.children,
      });
      node.children?.forEach(visit);
    };
    visit(root);
    return nodes;
  };
  let labels = z.map(() => 0);
  say(
    "initialize",
    "root",
    "모든 점을 뿌리 하나에 담습니다.",
    { labels, tree: treeNow(), metric: [], metricName: "학습 손실" },
    { embeddingCenters: paint(), facts: { "잎 수": 1 } },
  );
  const grow = () => {
    const { leaves, own } = assignment();
    let chosen = -1,
      most = 0;
    leaves.forEach((leaf, l) => {
      const center = centerOf(leaf),
        spread = z.reduce(
          (s, row, i) => s + (own[i] === l ? sqDist(row, center) : 0),
          0,
        );
      if (spread > most && own.filter((v) => v === l).length > 1) {
        most = spread;
        chosen = l;
      }
    });
    if (chosen < 0) return false;
    const members = own.flatMap((v, i) => (v === chosen ? [i] : [])),
      halves = latentKMeans(
        members.map((i) => z[i]),
        2,
        o.seed + nextId,
      ).at(-1)!;
    if (halves.centers.length < 2) return false;
    const node = leaves[chosen];
    node.children = halves.centers.map((c) => ({
      id: nextId++,
      parent: node,
      center: tensorOf([c]),
      weight: 1,
    })) as [EctNode, EctNode];
    const taken = new Set(leavesOf(root).map((leaf) => colour.get(leaf)));
    colour.set(node.children[0], colour.get(node)!);
    taken.add(colour.get(node)!);
    let free = 0;
    while (taken.has(free)) free++;
    colour.set(node.children[1], free);
    labels = labelsNow();
    say(
      "split",
      "grow",
      `가장 넓게 퍼진 잎을 둘로 나눕니다. 점 ${members.length}개`,
      { labels, focus: members, tree: treeNow() },
      {
        embeddingCenters: paint(),
        facts: { "잎 수": leaves.length + 1, "나눈 잎의 거리 제곱합": most },
      },
    );
    return true;
  };
  const losses: number[] = [];
  for (let epoch = 0; epoch < o.epochs; epoch++) {
    if (epoch % interval === 0 && leavesOf(root).length < limit) grow();
    let loss = 0;
    for (const ids of batches(n, rng)) {
      const rows = ids.map((i) => x[i]),
        encoded = forward(ae.encoder, rows),
        latent = encoded[encoded.length - 1],
        leaves = leavesOf(root),
        centers = leaves.map(centerOf),
        own = latent.map((row) => nearest(row, centers)),
        nc = nodeCenterLoss(latent, leaves, own),
        dc = compressionLoss(latent, root, leaves, own),
        decoded = forward(ae.decoder, latent),
        rebuilt = squaredError(rows, decoded[decoded.length - 1], false);
      backward(ae.decoder, decoded, rebuilt.grad).forEach((row, i) =>
        row.forEach((v, j) => (dc.dz[i][j] += v)),
      );
      backward(ae.encoder, encoded, dc.dz);
      optimizer.step([...network, ...leaves.map((leaf) => leaf.center)]);
      loss += ((rebuilt.loss + nc + dc.loss) * ids.length) / n;
      refreshTree(root, leaves, own);
      const all = (node: EctNode): EctNode[] => [
        node,
        ...(node.children?.flatMap(all) ?? []),
      ];
      const attached = (node: EctNode): boolean =>
        node === root ||
        (!!node.parent?.children?.includes(node) && attached(node.parent));
      for (const node of all(root).filter((v) => v.weight < PRUNE_BELOW)) {
        if (!attached(node) || node === root) continue;
        const gone = leavesOf(node).length;
        root = pruneNode(root, node);
        z = outputOf(ae.encoder, x);
        labels = labelsNow();
        say(
          "prune",
          "prune",
          `점이 거의 오지 않는 잎 ${gone}개를 지웁니다.`,
          { labels, focus: [], tree: treeNow() },
          {
            embedding: z,
            embeddingCenters: paint(),
            facts: { "잎 수": leavesOf(root).length },
          },
        );
      }
    }
    losses.push(loss);
    if (!recorded(epoch + 1, o.epochs)) continue;
    z = outputOf(ae.encoder, x);
    const next = labelsNow(),
      moved = changedShare(next, labels);
    labels = next;
    say(
      moved ? "assign" : "prototype",
      "train",
      moved
        ? `잎과 점을 함께 옮기니 점 ${Math.round(moved * n)}개의 잎이 바뀝니다.`
        : "갈라진 두 가지를 잇는 방향으로만 점을 모읍니다.",
      { labels, focus: [], tree: treeNow(), metric: [...losses] },
      {
        embedding: z,
        embeddingCenters: paint(),
        facts: {
          "군집 학습": epoch + 1,
          "잎 수": leavesOf(root).length,
          "학습 손실": loss,
        },
      },
    );
  }
  z = outputOf(ae.encoder, x);
  // Undo the newest splits first: child ids grow with the time of the split.
  let kept = leavesOf(root);
  while (kept.length > k) {
    const newest = splitsOf(root)
      .filter((s) => s.children!.every((c) => kept.includes(c)))
      .sort((a, b) => b.children![0].id - a.children![0].id)[0];
    const [a, b] = newest.children!;
    kept = [...kept.filter((v) => v !== a && v !== b), newest];
    const { leaves, own } = assignment(),
      group = new Map<EctNode, number>();
    kept.forEach((node) => {
      const shade = Math.min(
        ...leavesOf(node).map((leaf) => colour.get(leaf)!),
      );
      leavesOf(node).forEach((leaf) => group.set(leaf, shade));
    });
    labels = own.map((l) => group.get(leaves[l])!);
    say(
      "extract",
      "cut",
      `가장 늦게 나눈 가지부터 되돌려 ${kept.length}개를 남깁니다.`,
      { labels, focus: [], tree: treeNow(new Set(kept)) },
      {
        embedding: z,
        embeddingCenters: undefined,
        facts: { "남긴 가지": kept.length },
      },
    );
  }
  const total = Math.max(...labels) + 1,
    means = Array.from({ length: total }, (_, l) => {
      const rows = z.filter((_, i) => labels[i] === l);
      return whole.map((_, j) =>
        rows.length ? rows.reduce((s, r) => s + r[j], 0) / rows.length : 0,
      );
    });
  conclude(session, labels, means);
};
