import type { DatasetDefinition } from "../recommendations";
import { random } from "../../engine/math";

type Rng = () => number;
const normal = (rng: Rng) => () =>
  Math.sqrt(-2 * Math.log(Math.max(1e-300, rng()))) *
  Math.cos(2 * Math.PI * rng());
/** Gamma(shape ≥ 1) by Marsaglia & Tsang (2000). */
function gamma(shape: number, rng: Rng, z: () => number) {
  const d = shape - 1 / 3,
    c = 1 / Math.sqrt(9 * d);
  for (;;) {
    const x = z(),
      v = (1 + c * x) ** 3;
    if (
      v > 0 &&
      Math.log(Math.max(1e-300, rng())) <
        0.5 * x * x + d - d * v + d * Math.log(v)
    )
      return d * v;
  }
}
const rowsFrom = (
  seed: number,
  count: number,
  make: (i: number, rng: Rng, z: () => number) => number[],
) => {
  const rng = random(seed),
    z = normal(rng);
  return Array.from({ length: count }, (_, i) => make(i, rng, z));
};
const numeric =
  (
    generator: string,
    featureNames: (d: number) => string[],
    make: (d: number) => (i: number, rng: Rng, z: () => number) => number[],
  ): DatasetDefinition["generate"] =>
  (seed, count, dimensions) => ({
    kind: "numeric",
    values: rowsFrom(seed, count, make(dimensions)),
    featureNames: featureNames(dimensions),
    provenance: { generator, seed, parameters: { count, dimensions } },
  });
const features = (d: number) =>
  Array.from({ length: d }, (_, j) => `특성 ${j + 1}`);

