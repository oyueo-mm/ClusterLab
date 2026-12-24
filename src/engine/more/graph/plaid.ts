/**
 * Plaid model: Lazzeroni & Owen (2002), Plaid models for gene expression data.
 * Y_ij = m + Σ_k (μ_k + α_ik + β_jk) ρ_ik κ_jk. Layers are added one at a time to the
 * residual by alternating least squares, memberships are pushed towards 0 or 1 a
 * little more at every step, poorly explained rows and columns are released, a layer
 * is kept only if it is larger than those found in shuffled residuals, and earlier
 * layers are refitted afterwards.
 * Choices made here: the background is one constant, starting memberships come from
 * the leading singular vectors of the residual (four sign patterns, largest layer
 * wins), and refitting repeats three times.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { matrixRows } from "../../algorithms/matrixCommon";
import { shuffle } from "../kit";
import { bicluster, matrixNarrator } from "./common";

export interface Layer {
  rows: number[];
  columns: number[];
  mu: number;
  alpha: number[];
  beta: number[];
}
export type Shape = "mean" | "additive";
const total = (x: number[]) => x.reduce((a, b) => a + b, 0);
const squares = (z: number[][]) =>
  z.reduce((s, row) => s + row.reduce((a, v) => a + v * v, 0), 0);
/** Least-squares layer on crisp rows and columns: mean plus row and column effects. */
export function fitLayer(
  z: number[][],
  rows: number[],
  columns: number[],
  shape: Shape,
): Layer {
  const rowMean = rows.map(
      (i) => columns.reduce((s, j) => s + z[i][j], 0) / columns.length,
    ),
    mu = total(rowMean) / rows.length;
  return {
    rows,
    columns,
    mu,
    alpha: rowMean.map((v) => (shape === "mean" ? 0 : v - mu)),
    beta: columns.map((j) =>
      shape === "mean"
        ? 0
        : rows.reduce((s, i) => s + z[i][j], 0) / rows.length - mu,
    ),
  };
}
const addLayer = (z: number[][], l: Layer, sign: number) => {
  const next = z.map((row) => [...row]);
  l.rows.forEach((i, a) =>
    l.columns.forEach(
      (j, b) => (next[i][j] += sign * (l.mu + l.alpha[a] + l.beta[b])),
    ),
  );
  return next;
};
/** Σ ρκθ²: how much of the table a layer accounts for. */
export const layerSize = (l: Layer) =>
  l.alpha.reduce(
    (s, a) => s + l.beta.reduce((t, b) => t + (l.mu + a + b) ** 2, 0),
    0,
  );
