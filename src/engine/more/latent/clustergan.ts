/**
 * ClusterGAN — Mukherjee, Asnani, Lin & Kannan (2019), ClusterGAN: Latent Space Clustering in
 * Generative Adversarial Networks. The generator starts from z = (z_n, z_c): small Gaussian numbers
 * and a one-hot cluster choice. A critic scores rows, and an encoder learns to recover z from the
 * generated row: G and E minimise the critic term + β_n‖z_n − E(G(z))_n‖² + β_c·cross-entropy(z_c).
 * Real rows are clustered from their code E(x). Loss as in the authors' code: WGAN-GP with
 * penalty 10, several critic steps per generator step, Adam with momenta 0.5 and 0.9, z_n ~ N(0, 0.1²).
 * The penalty (‖∇D‖ − 1)² needs a derivative of a derivative; it is taken by a forward tangent
 * pass followed by one reverse pass.
 * Simplified: small tanh networks with one or two hidden layers; three critic steps instead of
 * five; clusters are the largest entry of the encoder's softmax, not K-Means on the code.
 */
import { normals } from "../kit";
import type { MoreEngine } from "../spec";
import { argmax, changedShare, conclude, open } from "../deep/common";
import { crossEntropy } from "../deep/deepcluster";
import {
  backward,
  createNet,
  forward,
  outputOf,
  parametersOf,
  type Matrix,
  type Net,
} from "../deep/nn";
import { softmax } from "../deep/vade";
import { adamWith } from "./common";

export const PENALTY = 10,
  CRITIC_STEPS = 3,
  SPREAD = 0.1;
/** Input gradient of a scalar network, one row per input. */
export function inputSlope(net: Net, rows: Matrix) {
  const pass = forward(net, rows),
    quiet = net.map((l) => ({
      ...l,
      weight: {
        value: l.weight.value,
        grad: new Float64Array(l.weight.grad.length),
      },
      bias: { value: l.bias.value, grad: new Float64Array(l.bias.grad.length) },
    }));
  return backward(
    quiet,
    pass,
    rows.map(() => [1]),
  );
}
/**
 * weight · mean (‖∇_x D‖ − 1)². With u = 2(‖g‖−1)g/‖g‖ held fixed, the parameter gradient equals
 * that of u·∇_x D, the directional derivative of D along u. Tangents run forward beside the values,
 * then both are differentiated in reverse. Adds to the network's gradients.
 */
