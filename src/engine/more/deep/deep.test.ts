import { describe, expect, it } from "vitest";
import {
  generateForRecommendation,
  recommendationParams,
  recommendations,
} from "../../../data/recommendations";
import { hartiganDip } from "../../algorithms/dipmeans";
import type { Dataset } from "../../dataset";
import { random } from "../../math";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type State } from "../../types";
import { displayPoints } from "../../dataset";
import { moreIds, type MoreId } from "../ids";
import { sqDist } from "../kit";
import {
  createAutoencoder,
  latentKMeans,
  nearest,
  standardize,
} from "./common";
import { klLoss, softAssignment, targetDistribution } from "./dec";
import {
  balancedSample,
  crossEntropy,
  kmeansRefilled,
  mutualInformation,
  whitenNormalize,
} from "./deepcluster";
import {
  compressionLoss,
  leavesOf,
  nodeCenterLoss,
  pruneNode,
  refreshTree,
  type EctNode,
} from "./deepect";
import { dipLoss, dipMatrix, dipTable, dipWeights } from "./dipdeck";
import { annealing, softKMeansLoss, softMinimum } from "./dkm";
import { CURVE, fuzzyGraph, neighborLoss, planarMixture } from "./n2d";
import {
  adam,
  backward,
  createNet,
  forward,
  outputOf,
  parametersOf,
  rowsFrom,
  squaredError,
  tensor,
  tensorOf,
  type Activation,
  type Matrix,
  type Tensor,
} from "./nn";
import {
  diagonalMixture,
  negativeBound,
  priorTerm,
  responsibilities,
  type MixturePrior,
} from "./vade";
import reference from "./fixtures/reference.json";

const rowsOfNoise = (n: number, d: number, seed: number, size = 1): Matrix => {
  const rng = random(seed);
  return Array.from({ length: n }, () =>
    Array.from({ length: d }, () => size * (2 * rng() - 1)),
  );
};
/** `evaluate` fills `grad` and returns the loss; compared with central differences. */
function checkGradient(tensors: Tensor[], evaluate: () => number, h = 1e-5) {
  tensors.forEach((t) => t.grad.fill(0));
  evaluate();
  const claimed = tensors.map((t) => Float64Array.from(t.grad));
  let largest = 0;
  tensors.forEach((t, k) =>
    t.value.forEach((v, i) => {
      t.value[i] = v + h;
      const up = evaluate();
      t.value[i] = v - h;
      const down = evaluate();
      t.value[i] = v;
      const slope = (up - down) / (2 * h);
      largest = Math.max(largest, Math.abs(slope));
      expect(Math.abs(slope - claimed[k][i])).toBeLessThan(
        1e-6 * (1 + Math.abs(slope)) + 1e-7,
      );
    }),
  );
  // A constant loss would pass the comparison above without testing anything.
  expect(largest).toBeGreaterThan(1e-3);
}
const total = (values: number[]) => values.reduce((a, b) => a + b, 0);
function adjustedRand(a: number[], b: number[]) {
  const pairs = (keys: (number | string)[]) => {
    const m = new Map<number | string, number>();
    keys.forEach((k) => m.set(k, (m.get(k) ?? 0) + 1));
    return total([...m.values()].map((v) => (v * (v - 1)) / 2));
  };
  const same = pairs(a.map((v, i) => `${v},${b[i]}`)),
    left = pairs(a),
    right = pairs(b),
    chance = (left * right) / ((a.length * (a.length - 1)) / 2);
  return (same - chance) / ((left + right) / 2 - chance);
}
function primary(id: MoreId, role = 0) {
  const entry = recommendations[id][role],
    data = generateForRecommendation(id, entry),
    trace = run(id, displayPoints(data), recommendationParams(id, entry), data);
  return { data, trace, end: stateAt(trace, trace.steps.length) };
}
const truth = (data: Dataset) => (data.kind === "numeric" ? data.labels! : []);
const found = (state: State) => new Set(state.labels).size;

