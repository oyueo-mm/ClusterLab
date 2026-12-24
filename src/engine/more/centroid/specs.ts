import type { MoreSpecs } from "../spec";
export const centroidSpecs = {
  "K-Center": {
    koreanName: "K-센터",
    family: "대표점·최대 반경",
    aliases: "k center 케이 센터 Gonzalez farthest first traversal 최원점 탐욕",
    inputs: [],
    fields: [
      {
        key: "k",
        label: "대표점 수 K",
        min: 1,
        max: 12,
        hint: "많을수록 최대 반경이 줄어듭니다.",
      },
    ],
    seeded: true,
    detail: {
      timeComplexity: "O(nKd)",
      spaceComplexity: "O(n)",
      traceKinds: ["initialize", "distance", "assign", "finish"],
      visualizations: ["대표점", "최대 반경"],
      validation: "analytical-tests",
      limitations: "2-근사 탐욕 해. 최적 K-센터는 NP-난해라 구하지 않습니다.",
      references: ["https://doi.org/10.1016/0304-3975(85)90224-5"],
    },
    recommend: {
      primary: "five",
      extra: "blobs",
      limit: "outliers",
      purpose: "가장 먼 점을 새 대표로",
      observe: "이상치 하나가 대표점을 차지하는지 봅니다.",
      params: { k: 5 },
      count: 120,
    },
    load: () => import("./kcenter").then((m) => m.kcenter),
  },
} as Partial<MoreSpecs<"centroid">> as MoreSpecs<"centroid">;
