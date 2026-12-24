import type { DatasetDefinition } from "../recommendations";
import { legacyDataset, type CategoricalDataset } from "../../engine/dataset";
import { distance, random } from "../../engine/math";

const columns = ["색", "모양", "크기", "재질", "무늬", "용도"];
const values = [
  ["빨강", "둥근꼴", "작음", "나무", "민무늬", "장식"],
  ["파랑", "네모꼴", "보통", "금속", "줄무늬", "도구"],
  ["노랑", "세모꼴", "큼", "종이", "점무늬", "놀이"],
];
/**
 * Three kinds of objects; each attribute takes another kind's value with
 * probability 0.12. The display position is the mean direction of the row's own
 * values (value g points to angle g·120°) plus a small jitter that parts equal rows.
 */
function profiles(seed: number, count: number, sorted: boolean) {
  const rng = random(seed),
    kinds = Array.from({ length: count }, (_, i) => i % 3);
  if (sorted) kinds.sort((a, b) => a - b);
  const codes = kinds.map((g) =>
    columns.map(() => (rng() < 0.12 ? (g + 1 + Math.floor(rng() * 2)) % 3 : g)),
  );
  const data: CategoricalDataset = {
    kind: "categorical",
    values: codes.map((row) => row.map((g, j) => values[g][j])),
    featureNames: columns,
    display: codes.map((row) => {
      const mean = (f: (angle: number) => number) =>
          row.reduce((s, g) => s + f(Math.PI / 2 + (g * 2 * Math.PI) / 3), 0) /
          row.length,
        jitter = () => (rng() - 0.5) * 0.12;
      return {
        x: 0.5 + 0.36 * mean(Math.cos) + jitter(),
        y: 0.44 + 0.36 * mean(Math.sin) + jitter(),
      };
    }),
    provenance: {
      generator: "hierarchy-profiles-v1",
      seed,
      parameters: { count, groups: 3, flipProbability: 0.12, sorted },
    },
  };
  return data;
}
/**
 * Two round groups of points. `outside` reads them from the point with the largest
 * eccentricity (distance to its farthest point) inwards, otherwise the reverse.
 */
function islands(seed: number, count: number, outside: boolean) {
  const rng = random(seed),
    normal = () =>
      Math.sqrt(-2 * Math.log(Math.max(1e-10, rng()))) *
      Math.cos(2 * Math.PI * rng()),
    points = Array.from({ length: count }, (_, i) => ({
      x: (i % 2 ? 0.74 : 0.26) + 0.06 * normal(),
      y: (i % 2 ? 0.6 : 0.4) + 0.06 * normal(),
    })),
    rank = points
      .map((p) => ({ p, far: Math.max(...points.map((q) => distance(p, q))) }))
      .sort((a, b) => (outside ? b.far - a.far : a.far - b.far))
      .map((v) => v.p);
  return {
    ...legacyDataset(rank),
    provenance: {
      generator: "hierarchy-islands-v1",
      seed,
      parameters: { count, groups: 2, outside },
    },
  };
}
/** Datasets that only this group needs; ids start with "hierarchy-". */
export const hierarchyDatasets: DatasetDefinition[] = [
  {
    id: "hierarchy-profiles",
    name: "세 종류의 물건",
    nameEn: "Three kinds of objects",
    description: "속성 여섯 개로 적은 물건 세 종류가 번갈아 나옵니다.",
    kind: "categorical",
    seed: 42,
    count: 60,
    dimensions: 6,
    generator: "hierarchy-profiles-v1",
    generate: (seed, count) => profiles(seed, count, false),
  },
  {
    id: "hierarchy-profiles-sorted",
    name: "종류별로 줄지은 물건",
    nameEn: "Objects sorted by kind",
    description: "같은 물건이 종류별로 몰려서 차례로 들어옵니다.",
    kind: "categorical",
    seed: 42,
    count: 60,
    dimensions: 6,
    generator: "hierarchy-profiles-v1",
    generate: (seed, count) => profiles(seed, count, true),
  },
  {
    id: "hierarchy-outside-in",
    name: "바깥부터 읽는 두 섬",
    nameEn: "Two islands read outside in",
    description: "두 무리의 점이 먼 가장자리부터 차례로 들어옵니다.",
    kind: "numeric",
    seed: 42,
    count: 120,
    dimensions: 2,
    generator: "hierarchy-islands-v1",
    generate: (seed, count) => islands(seed, count, true),
  },
  {
    id: "hierarchy-inside-out",
    name: "안쪽부터 읽는 두 섬",
    nameEn: "Two islands read inside out",
    description: "같은 두 무리의 점이 마주 보는 안쪽부터 들어옵니다.",
    kind: "numeric",
    seed: 42,
    count: 120,
    dimensions: 2,
    generator: "hierarchy-islands-v1",
    generate: (seed, count) => islands(seed, count, false),
  },
];
