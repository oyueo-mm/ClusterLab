import type { DatasetDefinition } from "../recommendations";
import type { ConstrainedDataset } from "../../engine/dataset";
import { legacyDataset } from "../../engine/dataset";
import { random } from "../../engine/math";
import { normals } from "../../engine/more/kit";

/** Points on rays from the origin: the angle tells the group, the length does not. */
function directions(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  angles: number[],
  spread: number,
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
          const angle =
              ((angles[i % angles.length] + spread * normal()) * Math.PI) / 180,
            length = 0.15 + 0.8 * rng();
          return { x: length * Math.cos(angle), y: length * Math.sin(angle) };
        }),
      );
    },
  };
}
/** Distinct random pairs of rows accepted by `fits`; fewer when they run out. */
function pairs(
  count: number,
  wanted: number,
  rng: () => number,
  fits: (a: number, b: number) => boolean,
) {
  const found = new Map<string, [number, number]>();
  for (let tries = 0; tries < 4000 && found.size < wanted; tries++) {
    const a = Math.floor(rng() * count),
      b = Math.floor(rng() * count);
    if (a !== b && fits(a, b))
      found.set(`${Math.min(a, b)}:${Math.max(a, b)}`, [a, b]);
  }
  return [...found.values()];
}
function constrained(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  place: (
    i: number,
    rng: () => number,
    normal: () => number,
  ) => { at: [number, number]; group: number; side: number },
  /** Wanted links of each sort at 100 rows; larger inputs get proportionally more. */
  links: [must: number, cannot: number],
): DatasetDefinition {
  return {
    id,
    name,
    nameEn,
    description,
    kind: "constrained",
    seed: 42,
    count: 100,
    dimensions: 2,
    generator: `${id}-v1`,
    generate(seed, count): ConstrainedDataset {
      const rng = random(seed),
        normal = normals(rng);
      const made = Array.from({ length: count }, (_, i) =>
        place(i, rng, normal),
      );
      const share = Math.max(1, count / 100);
      const must = pairs(
          count,
          Math.round(links[0] * share),
          rng,
          (a, b) =>
            made[a].group === made[b].group && made[a].side !== made[b].side,
        ),
        cannot = pairs(
          count,
          Math.round(links[1] * share),
          rng,
          (a, b) =>
            made[a].group !== made[b].group && made[a].side === made[b].side,
        );
      return {
        kind: "constrained",
        data: legacyDataset(made.map(({ at: [x, y] }) => ({ x, y }))),
        mustLink: must,
        // The first two rows always differ in group.
        cannotLink: cannot.length || must.length ? cannot : [[0, 1]],
      };
    },
  };
}
/** Datasets that only this group needs; ids start with "centroid-". */
export const centroidDatasets: DatasetDefinition[] = [
  directions(
    "centroid-directions",
    "세 방향의 점",
    "Three directions",
    "원점에서 본 방향으로 나뉘고 거리는 제각각인 세 무리",
    [12, 45, 78],
    4,
  ),
  directions(
    "centroid-directions-close",
    "가까운 네 방향",
    "Four close directions",
    "이웃한 방향이 조금씩 겹치는 네 무리",
    [10, 32, 55, 80],
    5,
  ),
  constrained(
    "centroid-corner-links",
    "네 덩어리와 연결 조건",
    "Four corners with links",
    "좌우로도 위아래로도 나눌 수 있고, 조건은 위아래를 가리키는 네 덩어리",
    (i, _rng, normal) => {
      const group = i % 2,
        side = (i >> 1) % 2;
      return {
        at: [
          (side ? 0.76 : 0.24) + 0.055 * normal(),
          (group ? 0.7 : 0.3) + 0.055 * normal(),
        ],
        group,
        side,
      };
    },
    [8, 8],
  ),
  constrained(
    "centroid-moon-links",
    "초승달과 연결 조건",
    "Moons with links",
    "양 끝을 잇는 조건 몇 개가 달린 초승달 두 개",
    (i, rng, normal) => {
      const group = i % 2,
        a = rng() * Math.PI;
      return {
        at: [
          0.5 + 0.28 * Math.cos(a) + (group ? 0.17 : -0.08) + 0.018 * normal(),
          (group ? 0.55 + 0.22 * Math.sin(a) : 0.48 - 0.22 * Math.sin(a)) +
            0.018 * normal(),
        ],
        group,
        side: +(a > Math.PI / 2),
      };
    },
    [8, 6],
  ),
  {
    id: "centroid-small-groups",
    name: "큰 무리와 작은 무리",
    nameEn: "One large and two small groups",
    description: "넓게 퍼진 큰 무리 옆에 작고 촘촘한 두 무리",
    kind: "numeric",
    seed: 42,
    count: 120,
    dimensions: 2,
    generator: "centroid-small-groups-v1",
    generate(seed, count) {
      const normal = normals(random(seed));
      return legacyDataset(
        Array.from({ length: count }, (_, i) => {
          // Six of every eight rows are in the wide group, one in each small one.
          const g = i % 8 === 3 ? 1 : i % 8 === 7 ? 2 : 0,
            [x, y, s] = [
              [0.34, 0.5, 0.11],
              [0.8, 0.68, 0.022],
              [0.84, 0.42, 0.022],
            ][g];
          return { x: x + s * normal(), y: y + s * normal() };
        }),
      );
    },
  },
];
