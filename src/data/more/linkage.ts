import type { DatasetDefinition } from "../recommendations";
import { legacyDataset } from "../../engine/dataset";
import { random } from "../../engine/math";

/**
 * Evenly spaced points in a disc: each new point is the candidate farthest from the
 * points already there (Mitchell's best candidate).
 */
function disc(
  rng: () => number,
  count: number,
  x: number,
  y: number,
  radius: number,
) {
  const points: { x: number; y: number }[] = [];
  while (points.length < count) {
    let best = { x, y },
      far = -1;
    for (let c = 0; c < 24; c++) {
      const r = radius * Math.sqrt(rng()),
        a = 2 * Math.PI * rng(),
        p = { x: x + r * Math.cos(a), y: y + r * Math.sin(a) },
        d = points.reduce(
          (m, q) => Math.min(m, Math.hypot(p.x - q.x, p.y - q.y)),
          Infinity,
        );
      if (d > far) {
        far = d;
        best = p;
      }
    }
    points.push(best);
  }
  return points;
}
/** Two crowded discs beside each other and one sparse disc, spaced wider than their gap. */
function spacing(seed: number, count: number) {
  const rng = random(seed),
    sparse = Math.max(1, Math.round(count * 0.16)),
    left = Math.ceil((count - sparse) / 2),
    // Gaps follow the spacing inside the discs, whatever the count is.
    near = 0.1 * Math.sqrt(Math.PI / left),
    wide = 0.17 * Math.sqrt(Math.PI / sparse),
    shift = 0.1 + 1.3 * near;
  const points = [
    ...disc(rng, left, 0.5 - shift, 0.17, 0.1),
    ...disc(rng, count - sparse - left, 0.5 + shift, 0.17, 0.1),
    ...disc(rng, sparse, 0.5, 0.44 + 2.5 * wide, 0.17),
  ];
  return {
    ...legacyDataset(points),
    provenance: {
      generator: "linkage-spacing-v1",
      seed,
      parameters: { count, groups: 3, sparseShare: 0.16 },
    },
  };
}
/** Datasets that only this group needs; ids start with "linkage-". */
export const linkageDatasets: DatasetDefinition[] = [
  {
    id: "linkage-spacing",
    name: "간격이 다른 세 무리",
    nameEn: "Three groups with different spacing",
    description:
      "촘촘한 두 무리 사이의 틈이 성긴 무리 안의 점 간격보다 좁습니다.",
    kind: "numeric",
    seed: 42,
    count: 120,
    dimensions: 2,
    generator: "linkage-spacing-v1",
    generate: spacing,
  },
];
