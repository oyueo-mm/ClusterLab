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
/** Numeric rows; the first two columns are what the canvas shows. */
function table(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  dimensions: number,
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
    dimensions,
    generator: `${id}-v1`,
    generate(seed, count): Dataset {
      const rng = random(seed),
        normal = normals(rng),
        values = Array.from({ length: count }, (_, i) =>
          make(i, count, rng, normal),
        );
      return {
        kind: "numeric",
        values,
        featureNames:
          dimensions === 2
            ? ["가로축", "세로축"]
            : Array.from({ length: dimensions }, (_, j) => `열 ${j + 1}`),
        // Plane data keep their own coordinates, so that circles stay circles.
        ...(dimensions === 2
          ? { display: values.map(([x, y]) => ({ x, y })) }
          : {}),
        provenance: { generator: `${id}-v1`, seed, parameters: { count } },
      };
    },
  };
}
/** Rows on circles [x, y, radius]. */
const circles =
  (parts: [number, number, number][], jitter: number): Make =>
  (i, _count, rng, normal) => {
    // Longer outlines get more rows, so that all are equally dense.
    const total = parts.reduce((s, p) => s + p[2], 0);
    let left = ((i * 0.6180339887) % 1) * total,
      g = parts.findIndex((p) => (left -= p[2]) < 0);
    if (g < 0) g = parts.length - 1;
    const [x, y, radius] = parts[g],
      a = 2 * Math.PI * rng(),
      d = radius + jitter * normal();
    return [x + d * Math.cos(a), y + d * Math.sin(a)];
  };
const islands =
  (parts: [number, number, number][]): Make =>
  (i, _count, _rng, normal) => {
    const [x, y, s] = parts[i % parts.length];
    return [x + s * normal(), y + s * normal()];
  };
/** Three groups that differ in the first `signal` of `width` columns only. */
const columns =
  (signal: number, width: number, gap: number): Make =>
  (i, _count, _rng, normal) =>
    Array.from({ length: width }, (_, j) => {
      const g = i % 3,
        // Neighbouring informative columns separate the groups in turn.
        mean =
          j < signal
            ? gap *
              [
                [-1, 1, 0],
                [-0.6, -0.6, 1.2],
              ][j % 2][g]
            : 0;
      return mean + normal();
    });
/** Datasets that only this group needs; ids start with "prototypes-". */
export const prototypesDatasets: DatasetDefinition[] = [
  table(
    "prototypes-needle-columns",
    "잡음 열 속의 세 군집",
    "Three groups in six columns of three hundred",
    "열 300개 가운데 앞의 여섯 개에서만 세 무리로 갈리고 나머지는 잡음인 데이터",
    300,
    columns(6, 300, 2),
  ),
  table(
    "prototypes-many-columns",
    "여러 열에 나뉜 세 군집",
    "Three faint groups in twelve columns of two hundred",
    "열 200개 가운데 열두 개에 조금씩 나뉘어 드러나는 세 무리",
    200,
    columns(12, 200, 1.3),
  ),
  table(
    "prototypes-buried-columns",
    "잡음에 묻힌 세 군집",
    "Three groups buried in noise columns",
    "두 열에만 드러난 세 무리를 잡음 열 298개가 덮은 데이터",
    300,
    columns(2, 300, 1.3),
  ),
  table(
    "prototypes-families",
    "두 대륙의 다섯 섬",
    "Five islands in two families",
    "멀리서는 두 무리, 가까이서는 다섯 무리로 보이는 데이터",
    2,
    islands([
      [0.14, 0.62, 0.022],
      [0.3, 0.76, 0.022],
      [0.68, 0.16, 0.022],
      [0.9, 0.2, 0.022],
      [0.8, 0.44, 0.022],
    ]),
  ),
  table(
    "prototypes-colonies",
    "빈터에 모인 여섯 무리",
    "Six colonies on open ground",
    "너비가 비슷한 여섯 무리와 그 사이에 흩어진 점",
    2,
    (i, _count, rng) => {
      if (i % 5 === 4) return [0.02 + 0.96 * rng(), 0.02 + 0.96 * rng()];
      const [x, y] = [
          [0.17, 0.2],
          [0.5, 0.14],
          [0.83, 0.26],
          [0.22, 0.62],
          [0.56, 0.52],
          [0.76, 0.84],
        ][(i - Math.floor(i / 5)) % 6],
        a = 2 * Math.PI * rng(),
        d = 0.07 * Math.sqrt(rng());
      return [x + d * Math.cos(a), y + d * Math.sin(a)];
    },
  ),
  table(
    "prototypes-crossing-rings",
    "서로 엇갈린 세 고리",
    "Three crossing rings",
    "크기가 다른 고리 세 개가 서로 겹쳐 지나가는 데이터",
    2,
    circles(
      [
        [0.36, 0.4, 0.26],
        [0.64, 0.52, 0.24],
        [0.42, 0.72, 0.16],
      ],
      0.006,
    ),
  ),
  table(
    "prototypes-inner-rings",
    "큰 고리 속의 두 고리",
    "Two rings inside a large one",
    "큰 고리 안에 작은 고리 두 개가 들어 있는 데이터",
    2,
    circles(
      [
        [0.5, 0.5, 0.4],
        [0.38, 0.42, 0.14],
        [0.62, 0.62, 0.14],
      ],
      0.007,
    ),
  ),
];
