import type { Dataset } from "../../engine/dataset";
import { random } from "../../engine/math";
import { normals } from "../../engine/more/kit";
import type { DatasetDefinition } from "../recommendations";

type Make = (
  i: number,
  count: number,
  rng: () => number,
  normal: () => number,
) => number[];
/** Rows whose first two columns are already canvas coordinates. */
function table(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  featureNames: string[],
  make: Make,
): DatasetDefinition {
  return {
    id,
    name,
    nameEn,
    description,
    kind: "numeric",
    seed: 42,
    count: 120,
    dimensions: featureNames.length,
    generator: `${id}-v1`,
    generate(seed, count): Dataset {
      const rng = random(seed),
        normal = normals(rng);
      const values = Array.from({ length: count }, (_, i) =>
        make(i, count, rng, normal),
      );
      return {
        kind: "numeric",
        values,
        featureNames,
        display: values.map(([x, y]) => ({ x, y })),
        provenance: {
          generator: `${id}-v1`,
          seed,
          parameters: { count },
        },
      };
    },
  };
}
const plane = ["가로축", "세로축"],
  fix = ["가로 위치", "세로 위치", "위치 오차"];
/** A uniform point of a disc. */
const disc = (x: number, y: number, radius: number, rng: () => number) => {
  const a = 2 * Math.PI * rng(),
    d = radius * Math.sqrt(rng());
  return [x + d * Math.cos(a), y + d * Math.sin(a)];
};
/** Datasets that only this group needs; ids start with "modes-". */
export const modesDatasets: DatasetDefinition[] = [
  table(
    "modes-sea",
    "잡음의 바다",
    "Sea of noise",
    "점 셋 중 둘이 고르게 뿌려진 잡음이고, 그 속에 작은 군집 네 개가 숨어 있습니다.",
    plane,
    (i, _count, rng, normal) => {
      if (i % 3) return [0.03 + 0.94 * rng(), 0.03 + 0.94 * rng()];
      const [x, y] = [
        [0.2, 0.25],
        [0.2, 0.75],
        [0.52, 0.5],
        [0.82, 0.72],
      ][Math.floor(i / 3) % 4];
      return [x + 0.014 * normal(), y + 0.014 * normal()];
    },
  ),
  table(
    "modes-tilted",
    "비스듬히 놓인 군집",
    "Tilted bands in noise",
    "축에 눌러 모으면 서로 겹쳐 버리는 비스듬한 띠 두 개와 잡음",
    plane,
    (i, _count, rng, normal) => {
      if (i % 4 === 3) return [0.03 + 0.94 * rng(), 0.03 + 0.94 * rng()];
      const t = rng() * 0.62,
        shift = i % 2 ? 0.12 : -0.12;
      return [
        0.19 + t - shift + 0.012 * normal(),
        0.19 + t + shift + 0.012 * normal(),
      ];
    },
  ),
  table(
    "modes-plots",
    "고르게 심은 밭",
    "Evenly planted plots",
    "안쪽은 고르지만 심은 간격이 서로 다른 밭 세 곳과 몇 그루의 외딴 나무",
    plane,
    (i, _count, rng) => {
      const g = i % 20;
      if (g === 19) return [0.02 + 0.96 * rng(), 0.02 + 0.96 * rng()];
      if (g < 8) return [0.1 + 0.27 * rng(), 0.1 + 0.27 * rng()];
      if (g < 13) return disc(0.72, 0.27, 0.19, rng);
      const a = Math.PI * rng(),
        d = Math.sqrt(0.2 ** 2 + (0.36 ** 2 - 0.2 ** 2) * rng());
      return [0.48 + 1.15 * d * Math.cos(a), 0.56 + d * Math.sin(a)];
    },
  ),
  table(
    "modes-fixes",
    "오차가 다른 위치 기록",
    "Position fixes with errors",
    "정확하게 잰 두 무리 사이를, 오차가 큰 기록 몇 개가 다리처럼 잇고 있습니다.",
    fix,
    (i, count, rng, normal) => {
      const g = i % 6;
      if (g === 5) {
        const t = (Math.floor(i / 6) + rng()) / Math.max(1, count / 6);
        return [
          0.24 + 0.52 * t,
          0.4 + 0.2 * t + 0.02 * normal(),
          0.075 + 0.03 * rng(),
        ];
      }
      const [x, y] = g % 2 ? [0.76, 0.62] : [0.24, 0.38];
      return [x + 0.05 * normal(), y + 0.075 * normal(), 0.004 + 0.008 * rng()];
    },
  ),
  table(
    "modes-stations",
    "정확한 관측소와 흐린 관측소",
    "Sharp and blurred stations",
    "모양은 같고 위치 오차만 다른 세 무리",
    fix,
    (i, _count, rng, normal) => {
      const g = i % 3,
        [x, y] = [
          [0.25, 0.3],
          [0.75, 0.3],
          [0.5, 0.75],
        ][g];
      return [
        x + 0.05 * normal(),
        y + 0.05 * normal(),
        [0.004, 0.03, 0.12][g] * (0.8 + 0.4 * rng()),
      ];
    },
  ),
  table(
    "modes-blurred",
    "모두 흐린 위치 기록",
    "All positions blurred",
    "두 무리가 있지만 모든 위치의 오차가 무리 크기만큼 큰 기록",
    fix,
    (i, _count, rng, normal) => [
      (i % 2 ? 0.68 : 0.32) + 0.05 * normal(),
      0.5 + 0.09 * normal(),
      0.1 + 0.03 * rng(),
    ],
  ),
];
