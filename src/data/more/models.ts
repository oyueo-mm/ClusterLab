import type { Dataset } from "../../engine/dataset";
import { random } from "../../engine/math";
import { normals, shuffle } from "../../engine/more/kit";
import type { DatasetDefinition } from "../recommendations";

interface Draw {
  rng: () => number;
  normal: () => number;
}
const tools = (seed: number): Draw => {
  const rng = random(seed);
  return { rng, normal: normals(rng) };
};
const provenance = (id: string, seed: number, count: number) => ({
  provenance: { generator: `${id}-v1`, seed, parameters: { count } },
});
type Named = [id: string, name: string, nameEn: string, description: string];

/** Whole series; `make` returns the values of one. */
function waves(
  [id, name, nameEn, description]: Named,
  make: (i: number, draw: Draw) => number[],
): DatasetDefinition {
  return {
    id,
    name,
    nameEn,
    description,
    kind: "timeseries",
    seed: 42,
    count: 24,
    dimensions: 1,
    generator: `${id}-v1`,
    generate(seed, count): Dataset {
      const draw = tools(seed);
      return {
        kind: "timeseries",
        series: Array.from({ length: count }, (_, i) => {
          const values = make(i, draw).map((v) => Math.round(v * 1e4) / 1e4);
          return {
            id: `시계열 ${i + 1}`,
            times: values.map((_v, t) => t),
            values,
          };
        }),
        ...provenance(id, seed, count),
      };
    },
  };
}
/** Points already in canvas units. */
function plane(
  [id, name, nameEn, description]: Named,
  make: (i: number, draw: Draw) => [number, number],
): DatasetDefinition {
  return {
    id,
    name,
    nameEn,
    description,
    kind: "numeric",
    seed: 42,
    count: 120,
    dimensions: 2,
    generator: `${id}-v1`,
    generate(seed, count): Dataset {
      const draw = tools(seed),
        values = Array.from({ length: count }, (_, i) => make(i, draw));
      return {
        kind: "numeric",
        values,
        display: values.map(([x, y]) => ({ x, y })),
        ...provenance(id, seed, count),
      };
    },
  };
}
/** A chain between a low and a high level; `leave` holds the chance to leave each. */
const twoLevels = (
  leave: [number, number],
  { rng, normal }: Draw,
  noise = 0.3,
) => {
  let high = rng() < leave[0] / (leave[0] + leave[1]);
  return Array.from({ length: 40 }, () => {
    if (rng() < leave[+high]) high = !high;
    return (high ? 1 : -1) + noise * normal();
  });
};
/** Weights of a random mixture of the corners; a small `alpha` stays near one corner. */
function mixture(k: number, alpha: number, { rng }: Draw) {
  // Gamma(α) for α < 1 by the boost Gamma(α+1)·U^(1/α), with α+1 drawn by rejection.
  const gamma = () => {
    for (;;) {
      const x = -Math.log(1 - rng()) * (1 + alpha);
      const ratio =
        Math.pow(x / (1 + alpha), alpha) *
        Math.exp(-x + x / (1 + alpha) + alpha);
      if (rng() < ratio) return x * Math.pow(1 - rng(), 1 / alpha);
    }
  };
  const w = Array.from({ length: k }, gamma),
    total = w.reduce((a, b) => a + b, 0) || 1;
  return w.map((v) => v / total);
}
const corners = [
  [0.1, 0.14],
  [0.9, 0.24],
  [0.42, 0.9],
];
const between = (w: number[], at: number[][]): [number, number] => [
  w.reduce((s, v, j) => s + v * at[j][0], 0),
  w.reduce((s, v, j) => s + v * at[j][1], 0),
];
const width = 20;
/** Three clusters in 20 features that own 1, 2 and 5 axes. */
function subspaces(count: number, { normal }: Draw) {
  const owned = [[0], [1, 2], [3, 4, 5, 6, 7]],
    centers = [
      [0, 1.5],
      [2.2, 0],
      [-2.2, -0.6],
    ],
    spread = [2.4, 2, 1.7],
    noise = [0.25, 0.35, 0.5];
  return Array.from({ length: count }, (_, i) => {
    const g = i % 3;
    return Array.from(
      { length: width },
      (_v, j) =>
        (centers[g][j] ?? 0) +
        (owned[g].includes(j) ? spread[g] : noise[g]) * normal(),
    );
  });
}
const highDimensional = (
  id: string,
  name: string,
  nameEn: string,
  description: string,
  count: number,
): DatasetDefinition => ({
  id,
  name,
  nameEn,
  description,
  kind: "numeric",
  seed: 42,
  count,
  dimensions: width,
  generator: `${id}-v1`,
  generate: (seed, rows): Dataset => ({
    kind: "numeric",
    values: subspaces(rows, tools(seed)),
    featureNames: Array.from({ length: width }, (_, j) => `특성 ${j + 1}`),
    ...provenance(id, seed, rows),
  }),
});
/** Datasets that only this group needs; ids start with "models-". */
export const modelsDatasets: DatasetDefinition[] = [
  waves(
    [
      "models-rhythms",
      "머무름이 다른 시계열",
      "Series with different dwell times",
      "모두 높은 값과 낮은 값을 오가지만, 오래 머무는 것과 번갈아 뛰는 것과 가끔만 솟는 것이 섞여 있습니다.",
    ],
    (i, draw) =>
      twoLevels(
        (
          [
            [0.07, 0.07],
            [0.9, 0.9],
            [0.12, 0.85],
          ] as [number, number][]
        )[i % 3],
        draw,
      ),
  ),
  waves(
    [
      "models-ramps",
      "오르는 톱니와 내리는 톱니",
      "Rising and falling saw teeth",
      "천천히 올라 뚝 떨어지는 시계열과 그것을 거꾸로 돌린 시계열입니다.",
    ],
    (i, { rng, normal }) => {
      const phase = Math.floor(rng() * 8);
      return Array.from({ length: 40 }, (_, t) => {
        const at = ((t + phase) % 8) / 7;
        return (i % 2 ? 1 - at : at) * 2 - 1 + 0.12 * normal();
      });
    },
  ),
  plane(
    [
      "models-crossing",
      "엇갈리는 두 직선",
      "Two crossing lines",
      "하나는 오르고 하나는 내리는 두 관계가 가운데서 엇갈립니다.",
    ],
    (i, { rng, normal }) => {
      const x = 0.06 + 0.88 * rng();
      return i % 2
        ? [x, 0.14 + 0.72 * x + 0.02 * normal()]
        : [x, 0.88 - 0.7 * x + 0.035 * normal()];
    },
  ),
  plane(
    [
      "models-tariffs",
      "출발은 같고 기울기는 다른 세 관계",
      "Three slopes from one origin",
      "왼쪽에서는 겹쳐 있다가 오른쪽으로 갈수록 벌어지는 세 직선입니다.",
    ],
    (i, { rng, normal }) => {
      const x = 0.05 + 0.9 * rng();
      return [x, 0.12 + [0.05, 0.42, 0.82][i % 3] * x + 0.014 * normal()];
    },
  ),
  highDimensional(
    "models-subspaces",
    "축 수가 다른 세 집단",
    "Groups with 1, 2 and 5 axes",
    "특성은 20개지만 집단마다 1개, 2개, 5개 축으로만 넓게 퍼지고 나머지에는 작은 잡음만 있습니다.",
    150,
  ),
  highDimensional(
    "models-scarce",
    "특성보다 점이 모자란 집단",
    "Fewer rows than the axes need",
    "특성은 20개인데 집단마다 점이 열여섯 개뿐이라, 퍼짐을 제대로 재기 어렵습니다.",
    48,
  ),
  {
    id: "models-parts",
    name: "부분을 더해 만든 표",
    nameEn: "Rows built by adding parts",
    description:
      "네 가지 무늬를 저마다 다른 양으로 더한 행입니다. 행마다 많이 든 무늬가 하나 있고, 전체 크기는 열 배까지 차이 납니다.",
    kind: "matrix",
    seed: 42,
    count: 24,
    dimensions: 16,
    generator: "models-parts-v1",
    generate(seed, count): Dataset {
      const draw = tools(seed),
        parts = Array.from({ length: 4 }, (_, c) =>
          Array.from({ length: 16 }, (_v, j) =>
            Math.floor(j / 4) === c ? 0.7 + 0.6 * draw.rng() : 0.03,
          ),
        ),
        columns = shuffle(
          Array.from({ length: 16 }, (_, j) => j),
          draw.rng,
        );
      const values = Array.from({ length: count }, (_, i) => {
        const size = Math.pow(10, draw.rng()),
          amount = parts.map((_, c) =>
            c === i % 4 ? 1 : 0.4 * draw.rng() ** 2,
          );
        return columns.map(
          (j) =>
            Math.round(
              100 *
                size *
                (0.85 + 0.3 * draw.rng()) *
                amount.reduce((s, a, c) => s + a * parts[c][j], 0),
            ) / 100,
        );
      });
      return {
        kind: "matrix",
        values,
        rowNames: values.map((_, i) => `행${i + 1}`),
        columnNames: columns.map((_, j) => `열${j + 1}`),
        ...provenance("models-parts", seed, count),
      };
    },
  },
  plane(
    [
      "models-triangle",
      "세 꼭짓점을 섞은 점",
      "Mixtures of three corners",
      "세 가지 극단을 여러 비율로 섞은 점입니다. 꼭짓점 가까이에 많고 사이에도 이어집니다.",
    ],
    (_i, draw) => {
      const [x, y] = between(mixture(3, 0.55, draw), corners);
      return [x + 0.008 * draw.normal(), y + 0.008 * draw.normal()];
    },
  ),
  plane(
    [
      "models-center",
      "가운데에 숨은 집단",
      "A group in the middle",
      "세 꼭짓점의 집단과, 셋을 섞은 자리인 한가운데의 집단입니다.",
    ],
    (i, { normal }) => {
      const [x, y] = [...corners, [0.47, 0.43]][i % 4];
      return [x + 0.03 * normal(), y + 0.03 * normal()];
    },
  ),
];
