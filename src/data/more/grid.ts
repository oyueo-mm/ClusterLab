import type { DatasetDefinition } from "../recommendations";
import type { NumericDataset } from "../../engine/dataset";
import { random } from "../../engine/math";
import { normals } from "../../engine/more/kit";

/** Per cluster: attribute → centre. Attributes without an entry are uniform. */
type Profile = Record<number, number>;
/** Rows cycle through the clusters; the last `noise` share of each cycle is uniform. */
const groupOf = (i: number, groups: number, noise: number) =>
  noise > 0 && i % Math.round(1 / noise) === Math.round(1 / noise) - 1
    ? -1
    : i % groups;
function axisParallel(
  generator: string,
  profiles: Profile[],
  base: number,
  noise: number,
  deviation: number,
) {
  return (seed: number, count: number, dimensions = base): NumericDataset => {
    const rng = random(seed),
      normal = normals(rng),
      d = Math.max(base, dimensions);
    return {
      kind: "numeric",
      values: Array.from({ length: count }, (_, i) => {
        const g = groupOf(i, profiles.length, noise);
        return Array.from({ length: d }, (_, j) => {
          const centre = g < 0 ? undefined : profiles[g][j];
          return centre === undefined ? rng() : centre + deviation * normal();
        });
      }),
      featureNames: Array.from({ length: d }, (_, j) => `축 ${j + 1}`),
      provenance: {
        generator,
        seed,
        parameters: { count, dimensions: d, groups: profiles.length, noise },
      },
    };
  };
}
/** Three rods in space, each long in its own oblique direction. */
function oriented(seed: number, count: number, dimensions = 3): NumericDataset {
  const rng = random(seed),
    normal = normals(rng),
    d = Math.max(3, dimensions);
  const rods = [
    { centre: [0.45, 0.55, 0.3], along: [0.72, 0.62, 0.31] },
    { centre: [0.55, 0.5, 0.5], along: [0.65, -0.7, 0.3] },
    { centre: [0.5, 0.45, 0.72], along: [0.95, 0.1, -0.3] },
  ];
  return {
    kind: "numeric",
    values: Array.from({ length: count }, (_, i) => {
      const { centre, along } = rods[i % 3],
        t = (rng() - 0.5) * 0.85;
      return Array.from({ length: d }, (_, j) =>
        j < 3 ? centre[j] + t * along[j] + 0.02 * normal() : rng(),
      );
    }),
    featureNames: Array.from({ length: d }, (_, j) => `축 ${j + 1}`),
    provenance: {
      generator: "grid-oriented-v1",
      seed,
      parameters: { count, dimensions: d, groups: 3 },
    },
  };
}
const profiles: Profile[] = [
  { 0: 0.25, 1: 0.72, 2: 0.3 },
  { 0: 0.75, 1: 0.4, 3: 0.7 },
  { 1: 0.12, 3: 0.25, 4: 0.6 },
];
/** Datasets that only this group needs; ids start with "grid-". */
export const gridDatasets: DatasetDefinition[] = [
  {
    id: "grid-subspace",
    name: "축이 다른 세 군집",
    nameEn: "Clusters in different subspaces",
    description:
      "군집마다 다른 축 세 개에서만 모이고 나머지 축은 고르게 퍼진 데이터",
    kind: "numeric",
    seed: 42,
    count: 150,
    dimensions: 5,
    generator: "grid-subspace-v1",
    generate: axisParallel("grid-subspace-v1", profiles, 5, 0.1, 0.03),
  },
  {
    id: "grid-rods",
    name: "축을 따라 뻗은 막대",
    nameEn: "Axis-parallel rods",
    description: "세 막대가 각각 한 축을 따라 길게 뻗은 3차원 데이터",
    kind: "numeric",
    seed: 42,
    count: 150,
    dimensions: 3,
    generator: "grid-rods-v1",
    generate: axisParallel(
      "grid-rods-v1",
      [
        { 1: 0.8, 2: 0.25 },
        { 0: 0.8, 2: 0.75 },
        { 0: 0.25, 1: 0.25 },
      ],
      3,
      0,
      0.025,
    ),
  },
  {
    id: "grid-rods-noisy",
    name: "잡음 속의 막대",
    nameEn: "Axis-parallel rods in noise",
    description:
      "축을 따라 뻗은 세 막대에 고르게 뿌린 잡음을 섞은 3차원 데이터",
    kind: "numeric",
    seed: 42,
    count: 200,
    dimensions: 3,
    generator: "grid-rods-noisy-v1",
    generate: axisParallel(
      "grid-rods-noisy-v1",
      [
        { 1: 0.8, 2: 0.25 },
        { 0: 0.8, 2: 0.75 },
        { 0: 0.25, 1: 0.25 },
      ],
      3,
      0.2,
      0.008,
    ),
  },
  {
    id: "grid-buried",
    name: "잡음에 묻힌 부분공간 군집",
    nameEn: "Subspace clusters buried in noise",
    description: "점의 절반이 고르게 뿌려진 잡음인 부분공간 데이터",
    kind: "numeric",
    seed: 42,
    count: 150,
    dimensions: 5,
    generator: "grid-buried-v1",
    generate: axisParallel("grid-buried-v1", profiles, 5, 0.5, 0.045),
  },
  {
    id: "grid-oriented",
    name: "비스듬한 막대",
    nameEn: "Obliquely oriented rods",
    description:
      "세 막대가 축과 나란하지 않은 서로 다른 방향으로 엇갈려 뻗은 데이터",
    kind: "numeric",
    seed: 42,
    count: 150,
    dimensions: 3,
    generator: "grid-oriented-v1",
    generate: oriented,
  },
];
