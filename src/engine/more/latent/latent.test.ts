import { describe, expect, it } from "vitest";
import {
  generateForRecommendation,
  recommendationParams,
  recommendations,
} from "../../../data/recommendations";
import { hartiganDip } from "../../algorithms/dipmeans";
import type { Dataset } from "../../dataset";
import { displayPoints } from "../../dataset";
import { random } from "../../math";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type State } from "../../types";
import { latentKMeans } from "../deep/common";
import {
  backward,
  createNet,
  forward,
  parametersOf,
  rowsFrom,
  squaredError,
  tensorOf,
  type Matrix,
  type Tensor,
} from "../deep/nn";
import { softmax } from "../deep/vade";
import { moreIds, type MoreId } from "../ids";
import { sqDist } from "../kit";
import { logGamma } from "../mixture/common";
import {
  bestShares,
  randomRotation,
  rotate,
  rotateBack,
  sharesOf,
  splitLoss,
  throughBack,
  throughTurn,
  weightedNearest,
} from "./acedec";
import { criticLoss, generatorLoss, gradientPenalty } from "./clustergan";
import { planarView } from "./common";
import { clusterLoss, contrastiveLoss, partnerLoss } from "./contrastive";
import { hardLoss, moveCenters } from "./dcn";
import {
  logMarginal,
  logSplitRatio,
  matchLoss,
  mixtureShares,
  subLoss,
} from "./deepdpm";
import { dipGradient, mirroredInterval, sortedDip } from "./dip";
import { pairLoss, threshold, vote } from "./dipencoder";
import { dcDistances, dcTree, densityLoss, extractClusters } from "./shade";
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
/** Adds a matrix gradient to a tensor that holds the same rows. */
const collect = (t: Tensor, grad: Matrix) => {
  t.grad.fill(0);
  grad.flat().forEach((v, i) => (t.grad[i] = v));
};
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
const valuesOf = (data: Dataset) =>
  data.kind === "numeric" ? data.values : [];
const found = (state: State) =>
  new Set(state.labels.filter((l) => l >= 0)).size;

describe("DCN", () => {
  it("reproduces the worked example", () => {
    expect(hardLoss([[2]], [[0]], [0], 0.5).loss).toBeCloseTo(1, 12);
    const centers = [[1]],
      counts = [3];
    moveCenters([[3]], [0], centers, counts);
    expect(centers[0][0]).toBeCloseTo(1.5, 12);
    moveCenters([[5]], [0], centers, counts);
    expect(centers[0][0]).toBeCloseTo(2.2, 12);
    expect(counts).toEqual([5]);
  });
  it("keeps every center at the running mean of what it has received", () => {
    const rows = rowsOfNoise(30, 2, 5),
      labels = rows.map((_, i) => i % 3),
      centers = [0, 1, 2].map(() => [9, 9]);
    moveCenters(rows, labels, centers, [0, 0, 0]);
    centers.forEach((c, k) =>
      c.forEach((v, j) =>
        expect(v).toBeCloseTo(
          total(rows.filter((_, i) => i % 3 === k).map((r) => r[j])) / 10,
          10,
        ),
      ),
    );
  });
  it("has the gradient of reconstruction + λ/2·distance", () => {
    const rng = random(3),
      encoder = createNet([4, 5, 2], rng),
      decoder = createNet([2, 5, 4], rng),
      rows = rowsOfNoise(7, 4, 8),
      centers = rowsOfNoise(3, 2, 9),
      labels = rows.map((_, i) => i % 3);
    checkGradient(parametersOf(encoder, decoder), () => {
      const encoded = forward(encoder, rows),
        decoded = forward(decoder, encoded[2]),
        { loss, dh } = hardLoss(encoded[2], centers, labels, 0.7),
        rebuilt = squaredError(rows, decoded[2], false),
        back = backward(decoder, decoded, rebuilt.grad);
      backward(
        encoder,
        encoded,
        dh.map((r, i) => r.map((v, j) => v + back[i][j])),
      );
      return loss + rebuilt.loss;
    });
  });
  it("takes smaller center steps the longer it runs", () => {
    const { trace } = primary("DCN"),
      rates: number[] = [];
    for (let i = 1; i <= trace.steps.length; i++) {
      const a = stateAt(trace, i).analysis;
      if (a?.kind === "steps" && a.facts?.["중심 이동률"] !== undefined)
        rates.push(Number(a.facts["중심 이동률"]));
    }
    expect(rates.length).toBeGreaterThan(5);
    expect(rates.at(-1)!).toBeLessThan(rates[0]);
  });
});