describe("neural network module", () => {
  for (const hidden of ["tanh", "linear"] as Activation[])
    it(`backpropagates through ${hidden} layers, parameters and inputs`, () => {
      const net = createNet([3, 5, 4, 2], random(3), hidden),
        input = tensorOf(rowsOfNoise(6, 3, 4)),
        target = rowsOfNoise(6, 2, 5);
      for (const average of [true, false])
        checkGradient([...parametersOf(net), input], () => {
          const pass = forward(net, rowsFrom(input, 3)),
            { loss, grad } = squaredError(target, pass[3], average);
          backward(net, pass, grad).forEach((row, i) =>
            row.forEach((v, j) => (input.grad[i * 3 + j] += v)),
          );
          return loss;
        });
    });
  it("takes Adam's first step of exactly the learning rate and clears gradients", () => {
    const t = tensor(2);
    t.grad.set([5, -0.01]);
    adam([t], 0.1).step();
    expect(t.value[0]).toBeCloseTo(-0.1, 6);
    expect(t.value[1]).toBeCloseTo(0.1, 6);
    expect([...t.grad]).toEqual([0, 0]);
  });
  it("is reproducible from the seed", () => {
    const a = createAutoencoder(4, 8, 2, random(9)),
      b = createAutoencoder(4, 8, 2, random(9)),
      c = createAutoencoder(4, 8, 2, random(10)),
      x = rowsOfNoise(3, 4, 1);
    expect(outputOf(a.encoder, x)).toEqual(outputOf(b.encoder, x));
    expect(outputOf(a.encoder, x)).not.toEqual(outputOf(c.encoder, x));
  });
});

describe("DEC and IDEC", () => {
  it("reproduces the worked example", () => {
    const z = [[0], [2]],
      q = softAssignment(z, [[0], [2]]),
      p = targetDistribution(q);
    expect(q[0][0]).toBeCloseTo(5 / 6);
    expect(p[0][0]).toBeCloseTo(25 / 26);
    const { loss } = klLoss(z, tensorOf([[0], [2]]), p);
    expect(loss).toBeCloseTo(0.081, 3);
    const rebuilt = squaredError([[2]], [[1.5]]).loss;
    expect(rebuilt).toBeCloseTo(0.25);
    expect(rebuilt + 0.1 * loss).toBeCloseTo(0.258, 3);
  });
  it("has the gradient of KL(P‖Q) for encoder and centers, P held fixed", () => {
    const encoder = createNet([4, 5, 2], random(1)),
      centers = tensorOf(rowsOfNoise(3, 2, 2)),
      x = rowsOfNoise(7, 4, 3),
      p = targetDistribution(
        softAssignment(outputOf(encoder, x), rowsFrom(centers, 2)),
      );
    checkGradient([...parametersOf(encoder), centers], () => {
      const pass = forward(encoder, x),
        { loss, dz } = klLoss(pass[2], centers, p);
      backward(encoder, pass, dz);
      return loss;
    });
  });
  it("has the gradient of reconstruction + γ·KL when the decoder stays", () => {
    const { encoder, decoder } = createAutoencoder(4, 6, 2, random(1)),
      centers = tensorOf(rowsOfNoise(3, 2, 2)),
      x = rowsOfNoise(5, 4, 3),
      p = targetDistribution(
        softAssignment(outputOf(encoder, x), rowsFrom(centers, 2)),
      ),
      gamma = 0.7;
    checkGradient([...parametersOf(encoder, decoder), centers], () => {
      const pass = forward(encoder, x),
        z = pass.at(-1)!,
        { loss, dz } = klLoss(z, centers, p, gamma),
        out = forward(decoder, z),
        rebuilt = squaredError(x, out.at(-1)!);
      backward(decoder, out, rebuilt.grad).forEach((row, i) =>
        row.forEach((v, j) => (dz[i][j] += v)),
      );
      backward(encoder, pass, dz);
      return rebuilt.loss + gamma * loss;
    });
  });
  it("sharpens assignments; IDEC keeps the reconstruction that DEC gives up", () => {
    const confidence = (id: MoreId) => {
      const { trace } = primary(id),
        values = trace.steps.flatMap((s) => {
          const v = s.analysisDelta?.changes.find((c) => c.key === "facts")
            ?.after as Record<string, number> | undefined;
          return v?.["평균 확신"] === undefined ? [] : [v];
        });
      return [values[0], values.at(-1)!];
    };
    const [a, b] = confidence("DEC");
    expect(b["평균 확신"]).toBeGreaterThan(a["평균 확신"]);
    expect(a).not.toHaveProperty("복원 오차");
    const [c, d] = confidence("IDEC");
    expect(d["평균 확신"]).toBeGreaterThan(c["평균 확신"]);
    expect(d["복원 오차"]).toBeLessThan(0.5);
  });
});

