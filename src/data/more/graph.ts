import type { DatasetDefinition } from "../recommendations";
import type { Dataset, GraphDataset } from "../../engine/dataset";
import { random } from "../../engine/math";
import { normals } from "../../engine/more/kit";

const groupOf = (i: number, n: number, k: number) =>
  Math.min(k - 1, Math.floor((i * k) / n));

/** Nodes sit in a small disc around the middle of their groups. */
function around(
  groups: number[][],
  k: number,
  rng: () => number,
  spread = 0.13,
) {
  return groups.map((own) => {
    const angle = (g: number) => (2 * Math.PI * (g + 0.5)) / k - Math.PI / 2;
    const x = own.reduce((s, g) => s + Math.cos(angle(g)), 0) / own.length,
      y = own.reduce((s, g) => s + Math.sin(angle(g)), 0) / own.length,
      turn = 2 * Math.PI * rng(),
      reach = spread * Math.sqrt(rng()) * (own.length > 1 ? 0.6 : 1);
    return {
      x: 0.5 + 0.32 * x + reach * Math.cos(turn),
      y: 0.5 + 0.32 * y + reach * Math.sin(turn),
    };
  });
}
/** Independent edges with probability `chance(i, j)`; lone nodes keep one edge to `mate`. */
function randomGraph(
  positions: { x: number; y: number }[],
  chance: (i: number, j: number) => number,
  mate: (i: number) => number[],
  rng: () => number,
  provenance: Dataset["provenance"],
): GraphDataset {
  const n = positions.length,
    degree = Array(n).fill(0) as number[],
    edges: GraphDataset["edges"] = [];
  const add = (a: number, b: number) => {
    degree[a]++;
    degree[b]++;
    edges.push({ source: `v${a}`, target: `v${b}`, weight: 1 });
  };
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) if (rng() < chance(i, j)) add(i, j);
  for (let i = 0; i < n; i++)
    if (!degree[i]) {
      const pool = mate(i).filter((j) => j !== i);
      if (pool.length) add(i, pool[Math.floor(rng() * pool.length)]);
    }
  return {
    kind: "graph",
    nodes: positions.map((position, i) => ({ id: `v${i}`, position })),
    edges,
    directed: false,
    provenance,
  };
}
/** Expected degree `inner` inside the own group and `outer` outside it, for any n. */
function planted(
  id: string,
  seed: number,
  n: number,
  k: number,
  inner: number,
  outer: number,
  overlap = 0,
) {
  const rng = random(seed);
  const groups = Array.from({ length: n }, (_, i) => {
    const g = groupOf(i, n, k),
      start = Math.ceil((g * n) / k);
    return i - start < Math.round((overlap * n) / k)
      ? [g, (g + k - 1) % k]
      : [g];
  });
  const size = (n / k) * (1 + overlap);
  const p = Math.min(1, inner / Math.max(1, size - 1)),
    q = Math.min(1, outer / Math.max(1, n - n / k));
  const all = groups.map((_, i) => i);
  return randomGraph(
    around(groups, k, rng),
    (i, j) => {
      const shared = groups[i].filter((g) => groups[j].includes(g)).length;
      return shared ? 1 - (1 - p) ** shared : q;
    },
    (i) => all.filter((j) => groups[j].some((g) => groups[i].includes(g))),
    rng,
    {
      generator: id,
      seed,
      parameters: { count: n, groups: k, inner, outer, overlap },
    },
  );
}
const table = (
  id: string,
  seed: number,
  values: number[][],
  parameters: Record<string, number>,
): Dataset => ({
  kind: "matrix",
  values: values.map((row) => row.map((v) => Math.round(v * 1000) / 1000)),
  rowNames: values.map((_, i) => `행${i + 1}`),
  columnNames: values[0].map((_, j) => `열${j + 1}`),
  provenance: {
    generator: id,
    seed,
    parameters: {
      count: values.length,
      dimensions: values[0].length,
      ...parameters,
    },
  },
});
const grid = (n: number, m: number, value: (i: number, j: number) => number) =>
  Array.from({ length: n }, (_, i) =>
    Array.from({ length: m }, (_, j) => value(i, j)),
  );
