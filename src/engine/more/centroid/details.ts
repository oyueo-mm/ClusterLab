import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const centroidDetails = {
  "Spherical K-Means": {
    timeComplexity: "O(TnKd)",
    spaceComplexity: "O(nd+Kd)",
    traceKinds: ["initialize", "assign", "move", "finish"],
    visualizations: ["대표 방향", "코사인 합"],
    validation: "analytical-tests",
    limitations:
      "점의 거리는 버리고 방향만 씁니다. 원점의 점은 방향이 없어 군집에 넣지 않습니다. 시작점은 논문의 섭동 방식 대신 k-means++ 방식으로 고릅니다.",
    references: ["https://doi.org/10.1023/A:1007612920971"],
  },
  "Kernel K-Means": {
    timeComplexity: "O(n²d+RTn²)",
    spaceComplexity: "O(n²)",
    traceKinds: ["initialize", "distance", "assign", "move", "finish"],
    visualizations: ["커널 값", "군집 경계", "시도별 목적함수"],
    validation: "analytical-tests",
    limitations:
      "가우시안 커널과 같은 가중치만 지원합니다. 동심원에서는 목적함수가 가장 작은 답이 두 원을 가르지 않을 때가 많습니다.",
    references: ["https://doi.org/10.1145/1014052.1014118"],
  },
  "Balanced K-Means": {
    timeComplexity: "O(Tn³)",
    spaceComplexity: "O(nK)",
    traceKinds: ["initialize", "assign", "move", "finish"],
    visualizations: ["중심", "군집 크기", "제곱오차"],
    validation: "analytical-tests",
    limitations:
      "군집 크기는 항상 1개 이하로만 차이 납니다. 실제 크기가 다르면 큰 군집을 쪼갭니다. 배정에 n³에 비례하는 시간이 듭니다.",
    references: ["https://doi.org/10.1007/978-3-662-44415-3_4"],
  },
  "K-Means--": {
    timeComplexity: "O(T(nKd+n log n))",
    spaceComplexity: "O(n+Kd)",
    traceKinds: ["initialize", "assign", "rank", "move", "finish"],
    visualizations: ["중심까지의 거리", "이상치", "제곱오차"],
    validation: "analytical-tests",
    limitations:
      "이상치 수 l을 미리 정해야 합니다. l은 점 수에서 K를 뺀 값을 넘지 않게 낮춥니다. 시작점에 따라 국소 최적에 머뭅니다.",
    references: ["https://doi.org/10.1137/1.9781611972832.21"],
  },
  "Hartigan–Wong K-Means": {
    timeComplexity: "O(TnKd)",
    spaceComplexity: "O(n+Kd)",
    traceKinds: [
      "initialize",
      "assign",
      "move",
      "swap",
      "distance",
      "refine",
      "finish",
    ],
    visualizations: ["한 점 이동", "살아 있는 군집", "제곱오차"],
    validation: "analytical-tests",
    limitations:
      "한 점을 옮겨 줄일 수 없는 국소 최적에서 멈춥니다. 시작 중심은 AS 136이 정하지 않아 k-means++로 고릅니다.",
    references: ["https://doi.org/10.2307/2346830"],
  },
  PAMSIL: {
    timeComplexity: "O(TKn³)",
    spaceComplexity: "O(n²)",
    traceKinds: ["initialize", "assign", "test", "swap", "move", "finish"],
    visualizations: ["대표점", "점별 실루엣", "평균 실루엣"],
    validation: "analytical-tests",
    limitations:
      "교환 후보마다 모든 점의 실루엣을 다시 구해 느립니다. 한 번의 교환으로 오르지 않으면 멈추므로 전체 최적은 보장하지 않습니다.",
    references: ["https://doi.org/10.1080/0094965031000136012"],
  },
  PAMMEDSIL: {
    timeComplexity: "O(TK²n²)",
    spaceComplexity: "O(n²)",
    traceKinds: ["initialize", "assign", "test", "swap", "move", "finish"],
    visualizations: ["대표점", "점별 메도이드 실루엣", "평균"],
    validation: "analytical-tests",
    limitations:
      "군집의 실제 퍼짐이 아니라 대표점까지의 거리만 봅니다. 한 번의 교환으로 오르지 않으면 멈춥니다.",
    references: ["https://doi.org/10.1080/0094965031000136012"],
  },
  "Constrained Spectral Clustering": {
    timeComplexity: "O(n²d+n³)",
    spaceComplexity: "O(n²)",
    traceKinds: [
      "initialize",
      "graph",
      "laplacian",
      "eigen",
      "embedding",
      "assign",
      "move",
      "finish",
    ],
    visualizations: ["제약", "유사도 그래프", "가능한 해", "새 좌표"],
    validation: "independent-numpy",
    limitations:
      "제약은 지키도록 이끄는 조건이라 일부가 깨질 수 있습니다. 제약이 적은데 α가 크면 제약이 달린 몇 점만 떼어 내기도 합니다.",
    references: [
      "https://doi.org/10.1145/1835804.1835877",
      "https://arxiv.org/abs/1201.5338",
    ],
  },
  "K-Center": {
    timeComplexity: "O(nKd)",
    spaceComplexity: "O(n)",
    traceKinds: ["initialize", "distance", "assign", "finish"],
    visualizations: ["대표점", "최대 반경"],
    validation: "analytical-tests",
    limitations: "2-근사 탐욕 해. 최적 K-센터는 NP-난해라 구하지 않습니다.",
    references: ["https://doi.org/10.1016/0304-3975(85)90224-5"],
  },
} satisfies MoreDetails<"centroid">;