describe("VaDE", () => {
  const prior = (): MixturePrior => ({
    weight: tensorOf([[0.2, -0.4, 0.1]]),
    mean: tensorOf(rowsOfNoise(3, 2, 7)),
    logVariance: tensorOf(rowsOfNoise(3, 2, 8, 0.7)),
  });
  it("reproduces the worked example", () => {
    const two: MixturePrior = {
      weight: tensorOf([[0, 0]]),
      mean: tensorOf([[0], [3]]),
      logVariance: tensorOf([[0], [0]]),
    };
    expect(responsibilities([[1]], two)[0][0]).toBeCloseTo(0.818, 3);
    expect(priorTerm([1], [0], [1], two, 1).loss).toBeCloseTo(0.992, 3);
  });
  it("has the gradient of the bound for encoder, decoder and every mixture parameter", () => {
    const encoder = createNet([4, 5, 4], random(1)),
      decoder = createNet([2, 5, 4], random(2)),
      mix = prior(),
      x = rowsOfNoise(5, 4, 3),
      noise = rowsOfNoise(5, 2, 4);
    checkGradient(
      [
        ...parametersOf(encoder, decoder),
        mix.weight,
        mix.mean,
        mix.logVariance,
      ],
      () => negativeBound(x, noise, encoder, decoder, mix),
    );
  });
  it("charges KL(q‖N(0,1)) when the mixture has one standard component", () => {
    const one: MixturePrior = {
        weight: tensorOf([[0]]),
        mean: tensorOf([[0, 0]]),
        logVariance: tensorOf([[0, 0]]),
      },
      m = [0.3, -1.2],
      logS2 = [-0.5, 0.4],
      closed = total(
        m.map((v, j) => 0.5 * (Math.exp(logS2[j]) + v * v - 1 - logS2[j])),
      );
    expect(priorTerm(m, logS2, [0.1, 0.2], one, 1).loss).toBeCloseTo(
      closed,
      12,
    );
  });
  it("starts from the same diagonal mixture as scikit-learn", () => {
    const { points, diag } = reference.mixture,
      { prior: fit } = diagonalMixture(points, 3, 1, 500),
      order = [0, 1, 2].sort(
        (a, b) => fit.mean.value[2 * a] - fit.mean.value[2 * b],
      );
    order.forEach((c, i) => {
      expect(fit.mean.value[2 * c]).toBeCloseTo(diag.means[i][0], 2);
      expect(fit.mean.value[2 * c + 1]).toBeCloseTo(diag.means[i][1], 2);
      expect(Math.exp(fit.logVariance.value[2 * c])).toBeCloseTo(
        diag.covariances[i][0],
        2,
      );
    });
  });
});

describe("DeepCluster", () => {
  it("reproduces the worked example", () => {
    const { loss, grad } = crossEntropy([[Math.log(3), 0]], [0]);
    expect(loss).toBeCloseTo(0.288, 3);
    expect(grad[0][0]).toBeCloseTo(-0.25);
    expect(grad[0][1]).toBeCloseTo(0.25);
    const drawn = balancedSample([0, 0, 0, 1], random(1), 40);
    expect(drawn.filter((i) => i === 3)).toHaveLength(20);
    expect(mutualInformation([0, 0, 1, 1], [1, 1, 0, 0])).toBeCloseTo(1);
  });
  it("has the cross-entropy gradient for network and classifier", () => {
    const net = createNet([3, 5, 4], random(1)),
      head = createNet([4, 3], random(2)),
      x = rowsOfNoise(6, 3, 3);
    checkGradient(parametersOf(net, head), () => {
      const pass = forward(net, x),
        scored = forward(head, pass[2]),
        { loss, grad } = crossEntropy(scored[1], [0, 1, 2, 2, 1, 0]);
      backward(net, pass, backward(head, scored, grad));
      return loss;
    });
  });
  it("whitens and normalises like scikit-learn's PCA, up to rotation", () => {
    const f = whitenNormalize(reference.umap.rows);
    f.forEach((a, i) =>
      f.forEach((b, j) =>
        expect(total(a.map((v, k) => v * b[k]))).toBeCloseTo(
          reference.whitened_gram[i][j],
          8,
        ),
      ),
    );
  });
  it("measures the mutual information scikit-learn measures", () => {
    const { a, b, value } = reference.nmi;
    expect(mutualInformation(a, b)).toBeCloseTo(value, 10);
  });
  it("keeps every cluster occupied when points allow it", () => {
    const f = rowsOfNoise(30, 2, 6);
    for (let seed = 0; seed < 20; seed++)
      expect(new Set(kmeansRefilled(f, 6, random(seed)).labels).size).toBe(6);
  });
});

