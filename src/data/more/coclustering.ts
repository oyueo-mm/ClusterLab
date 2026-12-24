import type { Dataset } from "../../engine/dataset";
import type { DatasetDefinition } from "../recommendations";
import { random } from "../../engine/math";
import { normals, shuffle } from "../../engine/more/kit";

/** Draws one value; `row` and `column` count from 0 in the unshuffled table. */
type Cell = (row: number, column: number) => number;
function table(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  dimensions: number,
  least: number,
  cells: (
    n: number,
    m: number,
    rng: () => number,
    normal: () => number,
  ) => Cell,
  /** Mixed column order, so that groups do not show as neighbouring columns. */
  mixed = false,
): DatasetDefinition {
  return {
    id,
    name,
    nameEn,
    description,
    kind: "matrix",
    seed: 42,
    count: 24,
    dimensions,
    generator: `${id}-v1`,
    generate(seed, count, wanted): Dataset {
      const rng = random(seed),
        m = Math.max(least, wanted),
        cell = cells(count, m, rng, normals(rng));
      const drawn = Array.from({ length: count }, (_, i) =>
          Array.from(
            { length: m },
            (_v, j) => Math.round(cell(i, j) * 1000) / 1000,
          ),
        ),
        order = Array.from({ length: m }, (_, j) => j),
        columns = mixed ? shuffle(order, rng) : order;
      return {
        kind: "matrix",
        values: drawn.map((row) => columns.map((j) => row[j])),
        rowNames: drawn.map((_, i) => `행${i + 1}`),
        columnNames: columns.map((_, j) => `열${j + 1}`),
        provenance: {
          generator: `${id}-v1`,
          seed,
          parameters: { count, dimensions: m },
        },
      };
    },
  };
}
/** Is position v of `size` inside the share [from, to)? */
const within = (v: number, size: number, from: number, to: number) =>
  v >= Math.round(size * from) && v < Math.round(size * to);
const levels = (n: number, draw: () => number) =>
  Array.from({ length: n }, draw);
/** Datasets that only this group needs; ids start with "coclustering-". */
export const coclusteringDatasets: DatasetDefinition[] = [
  table(
    "coclustering-motifs",
    "값이 변하지 않는 구간",
    "Conserved rows",
    "행마다 높이는 다르지만 정해진 열들에서 값이 거의 변하지 않는 세 묶음",
    18,
    12,
    (n, m, rng, normal) => {
      const level = levels(n, () => 1 + 8 * rng());
      return (i, j) =>
        (within(i, n, 0, 0.34) && within(j, m, 0, 0.5)) ||
        (within(i, n, 0.34, 0.6) && within(j, m, 0.4, 0.85)) ||
        (within(i, n, 0.6, 0.8) && within(j, m, 0.6, 1))
          ? level[i] + 0.06 * normal()
          : 10 * rng();
    },
  ),
  table(
    "coclustering-modules",
    "겹치는 발현 묶음",
    "Overlapping modules",
    "함께 높아지는 행과 열의 세 묶음이 조금씩 겹치는 표",
    20,
    12,
    (n, m, rng, normal) => {
      const strength = levels(n, () => 0.8 + 0.5 * rng());
      return (i, j) => {
        const on =
          (within(i, n, 0, 0.3) && within(j, m, 0, 0.3)) ||
          (within(i, n, 0.26, 0.6) && within(j, m, 0.25, 0.6)) ||
          (within(i, n, 0.6, 0.94) && within(j, m, 0.65, 0.95));
        return (on ? 3 * strength[i] : 0) + 0.45 * normal();
      };
    },
  ),
  table(
    "coclustering-shifted",
    "나란히 오르내리는 묶음",
    "Shifted patterns",
    "높이는 달라도 정해진 열들에서 같은 모양으로 오르내리는 두 묶음",
    14,
    10,
    (n, m, rng, normal) => {
      const shift = levels(n, () => 5 * rng()),
        shape = levels(m, () => 5 * rng());
      return (i, j) =>
        (within(i, n, 0, 0.42) && within(j, m, 0, 0.58)) ||
        (within(i, n, 0.42, 0.84) && within(j, m, 0.42, 1))
          ? shift[i] + shape[j] + 0.12 * normal()
          : 10 * rng();
    },
  ),
  table(
    "coclustering-words",
    "문서와 단어의 빈도",
    "Documents and words",
    "문서 묶음 셋이 단어 묶음 넷을 저마다 다른 비율로 쓰는 표",
    20,
    8,
    (n, m, rng) => {
      const rate = [
          [5, 0.4, 3, 0.4],
          [0.4, 5, 3, 0.4],
          [0.4, 2.5, 0.4, 5],
        ],
        length = levels(n, () => 0.5 + 1.3 * rng());
      const poisson = (mean: number) => {
        const stop = Math.exp(-mean);
        let count = 0;
        for (let p = rng(); p > stop; p *= rng()) count++;
        return count;
      };
      return (i, j) =>
        poisson(
          length[i] *
            rate[Math.min(2, Math.floor((3 * i) / n))][
              Math.min(3, Math.floor((4 * j) / m))
            ],
        );
    },
    true,
  ),
  table(
    "coclustering-noise",
    "묶음이 없는 표",
    "No structure",
    "모든 칸을 같은 범위에서 고르게 뽑은 표",
    16,
    4,
    (_n, _m, rng) => () => 10 * rng(),
  ),
];