/** Leading singular pair by power iteration from the largest row. */
function leading(z: number[][]) {
  const norm = (x: number[]) => Math.sqrt(x.reduce((s, v) => s + v * v, 0));
  let v = z.reduce((best, row) => (norm(row) > norm(best) ? row : best), z[0]),
    u = z.map(() => 0);
  for (let t = 0; t < 100; t++) {
    const length = norm(v);
    if (!length) break;
    v = v.map((x) => x / length);
    u = z.map((row) => row.reduce((s, x, j) => s + x * v[j], 0));
    const next = v.map((_, j) => z.reduce((s, row, i) => s + row[j] * u[i], 0)),
      size = norm(next);
    const shift = size
      ? Math.max(...next.map((x, j) => Math.abs(x / size - v[j])))
      : 0;
    v = next;
    if (shift < 1e-9) break;
  }
  return { u, v };
}
interface Fuzzy {
  rho: number[];
  kappa: number[];
}
/** One round: effects from memberships, then memberships from effects, pushed by `push`. */
function round(z: number[][], f: Fuzzy, shape: Shape, push: number): Fuzzy {
  const { rho, kappa } = f,
    r2 = total(rho.map((v) => v * v)),
    k2 = total(kappa.map((v) => v * v));
  let mu = 0;
  z.forEach((row, i) =>
    row.forEach((v, j) => (mu += (rho[i] * kappa[j] * v) / (r2 * k2))),
  );
  const alpha = z.map((row, i) =>
      shape === "mean"
        ? 0
        : row.reduce(
            (s, v, j) => s + (v - mu * rho[i] * kappa[j]) * kappa[j],
            0,
          ) /
          (rho[i] * k2),
    ),
    beta = kappa.map((k, j) =>
      shape === "mean"
        ? 0
        : z.reduce((s, row, i) => s + (row[j] - mu * rho[i] * k) * rho[i], 0) /
          (k * r2),
    );
  const theta = (i: number, j: number) => mu + alpha[i] + beta[j];
  const push1 = (up: number, down: number) =>
    down > 0 && up / down > 0.5 ? 0.5 + push : 0.5 - push;
  const nextRho = z.map((row, i) => {
    let up = 0,
      down = 0;
    row.forEach((v, j) => {
      const t = theta(i, j) * kappa[j];
      up += t * v;
      down += t * t;
    });
    return push1(up, down);
  });
  const nextKappa = kappa.map((_, j) => {
    let up = 0,
      down = 0;
    z.forEach((row, i) => {
      const t = theta(i, j) * rho[i];
      up += t * row[j];
      down += t * t;
    });
    return push1(up, down);
  });
  return { rho: nextRho, kappa: nextKappa };
}
const members = (x: number[]) => x.flatMap((v, i) => (v > 0.5 ? [i] : []));
/** Releases rows and columns whose own squares the layer explains by less than `tau`. */
function release(
  z: number[][],
  rows: number[],
  columns: number[],
  shape: Shape,
  tau: number,
) {
  while (rows.length > 1 && columns.length > 1) {
    const l = fitLayer(z, rows, columns, shape);
    const explained = (cells: [number, number, number, number][]) => {
      let left = 0,
        all = 0;
      cells.forEach(([i, j, a, b]) => {
        left += (z[i][j] - l.mu - l.alpha[a] - l.beta[b]) ** 2;
        all += z[i][j] ** 2;
      });
      return all > 0 && left < (1 - tau) * all;
    };
    const keepRows = rows.filter((i, a) =>
        explained(columns.map((j, b) => [i, j, a, b])),
      ),
      keepColumns = columns.filter((j, b) =>
        explained(rows.map((i, a) => [i, j, a, b])),
      );
    if (
      keepRows.length === rows.length &&
      keepColumns.length === columns.length
    )
      return l;
    rows = keepRows;
    columns = keepColumns;
  }
  return null;
}
type Watch = (stage: string, rows: number[], columns: number[]) => void;
/** Finds one layer in the residual, or null when nothing survives. */
function findLayer(
  z: number[][],
  shape: Shape,
  tau: number,
  steps: number,
  watch?: Watch,
): Layer | null {
  const { u, v } = leading(z);
  let best: { layer: Layer; path: Fuzzy[] } | null = null;
  for (const [a, b] of [
    [1, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
  ]) {
    const scale = (x: number[], sign: number) => {
      const top = Math.max(...x.map((t) => sign * t));
      return top > 0 ? x.map((t) => (sign * t > top / 2 ? 0.51 : 0.49)) : null;
    };
    const rho = scale(u, a),
      kappa = scale(v, b);
    if (!rho || !kappa) continue;
    let now: Fuzzy = { rho, kappa };
    const path = [now];
    for (let s = 1; s <= steps; s++) {
      // Exactly 0 or 1 at the last step would divide by zero in the effects.
      now = round(z, now, shape, Math.min(0.4999, s / (2 * steps)));
      path.push(now);
    }
    const layer = release(z, members(now.rho), members(now.kappa), shape, tau);
    if (layer && (!best || layerSize(layer) > layerSize(best.layer)))
      best = { layer, path };
  }
  if (!best) return null;
  best.path.forEach((f, s) =>
    watch?.(s ? `step-${s}` : "start", members(f.rho), members(f.kappa)),
  );
  watch?.("release", best.layer.rows, best.layer.columns);
  return best.layer;
}
export const plaid: MoreEngine = (points, o, r, input) => {
  const values = matrixRows(points, input),
    n = values.length,
    m = values[0].length,
    shape: Shape = o.selection === "mean" ? "mean" : "additive",
    rng = random(o.seed),
    say = matrixNarrator(r, "Plaid Model", values);
  if (m < 2) throw new Error("열이 두 개 이상인 표가 필요합니다.");
  const mean = values.reduce((s, row) => s + total(row) / m, 0) / n;
  let background = mean,
    layers: Layer[] = [],
    residual = values.map((row) => row.map((v) => v - background));
  const start = squares(residual);
  const boxes = () =>
    layers.map((l, id) => bicluster(values, id, l.rows, l.columns));
  const labels = () =>
    values.map((_, i) => layers.findIndex((l) => l.rows.includes(i)));
  say(
    "initialize",
    "background",
    `표 전체의 평균 ${mean.toFixed(3)}을 바탕값으로 빼고 나머지를 봅니다.`,
    { metric: [start], metricName: "남은 제곱합" },
    { residual: start },
  );
  let reason = `정한 층 수 ${o.biclusterCount}개를 채웠습니다.`;
  while (layers.length < o.biclusterCount) {
    const at = layers.length + 1;
    if (squares(residual) <= 1e-12 * Math.max(1, squares(values))) {
      reason = "남은 값이 없어 멈춥니다.";
      break;
    }
    const layer = findLayer(
      residual,
      shape,
      o.threshold,
      o.iterations,
      (stage, rows, columns) =>
        stage === "start"
          ? say(
              "representatives",
              "start",
              `남은 값의 가장 큰 흐름에서 ${at}번째 층의 후보 ${rows.length}행 ${columns.length}열을 잡습니다.`,
              { rows, columns },
            )
          : stage === "release"
            ? say(
                "prune",
                "release",
                `층이 잘 설명하지 못하는 행과 열을 빼고 ${rows.length}행 ${columns.length}열을 남깁니다.`,
                { rows, columns },
              )
            : say(
                "refine",
                "alternate",
                `층의 높이와 소속을 번갈아 고칩니다. 지금 ${rows.length}행 ${columns.length}열입니다.`,
                { rows, columns },
              ),
    );
    if (!layer) {
      reason = "남은 값에서 행과 열을 함께 설명하는 층을 찾지 못했습니다.";
      break;
    }
    const size = layerSize(layer);
    let rival = 0;
    const cells = residual.flat();
    for (let t = 0; t < o.runs; t++) {
      const mixed = shuffle(cells, rng),
        fake = findLayer(
          values.map((_, i) => mixed.slice(i * m, (i + 1) * m)),
          shape,
          o.threshold,
          o.iterations,
        );
      if (fake) rival = Math.max(rival, layerSize(fake));
    }
    const real = size > rival;
    say(
      "test",
      real ? "accept" : "reject",
      real
        ? `남은 값을 ${o.runs}번 섞어 찾은 가장 큰 층 ${rival.toFixed(1)}보다 커서 받아들입니다.`
        : `섞은 값에서도 크기 ${rival.toFixed(1)}인 층이 나옵니다. 크기 ${size.toFixed(1)}인 이 층은 버립니다.`,
      { rows: layer.rows, columns: layer.columns },
      { layer: size, shuffled: rival },
    );
    if (!real) {
      reason = "우연보다 큰 층이 더 없어 멈춥니다.";
      break;
    }
    layers.push(layer);
    residual = addLayer(residual, layer, -1);
    say(
      "extract",
      "layer",
      `${at}번째 층을 뺍니다. 남은 제곱합 ${squares(residual).toFixed(1)}`,
      {
        labels: labels(),
        biclusters: boxes(),
        metric: [...r.state.metric, squares(residual)],
      },
      { residual: squares(residual) },
    );
    // Memberships stay; heights of every layer and the background are refitted in turn.
    for (let pass = 0; pass < 3; pass++) {
      const shift = residual.reduce((s, row) => s + total(row) / m, 0) / n;
      background += shift;
      residual = residual.map((row) => row.map((v) => v - shift));
      layers = layers.map((l) => {
        const open = addLayer(residual, l, 1),
          next = fitLayer(open, l.rows, l.columns, shape);
        residual = addLayer(open, next, -1);
        return next;
      });
    }
    say(
      "maximization",
      "backfit",
      `모든 층의 높이와 바탕값을 다시 맞춥니다. 남은 제곱합 ${squares(residual).toFixed(1)}`,
      {
        biclusters: boxes(),
        metric: [...r.state.metric, squares(residual)],
      },
      { residual: squares(residual), background },
    );
  }
  const explained = start > 0 ? 1 - squares(residual) / start : 0,
    ids = labels();
  // A layer whose rows all belong to earlier layers owns no row colour; put it last.
  const all = layers.map((_, c) => c),
    order = [
      ...all.filter((c) => ids.includes(c)),
      ...all.filter((c) => !ids.includes(c)),
    ];
  layers = order.map((c) => layers[c]);
  say(
    "finish",
    "done",
    `${reason} 층 ${layers.length}개가 바탕을 뺀 변동의 ${(100 * explained).toFixed(0)}%를 설명합니다.`,
    {
      labels: ids.map((l) => (l < 0 ? -1 : order.indexOf(l))),
      biclusters: boxes(),
    },
    {
      layers: layers.length,
      explained,
      background,
      ...Object.fromEntries(layers.map((l, c) => [`mu${c + 1}`, l.mu])),
    },
  );
};