describe("Deep K-Means", () => {
  it("reproduces the worked example", () => {
    const g = softMinimum([1, 4], Math.log(2) / 3);
    expect(g[0]).toBeCloseTo(2 / 3);
    const at = (alpha: number) =>
      softKMeansLoss([[1]], tensorOf([[0], [3]]), alpha, 1).loss;
    expect(at(Math.log(2) / 3)).toBeCloseTo(2);
    expect(at(1000)).toBeCloseTo(1);
  });
  it("differentiates through the soft minimum", () => {
    const encoder = createNet([4, 5, 2], random(1)),
      centers = tensorOf(rowsOfNoise(3, 2, 2)),
      x = rowsOfNoise(6, 4, 3);
    for (const alpha of [0.1, 2, 9])
      checkGradient([...parametersOf(encoder), centers], () => {
        const pass = forward(encoder, x),
          { loss, dh } = softKMeansLoss(pass[2], centers, alpha, 0.6);
        backward(encoder, pass, dh);
        return loss;
      });
  });
  it("becomes the K-Means objective for large α", () => {
    const h = rowsOfNoise(20, 2, 4),
      c = rowsOfNoise(3, 2, 5),
      hard = total(h.map((row) => sqDist(row, c[nearest(row, c)]))) / 20;
    expect(softKMeansLoss(h, tensorOf(c), 1e5, 1).loss).toBeCloseTo(hard, 8);
  });
  it("anneals as 2^{1/ln(i)²}", () => {
    const a = annealing();
    expect(a).toHaveLength(40);
    expect(a[0]).toBe(0.1);
    expect(a[1] / a[0]).toBeCloseTo(4.232, 2);
    expect(a.every((v, i) => !i || v > a[i - 1])).toBe(true);
  });
});

describe("N2D", () => {
  it("reproduces the worked example", () => {
    const near = 1 / (1 + CURVE.a),
      far = 1 / (1 + CURVE.a * 3 ** (2 * CURVE.b));
    expect(near).toBeCloseTo(0.341, 3);
    expect(far).toBeCloseTo(0.083, 3);
  });
  it("builds the fuzzy graph of umap-learn", () => {
    const { rows, n_neighbors, graph } = reference.umap,
      ours = fuzzyGraph(rows, n_neighbors - 1);
    ours.forEach((row, i) =>
      row.forEach((v, j) => expect(v).toBeCloseTo(graph[i][j], 4)),
    );
  });
  it("has the gradient of the neighbour loss, and training lowers it", () => {
    const graph = fuzzyGraph(reference.umap.rows, 5),
      y = tensorOf(rowsOfNoise(18, 2, 3, 2));
    checkGradient([y], () => neighborLoss(y, graph));
    y.grad.fill(0);
    const before = neighborLoss(y, graph),
      optimizer = adam([y], 0.1);
    for (let t = 0; t < 100; t++) {
      optimizer.step();
      neighborLoss(y, graph);
    }
    expect(neighborLoss(y, graph)).toBeLessThan(before);
  });
  it("fits the mixture scikit-learn fits, with rising likelihood", () => {
    const { points, full } = reference.mixture,
      history = planarMixture(points, 3, 1, 500),
      end = history.at(-1)!,
      parts = [...end.parts].sort((a, b) => a.mean[0] - b.mean[0]);
    expect(end.likelihood).toBeCloseTo(full.likelihood, 4);
    parts.forEach((g, i) => {
      expect(g.mean[0]).toBeCloseTo(full.means[i][0], 2);
      expect(g.weight).toBeCloseTo(full.weights[i], 2);
      expect(g.cov[1]).toBeCloseTo(full.covariances[i][0][1], 2);
    });
    history.forEach((h, t) => {
      if (t)
        expect(h.likelihood).toBeGreaterThanOrEqual(
          history[t - 1].likelihood - 1e-6,
        );
    });
  });
});

