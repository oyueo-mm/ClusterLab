import type { DatasetDefinition } from "../recommendations";
import type { Dataset } from "../../engine/dataset";
import type { Point } from "../../engine/types";
import { random } from "../../engine/math";

const SIDE = 5;
const glyphs = {
  bars: ["11111", "00000", "11111", "00000", "11111"],
  posts: ["10001", "10001", "10001", "10001", "10001"],
  cross: ["00100", "00100", "11111", "00100", "00100"],
  corner: ["00111", "00111", "00000", "11100", "11100"],
  post: ["10000", "10000", "10000", "10000", "10000"],
  ell: ["10000", "10000", "10000", "10000", "11111"],
  frame: ["11111", "10001", "10001", "10001", "11111"],
};
type Glyph = keyof typeof glyphs;
const pixels = (id: Glyph) => [...glyphs[id].join("")].map(Number);

/** First two principal axes by power iteration, only to place patterns on the canvas. */
function layout(rows: number[][]): Point[] {
  const d = rows[0].length,
    mean = rows[0].map(
      (_, j) => rows.reduce((s, r) => s + r[j], 0) / rows.length,
    ),
    data = rows.map((r) => r.map((v, j) => v - mean[j]));
  const axes: number[][] = [];
  for (let a = 0; a < 2; a++) {
    let v = Array.from({ length: d }, (_, j) => 1 + ((j * 7 + a * 3) % 5));
    for (let t = 0; t < 200; t++) {
      for (const u of axes) {
        const along = v.reduce((s, x, j) => s + x * u[j], 0);
        v = v.map((x, j) => x - along * u[j]);
      }
      const scores = data.map((r) => r.reduce((s, x, j) => s + x * v[j], 0));
      const next = v.map((_, j) =>
        data.reduce((s, r, i) => s + r[j] * scores[i], 0),
      );
      const length = Math.hypot(...next);
      if (!(length > 1e-9)) break;
      v = next.map((x) => x / length);
    }
    axes.push(v);
  }
  const at = data.map((r) =>
    axes.map((u) => r.reduce((s, x, j) => s + x * u[j], 0)),
  );
  const scale = [0, 1].map((a) => {
    const lo = Math.min(...at.map((p) => p[a])),
      hi = Math.max(...at.map((p) => p[a]));
    return (v: number) => (hi - lo > 1e-9 ? (v - lo) / (hi - lo) : 0.5);
  });
  // Equal patterns share a place; a sunflower offset keeps every copy visible.
  const copies = new Map<string, number>();
  return at.map((p, i) => {
    const key = rows[i].join(""),
      copy = copies.get(key) ?? 0;
    copies.set(key, copy + 1);
    const angle = copy * 2.399963,
      far = 0.018 * Math.sqrt(copy);
    return {
      x: 0.12 + 0.76 * scale[0](p[0]) + far * Math.cos(angle),
      y: 0.12 + 0.76 * scale[1](p[1]) + far * Math.sin(angle),
    };
  });
}
const patterns =
  (ids: Glyph[], lost: number, stray: number) =>
  (seed: number, count: number): Dataset => {
    const rng = random(seed);
    const values = Array.from({ length: count }, (_, i) =>
      pixels(ids[i % ids.length]).map((on) =>
        on ? +(rng() >= lost) : +(rng() < stray),
      ),
    );
    return {
      kind: "numeric",
      values,
      display: layout(values),
      labels: values.map((_, i) => i % ids.length),
      featureNames: Array.from(
        { length: SIDE * SIDE },
        (_, j) => `${Math.floor(j / SIDE) + 1}행 ${(j % SIDE) + 1}열`,
      ),
      provenance: {
        generator: "neural-glyphs-v1",
        seed,
        parameters: { count, shapes: ids.join(","), lost, stray },
      },
    };
  };
const entry = (
  id: string,
  name: string,
  nameEn: string,
  description: string,
  generate: DatasetDefinition["generate"],
): DatasetDefinition => ({
  id,
  name,
  nameEn,
  description,
  kind: "numeric",
  seed: 42,
  count: 48,
  dimensions: SIDE * SIDE,
  generator: "neural-glyphs-v1",
  generate,
});
/** Datasets that only this group needs; ids start with "neural-". */
export const neuralDatasets: DatasetDefinition[] = [
  entry(
    "neural-glyphs",
    "네 가지 5×5 무늬",
    "Four binary glyphs",
    "가로줄, 세로줄, 십자, 대각 모서리 무늬에서 칸이 조금씩 꺼진 이진 데이터",
    patterns(["bars", "posts", "cross", "corner"], 0.04, 0.01),
  ),
  entry(
    "neural-nested-glyphs",
    "서로 포함되는 무늬",
    "Nested binary glyphs",
    "세로 막대가 ㄴ자에, ㄴ자가 네모 테두리에 들어 있는 잡음 없는 이진 데이터",
    patterns(["frame", "ell", "post"], 0, 0),
  ),
  entry(
    "neural-noisy-glyphs",
    "잡음이 많은 무늬",
    "Noisy binary glyphs",
    "네 가지 무늬에서 켜진 칸의 15%가 꺼지고 빈칸의 10%가 켜진 이진 데이터",
    patterns(["bars", "posts", "cross", "corner"], 0.15, 0.1),
  ),
];