describe("DipEncoder", () => {
  it("reproduces the worked example", () => {
    expect(sortedDip([0, 1]).value).toBe(0);
    expect(sortedDip([0, 1, 10, 11]).value).toBeCloseTo(0.225, 12);
    const { cut, firstLow } = threshold([0, 1, 2], [10, 11, 12]);
    expect(cut).toBeCloseTo(6, 12);
    expect(firstLow).toBe(true);
    const z = [[0], [1], [10], [11]],
      dz = z.map(() => [0]);
    expect(pairLoss(z, tensorOf([[1]]), [0, 1], [2, 3], 1, dz)).toBeCloseTo(
      -(0.225 - 2 * 0.225 ** 2),
      12,
    );
  });
  it("finds the dip, modal interval and mirrored interval of ClustPy", () => {
    expect(reference.dip.length).toBeGreaterThan(10);
    for (const { x, dip, interval, mirrored } of reference.dip) {
      const mine = sortedDip(x);
      expect(mine.value).toBeCloseTo(dip, 10);
      expect(mine.value).toBeCloseTo(hartiganDip(x), 10);
      expect(mine.interval).toEqual(interval);
      mirroredInterval(x).forEach((v, i) =>
        expect(v).toBeCloseTo(mirrored[i], 8),
      );
    }
  });
  it("differentiates the dip itself", () => {
    const line = tensorOf(rowsOfNoise(25, 1, 12));
    checkGradient(
      [line],
      () => {
        const { value, slope } = dipGradient([...line.value]);
        slope.forEach((s, i) => (line.grad[i] += s));
        return value;
      },
      1e-7,
    );
  });
  it("has the loss gradient for rows and axis", () => {
    const z = tensorOf(
        rowsOfNoise(24, 3, 21).map((r, i) =>
          i % 2 ? r : [r[0] + 2, r[1], r[2]],
        ),
      ),
      axis = tensorOf([[0.9, -0.3, 0.4]]),
      ids = Array.from({ length: 24 }, (_, i) => i);
    checkGradient(
      [z, axis],
      () => {
        const dz = rowsFrom(z, 3).map((r) => r.map(() => 0)),
          loss = pairLoss(
            rowsFrom(z, 3),
            axis,
            ids.filter((i) => i % 2),
            ids.filter((i) => i % 2 === 0),
            0.6,
            dz,
          );
        collect(z, dz);
        return loss;
      },
      1e-7,
    );
  });
  it("lets the axes vote, whatever their direction", () => {
    const z = [0, 0.1, 0.2, 0.3, 5, 5.1, 5.2, 5.3, 9, 9.1, 9.2, 9.3].map(
        (v) => [v],
      ),
      right = z.map((_, i) => Math.floor(i / 4)),
      wrong = right.map((l, i) => (i === 3 ? 1 : l));
    for (const sign of [1, -1])
      expect(
        vote(
          z,
          [0, 1, 2].map(() => tensorOf([[sign]])),
          wrong,
          3,
        ).labels,
      ).toEqual(right);
  });
  it("raises the dip of pairs and leaves clusters with one mode", () => {
    const { trace } = primary("DipEncoder"),
      seen: Record<string, number>[] = [];
    for (let i = 1; i <= trace.steps.length; i++) {
      const a = stateAt(trace, i).analysis;
      if (a?.kind === "steps" && a.facts?.["짝의 평균 딥"] !== undefined)
        seen.push(a.facts as Record<string, number>);
    }
    const last = seen.at(-1)!;
    expect(last["짝의 평균 딥"]).toBeGreaterThan(seen[0]["짝의 평균 딥"]);
    expect(last["군집 하나의 평균 딥"]).toBeLessThan(last["짝의 평균 딥"] / 2);
  });
});

