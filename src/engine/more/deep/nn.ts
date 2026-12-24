/**
 * A small dense network: forward pass, backpropagation and Adam (Kingma & Ba 2015).
 * Shared by every engine of this group; gradients are checked by finite differences in the tests.
 */
export type Matrix = number[][];
export interface Tensor {
  value: Float64Array;
  grad: Float64Array;
}
export type Activation = "tanh" | "linear";
export interface Layer {
  inputs: number;
  outputs: number;
  weight: Tensor;
  bias: Tensor;
  activation: Activation;
}
export type Net = Layer[];

export const tensor = (size: number): Tensor => ({
  value: new Float64Array(size),
  grad: new Float64Array(size),
});
export function tensorOf(rows: Matrix): Tensor {
  return {
    value: Float64Array.from(rows.flat()),
    grad: new Float64Array(rows.length * (rows[0]?.length ?? 0)),
  };
}
export function rowsFrom(t: Tensor, width: number): Matrix {
  return Array.from({ length: t.value.length / width }, (_, i) =>
    Array.from(t.value.subarray(i * width, (i + 1) * width)),
  );
}
/** Glorot-uniform weights and zero biases. Hidden layers use `hidden`, the last one is linear. */
export function createNet(
  sizes: number[],
  rng: () => number,
  hidden: Activation = "tanh",
): Net {
  return sizes.slice(1).map((outputs, l) => {
    const inputs = sizes[l],
      weight = tensor(inputs * outputs),
      limit = Math.sqrt(6 / (inputs + outputs));
    weight.value.forEach((_, i) => (weight.value[i] = (2 * rng() - 1) * limit));
    return {
      inputs,
      outputs,
      weight,
      bias: tensor(outputs),
      activation: l === sizes.length - 2 ? "linear" : hidden,
    };
  });
}
export const parametersOf = (...nets: Net[]): Tensor[] =>
  nets.flat().flatMap((layer) => [layer.weight, layer.bias]);

/** Activations of every layer, input first; the last entry is the output. */
export function forward(net: Net, input: Matrix): Matrix[] {
  const pass = [input];
  for (const { inputs, outputs, weight, bias, activation } of net) {
    const w = weight.value,
      b = bias.value;
    pass.push(
      pass[pass.length - 1].map((row) => {
        const out = new Array<number>(outputs);
        for (let j = 0; j < outputs; j++) {
          let s = b[j];
          for (let i = 0, at = j * inputs; i < inputs; i++, at++)
            s += w[at] * row[i];
          out[j] = activation === "tanh" ? Math.tanh(s) : s;
        }
        return out;
      }),
    );
  }
  return pass;
}
export const outputOf = (net: Net, input: Matrix): Matrix =>
  forward(net, input)[net.length];

/** Adds dLoss/dParameter to each `grad` and returns dLoss/dInput. */
export function backward(net: Net, pass: Matrix[], dOutput: Matrix): Matrix {
  let upper = dOutput;
  for (let l = net.length - 1; l >= 0; l--) {
    const { inputs, outputs, weight, bias, activation } = net[l],
      w = weight.value;
    upper = upper.map((dRow, r) => {
      const input = pass[l][r],
        out = pass[l + 1][r],
        dInput = new Array<number>(inputs).fill(0);
      for (let j = 0; j < outputs; j++) {
        const d =
          activation === "tanh" ? dRow[j] * (1 - out[j] * out[j]) : dRow[j];
        if (d === 0) continue;
        bias.grad[j] += d;
        for (let i = 0, at = j * inputs; i < inputs; i++, at++) {
          weight.grad[at] += d * input[i];
          dInput[i] += d * w[at];
        }
      }
      return dInput;
    });
  }
  return upper;
}
/** One Adam state per tensor. `step` uses and then clears the gradients. */
export function adam(tensors: Tensor[], rate: number) {
  const slots = new Map<
    Tensor,
    { m: Float64Array; v: Float64Array; t: number }
  >();
  return {
    step(active: Tensor[] = tensors) {
      for (const p of active) {
        let slot = slots.get(p);
        if (!slot) {
          const size = p.value.length;
          slot = { m: new Float64Array(size), v: new Float64Array(size), t: 0 };
          slots.set(p, slot);
        }
        slot.t++;
        const a = 1 - 0.9 ** slot.t,
          b = 1 - 0.999 ** slot.t;
        for (let i = 0; i < p.value.length; i++) {
          const g = p.grad[i];
          slot.m[i] = 0.9 * slot.m[i] + 0.1 * g;
          slot.v[i] = 0.999 * slot.v[i] + 0.001 * g * g;
          p.value[i] -=
            (rate * (slot.m[i] / a)) / (Math.sqrt(slot.v[i] / b) + 1e-8);
          p.grad[i] = 0;
        }
      }
    },
  };
}
/** Mean over rows of the squared error; divided by the width when `average`. */
export function squaredError(target: Matrix, output: Matrix, average = true) {
  const n = target.length,
    scale = 1 / (n * (average ? target[0].length : 1));
  let loss = 0;
  const grad = output.map((row, i) =>
    row.map((v, j) => {
      const e = v - target[i][j];
      loss += e * e * scale;
      return 2 * e * scale;
    }),
  );
  return { loss, grad };
}
