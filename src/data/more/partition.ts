import type { DatasetDefinition } from "../recommendations";
import { legacyDataset, type NumericDataset } from "../../engine/dataset";
import { random } from "../../engine/math";
import { normals } from "../../engine/more/kit";

type Shape = [
  x: number,
  y: number,
  long: number,
  short: number,
  degrees: number,
];
/** Gaussian shapes on the plane; `other` replaces every `period`-th row. */
function shapes(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  parts: Shape[],
  period = 0,
  other?: (
    turn: number,
    rng: () => number,
    normal: () => number,
  ) => [number, number],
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
    generate(seed, count) {
      const rng = random(seed),
        normal = normals(rng);
      let turn = 0,
        next = 0;
      return legacyDataset(
        Array.from({ length: count }, (_, i) => {
          if (other && period && i % period === period - 1) {
            const [x, y] = other(turn++, rng, normal);
            return { x, y };
          }
          const [cx, cy, long, short, degrees] = parts[next++ % parts.length],
            a = (degrees * Math.PI) / 180,
            u = long * normal(),
            v = short * normal();
          return {
            x: cx + u * Math.cos(a) - v * Math.sin(a),
            y: cy + u * Math.sin(a) + v * Math.cos(a),
          };
        }),
      );
    },
  };
}
/** Fixed orthonormal axes, so that every seed hides the groups in the same plane. */
function rotation(d: number) {
  const normal = normals(random(2017)),
    axes: number[][] = [];
  while (axes.length < d) {
    let v = Array.from({ length: d }, normal);
    for (let twice = 0; twice < 2; twice++)
      for (const e of axes) {
        const s = v.reduce((t, x, j) => t + x * e[j], 0);
        v = v.map((x, j) => x - s * e[j]);
      }
    const length = Math.hypot(...v);
    if (length > 1e-6) axes.push(v.map((x) => x / length));
  }
  return axes;
}
/** Groups that differ in two hidden directions only; the others are wide noise. */
function hidden(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  centers: [number, number][],
  spread: number,
  noise: number[],
): DatasetDefinition {
  const d = 2 + noise.length;
  return {
    id,
    name,
    nameEn,
    description,
    kind: "numeric",
    seed: 42,
    count: 150,
    dimensions: d,
    generator: `${id}-v1`,
    generate(seed, count): NumericDataset {
      const normal = normals(random(seed)),
        axes = rotation(d);
      return {
        kind: "numeric",
        values: Array.from({ length: count }, (_, i) => {
          const c = centers[i % centers.length],
            z = [
              c[0] + spread * normal(),
              c[1] + spread * normal(),
              ...noise.map((s) => s * normal()),
            ];
          return axes[0].map((_, j) =>
            z.reduce((t, v, a) => t + v * axes[a][j], 0),
          );
        }),
        featureNames: Array.from({ length: d }, (_, j) => `축 ${j + 1}`),
        provenance: {
          generator: `${id}-v1`,
          seed,
          parameters: { count, dimensions: d, groups: centers.length },
        },
      };
    },
  };
}
/** Datasets that only this group needs; ids start with "partition-". */
export const partitionDatasets: DatasetDefinition[] = [
  shapes(
    "partition-contaminated",
    "이상치가 섞인 세 군집",
    "Three groups with contamination",
    "세 무리에 멀리 떨어진 이상치가 열에 하나꼴로 섞인 데이터",
    [
      [0.2, 0.3, 0.035, 0.035, 0],
      [0.42, 0.3, 0.035, 0.035, 0],
      [0.31, 0.49, 0.035, 0.035, 0],
    ],
    10,
    (turn, rng, normal) =>
      turn % 2
        ? [0.92 + 0.02 * normal(), 0.88 + 0.02 * normal()]
        : [0.55 + 0.4 * rng(), 0.05 + 0.9 * rng()],
  ),
  shapes(
    "partition-islands",
    "아홉 개의 섬",
    "Nine islands",
    "간격이 조금씩 다른 아홉 무리",
    [
      [0.16, 0.18, 0.026, 0.026, 0],
      [0.48, 0.14, 0.026, 0.026, 0],
      [0.82, 0.2, 0.026, 0.026, 0],
      [0.2, 0.5, 0.026, 0.026, 0],
      [0.52, 0.46, 0.026, 0.026, 0],
      [0.85, 0.52, 0.026, 0.026, 0],
      [0.14, 0.82, 0.026, 0.026, 0],
      [0.46, 0.8, 0.026, 0.026, 0],
      [0.8, 0.85, 0.026, 0.026, 0],
    ],
  ),
  shapes(
    "partition-ellipses",
    "방향이 다른 네 타원",
    "Four ellipses",
    "크기와 기울기가 저마다 다른 네 타원",
    [
      [0.33, 0.36, 0.12, 0.016, 32],
      [0.33, 0.36, 0.12, 0.016, -58],
      [0.74, 0.72, 0.1, 0.018, -40],
      [0.62, 0.62, 0.1, 0.018, -40],
    ],
  ),
  shapes(
    "partition-sheets",
    "가로띠와 세로띠",
    "Horizontal and vertical bands",
    "가로로 긴 무리와 세로로 긴 무리가 맞닿은 데이터",
    [
      [0.46, 0.15, 0.17, 0.022, 0],
      [0.14, 0.6, 0.022, 0.15, 0],
      [0.62, 0.42, 0.13, 0.022, 0],
      [0.5, 0.75, 0.022, 0.1, 0],
    ],
  ),
  hidden(
    "partition-hidden-plane",
    "평면에 숨은 세 군집",
    "Three groups in a hidden plane",
    "기울어진 평면에서만 세 무리로 갈리고 나머지 방향은 넓은 잡음인 8차원 데이터",
    [
      [0, 1],
      [-0.87, -0.5],
      [0.87, -0.5],
    ],
    0.14,
    [0.6, 0.55, 0.5, 0.5, 0.45, 0.45],
  ),
  hidden(
    "partition-tilted-plane",
    "주성분과 어긋난 세 군집",
    "Three groups off the principal axes",
    "넓은 잡음 방향 하나가 주성분에 끼어드는 5차원 세 무리",
    [
      [0, 0.8],
      [-0.87, -0.4],
      [0.87, -0.4],
    ],
    0.08,
    [0.65, 0.3, 0.2],
  ),
  hidden(
    "partition-faint-plane",
    "잡음에 가린 세 군집",
    "Three groups masked by noise",
    "군집 사이 간격보다 넓은 잡음이 가장 큰 주성분이 되는 5차원 세 무리",
    [
      [0, 1],
      [-0.9, -0.5],
      [0.9, -0.5],
    ],
    0.14,
    [1.1, 0.5, 0.3],
  ),
];
