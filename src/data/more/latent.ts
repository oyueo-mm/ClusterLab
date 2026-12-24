import type { NumericDataset } from "../../engine/dataset";
import { random } from "../../engine/math";
import type { DatasetDefinition } from "../recommendations";

const normals = (rng: () => number) => () =>
  Math.sqrt(-2 * Math.log(Math.max(1e-300, rng()))) *
  Math.cos(2 * Math.PI * rng());

/** Hidden numbers mixed and bent into `dimensions` features by a fixed smooth map. */
function mix(
  hidden: number[][],
  dimensions: number,
  noise: () => number,
  { jitter = 0.05, reach = 1.2, key = 20170806 } = {},
) {
  const wave = random(key),
    maps = Array.from({ length: dimensions }, () => ({
      weight: hidden[0].map(() => 2 * wave() - 1),
      turn: 2 * Math.PI * wave(),
    }));
  return hidden.map((row) =>
    maps.map(
      ({ weight, turn }) =>
        Math.sin(reach * row.reduce((s, v, j) => s + v * weight[j], 0) + turn) +
        jitter * noise(),
    ),
  );
}
function definition(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  dimensions: number,
  make: (
    count: number,
    dimensions: number,
    rng: () => number,
  ) => { values: number[][]; labels: number[] },
): DatasetDefinition {
  return {
    id,
    name,
    nameEn,
    description,
    kind: "numeric",
    seed: 42,
    count: 120,
    dimensions,
    generator: `${id}-v1`,
    generate(seed, count, width): NumericDataset {
      const d = Math.max(2, width);
      return {
        kind: "numeric",
        ...make(count, d, random(seed)),
        provenance: {
          generator: `${id}-v1`,
          seed,
          parameters: { count, dimensions: d },
        },
      };
    },
  };
}
/** Shares of 20 rows; a large group is ten times the smallest one. */
const unequal = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4];
const spots = [
  [-1.5, -1.2],
  [1.4, -1.5],
  [1.6, 1.0],
  [-0.2, 1.7],
  [-1.9, 1.1],
];
/** Datasets that only this group needs; ids start with "latent-". */
export const latentDatasets: DatasetDefinition[] = [
  definition(
    "latent-shared",
    "세 집단과 공통 변화",
    "Three groups with shared variation",
    "집단을 가르는 숨은 수 두 개에, 집단과 상관없이 크게 변하는 숨은 수 두 개를 섞은 자료",
    12,
    (count, dimensions, rng) => {
      const noise = normals(rng),
        labels = Array.from({ length: count }, (_, i) => i % 3);
      return {
        values: mix(
          labels.map((c) => [
            1.1 * Math.cos((2 * Math.PI * c) / 3) + 0.15 * noise(),
            1.1 * Math.sin((2 * Math.PI * c) / 3) + 0.15 * noise(),
            3 * rng() - 1.5,
            3 * rng() - 1.5,
          ]),
          dimensions,
          noise,
          { reach: 0.8 },
        ),
        labels,
      };
    },
  ),
  definition(
    "latent-drift",
    "모양이 다른 밀집과 잡음",
    "Dense shapes with stray points",
    "숨은 평면의 초승달 두 개와 둥근 덩어리 하나, 흩어진 잡음을 특성 여러 개로 휜 자료",
    10,
    (count, dimensions, rng) => {
      const noise = normals(rng),
        labels = Array.from({ length: count }, (_, i) =>
          i % 15 === 14 ? 3 : i % 5 === 4 ? 2 : i % 2,
        ),
        size = [0, 1].map((c) => labels.filter((l) => l === c).length),
        placed = [0, 0];
      return {
        values: mix(
          labels.map((c) => {
            if (c === 3) return [5 * rng() - 2.5, 5 * rng() - 2.5];
            if (c === 2) return [2.1 + 0.13 * noise(), 1.5 + 0.13 * noise()];
            // Evenly spread along the crescent, so that no accidental gap cuts it.
            const t = (Math.PI * (placed[c]++ + rng())) / size[c],
              side = c ? -1 : 1;
            return [
              1.4 * (side * Math.cos(t) + (c ? 0.5 : -0.5)) + 0.06 * noise(),
              1.4 * side * Math.sin(t) - (c ? 0.1 : -0.1) + 0.06 * noise(),
            ];
          }),
          dimensions,
          noise,
          { jitter: 0.02, reach: 1 },
        ),
        labels,
      };
    },
  ),
  definition(
    "latent-unequal",
    "크기가 다른 다섯 집단",
    "Five groups of unequal size",
    "가장 큰 집단이 40%, 가장 작은 집단이 10%인 다섯 집단을 특성 여러 개로 휜 자료",
    10,
    (count, dimensions, rng) => {
      const noise = normals(rng),
        labels = Array.from({ length: count }, (_, i) => unequal[(i * 7) % 20]);
      return {
        values: mix(
          labels.map((c) => spots[c].map((v) => v + 0.22 * noise())),
          dimensions,
          noise,
          { jitter: 0.08 },
        ),
        labels,
      };
    },
  ),
  definition(
    "latent-strength",
    "세기가 제각각인 무늬",
    "Patterns of varying strength",
    "공통 바탕에 네 무늬 가운데 하나를 얹고 행 전체의 세기를 세 배까지 바꾼 자료",
    16,
    (count, dimensions, rng) => {
      const noise = normals(rng),
        labels = Array.from({ length: count }, (_, i) => i % 4);
      return {
        values: labels.map((c) => {
          const strength = 1 + 2 * rng();
          return Array.from(
            { length: dimensions },
            (_, j) =>
              strength * (1 + 0.6 * Number(j % 4 === c)) + 0.12 * noise(),
          );
        }),
        labels,
      };
    },
  ),
];
