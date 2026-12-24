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
const base = { seed: 42, count: 120 };
const provenance = (generator: string, seed: number, count: number) => ({
  generator,
  seed,
  parameters: { count },
});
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
    ...base,
    id,
    name,
    nameEn,
    description,
    kind: "numeric",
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
        provenance: provenance(`${id}-v1`, seed, count),
      };
    },
  };
}
/** One sample a tick; `make` returns the position at that moment. */
function stream(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  make: Make,
): DatasetDefinition {
  return {
    ...base,
    id,
    name,
    nameEn,
    description,
    kind: "stream",
    count: 300,
    dimensions: 2,
    generator: `${id}-v1`,
    generate(seed, count): Dataset {
      const rng = random(seed),
        normal = normals(rng);
      return {
        kind: "stream",
        samples: Array.from({ length: count }, (_, i) => ({
          time: i,
          values: make(i, count, rng, normal),
        })),
        provenance: provenance(`${id}-v1`, seed, count),
      };
    },
  };
}
const size = ["가로 위치", "세로 위치", "너비", "높이"],
  event = ["가로 위치", "세로 위치", "시각", "측정값"];

/** Datasets that only this group needs; ids start with "density-". */
export const densityDatasets: DatasetDefinition[] = [
  table(
    "density-buildings",
    "크기가 다른 건물",
    "Buildings of different sizes",
    "작은 집이 모인 마을, 큰 건물 몇 채가 붙은 단지, 흩어진 창고",
    size,
    (i, _count, rng, normal) => {
      const g = i % 10;
      if (g < 5) {
        // A village of small houses.
        const s = 0.016 + 0.01 * rng();
        return [0.27 + 0.075 * normal(), 0.68 + 0.075 * normal(), s, s];
      }
      if (g < 7) {
        // Large halls, few but heavy, along a road.
        const slot = Math.floor(i / 10) * 2 + (g - 5);
        return [
          0.5 + 0.075 * (slot % 6) + 0.004 * normal(),
          0.2 + 0.085 * (Math.floor(slot / 6) % 3) + 0.004 * normal(),
          0.05 + 0.012 * rng(),
          0.05 + 0.02 * rng(),
        ];
      }
      if (g < 9) {
        // A second, looser estate.
        return [
          0.76 + 0.06 * normal(),
          0.74 + 0.06 * normal(),
          0.022 + 0.012 * rng(),
          0.022 + 0.012 * rng(),
        ];
      }
      return [0.04 + 0.92 * rng(), 0.04 + 0.92 * rng(), 0.012, 0.012];
    },
  ),
  table(
    "density-streets",
    "길을 따라 늘어선 건물",
    "Buildings along streets",
    "굽은 길 두 줄을 따라 붙은 건물과 홀로 선 집",
    size,
    (i, count, rng, normal) => {
      if (i % 12 === 11)
        return [0.05 + 0.9 * rng(), 0.05 + 0.9 * rng(), 0.014, 0.014];
      const g = i % 2,
        t = (i + rng()) / count,
        a = Math.PI * t;
      return [
        (g ? 0.62 : 0.38) - 0.3 * Math.cos(a) * (g ? -1 : 1),
        g ? 0.45 - 0.32 * Math.sin(a) : 0.55 + 0.32 * Math.sin(a),
        0.02 + 0.014 * rng() + 0.001 * normal(),
        0.02 + 0.014 * rng(),
      ];
    },
  ),
  table(
    "density-sprawl",
    "빈틈없이 퍼진 건물",
    "Urban sprawl",
    "크기도 간격도 고르게 퍼져 뚜렷한 동네가 없는 도시",
    size,
    (_i, _count, rng) => [
      0.06 + 0.88 * rng(),
      0.06 + 0.88 * rng(),
      0.012 + 0.05 * rng() ** 2,
      0.012 + 0.05 * rng() ** 2,
    ],
  ),
  table(
    "density-crossing",
    "시각이 다른 두 이동 경로",
    "Crossing tracks",
    "같은 곳을 다른 때에 지난 두 경로, 같은 곳에서 잰 다른 값, 잡음",
    event,
    (i, count, rng, normal) => {
      const t = i / count,
        g = i % 8;
      if (g === 7)
        return [
          0.05 + 0.9 * rng(),
          0.05 + 0.9 * rng(),
          100 * rng(),
          10 + 20 * rng(),
        ];
      if (g < 3)
        // Early: from the lower left to the upper right.
        return [
          0.15 + 0.65 * t + 0.018 * normal(),
          0.22 + 0.6 * t + 0.018 * normal(),
          45 * t + normal(),
          15 + 0.5 * normal(),
        ];
      if (g < 6)
        // Later: from the upper left to the lower right, over the same middle.
        return [
          0.15 + 0.65 * t + 0.018 * normal(),
          0.82 - 0.6 * t + 0.018 * normal(),
          55 + 45 * t + normal(),
          15 + 0.5 * normal(),
        ];
      // A warm spot that touches the end of the early track in place and time.
      return [
        0.84 + 0.025 * normal(),
        0.84 + 0.025 * normal(),
        44 + 3 * normal(),
        25 + 0.5 * normal(),
      ];
    },
  ),
  table(
    "density-warming",
    "두 지역의 다른 온도",
    "Regions with different readings",
    "나란히 붙어 있지만 측정값이 다른 두 지역이 오래 이어진 기록",
    event,
    (i, _count, rng, normal) => {
      const g = i % 2;
      return [
        (g ? 0.6 : 0.4) + 0.07 * normal(),
        0.5 + 0.14 * normal(),
        30 * rng(),
        (g ? 24 : 16) + 0.8 * normal(),
      ];
    },
  ),
  table(
    "density-gradual",
    "서서히 바뀌는 값",
    "Gradual change",
    "왼쪽에서 오른쪽으로 값이 조금씩 커져 끊긴 곳이 없는 기록",
    event,
    (_i, _count, rng, normal) => {
      const x = rng();
      return [
        0.1 + 0.8 * x,
        0.5 + 0.05 * normal(),
        20 * rng(),
        10 + 20 * x + 0.4 * normal(),
      ];
    },
  ),
  stream(
    "density-stream-shift",
    "옮겨 가고 사라지는 흐름",
    "Drifting stream",
    "한 무리는 머물고, 한 무리는 옮겨 가고, 한 무리는 중간에 새 무리로 바뀝니다.",
    (i, count, rng, normal) => {
      const t = i / count,
        g = i % 3;
      if (i % 17 === 16) return [rng(), rng()];
      if (g === 0) return [0.22 + 0.035 * normal(), 0.25 + 0.035 * normal()];
      if (g === 1)
        return [0.3 + 0.4 * t + 0.035 * normal(), 0.8 + 0.035 * normal()];
      return t < 0.45
        ? [0.55 + 0.035 * normal(), 0.45 + 0.035 * normal()]
        : [0.82 + 0.035 * normal(), 0.2 + 0.035 * normal()];
    },
  ),
  stream(
    "density-stream-shapes",
    "꺾인 띠의 흐름",
    "Bent bands stream",
    "서로 감싸는 꺾인 띠 두 개에서 번갈아 점이 나오는, 모양이 변하지 않는 흐름",
    (i, _count, rng, normal) => {
      // Along a hook: up the long side, then across.
      const g = i % 2,
        t = 0.95 * rng(),
        x = 0.17 + Math.max(0, t - 0.6) + 0.022 * normal(),
        y = 0.15 + Math.min(0.6, t) + 0.022 * normal();
      return g ? [0.95 - x, 0.95 - y] : [x, y];
    },
  ),
  stream(
    "density-stream-scatter",
    "흩어진 흐름",
    "Scattered stream",
    "뭉친 곳 없이 고르게 들어오는 흐름",
    (_i, _count, rng) => [rng(), rng()],
  ),
];
