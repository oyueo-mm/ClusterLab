import type { DatasetDefinition } from "../recommendations";
import { random } from "../../engine/math";
import { normals } from "../../engine/more/kit";

type Draw = { rng: () => number; normal: () => number };
function numeric(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  featureNames: string[],
  row: (i: number, draw: Draw) => number[],
  /** Hidden groups, used for the reference labels only. */
  group: (i: number) => number,
  /** Where a row is drawn; the first two features when omitted. */
  show?: (row: number[]) => [number, number],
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
    generate(seed, count) {
      const rng = random(seed),
        draw = { rng, normal: normals(rng) },
        order = Array.from({ length: count }, (_, i) => i);
      const values = order.map((i) => row(i, draw));
      return {
        kind: "numeric",
        featureNames,
        values,
        ...(show
          ? {
              display: values.map((v) => {
                const [x, y] = show(v);
                return { x, y };
              }),
            }
          : {}),
        labels: order.map(group),
        provenance: { generator: `${id}-v1`, seed, parameters: { count } },
      };
    },
  };
}
const corners = [
  [1.6, 1.6],
  [-1.6, 1.6],
  [-1.6, -1.6],
  [1.6, -1.6],
];
/** Three groups in the first plane and four, independent of them, in the second. */
const planes = (i: number, { normal }: Draw) => {
  const angle = Math.PI / 2 + ((i % 3) * 2 * Math.PI) / 3,
    corner = corners[Math.floor(i / 3) % 4];
  return [
    2 * Math.cos(angle) + 0.4 * normal(),
    2 * Math.sin(angle) + 0.4 * normal(),
    corner[0] + 0.4 * normal(),
    corner[1] + 0.4 * normal(),
  ];
};
/** Orthogonal columns: products of plane rotations by fixed angles. */
function turned(row: number[]) {
  const out = [...row];
  for (const [a, b, angle] of [
    [0, 2, 0.8],
    [1, 3, 0.6],
    [0, 4, 0.9],
    [2, 5, 0.7],
    [1, 2, 0.5],
    [3, 4, 0.8],
  ]) {
    const x = out[a],
      y = out[b];
    out[a] = Math.cos(angle) * x - Math.sin(angle) * y;
    out[b] = Math.sin(angle) * x + Math.cos(angle) * y;
  }
  return out;
}
/** Spread of a group; neighbouring groups are two units apart. */
const SPREAD = 0.3;
/** Datasets that only this group needs; ids start with "consensus-". */
export const consensusDatasets: DatasetDefinition[] = [
  numeric(
    "consensus-two-groupings",
    "겹쳐 있는 두 분류",
    "Two independent groupings",
    "특성 1·2로는 세 무리, 특성 3·4로는 이와 무관한 네 무리",
    ["특성 1", "특성 2", "특성 3", "특성 4"],
    planes,
    (i) => i % 3,
  ),
  numeric(
    "consensus-turned-groupings",
    "섞어 돌린 두 분류",
    "Two rotated groupings",
    "같은 두 분류에 무관한 특성 둘을 더한 뒤 축을 모두 섞은 6차원",
    ["특성 1", "특성 2", "특성 3", "특성 4", "특성 5", "특성 6"],
    (i, draw) =>
      turned([...planes(i, draw), 0.4 * draw.normal(), 0.4 * draw.normal()]),
    (i) => i % 3,
  ),
  numeric(
    "consensus-quarters",
    "좌우와 위아래를 따로 본 네 무리",
    "Four groups split across views",
    "시점 1은 좌우만, 단위가 큰 시점 2는 위아래만 알려 줍니다. 화면에는 두 정보를 함께 그립니다.",
    ["시점 1 가로", "시점 1 세로", "시점 2 가로", "시점 2 세로"],
    (i, { normal }) => [
      (i % 2 ? 1 : -1) + SPREAD * normal(),
      SPREAD * normal(),
      20 * SPREAD * normal(),
      20 * ((Math.floor(i / 2) % 2 ? 1 : -1) + SPREAD * normal()),
    ],
    (i) => i % 4,
    // The one feature of each view that tells something apart.
    (v) => [0.5 + 0.2 * v[0], 0.5 + 0.01 * v[3]],
  ),
  numeric(
    "consensus-noisy-views",
    "두 시점에서 흐릿한 세 무리",
    "Three blurred groups in two views",
    "두 시점이 같은 세 무리를 보지만 흔들림이 커서 한쪽만으로는 경계가 겹칩니다.",
    ["시점 1 가로", "시점 1 세로", "시점 2 가로", "시점 2 세로"],
    (i, { normal }) => {
      const angle = Math.PI / 2 + ((i % 3) * 2 * Math.PI) / 3,
        at = [Math.cos(angle), Math.sin(angle)];
      return [
        at[0] + 0.42 * normal(),
        at[1] + 0.42 * normal(),
        20 * (at[0] + 0.42 * normal()),
        20 * (at[1] + 0.42 * normal()),
      ];
    },
    (i) => i % 3,
  ),
];