export function gradientPenalty(net: Net, rows: Matrix, weight = PENALTY) {
  const n = rows.length,
    slopes = inputSlope(net, rows);
  let loss = 0;
  slopes.forEach((g, r) => {
    const norm = Math.sqrt(g.reduce((s, v) => s + v * v, 0) + 1e-12);
    loss += (weight / n) * (norm - 1) ** 2;
    const factor = ((weight / n) * 2 * (norm - 1)) / norm;
    let value = rows[r],
      tangent = g.map((v) => v * factor);
    const trail: {
      value: number[];
      tangent: number[];
      out: number[];
      lift: number[];
    }[] = [];
    for (const { inputs, outputs, weight: w, bias, activation } of net) {
      const out = new Array<number>(outputs),
        lift = new Array<number>(outputs);
      for (let j = 0; j < outputs; j++) {
        let a = bias.value[j],
          b = 0;
        for (let i = 0; i < inputs; i++) {
          a += w.value[j * inputs + i] * value[i];
          b += w.value[j * inputs + i] * tangent[i];
        }
        out[j] = activation === "tanh" ? Math.tanh(a) : a;
        lift[j] = b;
      }
      trail.push({ value, tangent, out, lift });
      tangent = lift.map((b, j) =>
        activation === "tanh" ? b * (1 - out[j] * out[j]) : b,
      );
      value = out;
    }
    let dValue = [0],
      dTangent = [1];
    for (let l = net.length - 1; l >= 0; l--) {
      const { inputs, outputs, weight: w, bias, activation } = net[l],
        step = trail[l],
        lowerValue = new Array<number>(inputs).fill(0),
        lowerTangent = new Array<number>(inputs).fill(0);
      for (let j = 0; j < outputs; j++) {
        const t = step.out[j],
          bend = activation === "tanh" ? 1 - t * t : 1,
          // tangent out = bend·lift; bend changes with the value as −2t·bend.
          dLift = dTangent[j] * bend,
          dSum =
            dValue[j] * bend +
            (activation === "tanh"
              ? dTangent[j] * step.lift[j] * -2 * t * bend
              : 0);
        bias.grad[j] += dSum;
        for (let i = 0; i < inputs; i++) {
          const at = j * inputs + i;
          w.grad[at] += dSum * step.value[i] + dLift * step.tangent[i];
          lowerValue[i] += dSum * w.value[at];
          lowerTangent[i] += dLift * w.value[at];
        }
      }
      dValue = lowerValue;
      dTangent = lowerTangent;
    }
  });
  return loss;
}
/** mean D(fake) − mean D(real) + penalty at points between them. */
export function criticLoss(
  critic: Net,
  real: Matrix,
  fake: Matrix,
  mixing: number[],
) {
  const n = real.length;
  let loss = 0;
  for (const [rows, sign] of [
    [fake, 1],
    [real, -1],
  ] as const) {
    const pass = forward(critic, rows);
    loss += pass[pass.length - 1].reduce((s, [v]) => s + (sign * v) / n, 0);
    backward(
      critic,
      pass,
      rows.map(() => [sign / n]),
    );
  }
  return (
    loss +
    gradientPenalty(
      critic,
      real.map((row, i) =>
        row.map((v, j) => mixing[i] * v + (1 - mixing[i]) * fake[i][j]),
      ),
    )
  );
}
/** −mean D(G(z)) + β_n mean ‖z_n − ẑ_n‖²/width + β_c mean cross-entropy, for generator and encoder. */
export function generatorLoss(
  generator: Net,
  encoder: Net,
  critic: Net,
  noise: Matrix,
  choice: number[],
  k: number,
  betaNoise: number,
  betaChoice: number,
) {
  const n = noise.length,
    width = noise[0].length,
    made = forward(
      generator,
      noise.map((row, i) => [
        ...row,
        ...Array.from({ length: k }, (_, c) => Number(c === choice[i])),
      ]),
    ),
    rows = made[made.length - 1],
    scored = forward(critic, rows),
    coded = forward(encoder, rows),
    code = coded[coded.length - 1],
    classes = crossEntropy(
      code.map((row) => row.slice(width)),
      choice,
    );
  let copy = 0;
  const dNoise = code.map((row, i) =>
      noise[i].map((v, j) => {
        const e = row[j] - v;
        copy += (e * e) / (n * width);
        return (betaNoise * 2 * e) / (n * width);
      }),
    ),
    adversarial = scored[scored.length - 1].reduce((s, [v]) => s - v / n, 0),
    kept = parametersOf(critic).map((t) => Float64Array.from(t.grad)),
    fromCritic = backward(
      critic,
      scored,
      rows.map(() => [-1 / n]),
    );
  // The critic is only a judge here: its own gradients are put back.
  parametersOf(critic).forEach((t, i) => t.grad.set(kept[i]));
  const fromCode = backward(
    encoder,
    coded,
    dNoise.map((row, i) => [
      ...row,
      ...classes.grad[i].map((v) => betaChoice * v),
    ]),
  );
  backward(
    generator,
    made,
    fromCritic.map((row, i) => row.map((v, j) => v + fromCode[i][j])),
  );
  return {
    loss: adversarial + betaNoise * copy + betaChoice * classes.loss,
    adversarial,
    copy,
    choice: classes.loss,
  };
}
export const clustergan: MoreEngine = (points, o, recorder, input) => {
  if (!(o.beta >= 0) || !(o.gamma >= 0))
    throw new Error("되찾기 비중은 0 이상이어야 합니다.");
  const session = open(points, o, recorder, input),
    { x, n, d, k, rng, say } = session,
    normal = normals(rng),
    width = o.latent,
    size = Math.min(o.batchSize, Math.max(8, n)),
    generator = createNet([width + k, o.hidden, o.hidden, d], rng),
    encoder = createNet([d, o.hidden, width + k], rng),
    critic = createNet([d, o.hidden, o.hidden, 1], rng),
    makers = adamWith(
      parametersOf(generator, encoder),
      o.learningRate,
      0.5,
      0.9,
    ),
    judge = adamWith(parametersOf(critic), o.learningRate, 0.5, 0.9),
    // Corners of a regular polygon: a fixed linear picture of the code (z_n, z_c).
    corners = Array.from({ length: k }, (_, c) => [
      Math.cos((2 * Math.PI * c) / k),
      Math.sin((2 * Math.PI * c) / k),
    ]);
  if (!Number.isSafeInteger(o.batchSize) || o.batchSize < 1)
    throw new Error("묶음 크기는 1 이상의 정수여야 합니다.");
  const draw = () => ({
    noise: Array.from({ length: size }, () =>
      Array.from({ length: width }, () => SPREAD * normal()),
    ),
    choice: Array.from({ length: size }, () => Math.floor(rng() * k)),
  });
  const make = (noise: Matrix, choice: number[]) =>
    outputOf(
      generator,
      noise.map((row, i) => [
        ...row,
        ...corners.map((_, c) => Number(c === choice[i])),
      ]),
    );
  const read = () => {
    const code = outputOf(encoder, x),
      shares = code.map((row) => softmax(row.slice(width)));
    return {
      shares,
      picture: code.map((row, i) =>
        [0, 1].map(
          (a) =>
            corners.reduce((s, c, j) => s + shares[i][j] * c[a], 0) +
            // z_n is about 0.1 wide; drawn as it is, but cut where an untrained encoder strays.
            Math.max(-0.4, Math.min(0.4, row[a] ?? 0)),
        ),
      ),
    };
  };
  let labels = x.map(() => -2),
    now = read();
  say(
    "initialize",
    "network",
    "행을 지어내는 신경망, 진짜와 견주는 심판, 지은 행의 군집 번호를 되찾는 신경망을 만듭니다.",
    { labels, metric: [], metricName: "심판이 본 진짜와 가짜의 차이" },
    {
      embedding: now.picture,
      embeddingCenters: corners,
      embeddingTitle: "되찾은 군집 번호와 잡음",
      facts: { "군집 번호": k, "잡음 수": width },
    },
  );
  const total = o.epochs,
    gaps: number[] = [];
  for (let step = 1; step <= total; step++) {
    let gap = 0;
    for (let t = 0; t < CRITIC_STEPS; t++) {
      const real = Array.from({ length: size }, () => x[Math.floor(rng() * n)]),
        { noise, choice } = draw(),
        fake = make(noise, choice);
      gap = -criticLoss(
        critic,
        real,
        fake,
        real.map(() => rng()),
      );
      judge.step();
    }
    const { noise, choice } = draw(),
      parts = generatorLoss(
        generator,
        encoder,
        critic,
        noise,
        choice,
        k,
        o.beta,
        o.gamma,
      );
    makers.step();
    if (
      step > 4 &&
      step !== total &&
      Math.floor((step * 40) / total) === Math.floor(((step - 1) * 40) / total)
    )
      continue;
    now = read();
    gaps.push(gap);
    const next = now.shares.map(argmax),
      moved = changedShare(next, labels);
    labels = next;
    const mass = corners.map((_, c) => labels.filter((l) => l === c).length);
    say(
      moved ? "assign" : "prototype",
      "train",
      moved
        ? `진짜 행을 신경망에 넣어 군집 번호를 되찾습니다. 점 ${Math.round(moved * n)}개의 번호가 바뀝니다.`
        : "번호와 잡음으로 지은 행이 진짜에 더 가까워지도록 고칩니다.",
      { labels, metric: [...gaps] },
      {
        embedding: now.picture,
        facts: {
          "학습 횟수": step,
          "진짜와 가짜의 차이": gap,
          "번호 되찾기 오차": parts.choice,
          "잡음 되찾기 오차": parts.copy,
        },
        bars: {
          title: "번호마다 모인 점의 수",
          values: mass,
          labels: mass.map((_, c) => c),
        },
      },
    );
  }
  conclude(session, labels, corners);
};
