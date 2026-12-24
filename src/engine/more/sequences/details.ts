import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const sequencesDetails = {
  TICC: {
    timeComplexity: "반복마다 O(K·A·(w·p)³ + n·K·(w·p)²), A: ADMM 횟수",
    spaceComplexity: "O(n·(w·p + K) + K·(w·p)²)",
    traceKinds: ["initialize", "prototype", "maximization", "assign", "finish"],
    visualizations: ["시간 순서의 군집", "역공분산", "군집별 상관"],
    validation: "independent-numpy",
    limitations:
      "센서를 먼저 표준화합니다. 마지막 w−1개 시점은 완전한 창이 없어 바로 앞의 군집을 따릅니다. 창 길이와 센서 수의 곱은 40까지입니다. 비용의 전역 최솟값은 보장하지 않습니다. 저자의 프로그램과 실행 결과를 비교하지는 않았습니다.",
    references: [
      "https://arxiv.org/abs/1706.03161",
      "https://github.com/davidhallac/TICC",
    ],
  },
  "U-Shapelets": {
    timeComplexity:
      "O(S·n·T²·ℓ), S: 찾은 조각 수, T: 시계열 길이, ℓ: 조각 길이",
    spaceComplexity: "O(n·T·ℓ)",
    traceKinds: [
      "initialize",
      "test",
      "extract",
      "align",
      "visit",
      "embedding",
      "assign",
      "finish",
    ],
    visualizations: ["조각까지의 거리 순서", "조각의 모양", "거리 공간"],
    validation: "analytical-tests",
    limitations:
      "조각의 길이는 하나만 씁니다. 두 무리의 크기 비율 대신 최소 크기만 제한합니다. 조각은 12개까지 찾습니다. 논문의 본문과 코드를 확인하지 못했고 공개된 설명에 따라 구현했습니다.",
    references: [
      "https://www.cs.ucr.edu/~eamonn/ClusteringTimeSeriesUsingUnsupervised-Shapelets.pdf",
    ],
  },
  TRACLUS: {
    timeComplexity:
      "자르기 O(n·L), 묶기 O(m²), L: 가장 긴 선분의 점 수, m: 선분 수",
    spaceComplexity: "O(n + m²)",
    traceKinds: [
      "initialize",
      "split",
      "neighbors",
      "core",
      "expand",
      "representatives",
      "finish",
    ],
    visualizations: ["잘린 선분", "선분의 군집", "대표 경로"],
    validation: "independent-sklearn",
    limitations:
      "거리의 세 부분은 같은 비중으로 더합니다. 공간 색인 없이 모든 선분을 비교합니다. 점은 자신을 덮는 선분의 군집을 받으며, 두 선분이 만나는 점은 뒤 선분을 따르되 앞 선분만 군집에 들면 앞을 따릅니다. ε과 최소 선분 수를 자동으로 고르는 절차는 없습니다.",
    references: ["https://hanj.cs.illinois.edu/pdf/sigmod07_jglee.pdf"],
  },
  OPSM: {
    timeComplexity: "묶음마다 O(ℓ·n·m³)",
    spaceComplexity: "O(n·m + (m² + ℓ·m)·n)",
    traceKinds: ["initialize", "expand", "test", "extract", "finish"],
    visualizations: ["고른 행과 열", "우연 확률의 한도"],
    validation: "analytical-tests",
    limitations:
      "남긴 후보 안에서만 순서를 늘리므로 최적은 보장하지 않습니다. 찾은 행을 빼고 되풀이하는 것은 이 구현의 선택이며, 한 행은 한 묶음에만 듭니다. 같은 값은 커진 것으로 보지 않습니다. 논문 본문은 확인하지 못했고 공개된 프로그램의 식을 따랐습니다.",
    references: [
      "https://pubmed.ncbi.nlm.nih.gov/12935334/",
      "https://www.cs.tau.ac.il/research/benny.chor//OPSM.pdf",
    ],
  },
  COOLCAT: {
    timeComplexity: "O(s²·m + n·K·m), s: 표본 크기",
    spaceComplexity: "O(n + K·m·V)",
    traceKinds: [
      "initialize",
      "prototype",
      "assign",
      "defer",
      "refine",
      "finish",
    ],
    visualizations: ["군집마다 느는 엔트로피", "군집별 대표 값"],
    validation: "analytical-tests",
    limitations:
      "기록은 놓인 순서대로 넣습니다. 다시 넣을 기록은 모두 꺼낸 뒤 차례로 넣습니다. 처음 고른 기록과 넣는 순서에 따라 결과가 달라집니다.",
    references: [
      "https://dl.acm.org/doi/10.1145/584792.584888",
      "https://github.com/clbustos/coolcat-r",
    ],
  },
  ClusterONE: {
    timeComplexity: "시작 노드마다 O(걸음 수 · |V|·(|V| + 안쪽 간선)) 이하",
    spaceComplexity: "O(n + e + 모임 크기의 합)",
    traceKinds: [
      "graph",
      "initialize",
      "expand",
      "prune",
      "extract",
      "merge",
      "finish",
    ],
    visualizations: ["자라는 모임", "소속 비율", "모임 목록"],
    validation: "analytical-tests",
    limitations:
      "이웃을 덧붙이거나 다듬는 후처리와 복합체의 p값은 없습니다. 최소 밀도는 직접 정합니다. 공개된 저자의 코드를 읽고 규칙을 맞췄지만 실행 결과를 비교하지는 않았습니다.",
    references: [
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC3543700/",
      "https://github.com/ntamas/cl1",
    ],
  },
} satisfies MoreDetails<"sequences">;
