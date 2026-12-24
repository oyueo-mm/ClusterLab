import type { NumericDataset } from "../../engine/dataset";
import type { DatasetDefinition } from "../recommendations";
import { random } from "../../engine/math";
import { normals } from "../../engine/more/kit";

type Draw = { rng: () => number; normal: () => number; even: () => number };
type Row = (draw: Draw) => number[];
interface Shape {
  name: string;
  nameEn: string;
  description: string;
  dimensions: number;
  count: number;
  /** Rows cycle through this list; -1 is background noise, else an index into `groups`. */
  cycle: number[];
  groups: Row[];
  noise?: Row;
}
const uniform =
  (dimensions: number): Row =>
  ({ rng }) =>
    Array.from({ length: dimensions }, () => rng());
/** A segment between two points of the plane with a little scatter. */
const segment =
  (from: number[], to: number[], scatter: number): Row =>
  ({ even, normal }) => {
    const t = even();
    return from.map((v, j) => v + (to[j] - v) * t + scatter * normal());
  };
/** Points on both sides of the origin along one direction, none too close to it. */
const ray =
  (direction: number[], scatter: number): Row =>
  ({ even, normal }) => {
    const t = 2 * even() - 1,
      s = Math.sign(t || 1) * (0.15 + 0.85 * Math.abs(t));
    return direction.map((v) => s * v + scatter * normal());
  };
/** Points of a disc through the origin spanned by two directions. */
const disc =
  (a: number[], b: number[], scatter: number): Row =>
  ({ even, rng, normal }) => {
    const turn = 2 * Math.PI * even(),
      r = 0.3 + 0.7 * Math.sqrt(rng());
    return a.map(
      (v, j) =>
        r * (Math.cos(turn) * v + Math.sin(turn) * b[j]) + scatter * normal(),
    );
  };
/** Attributes with an entry are concentrated around it, the others are uniform. */
const band =
  (dimensions: number, centre: Record<number, number>, spread: number): Row =>
  ({ rng, normal }) =>
    Array.from({ length: dimensions }, (_, j) =>
      j in centre ? centre[j] + spread * normal() : rng(),
    );
/** Uniform points of a rectangle. */
const plate =
  (x: [number, number], y: [number, number]): Row =>
  ({ rng, even }) => [
    x[0] + (x[1] - x[0]) * even(),
    y[0] + (y[1] - y[0]) * rng(),
  ];