describe("DipDECK", () => {
  it("reproduces the worked example", () => {
    const weights = dipWeights([
      [0, 0.5],
      [0.5, 0],
    ]);
    expect(weights[0][0]).toBeCloseTo(2 / 3);
    expect(dipLoss([[1]], [[0], [4]], [0], weights).loss).toBeCloseTo(11 / 12);
  });
  it("has the loss gradient through rows and re-encoded centers", () => {
    const encoder = createNet([4, 5, 2], random(1)),
      x = rowsOfNoise(9, 4, 3),
      weights = dipWeights([
        [0, 0.9, 0.2],
        [0.9, 0, 0.4],
        [0.2, 0.4, 0],
      ]);
    checkGradient(parametersOf(encoder), () => {
      const pass = forward(encoder, x),
        out = pass[2],
        { loss, dz, dc } = dipLoss(
          out.slice(0, 6),
          out.slice(6),
          [0, 1, 2, 0, 1, 2],
          weights,
        );
      backward(encoder, pass, [...dz, ...dc]);
      return loss;
    });
  });
  it("agrees with the p-values of the diptest package", () => {
    const pValue = dipTable(1);
    for (const { values, dip, p } of reference.dips) {
      expect(hartiganDip(values)).toBeCloseTo(dip, 10);
      // 400 draws: three standard errors are 0.075 at most.
      expect(Math.abs(pValue(values) - p)).toBeLessThan(0.08);
    }
  });
  it("tells one group cut in half from two groups", () => {
    const rng = random(5),
      blob = (x: number) =>
        Array.from({ length: 40 }, () => [
          x + (rng() + rng() + rng() - 1.5) * 0.8,
          rng(),
        ]),
      z = [...blob(0), ...blob(4)],
      labels = z.map(([x], i) => (i < 40 ? Number(x > 0) : 2)),
      centers = [0, 1, 2].map((c) => {
        const own = z.filter((_, i) => labels[i] === c);
        return [0, 1].map((j) => total(own.map((r) => r[j])) / own.length);
      }),
      p = dipMatrix(z, centers, labels, dipTable(1));
    expect(p[0][1]).toBeGreaterThan(0.5);
    expect(p[0][2]).toBeLessThan(0.05);
    expect(p[1][2]).toBeLessThan(0.05);
  });
  it("only merges, one pair at a time, and stops with no pair above the threshold", () => {
    const { trace, end } = primary("DipDECK");
    expect(trace.steps.some((s) => s.kind === "merge")).toBe(true);
    end.metric.forEach((v, i) => {
      if (i) expect(v).toBe(end.metric[i - 1] - 1);
    });
  });
});