describe("ACe/DeC", () => {
  it("reproduces the worked example", () => {
    // Two centers explain axis 1 (sums of squares 9 against 1) and nothing of axis 2.
    const logits = tensorOf([
        [Math.log(3), 0],
        [-Math.log(3), 0],
      ]),
      [cluster, common] = sharesOf(logits);
    expect(cluster[0]).toBeCloseTo(0.9, 12);
    expect(common[1]).toBeCloseTo(0.5, 12);
    expect(splitLoss([[1, 2]], [0], [[0, 0]], [0, 0], logits).loss).toBeCloseTo(
      0.5 * (0.81 + 0.01 + 1 + 1),
      12,
    );
  });
  it("starts from the shares with the least cost", () => {
    const r = rowsOfNoise(20, 3, 6).map((v, i) => [
        v[0] + 4 * (i % 2),
        v[1],
        v[2],
      ]),
      own = r.map((_, i) => i % 2),
      centers = [0, 1].map((c) =>
        [0, 1, 2].map(
          (j) => total(r.filter((_, i) => own[i] === c).map((v) => v[j])) / 10,
        ),
      ),
      middle = [0, 1, 2].map((j) => total(r.map((v) => v[j])) / 20),
      shares = bestShares(r, centers, own),
      best = splitLoss(r, own, centers, middle, shares).loss;
    // At the minimum the gradient of the shares is zero and any other share costs more.
    shares.grad.forEach((g) => expect(Math.abs(g)).toBeLessThan(1e-9));
    for (const shift of [-0.5, 0.5])
      for (let j = 0; j < 3; j++) {
        const other = bestShares(r, centers, own);
        other.value[j] += shift;
        expect(splitLoss(r, own, centers, middle, other).loss).toBeGreaterThan(
          best,
        );
      }
  });
  it("has the gradient for code, rotation and shares, there and back", () => {
    const rng = random(4),
      z = tensorOf(rowsOfNoise(8, 3, 2)),
      turn = tensorOf(randomRotation(3, rng)),
      logits = tensorOf(rowsOfNoise(2, 3, 14)),
      centers = rowsOfNoise(3, 3, 15),
      shared = [0.1, -0.2, 0.3],
      target = rowsOfNoise(8, 3, 16),
      own = Array.from({ length: 8 }, (_, i) => i % 3);
    checkGradient([z, turn, logits], () => {
      const code = rowsFrom(z, 3),
        r = rotate(code, turn),
        split = splitLoss(r, own, centers, shared, logits, 1.3),
        rebuilt = squaredError(target, rotateBack(r, turn)),
        more = throughBack(r, rebuilt.grad, turn);
      collect(
        z,
        throughTurn(
          code,
          split.dr.map((row, i) => row.map((v, j) => v + more[i][j])),
          turn,
        ),
      );
      return split.loss + rebuilt.loss;
    });
  });
  it("rotates without changing distances and ignores shared axes", () => {
    const turn = tensorOf(randomRotation(4, random(8))),
      rows = rowsOfNoise(5, 4, 3),
      r = rotate(rows, turn);
    expect(sqDist(r[0], r[1])).toBeCloseTo(sqDist(rows[0], rows[1]), 10);
    rotateBack(r, turn).forEach((row, i) =>
      row.forEach((v, j) => expect(v).toBeCloseTo(rows[i][j], 10)),
    );
    const centers = [
      [0, 9],
      [1, 0],
    ];
    expect(weightedNearest([0, 0], centers, [1, 0])).toBe(0);
    expect(weightedNearest([0, 0], centers, [1, 1])).toBe(1);
  });
  it("keeps at least one axis for clusters and one for shared variation", () => {
    const { end } = primary("ACe/DeC"),
      a = end.analysis;
    if (a?.kind !== "steps") throw new Error("no analysis");
    const shares = a.bars!.values;
    expect(Math.max(...shares)).toBeGreaterThan(0.9);
    expect(Math.min(...shares)).toBeLessThan(0.55);
  });
});