const lines = [
  [0.9, 0.3, 0.32],
  [-0.25, 0.9, 0.36],
  [0.62, -0.62, 0.48],
];
const shapes: Record<string, Shape> = {
  "subspace-lines": {
    name: "서로 가로지르는 세 직선",
    nameEn: "Three crossing lines",
    description: "길이와 방향이 다른 세 직선이 서로 만나는 데이터",
    dimensions: 2,
    count: 120,
    cycle: [0, 1, 2],
    groups: [
      segment([0.06, 0.22], [0.94, 0.46], 0.008),
      segment([0.08, 0.92], [0.92, 0.5], 0.008),
      segment([0.3, 0.06], [0.66, 0.95], 0.008),
    ],
  },
  "subspace-broken-line": {
    name: "한 직선 위의 두 토막",
    nameEn: "Two segments on one line",
    description:
      "멀리 떨어진 두 선분이 같은 직선 위에 있고 하나는 따로 있는 데이터",
    dimensions: 2,
    count: 120,
    cycle: [0, 1, 2],
    groups: [
      segment([0.05, 0.2], [0.3, 0.32], 0.008),
      segment([0.68, 0.5], [0.95, 0.63], 0.008),
      segment([0.15, 0.9], [0.55, 0.62], 0.008),
    ],
  },
  "subspace-plane-lines": {
    name: "평면 하나와 직선 둘",
    nameEn: "A plane and two lines",
    description: "3차원에서 원점을 지나는 평면 하나와 직선 둘이 만나는 데이터",
    dimensions: 3,
    count: 120,
    cycle: [0, 1, 0, 2],
    groups: [
      disc([0.95, 0.1, 0.1], [-0.05, 0.55, -0.75], 0.004),
      ray([0.35, 0.9, 0.5], 0.004),
      ray([-0.62, 0.62, 0.55], 0.004),
    ],
  },
  "subspace-space-lines": {
    name: "원점을 지나는 세 직선",
    nameEn: "Three lines through the origin",
    description: "3차원에서 서로 다른 방향으로 원점을 지나는 세 직선",
    dimensions: 3,
    count: 120,
    cycle: [0, 1, 2],
    groups: lines.map((v) => ray(v, 0.006)),
  },
  "subspace-lines-outliers": {
    name: "튀는 점이 섞인 세 직선",
    nameEn: "Lines with corrupted points",
    description: "원점을 지나는 세 직선에서 점 열에 하나가 크게 벗어난 데이터",
    dimensions: 3,
    count: 120,
    cycle: [0, 1, 2, 0, 1, 2, 0, 1, 2, -1],
    groups: lines.map((v) => ray(v, 0.004)),
    noise: ({ rng }) => Array.from({ length: 3 }, () => 1.4 * rng() - 0.7),
  },
  "subspace-bands": {
    name: "축마다 모이는 정도가 다른 세 군집",
    nameEn: "A blob and two bands",
    description:
      "덩어리 하나와 가로띠, 세로띠가 저마다 다른 세 축에서만 모이는 5차원 데이터",
    dimensions: 5,
    count: 180,
    cycle: [0, 1, 2, 0, 1, 2, 0, 1, 2, -1],
    groups: [
      band(5, { 0: 0.3, 1: 0.7, 2: 0.3 }, 0.02),
      band(5, { 0: 0.7, 2: 0.7, 3: 0.3 }, 0.02),
      band(5, { 1: 0.3, 3: 0.7, 4: 0.5 }, 0.02),
    ],
    noise: uniform(5),
  },
  "subspace-plates": {
    name: "크기가 다른 판과 가로띠",
    nameEn: "Plates and a band",
    description:
      "폭이 다른 네모 판 둘과 가로로 길게 뻗은 띠에 잡음을 조금 섞은 데이터",
    dimensions: 2,
    count: 240,
    cycle: [0, 1, 2, 0, 1, 0, 1, 2, 0, 1, -1, 0, 1, 2],
    groups: [
      plate([0.12, 0.2], [0.68, 0.86]),
      plate([0.5, 0.68], [0.42, 0.52]),
      plate([0.02, 0.98], [0.12, 0.2]),
    ],
    noise: uniform(2),
  },
  "subspace-blocks": {
    name: "크기가 다른 네모 셋",
    nameEn: "Blocks of different size",
    description: "작고 촘촘한 네모 둘과 네 배 넓은 네모 하나로 된 데이터",
    dimensions: 2,
    count: 240,
    cycle: [0, 1, 2, 2, 0, 1, 2],
    groups: [
      plate([0.08, 0.16], [0.08, 0.18]),
      plate([0.28, 0.38], [0.86, 0.96]),
      plate([0.6, 0.82], [0.38, 0.6]),
    ],
  },
};
/** Generated group of row i; -1 is background noise. For tests, never for an engine. */
export const subspaceGroup = (id: string, i: number) =>
  shapes[id].cycle[i % shapes[id].cycle.length];

/** Datasets that only this group needs; ids start with "subspace-". */
export const subspaceDatasets: DatasetDefinition[] = Object.entries(shapes).map(
  ([id, shape]) => ({
    id,
    name: shape.name,
    nameEn: shape.nameEn,
    description: shape.description,
    kind: "numeric",
    seed: 42,
    count: shape.count,
    dimensions: shape.dimensions,
    generator: `${id}-v1`,
    generate(seed, count): NumericDataset {
      const rng = random(seed),
        normal = normals(rng),
        start = shape.groups.map(() => rng()),
        drawn = shape.groups.map(() => 0);
      const values = Array.from({ length: count }, (_, i) => {
        const group = subspaceGroup(id, i);
        // The golden ratio sequence leaves no large gap for any count.
        const even = () => (start[group] + drawn[group]++ * 0.6180339887) % 1;
        return (group < 0 ? shape.noise! : shape.groups[group])({
          rng,
          normal,
          even,
        });
      });
      return {
        kind: "numeric",
        values,
        ...(shape.dimensions === 2
          ? { display: values.map(([x, y]) => ({ x, y })) }
          : {
              featureNames: Array.from(
                { length: shape.dimensions },
                (_, j) => `축 ${j + 1}`,
              ),
            }),
        provenance: {
          generator: `${id}-v1`,
          seed,
          parameters: { count, dimensions: shape.dimensions },
        },
      };
    },
  }),
);
