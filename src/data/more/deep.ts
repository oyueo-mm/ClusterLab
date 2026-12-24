import type { NumericDataset } from "../../engine/dataset";
import { random } from "../../engine/math";
import type { DatasetDefinition } from "../recommendations";

const normals = (rng: () => number) => () =>
  Math.sqrt(-2 * Math.log(Math.max(1e-300, rng()))) *
  Math.cos(2 * Math.PI * rng());

/** Two hidden numbers per row, bent into `dimensions` features by a fixed smooth map. */
function bend(
  hidden: number[][],
  dimensions: number,
  noise: () => number,
  jitter = 0.12,
) {
  const wave = random(20160619),
    maps = Array.from({ length: dimensions }, () => ({
      u: 2 * wave() - 1,
      v: 2 * wave() - 1,
      turn: 2 * Math.PI * wave(),
    }));
  return hidden.map(([a, b]) =>
    maps.map(
      ({ u, v, turn }) =>
        Math.sin(1.6 * (u * a + v * b) + turn) + jitter * noise(),
    ),
  );
}
const centers = [
  [-1.5, -1.3],
  [1.4, -1.5],
  [1.5, 1.4],
  [-1.3, 1.5],
];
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
  ) => { values: number[][]; labels?: number[] },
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
/** 4 × 4 pictures: left column, bottom row, diagonal and ring, with changing ink and one stray pixel. */
const glyphs = [
  [0, 4, 8, 12],
  [12, 13, 14, 15],
  [3, 6, 9, 12],
  [5, 6, 9, 10],
];
/** Datasets that only this group needs; ids start with "deep-". */
export const deepDatasets: DatasetDefinition[] = [
  definition(
    "deep-bent",
    "휘어진 곡면 위 네 집단",
    "Four groups on a bent sheet",
    "숨은 수 두 개를 휘어 특성 여러 개로 바꾼 자료. 앞의 두 특성만 보면 집단이 겹칩니다.",
    10,
    (count, dimensions, rng) => {
      const noise = normals(rng),
        labels = Array.from({ length: count }, (_, i) => i % 4),
        hidden = labels.map((c) => [
          centers[c][0] + 0.25 * noise(),
          centers[c][1] + 0.25 * noise(),
        ]);
      return { values: bend(hidden, dimensions, noise), labels };
    },
  ),
  definition(
    "deep-glyphs",
    "4×4 작은 그림 네 종류",
    "Four kinds of 4×4 pictures",
    "세로선, 가로선, 대각선, 네모를 점 16개의 밝기로 적은 자료. 같은 모양도 진하기가 다릅니다.",
    16,
    (count, dimensions, rng) => {
      const noise = normals(rng),
        labels = Array.from({ length: count }, (_, i) => i % 4);
      return {
        values: labels.map((c) => {
          const ink = 0.35 + 0.65 * rng();
          return Array.from(
            { length: dimensions },
            (_, j) => (glyphs[c].includes(j % 16) ? ink : 0) + 0.1 * noise(),
          );
        }),
        labels,
      };
    },
  ),
  definition(
    "deep-arcs",
    "휘어진 곡면 위 두 초승달",
    "Two crescents on a bent sheet",
    "숨은 평면에서 맞물린 초승달 두 개를 특성 여러 개로 휜 자료. 군집이 둥글지 않습니다.",
    10,
    (count, dimensions, rng) => {
      const noise = normals(rng),
        labels = Array.from({ length: count }, (_, i) => i % 2),
        hidden = labels.map((c) => {
          const t = Math.PI * rng(),
            side = c ? -1 : 1;
          return [
            1.5 * (side * Math.cos(t) + (c ? 0.5 : -0.5)) + 0.08 * noise(),
            1.5 * side * Math.sin(t) + 0.08 * noise(),
          ];
        });
      return { values: bend(hidden, dimensions, noise, 0.04), labels };
    },
  ),
  definition(
    "deep-sheet",
    "집단이 없는 휘어진 곡면",
    "A bent sheet without groups",
    "같은 곡면을 고르게 채워 나눌 집단이 없는 자료",
    10,
    (count, dimensions, rng) => {
      const noise = normals(rng);
      return {
        values: bend(
          Array.from({ length: count }, () => [4 * rng() - 2, 4 * rng() - 2]),
          dimensions,
          noise,
        ),
      };
    },
  ),
];