describe("SHADE", () => {
  it("reproduces the worked example", () => {
    const tree = dcTree([[0], [1], [2], [6], [7]], 2),
      d = dcDistances(tree);
    expect(d[0][2]).toBe(1);
    expect(d[2][3]).toBe(4);
    expect(d[0][4]).toBe(4);
    const target = [
      [0, 1],
      [1, 0],
    ];
    expect(
      densityLoss([[0], [Math.sqrt(3)]], (i, j) => target[i][j]).loss,
    ).toBeCloseTo(2, 12);
  });
  it("measures the dc-distances of ClustPy", () => {
    for (const { rows, minPts, distances } of reference.tree)
      dcDistances(dcTree(rows, minPts)).forEach((row, i) =>
        row.forEach((v, j) => expect(v).toBeCloseTo(distances[i][j], 5)),
      );
  });
  it("equals the best chain found by trying every detour", () => {
    const rows = rowsOfNoise(18, 2, 30),
      n = rows.length,
      plain = rows.map((a) => rows.map((b) => Math.sqrt(sqDist(a, b)))),
      core = plain.map((r) => [...r].sort((a, b) => a - b)[3]),
      best = plain.map((r, i) =>
        r.map((v, j) => (i === j ? 0 : Math.max(v, core[i], core[j]))),
      );
    for (let m = 0; m < n; m++)
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          best[i][j] = Math.min(best[i][j], Math.max(best[i][m], best[m][j]));
    dcDistances(dcTree(rows, 4)).forEach((row, i) =>
      row.forEach((v, j) => {
        if (i !== j) expect(v).toBeCloseTo(best[i][j], 12);
      }),
    );
  });
  it("has the gradient of the distance loss", () => {
    const z = tensorOf(rowsOfNoise(9, 2, 31)),
      target = rowsOfNoise(9, 9, 32);
    checkGradient([z], () => {
      const { loss, dz } = densityLoss(rowsFrom(z, 2), (i, j) =>
        Math.abs(target[Math.min(i, j)][Math.max(i, j)]),
      );
      collect(z, dz);
      return loss;
    });
  });
  it("cuts the tree into the clusters scikit-learn's HDBSCAN finds", () => {
    for (const { rows, minPts, minSize, labels } of reference.clusters) {
      const mine = extractClusters(dcTree(rows, minPts), minSize);
      expect(adjustedRand(mine.labels, labels)).toBeCloseTo(1, 12);
      expect(mine.count).toBe(new Set(labels.filter((l) => l >= 0)).size);
    }
  });
});

