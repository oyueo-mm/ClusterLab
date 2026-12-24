import type { MoreDetails } from "../spec";

const syncNetPaper = "https://doi.org/10.1134/S1054661814030146";
const phasePaper = "https://doi.org/10.1103/PhysRevLett.98.024102";
const library = "https://doi.org/10.21105/joss.01230";
const mapPaper = "https://doi.org/10.1007/BF00337288";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const neuralDetails = {
  ART1: {
    timeComplexity: "O(TnCd)",
    spaceComplexity: "O(Cd+n)",
    traceKinds: [
      "initialize",
      "distance",
      "test",
      "insert",
      "prototype",
      "assign",
      "stability",
      "finish",
    ],
    visualizations: ["현재 입력과 범주 템플릿", "일치도와 경계값"],
    validation: "analytical-tests",
    limitations:
      "0과 1로 된 행만 받습니다. 미분방정식 대신 빠른 학습의 평형값을 쓰며, 결과가 행 순서에 따라 달라집니다.",
    references: [
      "https://doi.org/10.1016/S0734-189X(87)80014-2",
      "https://arxiv.org/abs/1905.11437",
    ],
  },
  "Fuzzy ART": {
    timeComplexity: "O(TnCd)",
    spaceComplexity: "O(Cd+n)",
    traceKinds: [
      "initialize",
      "distance",
      "test",
      "insert",
      "prototype",
      "assign",
      "stability",
      "finish",
    ],
    visualizations: ["범주 상자", "일치도와 경계값"],
    validation: "analytical-tests",
    limitations:
      "상자가 축에 나란해 둥글거나 기운 군집은 여러 조각이 됩니다. 결과가 점의 순서에 따라 달라집니다.",
    references: [
      "https://open.bu.edu/handle/2144/2070",
      "https://arxiv.org/abs/1905.11437",
    ],
  },
  "SOM-SC": {
    timeComplexity: "O(TnKd)",
    spaceComplexity: "O(Kd+n)",
    traceKinds: ["initialize", "distance", "prototype", "assign", "finish"],
    visualizations: ["뉴런과 연결 줄", "점과 뉴런의 평균 거리"],
    validation: "independent-sklearn",
    limitations:
      "K-Means처럼 둥근 군집에 맞습니다. 따로 발표된 논문이 없고 PyClustering의 구성을 따릅니다.",
    references: [mapPaper, library],
  },
  SyncNet: {
    timeComplexity: "O(n²d+TE)",
    spaceComplexity: "O(n²)",
    traceKinds: [
      "initialize",
      "neighbors",
      "connect",
      "messages",
      "assign",
      "finish",
    ],
    visualizations: ["위상 바늘", "정렬한 위상", "국소 동기화 정도"],
    validation: "independent-networkx",
    limitations:
      "점은 2500개까지입니다. 고리 모양 연결에서는 위상이 한 바퀴 꼬인 채 멈출 수 있습니다.",
    references: [syncNetPaper, phasePaper, library],
  },
  HSyncNet: {
    timeComplexity: "O(n²log n+LTE)",
    spaceComplexity: "O(n²)",
    traceKinds: ["initialize", "neighbors", "messages", "merge", "finish"],
    visualizations: ["위상 바늘", "반경별 무리 수", "정렬한 위상"],
    validation: "independent-networkx",
    limitations:
      "점은 2500개까지입니다. 논문의 자동 단계 선택은 없고 K를 직접 정합니다. 외딴 점도 무리 하나로 셉니다.",
    references: ["https://doi.org/10.1109/TKDE.2012.32", library],
  },
  "Sync-SOM": {
    timeComplexity: "O(TnGd+n²d+SG²)",
    spaceComplexity: "O(Gd+G²+n)",
    traceKinds: [
      "initialize",
      "prototype",
      "extract",
      "connect",
      "messages",
      "assign",
      "finish",
    ],
    visualizations: ["뉴런 격자", "뉴런의 위상 바늘", "정렬한 위상"],
    validation: "analytical-tests",
    limitations:
      "한 뉴런이 두 군집의 점을 함께 맡으면 그 군집들은 나뉘지 않습니다. 학습률은 0.1에서 시작하도록 고정했습니다.",
    references: ["https://doi.org/10.5220/0004906703050309", mapPaper, library],
  },
} satisfies MoreDetails<"neural">;
