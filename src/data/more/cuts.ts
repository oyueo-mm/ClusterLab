import type { GraphDataset } from "../../engine/dataset";
import { random } from "../../engine/math";
import { normals } from "../../engine/more/kit";
import type { DatasetDefinition } from "../recommendations";

/**
 * Every pair of items was judged "same" (+1) or "different" (−1), some of them wrongly.
 * The groups shrink from first to last, so their number and sizes are not obvious.
 */
const verdicts = (
  id: string,
  name: string,
  nameEn: string,
  description: string,
  wrong: number,
): DatasetDefinition => ({
  id,
  name,
  nameEn,
  description,
  kind: "graph",
  seed: 42,
  count: 36,
  dimensions: 2,
  generator: `${id}-v1`,
  generate(seed, count): GraphDataset {
    const rng = random(seed),
      k = Math.max(2, Math.round(count / 9)),
      shares = Array.from({ length: k }, (_, g) => 1 + (k - 1 - g) / (k - 1)),
      total = shares.reduce((a, b) => a + b, 0),
      ends = shares.map(
        (_, g) =>
          (count * shares.slice(0, g + 1).reduce((a, b) => a + b, 0)) / total,
      );
    const group = Array.from({ length: count }, (_, i) =>
        Math.max(
          0,
          ends.findIndex((end) => i < end - 1e-9),
        ),
      ),
      columns = Math.ceil(Math.sqrt(k)),
      lines = Math.ceil(k / columns);
    const nodes = group.map((g, i) => {
      const own = group.filter((h) => h === g).length,
        rank = i - group.indexOf(g),
        reach = 0.34 / columns,
        r = reach * Math.sqrt((rank + 0.5) / own),
        angle = rank * 2.39996 + rng() * 0.4;
      return {
        id: `v${i}`,
        position: {
          x: ((g % columns) + 0.5) / columns + r * Math.cos(angle),
          y: (Math.floor(g / columns) + 0.5) / lines + r * Math.sin(angle),
        },
      };
    });
    const edges: GraphDataset["edges"] = [];
    for (let i = 0; i < count; i++)
      for (let j = i + 1; j < count; j++) {
        const same = group[i] === group[j],
          mistaken = rng() < wrong;
        edges.push({
          source: `v${i}`,
          target: `v${j}`,
          weight: same !== mistaken ? 1 : -1,
        });
      }
    return {
      kind: "graph",
      nodes,
      edges,
      directed: false,
      provenance: {
        generator: `${id}-v1`,
        seed,
        parameters: { count, wrong },
      },
    };
  },
});
/** Datasets that only this group needs; ids start with "cuts-". */
export const cutsDatasets: DatasetDefinition[] = [
  {
    id: "cuts-touching",
    name: "가장자리가 맞닿은 군집",
    nameEn: "Touching clusters",
    description:
      "촘촘한 덩어리, 성긴 덩어리, 굽은 띠의 가장자리가 서로 닿아 있습니다.",
    kind: "numeric",
    seed: 42,
    count: 240,
    dimensions: 2,
    generator: "cuts-touching-v1",
    generate(seed, count) {
      const rng = random(seed),
        normal = normals(rng);
      const values = Array.from({ length: count }, (_, i) => {
        if (i % 3 === 0)
          return [0.29 + 0.032 * normal(), 0.63 + 0.032 * normal()];
        if (i % 3 === 1)
          return [0.6 + 0.085 * normal(), 0.67 + 0.085 * normal()];
        const angle = Math.PI * (1.2 + 0.6 * rng()),
          reach = 0.36 + 0.03 * normal();
        return [
          0.5 + 1.05 * reach * Math.cos(angle),
          0.55 + reach * Math.sin(angle),
        ];
      });
      return {
        kind: "numeric",
        values,
        featureNames: ["가로축", "세로축"],
        display: values.map(([x, y]) => ({ x, y })),
        provenance: {
          generator: "cuts-touching-v1",
          seed,
          parameters: { count },
        },
      };
    },
  },
  verdicts(
    "cuts-verdicts",
    "같다·다르다 판단",
    "Same-or-different verdicts",
    "모든 쌍을 같다(+1)나 다르다(−1)로 판단한 기록. 열에 하나는 틀렸습니다.",
    0.1,
  ),
  verdicts(
    "cuts-verdicts-noisy",
    "자주 틀리는 같다·다르다 판단",
    "Unreliable verdicts",
    "열에 셋이 틀린 판단이라 묶음의 윤곽이 흐려진 기록",
    0.3,
  ),
];