describe("DeepDPM", () => {
  const prior = { mean: [0], psi: 0.1, kappa: 0.0001, nu: 3 };
  it("reproduces the worked example", () => {
    expect(logGamma(10)).toBeCloseTo(12.802, 3);
    expect(logGamma(20)).toBeCloseTo(39.34, 2);
    expect(Math.log(10) + 2 * logGamma(10) - logGamma(20)).toBeCloseTo(
      -11.434,
      2,
    );
    // Ten rows at −1.1 or −0.9 and ten at 0.9 or 1.1: two groups by far.
    const side = (c: number) =>
        Array.from({ length: 10 }, (_, i) => [c + (i % 2 ? 0.1 : -0.1)]),
      gain =
        logMarginal(side(-1), prior) +
        logMarginal(side(1), prior) -
        logMarginal([...side(-1), ...side(1)], prior);
    expect(gain).toBeCloseTo(41.83, 2);
    expect(logSplitRatio(side(-1), side(1), prior)).toBeCloseTo(
      gain - 11.434,
      2,
    );
    expect(logSplitRatio(side(0), side(0), prior)).toBeLessThan(0);
  });
  it("multiplies the Student-t predictions of scipy", () => {
    for (const { rows, kappa, nu, psi, value } of reference.marginal)
      expect(
        logMarginal(rows, { mean: rows[0].map(() => 0), kappa, nu, psi }),
      ).toBeCloseTo(value, 7);
  });
  it("shares rows like scipy's normal densities, floored", () => {
    const { rows, parts, shares } = reference.posterior;
    mixtureShares(rows, parts).forEach((row, i) =>
      row.forEach((v, c) =>
        expect(v).toBeCloseTo((shares[i][c] + 1e-5) / (1 + 2e-5), 7),
      ),
    );
  });
  it("has both classifier gradients", () => {
    const net = createNet([2, 4, 3], random(5)),
      rows = rowsOfNoise(6, 2, 41),
      goal = rowsOfNoise(6, 3, 42).map((r) => softmax(r)),
      means = rowsOfNoise(3, 2, 43);
    checkGradient(parametersOf(net), () => {
      const pass = forward(net, rows),
        a = matchLoss(pass[2], goal),
        b = subLoss(pass[2], rows, means);
      backward(
        net,
        pass,
        a.grad.map((r, i) => r.map((v, j) => v + b.grad[i][j])),
      );
      return a.loss + b.loss;
    });
  });
  it("finds five clusters from one and from ten", () => {
    for (const k of [1, 10]) {
      const entry = recommendations.DeepDPM[0],
        data = generateForRecommendation("DeepDPM", entry),
        trace = run(
          "DeepDPM",
          displayPoints(data),
          { ...recommendationParams("DeepDPM", entry), k },
          data,
        );
      expect(found(stateAt(trace, trace.steps.length))).toBe(5);
      expect(
        trace.steps.some((s) => s.kind === (k === 1 ? "split" : "merge")),
      ).toBe(true);
    }
  });
});

describe("ClusterGAN", () => {
  it("reproduces the worked example", () => {
    const net = createNet([2, 1], random(1));
    net[0].weight.value.set([3, 4]);
    net[0].bias.value.set([0]);
    expect(gradientPenalty(net, [[0.2, 0.3]])).toBeCloseTo(160, 6);
    expect(net[0].weight.grad[0]).toBeCloseTo(48, 6);
    expect(net[0].weight.grad[1]).toBeCloseTo(64, 6);
    // D = 3 for the real row, 1 for the made one: −2, plus the penalty.
    expect(criticLoss(net, [[1, 0]], [[-1, 1]], [0.5])).toBeCloseTo(158, 6);
  });
  it("differentiates the critic loss, second derivatives included", () => {
    const critic = createNet([3, 5, 4, 1], random(6)),
      real = rowsOfNoise(5, 3, 51),
      fake = rowsOfNoise(5, 3, 52),
      mixing = [0.1, 0.4, 0.5, 0.8, 0.95];
    checkGradient(parametersOf(critic), () =>
      criticLoss(critic, real, fake, mixing),
    );
  });
  it("has the gradient for generator and encoder and spares the critic", () => {
    const rng = random(7),
      generator = createNet([4, 5, 3], rng),
      encoder = createNet([3, 5, 4], rng),
      critic = createNet([3, 4, 1], rng),
      noise = rowsOfNoise(5, 2, 53, 0.3);
    checkGradient(
      parametersOf(generator, encoder),
      () =>
        generatorLoss(
          generator,
          encoder,
          critic,
          noise,
          [0, 1, 1, 0, 1],
          2,
          0.8,
          1.7,
        ).loss,
    );
    parametersOf(critic).forEach((t) =>
      t.grad.forEach((g) => expect(g).toBe(0)),
    );
  });
});

