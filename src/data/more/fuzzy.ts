import type { DatasetDefinition } from "../recommendations";
import { legacyDataset } from "../../engine/dataset";
import { random } from "../../engine/math";
import { normals } from "../../engine/more/kit";

/** Gaussian ellipses; `cycle` lists the group of each row in turn, −1 = far point. */
interface Ellipse {
  at: [number, number];
  /** Standard deviations along and across the direction `angle` (degrees). */
  long: number;
  short: number;
  angle: number;
}
function ellipses(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  shapes: Ellipse[],
  cycle: number[],
  far: (rng: () => number) => [number, number] = (rng) => [rng(), rng()],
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
      return legacyDataset(
        Array.from({ length: count }, (_, i) => {
          const g = cycle[i % cycle.length];
          if (g < 0) {
            const [x, y] = far(rng);
            return { x, y };
          }
          const s = shapes[g],
            t = (s.angle * Math.PI) / 180,
            a = s.long * normal(),
            b = s.short * normal();
          return {
            x: s.at[0] + a * Math.cos(t) - b * Math.sin(t),
            y: s.at[1] + a * Math.sin(t) + b * Math.cos(t),
          };
        }),
      );
    },
  };
}
/** Datasets that only this group needs; ids start with "fuzzy-". */
export const fuzzyDatasets: DatasetDefinition[] = [
  ellipses(
    "fuzzy-directions",
    "방향이 다른 세 타원",
    "Three tilted ellipses",
    "넓이는 비슷하고 길게 뻗은 방향이 저마다 다른 세 무리",
    [
      { at: [0.3, 0.6], long: 0.15, short: 0.018, angle: 62 },
      { at: [0.52, 0.42], long: 0.15, short: 0.018, angle: 62 },
      { at: [0.7, 0.72], long: 0.13, short: 0.02, angle: -20 },
    ],
    [0, 1, 2],
  ),
  ellipses(
    "fuzzy-sizes",
    "크기와 밀도가 다른 무리",
    "Unequal sizes and densities",
    "넓게 퍼진 큰 무리와 그 곁의 작고 촘촘한 두 무리",
    [
      { at: [0.36, 0.5], long: 0.13, short: 0.1, angle: 30 },
      { at: [0.7, 0.72], long: 0.05, short: 0.012, angle: -40 },
      { at: [0.72, 0.3], long: 0.018, short: 0.018, angle: 0 },
    ],
    [0, 1, 0, 2, 0, 1, 0, 2],
  ),
  ellipses(
    "fuzzy-tails",
    "꼬리가 달린 세 무리",
    "Three groups with tails",
    "촘촘한 무리마다 바깥으로 길게 흩어진 점이 딸린 세 무리",
    [
      { at: [0.36, 0.38], long: 0.03, short: 0.03, angle: 0 },
      { at: [0.64, 0.4], long: 0.03, short: 0.03, angle: 0 },
      { at: [0.5, 0.64], long: 0.03, short: 0.03, angle: 0 },
      { at: [0.17, 0.2], long: 0.07, short: 0.015, angle: 43 },
      { at: [0.84, 0.22], long: 0.07, short: 0.015, angle: -42 },
      { at: [0.5, 0.88], long: 0.06, short: 0.015, angle: 90 },
    ],
    [0, 1, 2, 3, 4, 5, 0, 1, 2],
  ),
  ellipses(
    "fuzzy-outliers",
    "세 무리와 먼 점",
    "Three groups with far points",
    "촘촘한 세 무리와 한쪽에 멀리 떨어진 점들",
    [
      { at: [0.2, 0.3], long: 0.035, short: 0.035, angle: 0 },
      { at: [0.42, 0.62], long: 0.035, short: 0.035, angle: 0 },
      { at: [0.2, 0.75], long: 0.035, short: 0.035, angle: 0 },
    ],
    [0, 1, 2, 0, 1, 2, 0, 1, 2, -1],
    (rng) => [0.62 + 0.36 * rng(), 0.05 + 0.9 * rng()],
  ),
];