describe("DeepECT", () => {
  const tree = () => {
    const root: EctNode = { id: 0, center: tensorOf([[5.5]]), weight: 1 },
      left: EctNode = {
        id: 1,
        parent: root,
        center: tensorOf([[2]]),
        weight: 1,
      },
      right: EctNode = {
        id: 2,
        parent: root,
        center: tensorOf([[9]]),
        weight: 1,
      };
    root.children = [left, right];
    return { root, left, right };
  };
  it("reproduces the worked example", () => {
    const { root } = tree(),
      z = [[0], [2], [8], [10]],
      own = [0, 0, 1, 1],
      leaves = leavesOf(root);
    expect(nodeCenterLoss(z, leaves, own)).toBeCloseTo(0.5);
    expect(compressionLoss(z, root, leaves, own).loss).toBeCloseTo(0.5);
  });
  it("has both loss gradients: leaves from the center loss, rows from compression", () => {
    const encoder = createNet([4, 5, 2], random(1)),
      x = rowsOfNoise(8, 4, 3),
      root: EctNode = { id: 0, center: tensorOf([[0, 0]]), weight: 1 },
      child = (id: number, parent: EctNode, c: number[]): EctNode => ({
        id,
        parent,
        center: tensorOf([c]),
        weight: 1,
      });
    const inner = child(1, root, [0.3, 0.4]);
    root.children = [inner, child(2, root, [-0.6, -0.2])];
    inner.children = [child(3, inner, [0.5, 0.1]), child(4, inner, [0.1, 0.8])];
    const leaves = leavesOf(root),
      own = [0, 1, 2, 0, 1, 2, 0, 1];
    checkGradient(parametersOf(encoder), () => {
      const pass = forward(encoder, x),
        { loss, dz } = compressionLoss(pass[2], root, leaves, own);
      backward(encoder, pass, dz);
      return loss;
    });
    const z = outputOf(encoder, x);
    checkGradient(
      leaves.map((leaf) => leaf.center),
      () => nodeCenterLoss(z, leaves, own),
    );
  });
  it("leaves structure across the split axis alone", () => {
    const root: EctNode = { id: 0, center: tensorOf([[0, 0]]), weight: 1 };
    root.children = [
      { id: 1, parent: root, center: tensorOf([[-1, 0]]), weight: 1 },
      { id: 2, parent: root, center: tensorOf([[1, 0]]), weight: 1 },
    ];
    const { dz } = compressionLoss(
      [
        [-2, 5],
        [3, -4],
      ],
      root,
      leavesOf(root),
      [0, 1],
    );
    expect(dz.map((row) => Math.abs(row[1]))).toEqual([0, 0]);
    expect(dz[0][0]).toBeLessThan(0);
    expect(dz[1][0]).toBeGreaterThan(0);
  });
  it("updates weights and inner centers, and prunes an unused leaf", () => {
    const { root, left, right } = tree();
    refreshTree(root, leavesOf(root), [0, 0, 0]);
    expect(root.center.value[0]).toBeCloseTo(5.5);
    expect(left.weight).toBe(2);
    expect(right.weight).toBe(0.5);
    refreshTree(root, leavesOf(root), [0, 0]);
    expect(root.center.value[0]).toBeCloseTo((2 * 2 + 0.5 * 9) / 2.5);
    const next = pruneNode(root, right);
    expect(next).toBe(left);
    expect(next.parent).toBeUndefined();
  });
  it("records a binary tree whose spread shrinks downwards and whose sizes add up", () => {
    const { data, end } = primary("DeepECT"),
      by = new Map(end.tree.map((v) => [v.id, v]));
    expect(end.tree[0].size).toBe(displayPoints(data).length);
    for (const node of end.tree) {
      const children = end.tree.filter((c) => c.parent === node.id);
      if (node.parent !== undefined)
        expect(node.height).toBeLessThanOrEqual(
          by.get(node.parent)!.height + 1e-9,
        );
      if (!children.length) continue;
      expect(children).toHaveLength(2);
      expect(total(children.map((c) => c.size))).toBe(node.size);
    }
    const chosen = end.tree.filter((v) => v.selected);
    expect(chosen).toHaveLength(4);
    expect(total(chosen.map((v) => v.size))).toBe(end.tree[0].size);
  });
});

describe("on the recommended data", () => {
  for (const id of moreIds.deep)
    it(`${id} recovers the generated groups`, () => {
      const { data, trace, end } = primary(id);
      expect(adjustedRand(end.labels, truth(data))).toBeGreaterThan(0.9);
      expect(found(end)).toBe(new Set(truth(data)).size);
      expect(trace.steps.length).toBeGreaterThan(15);
      expect(trace.steps.length).toBeLessThan(400);
      expect(
        trace.steps.every((s) => !/NaN|Infinity/.test(s.description)),
      ).toBe(true);
    });
  it("N2D separates the crescents that K-Means cuts", () => {
    const { data } = primary("N2D"),
      rows = standardize(data.kind === "numeric" ? data.values : []);
    expect(
      adjustedRand(latentKMeans(rows, 2, 1).at(-1)!.labels, truth(data)),
    ).toBeLessThan(0.7);
  });
});

describe("edge cases", () => {
  const sets: [string, { x: number; y: number }[]][] = [
    [
      "two rows",
      [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
    ],
    ["identical rows", Array.from({ length: 7 }, () => ({ x: 0.4, y: 0.4 }))],
    [
      "duplicates and a constant column",
      [0, 0, 0, 1, 1, 1, 2].map((x) => ({ x, y: 0.5 })),
    ],
  ];
  for (const id of moreIds.deep)
    it(`${id}: tiny and degenerate rows with K larger than n`, () => {
      for (const [, points] of sets) {
        const trace = run(id, points, {
            ...algorithmDefaults(id),
            k: 9,
            epochs: 3,
            iterations: 2,
            pretrainEpochs: 3,
          }),
          end = stateAt(trace, trace.steps.length),
          used = [...new Set(end.labels)].sort((a, b) => a - b);
        expect(used).toEqual(used.map((_, i) => i));
        expect(JSON.stringify(end.analysis)).not.toMatch(/null/);
        expect(end.metric.every(Number.isFinite)).toBe(true);
      }
    });
});
