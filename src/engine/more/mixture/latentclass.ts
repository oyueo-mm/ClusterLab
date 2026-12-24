/**
 * Latent class analysis with polytomous items. Model: Lazarsfeld & Henry (1968),
 * Latent Structure Analysis; estimation by EM: Goodman (1974), Exploratory latent
 * structure analysis using both identifiable and unidentifiable models.
 * Items are independent given the class. No covariates, no missing answers and no
 * smoothing: an answer probability may become exactly zero.
 */
import type { MoreEngine } from "../spec";
import { EMPTY, fit, percent, replay, type Mixture } from "./common";
import { symmetricEigen } from "../../linalg";
import { random } from "../../math";
import { wholeK } from "../kit";

export interface LcaModel {
  weights: number[];
  /** answers[class][item][level]. */
  answers: number[][][];
}
/** Level codes in sorted order, item by item. */
export function encode(values: string[][]) {
  const levels = values[0].map((_, j) =>
    [...new Set(values.map((row) => row[j]))].sort(),
  );
  return {
    levels,
    codes: values.map((row) => row.map((v, j) => levels[j].indexOf(v))),
  };
}
export function lcaMixture(
  codes: number[][],
  sizes: number[],
  k: number,
): Mixture<LcaModel> {
  const n = codes.length;
  return {
    start(seed) {
      const rng = random(seed);
      return {
        seeds: [],
        responsibilities: codes.map(() => {
          const raw = Array.from(
              { length: k },
              () => -Math.log(1 - rng()) + 1e-12,
            ),
            total = raw.reduce((a, b) => a + b, 0);
          return raw.map((v) => v / total);
        }),
      };
    },
    maximize(resp, old) {
      const m: LcaModel = { weights: [], answers: [] };
      for (let c = 0; c < k; c++) {
        const nk = resp.reduce((s, row) => s + row[c], 0);
        m.weights.push(nk / n);
        if (old && nk < EMPTY) {
          m.answers.push(old.answers[c]);
          continue;
        }
        m.answers.push(
          sizes.map((size, j) => {
            const p = Array(size).fill(0) as number[];
            codes.forEach((row, i) => (p[row[j]] += resp[i][c] / nk));
            return p;
          }),
        );
      }
      return m;
    },
    joint: (m) =>
      codes.map((row) =>
        m.weights.map((w, c) =>
          row.reduce(
            (s, level, j) => s + Math.log(m.answers[c][j][level]),
            Math.log(w),
          ),
        ),
      ),
  };
}
export const lcaParameters = (k: number, sizes: number[]) =>
  k - 1 + k * sizes.reduce((s, v) => s + v - 1, 0);