describe("Contrastive Clustering", () => {
  it("reproduces the worked example", () => {
    const rows = [
      [1, 0],
      [0, 1],
      [1, 0],
      [0, 1],
    ];
    expect(partnerLoss(rows, 0.5).loss).toBeCloseTo(
      -Math.log(Math.exp(2) / (Math.exp(2) + 2)),
      12,
    );
    expect(partnerLoss(rows, 0.5).loss).toBeCloseTo(0.24, 2);
    const split = [
        [1, 0],
        [0, 1],
      ],
      alone = [
        [1, 0],
        [1, 0],
      ];
    expect(clusterLoss(split, split).loss).toBeCloseTo(0.551, 3);
    // Everything in one cluster pays 2·log 2 for its empty partner alone.
    expect(clusterLoss(alone, alone).loss).toBeGreaterThan(2 * Math.log(2));
  });
  it("has the gradient through both heads and the shared network", () => {
    const rng = random(9),
      nets = {
        body: createNet([3, 5, 3], rng),
        instance: createNet([3, 3, 3], rng),
        cluster: createNet([3, 4, 3], rng),
      },
      copies: [Matrix, Matrix] = [rowsOfNoise(5, 3, 61), rowsOfNoise(5, 3, 62)];
    checkGradient(
      parametersOf(nets.body, nets.instance, nets.cluster),
      () => contrastiveLoss(nets, copies).loss,
    );
  });
  it("learns to ignore strength only when the copies vary it", () => {
    const entry = recommendations["Contrastive Clustering"][0],
      data = generateForRecommendation("Contrastive Clustering", entry),
      score = (delta: number) => {
        const trace = run(
          "Contrastive Clustering",
          displayPoints(data),
          { ...recommendationParams("Contrastive Clustering", entry), delta },
          data,
        );
        return adjustedRand(
          stateAt(trace, trace.steps.length).labels,
          truth(data),
        );
      };
    expect(score(0.8)).toBeGreaterThan(0.95);
    expect(score(0)).toBeLessThan(0.8);
  });
});

describe("picture of a wide latent space", () => {
  it("keeps distances within the plane and does not jump", () => {
    const flat = rowsOfNoise(12, 2, 71),
      wide = flat.map(([a, b]) => [a, 0, b, 0]),
      first = planarView(wide),
      again = planarView(
        wide.map(([a, , b]) => [0, -b, 0, a]),
        first.view,
      );
    expect(sqDist(first.view[0], first.view[5])).toBeCloseTo(
      sqDist(flat[0], flat[5]),
      10,
    );
    again.view.forEach((row, i) =>
      row.forEach((v, j) => expect(v).toBeCloseTo(first.view[i][j], 8)),
    );
  });
});

describe("on the recommended data", () => {
  for (const id of moreIds.latent)
    it(`${id} recovers the generated groups`, () => {
      const { data, trace, end } = primary(id),
        // Stray rows are one label in the data but no cluster.
        groups = new Set(truth(data)).size - Number(id === "SHADE");
      expect(adjustedRand(end.labels, truth(data))).toBeGreaterThan(0.85);
      expect(found(end)).toBe(groups);
      expect(trace.steps.length).toBeGreaterThan(15);
      expect(trace.steps.length).toBeLessThan(400);
      expect(
        trace.steps.every((s) => !/NaN|Infinity/.test(s.description)),
      ).toBe(true);
    });
  it("beats K-Means on the raw rows where that is the point", () => {
    for (const id of ["DCN", "SHADE", "Contrastive Clustering"] as const) {
      const { data, end } = primary(id),
        groups = new Set(truth(data)).size,
        plain = latentKMeans(valuesOf(data), groups, 1).at(-1)!.labels;
      expect(adjustedRand(end.labels, truth(data))).toBeGreaterThan(
        adjustedRand(plain, truth(data)) + 0.1,
      );
    }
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
  for (const id of moreIds.latent)
    it(`${id}: tiny and degenerate rows with K larger than n`, () => {
      for (const [, points] of sets) {
        const trace = run(id, points, {
            ...algorithmDefaults(id),
            k: 9,
            epochs: 3,
            iterations: 4,
            pretrainEpochs: 3,
          }),
          end = stateAt(trace, trace.steps.length),
          used = [...new Set(end.labels.filter((l) => l >= 0))].sort(
            (a, b) => a - b,
          );
        expect(Math.min(...end.labels)).toBeGreaterThanOrEqual(-1);
        expect(used).toEqual(used.map((_, i) => i));
        expect(JSON.stringify(end.analysis)).not.toMatch(/null/);
        expect(end.metric.every(Number.isFinite)).toBe(true);
      }
    });
});
