import type { DatasetDefinition } from "../recommendations";
import { random } from "../../engine/math";

/** `even` runs over [0, 1) without large gaps, separately for every group. */
type Draw = { rng: () => number; normal: () => number; even: () => number };
type Row = (draw: Draw) => number[];
interface Shape {
  name: string;
  nameEn: string;
  description: string;
  dimensions: number;
  /** Rows cycle through `cycle`; -1 is background noise, otherwise an index into `groups`. */
  cycle: number[];
  groups: Row[];
  noise: Row;
}
const segment =
  (from: number[], to: number[], spread: number): Row =>
  ({ even, normal }) => {
    const t = even();
    return from.map((v, j) => v + (to[j] - v) * t + normal() * spread);
  };
const blob =
  (center: number[], spread: number): Row =>
  ({ normal }) =>
    center.map((v) => v + normal() * spread);
const anywhere =
  (dimensions: number): Row =>
  ({ rng }) =>
    Array.from({ length: dimensions }, () => 0.04 + rng() * 0.92);

const shapes: Record<string, Shape> = {
  "correlation-segments": {
    name: "방향이 다른 선분",
    nameEn: "Separate oriented segments",
    description: "서로 만나지 않는 세 선분과 약간의 잡음",
    dimensions: 2,
    cycle: [0, 1, 2, 0, 1, 2, 0, 1, 2, -1],
    groups: [
      segment([0.08, 0.1], [0.62, 0.3], 0.007),
      segment([0.1, 0.42], [0.45, 0.94], 0.007),
      segment([0.92, 0.25], [0.62, 0.92], 0.007),
    ],
    noise: anywhere(2),
  },
  "correlation-crossing": {
    name: "서로 가로지르는 세 직선",
    nameEn: "Crossing lines",
    description: "세 직선이 서로 만나 교점 부근의 방향이 섞인 데이터",
    dimensions: 2,
    cycle: [0, 1, 2, 0, 1, 2, 0, 1, 2, -1],
    groups: [
      segment([0.06, 0.2], [0.94, 0.42], 0.007),
      segment([0.06, 0.9], [0.94, 0.55], 0.007),
      segment([0.28, 0.06], [0.7, 0.95], 0.007),
    ],
    noise: anywhere(2),
  },
  "correlation-nested": {
    name: "선 위의 조밀한 덩어리",
    nameEn: "Blob inside a line",
    description: "가로선 위의 덩어리와 떨어진 세로선",
    dimensions: 2,
    cycle: [0, 1, 2, 0, 1, 2, 0, 1, 2, -1],
    groups: [
      segment([0.06, 0.28], [0.7, 0.28], 0.006),
      blob([0.3, 0.28], 0.007),
      segment([0.85, 0.12], [0.85, 0.92], 0.006),
    ],
    noise: anywhere(2),
  },
  "correlation-hub": {
    name: "두 선이 만나는 덩어리",
    nameEn: "Blob shared by two lines",
    description: "가로선과 세로선 모두에 속하는 가운데 덩어리",
    dimensions: 2,
    cycle: [0, 1, 2, 0, 1, 2, 0, 1, 2, -1],
    groups: [
      segment([0.05, 0.5], [0.95, 0.5], 0.006),
      blob([0.5, 0.5], 0.007),
      segment([0.5, 0.05], [0.5, 0.95], 0.006),
    ],
    noise: anywhere(2),
  },
  "correlation-plane": {
    name: "평면 안의 선, 평면 밖의 선",
    nameEn: "Lines and a plane",
    description: "3차원 평면 하나, 그 안의 선 하나, 바깥의 선 하나",
    dimensions: 3,
    cycle: [0, 1, 0, 1, 2, 0, 1, 0, 1, 2, 0, 1, 0, 2, 0, 1, 0, 1, 2, -1],
    groups: [
      ({ rng, normal, even }) => {
        const u = even(),
          v = rng();
        return [0.1 + 0.8 * u, 0.1 + 0.8 * v, 0.2 + normal() * 0.006];
      },
      segment([0.2, 0.25, 0.2], [0.75, 0.75, 0.2], 0.004),
      segment([0.3, 0.8, 0.45], [0.6, 0.5, 0.95], 0.005),
    ],
    noise: anywhere(3),
  },
};
/** Generated group of row i; -1 is background noise. Used by tests, never by an engine. */
export const correlationGroup = (id: string, i: number) =>
  shapes[id].cycle[i % shapes[id].cycle.length];

/** Oblique view of three axes; two axes are shown as they are. */
const view = (v: number[]) =>
  v.length < 3
    ? { x: v[0], y: v[1] }
    : { x: 0.02 + 0.68 * v[0] + 0.27 * v[1], y: 0.3 * v[1] + 0.68 * v[2] };

/** Datasets that only this group needs; ids start with "correlation-". */
export const correlationDatasets: DatasetDefinition[] = Object.entries(
  shapes,
).map(([id, shape]) => ({
  id,
  name: shape.name,
  nameEn: shape.nameEn,
  description: shape.description,
  kind: "numeric",
  seed: 42,
  count: 150,
  dimensions: shape.dimensions,
  generator: `${id}-v1`,
  generate(seed, count) {
    const rng = random(seed),
      normal = () =>
        Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
    const start = shape.groups.map(() => rng()),
      drawn = shape.groups.map(() => 0);
    const values = Array.from({ length: count }, (_, i) => {
      const group = correlationGroup(id, i);
      // The golden ratio sequence spreads points evenly for every count.
      const even = () => (start[group] + drawn[group]++ * 0.6180339887) % 1;
      return (group < 0 ? shape.noise : shape.groups[group])({
        rng,
        normal,
        even,
      });
    });
    return {
      kind: "numeric",
      values,
      display: values.map(view),
      provenance: {
        generator: `${id}-v1`,
        seed,
        parameters: { count, dimensions: shape.dimensions },
      },
    };
  },
}));