const define = (
  id: string,
  name: string,
  nameEn: string,
  description: string,
  kind: "graph" | "matrix",
  dimensions: number,
  generate: DatasetDefinition["generate"],
): DatasetDefinition => ({
  id,
  name,
  nameEn,
  description,
  kind,
  seed: 42,
  count: kind === "graph" ? 48 : 24,
  dimensions,
  generator: id,
  generate,
});
/** Datasets that only this group needs; ids start with "graph-". */
export const graphDatasets: DatasetDefinition[] = [
  define(
    "graph-planted",
    "네 모임 그래프",
    "Planted partition",
    "안쪽 연결이 촘촘하고 바깥 연결이 드문 네 모임",
    "graph",
    2,
    (seed, count) => planted("graph-planted", seed, count, 4, 6.5, 0.7),
  ),
  define(
    "graph-overlapping",
    "겹치는 네 모임 그래프",
    "Overlapping communities",
    "일부 노드가 두 모임에 함께 속하는 연결",
    "graph",
    2,
    (seed, count) =>
      planted("graph-overlapping", seed, count, 4, 8.5, 0.3, 0.25),
  ),
  define(
    "graph-random",
    "무작위 그래프",
    "Random graph",
    "모임 없이 모든 쌍을 같은 확률로 이은 연결",
    "graph",
    2,
    (seed, count) => planted("graph-random", seed, count, 1, 6, 0),
  ),
  define(
    "graph-hubs",
    "허브가 있는 두 모임 그래프",
    "Hubs in two groups",
    "모임마다 연결이 많은 허브와 적은 노드가 섞인 연결",
    "graph",
    2,
    (seed, count) => {
      const rng = random(seed),
        groups = Array.from({ length: count }, (_, i) => [
          groupOf(i, count, 2),
        ]),
        half = count / 2;
      const pull = groups.map(([g], i) =>
        i - Math.ceil(g * half) < half / 6 ? 4 : 0.8,
      );
      const total = pull.reduce((a, b) => a + b, 0) / 2;
      return randomGraph(
        around(groups, 2, rng, 0.17),
        (i, j) =>
          Math.min(
            1,
            (pull[i] * pull[j] * (groups[i][0] === groups[j][0] ? 5.2 : 0.4)) /
              total,
          ),
        (i) =>
          groups.flatMap((g, j) =>
            g[0] === groups[i][0] && pull[j] > 1 ? [j] : [],
          ),
        rng,
        {
          generator: "graph-hubs",
          seed,
          parameters: { count, groups: 2, hubPull: 4, otherPull: 0.8 },
        },
      );
    },
  ),
  define(
    "graph-bipartite",
    "서로만 잇는 두 무리",
    "Bipartite roles",
    "같은 무리끼리는 거의 잇지 않고 상대 무리와 잇는 연결",
    "graph",
    2,
    (seed, count) => {
      const rng = random(seed),
        groups = Array.from({ length: count }, (_, i) => [
          groupOf(i, count, 2),
        ]);
      return randomGraph(
        around(groups, 2, rng, 0.17),
        (i, j) =>
          Math.min(
            1,
            (groups[i][0] === groups[j][0] ? 0.6 : 5.5) / (count / 2),
          ),
        (i) => groups.flatMap((g, j) => (g[0] !== groups[i][0] ? [j] : [])),
        rng,
        {
          generator: "graph-bipartite",
          seed,
          parameters: { count, groups: 2, inner: 0.6, outer: 5.5 },
        },
      );
    },
  ),
  define(
    "graph-blocks",
    "대각 블록 빈도표",
    "Diagonal count blocks",
    "행 묶음마다 자주 나오는 열 묶음이 따로 있는 양수 표",
    "matrix",
    15,
    (seed, count, dimensions) => {
      const rng = random(seed),
        m = Math.max(6, dimensions);
      return table(
        "graph-blocks",
        seed,
        grid(count, m, (i, j) =>
          groupOf(i, count, 3) === groupOf(j, m, 3)
            ? 4 + 4 * rng()
            : 1.6 * rng(),
        ),
        { rowGroups: 3, columnGroups: 3 },
      );
    },
  ),
  define(
    "graph-checkerboard",
    "실수 체커보드",
    "Real-valued checkerboard",
    "행 묶음 3개와 열 묶음 2개가 만나는 칸마다 수준이 다른 표",
    "matrix",
    12,
    (seed, count, dimensions) => {
      const rng = random(seed),
        noise = normals(rng),
        m = Math.max(4, dimensions),
        level = [
          [8, 2],
          [2, 7],
          [5, 5],
        ];
      const scale = Array.from({ length: count }, () => 0.8 + 0.4 * rng());
      return table(
        "graph-checkerboard",
        seed,
        grid(count, m, (i, j) =>
          Math.max(
            0.05,
            scale[i] * level[groupOf(i, count, 3)][groupOf(j, m, 2)] +
              0.45 * noise(),
          ),
        ),
        { rowGroups: 3, columnGroups: 2, sigma: 0.45 },
      );
    },
  ),
  define(
    "graph-layers",
    "겹쳐 더한 두 층",
    "Overlapping additive layers",
    "바탕값 위에 두 직사각형 층이 더해지고 가운데에서 겹치는 표",
    "matrix",
    14,
    (seed, count, dimensions) => {
      const rng = random(seed),
        noise = normals(rng),
        m = Math.max(7, dimensions);
      const within = (v: number, size: number, lo: number, hi: number) =>
        v >= Math.floor(size * lo) && v < Math.floor(size * hi);
      return table(
        "graph-layers",
        seed,
        grid(
          count,
          m,
          (i, j) =>
            1 +
            0.3 * noise() +
            (within(i, count, 0.08, 0.46) && within(j, m, 0, 0.43) ? 4 : 0) +
            (within(i, count, 0.38, 0.8) && within(j, m, 0.36, 0.86) ? 3 : 0),
        ),
        { layers: 2, background: 1, sigma: 0.3 },
      );
    },
  ),
  define(
    "graph-noise",
    "층이 없는 잡음 표",
    "Pure noise matrix",
    "같은 분포에서 뽑은 양수 잡음만 있는 표",
    "matrix",
    14,
    (seed, count, dimensions) => {
      const noise = normals(random(seed));
      return table(
        "graph-noise",
        seed,
        grid(count, Math.max(4, dimensions), () =>
          Math.max(0.05, 3 + 0.8 * noise()),
        ),
        { mean: 3, sigma: 0.8 },
      );
    },
  ),
];