/** Datasets that only this group needs; ids start with "mixture-". */
export const mixtureDatasets: DatasetDefinition[] = [
  {
    id: "mixture-factors",
    name: "숨은 요인과 특성별 잡음",
    nameEn: "Hidden factors with unequal noise",
    description:
      "군집마다 숨은 요인 하나가 특성들을 함께 움직이고, 특성마다 잡음 크기가 다릅니다.",
    kind: "numeric",
    seed: 42,
    count: 150,
    dimensions: 6,
    generator: "mixture-factors-v1",
    generate: numeric("mixture-factors-v1", features, (dimensions) => {
      const d = Math.max(2, dimensions);
      const centers = [
          [0, 2.4],
          [0, 0],
          [2.4, 0],
        ],
        loads = [
          [1, 1, 0.8, 0, 0.8, 0],
          [1, 1, 0, 0.8, 0, -0.8],
          [1, 1, -0.8, 0.8, 0, 0],
        ],
        noise = [0.25, 0.25, 0.25, 0.9, 0.25, 0.9];
      return (i, _rng, z) => {
        const g = i % 3,
          factor = z();
        return Array.from(
          { length: d },
          (_, j) =>
            (centers[g][j] ?? 0) +
            loads[g][j % 6] * factor +
            noise[j % 6] * z(),
        );
      };
    }),
  },
  {
    id: "mixture-local-axes",
    name: "방향이 다른 납작한 군집",
    nameEn: "Flat clusters along different axes",
    description:
      "군집마다 다른 한 방향으로만 길게 퍼지고, 나머지 방향의 잡음은 모두 같습니다.",
    kind: "numeric",
    seed: 42,
    count: 150,
    dimensions: 5,
    generator: "mixture-local-axes-v1",
    generate: numeric("mixture-local-axes-v1", features, (dimensions) => {
      const d = Math.max(2, dimensions),
        directions = [
          [1, 0.25, 0.6, 0, 0],
          [-0.5, 1, 0, 0.6, 0],
          [0.7, 0.9, 0, 0, -0.6],
        ].map((row) => {
          const cut = Array.from({ length: d }, (_, j) => row[j] ?? 0),
            length = Math.hypot(...cut);
          return cut.map((v) => v / length);
        }),
        centers = [
          [0, -1.2],
          [-1.4, 0.9],
          [1.4, 0.9],
        ];
      return (i, _rng, z) => {
        const g = i % 3,
          along = 1.2 * z();
        return directions[g].map(
          (v, j) => (centers[g][j] ?? 0) + along * v + 0.16 * z(),
        );
      };
    }),
  },
  {
    id: "mixture-directions",
    name: "방향은 같고 길이는 다른 점",
    nameEn: "Directions with varying length",
    description:
      "원점에서 네 방향으로 뻗은 점입니다. 길이는 제각각이라 방향만 군집을 알려 줍니다.",
    kind: "numeric",
    seed: 42,
    count: 120,
    dimensions: 2,
    generator: "mixture-directions-v1",
    generate: numeric("mixture-directions-v1", features, (dimensions) => {
      const d = Math.max(2, dimensions),
        angles = [0.4, 1.9, 3.3, 5.1],
        widths = [0.2, 0.36, 0.22, 0.3];
      return (i, rng, z) => {
        const g = i % 4,
          angle = angles[g] + widths[g] * z(),
          length = 0.35 + 0.95 * rng();
        return Array.from({ length: d }, (_, j) =>
          j === 0
            ? length * Math.cos(angle)
            : j === 1
              ? length * Math.sin(angle)
              : 0.1 * length * z(),
        );
      };
    }),
  },
  {
    id: "mixture-topics",
    name: "길이가 다른 문서",
    nameEn: "Documents of different length",
    description:
      "주제 셋의 단어 빈도입니다. 긴 문서와 짧은 문서가 섞여 있어 빈도의 비율을 봐야 합니다.",
    kind: "numeric",
    seed: 42,
    count: 120,
    dimensions: 6,
    generator: "mixture-topics-v1",
    generate: numeric(
      "mixture-topics-v1",
      (d) => Array.from({ length: Math.max(3, d) }, (_, j) => `단어 ${j + 1}`),
      (dimensions) => {
        const d = Math.max(3, dimensions);
        return (i, rng, z) => {
          const g = i % 3,
            length = 4 + 40 * rng();
          const raw = Array.from({ length: d }, (_, j) =>
              gamma(j % 3 === g ? 7 : 3, rng, z),
            ),
            total = raw.reduce((a, b) => a + b, 0);
          return raw.map((v) => (length * v) / total);
        };
      },
    ),
  },
  {
    id: "mixture-survey",
    name: "세 가지 응답 유형",
    nameEn: "Three answering styles",
    description:
      "문항마다 낮음·보통·높음 가운데 하나를 고른 설문입니다. 숨은 유형 셋이 답을 정합니다.",
    kind: "categorical",
    seed: 42,
    count: 150,
    dimensions: 6,
    generator: "mixture-survey-v1",
    generate(seed, count, dimensions) {
      const rng = random(seed),
        d = Math.max(3, dimensions),
        answers = ["낮음 0", "보통 1", "높음 2"];
      // favourite[type][item]: the level that type picks with probability 0.76.
      const favourite = [
        [0, 0, 0, 1, 0, 1],
        [2, 2, 1, 2, 2, 2],
        [0, 1, 2, 2, 1, 0],
      ];
      const codes = Array.from({ length: count }, (_, i) => {
        const type = Math.floor((3 * i) / count);
        return Array.from({ length: d }, (_v, j) => {
          const likely = favourite[type][j % 6],
            draw = rng();
          return draw < 0.76
            ? likely
            : (likely + (draw < 0.88 ? 1 : 2)) % answers.length;
        });
      });
      // Every combination of answers has its own place: odd items across, even items up.
      const place = (row: number[], from: number) => {
        let at = 0,
          size = 1;
        for (let j = from; j < d; j += 2) {
          size /= 3;
          at += row[j] * size;
        }
        return 0.08 + 0.84 * (at + size / 2);
      };
      return {
        kind: "categorical",
        values: codes.map((row) => row.map((v) => answers[v])),
        featureNames: Array.from({ length: d }, (_, j) => `문항 ${j + 1}`),
        display: codes.map((row) => ({ x: place(row, 0), y: place(row, 1) })),
        provenance: {
          generator: "mixture-survey-v1",
          seed,
          parameters: { count, dimensions: d },
        },
      };
    },
  },
  {
    id: "mixture-ratios",
    name: "0과 1에 붙은 비율",
    nameEn: "Skewed proportions",
    description:
      "0과 1 사이의 비율 두 개입니다. 끝에 가까운 군집은 한쪽으로 길게 치우칩니다.",
    kind: "numeric",
    seed: 42,
    count: 150,
    dimensions: 2,
    generator: "mixture-ratios-v1",
    generate(seed, count) {
      const shapes = [
        [
          [1.6, 9],
          [3, 6],
        ],
        [
          [8, 1.8],
          [2, 8],
        ],
        [
          [5, 4],
          [9, 1.8],
        ],
      ];
      const values = rowsFrom(seed, count, (i, rng, z) =>
        shapes[i % 3].map(([a, b]) => {
          const x = gamma(a, rng, z);
          return x / (x + gamma(b, rng, z));
        }),
      );
      return {
        kind: "numeric",
        values,
        featureNames: ["비율 1", "비율 2"],
        display: values.map(([x, y]) => ({ x, y })),
        provenance: {
          generator: "mixture-ratios-v1",
          seed,
          parameters: { count, dimensions: 2 },
        },
      };
    },
  },
  {
    id: "mixture-linked-ratios",
    name: "함께 움직이는 비율",
    nameEn: "Correlated proportions",
    description:
      "두 비율이 함께 커지는 띠 두 개입니다. 축이 서로 독립이라는 가정이 깨집니다.",
    kind: "numeric",
    seed: 42,
    count: 150,
    dimensions: 2,
    generator: "mixture-linked-ratios-v1",
    generate(seed, count) {
      const values = rowsFrom(seed, count, (i, _rng, z) => {
        const along = 1.3 * z(),
          side = i % 2 ? 0.8 : -0.8;
        return [along - side, along + side].map(
          (v) => 1 / (1 + Math.exp(-(v + 0.12 * z()))),
        );
      });
      return {
        kind: "numeric",
        values,
        featureNames: ["비율 1", "비율 2"],
        display: values.map(([x, y]) => ({ x, y })),
        provenance: {
          generator: "mixture-linked-ratios-v1",
          seed,
          parameters: { count, dimensions: 2 },
        },
      };
    },
  },
];