/** First two axes of multiple correspondence analysis: rows with alike answers are near. */
export function correspondence(codes: number[][], sizes: number[]) {
  const n = codes.length,
    items = sizes.length,
    offset = sizes.map((_, j) => sizes.slice(0, j).reduce((a, b) => a + b, 0)),
    width = sizes.reduce((a, b) => a + b, 0),
    share = Array(width).fill(0) as number[];
  codes.forEach((row) =>
    row.forEach((v, j) => (share[offset[j] + v] += 1 / (n * items))),
  );
  const table = codes.map((row) => {
    const z = share.map((c) => -Math.sqrt(c));
    row.forEach((v, j) => {
      const at = offset[j] + v;
      z[at] += 1 / (items * Math.sqrt(share[at]));
    });
    return z;
  });
  const cross = share.map((_, a) =>
    share.map((_v, b) => table.reduce((s, z) => s + (z[a] * z[b]) / n, 0)),
  );
  const { vectors } = symmetricEigen(cross);
  return table.map((z) =>
    [1, 2].map((t) =>
      width >= t ? z.reduce((s, v, a) => s + v * vectors[a][width - t], 0) : 0,
    ),
  );
}
export const latentclass: MoreEngine = (points, o, r, input) => {
  if (input?.kind !== "categorical" || !input.values[0]?.length)
    throw new Error("문항별 응답이 담긴 범주형 자료가 필요합니다.");
  const { levels, codes } = encode(input.values),
    sizes = levels.map((l) => l.length),
    k = wholeK(o, points.length),
    runs = Math.max(1, Math.trunc(o.runs)),
    f = fit(lcaMixture(codes, sizes, k), o, runs),
    n = codes.length;
  // Dozens of items with many levels would make the eigenproblem the main cost.
  const map =
    sizes.reduce((a, b) => a + b, 0) <= 80
      ? correspondence(codes, sizes)
      : undefined;
  const parameters = lcaParameters(k, sizes),
    patterns = new Set(codes.map((row) => row.join())).size,
    bic = (value: number) => parameters * Math.log(n) - 2 * value;
  const strongest = (m: LcaModel, order: number[]) => {
    // The item whose answers differ most between classes: total variation distance.
    let best = 0,
      gap = -1;
    sizes.forEach((_, j) => {
      const spread = Math.max(
        ...m.answers[order[0]][j].map(
          (_v, l) =>
            Math.max(...m.answers.map((a) => a[j][l])) -
            Math.min(...m.answers.map((a) => a[j][l])),
        ),
      );
      if (spread > gap) [gap, best] = [spread, j];
    });
    return best;
  };
  const names = input.featureNames ?? sizes.map((_, j) => `문항 ${j + 1}`);
  replay(
    r,
    f,
    {
      k,
      metricName: "로그우도",
      opening: `응답자 ${n}명에게 유형 ${k}개의 소속 확률을 무작위로 줍니다.`,
      openingView: {
        extra: {
          ...(map
            ? {
                embedding: map,
                embeddingTitle: "응답이 비슷할수록 가까운 지도",
              }
            : {}),
          facts: { "응답 조합": patterns, "모수 개수": parameters },
        },
      },
      describeE: (_t, moved, value) =>
        `응답을 보고 각 사람이 어느 유형일지 확률을 계산합니다. ${
          moved ? `${moved}명의 유형이 바뀝니다.` : "바뀐 사람은 없습니다."
        } 로그우도 ${value.toFixed(2)}`,
      describeM: (t) => {
        const m = f.models[t],
          j = strongest(m, [0]);
        return `유형마다 문항별 응답 확률을 다시 셉니다. 유형을 가장 잘 가르는 문항은 “${names[j]}”입니다.`;
      },
      view: (m, t, order) => {
        const p = t ? f.posteriors[t - 1] : f.first;
        return {
          extra: {
            matrix: {
              title: "유형별 응답 확률 (행: 유형, 열: 문항·응답)",
              values: order.map((c) => m.answers[c].flat()),
            },
            table: {
              title: "유형별 응답 확률",
              columns: [
                "문항",
                "응답",
                ...order.map(
                  (c, i) => `유형 ${i + 1} (${percent(m.weights[c])})`,
                ),
              ],
              rows: levels.flatMap((l, j) =>
                l.map((name, v) => [
                  names[j],
                  name,
                  ...order.map((c) => percent(m.answers[c][j][v])),
                ]),
              ),
            },
            ...(map
              ? {
                  embeddingCenters: order.map((c) => {
                    const nk = p.reduce((s, row) => s + row[c], 0);
                    return [0, 1].map(
                      (a) =>
                        map.reduce((s, z, i) => s + p[i][c] * z[a], 0) /
                        Math.max(nk, 1e-12),
                    );
                  }),
                }
              : {}),
          },
        };
      },
      viewE: (_p, t) => ({
        facts: {
          "응답 조합": patterns,
          "모수 개수": parameters,
          BIC: bic(f.objective[t]),
        },
      }),
      closing: (clusters) => `응답 유형 ${clusters}개로 나눴습니다.`,
      result: () => ({ bic: bic(f.objective.at(-1)!) }),
    },
    runs,
  );
};
