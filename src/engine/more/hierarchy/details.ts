import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const hierarchyDetails = {
  CHAMELEON: {
    timeComplexity: "O(n² log n + m²n)",
    spaceComplexity: "O(nk + n)",
    traceKinds: ["graph", "split", "aggregate", "distance", "merge", "finish"],
    visualizations: ["최근접 이웃 그래프", "덴드로그램", "합칠 후보 표"],
    validation: "analytical-tests",
    limitations:
      "hMETIS의 다단계 분할 대신 한 단계 Fiduccia–Mattheyses 이분할을 씁니다. 그래프가 K개보다 많은 조각으로 끊겨 있으면 K까지 합치지 않습니다.",
    references: ["https://doi.org/10.1109/2.781637"],
  },
  FINCH: {
    timeComplexity: "O(n²d)",
    spaceComplexity: "O(n)",
    traceKinds: ["initialize", "neighbors", "merge", "extract"],
    visualizations: ["첫 이웃 연결", "군집 평균 연결", "단계별 계층"],
    validation: "analytical-tests",
    limitations:
      "첫 이웃을 모두 재서 찾습니다. 공개 코드의 근사 최근접 탐색과 조기 종료 규칙은 넣지 않았습니다.",
    references: ["https://arxiv.org/abs/1902.11266"],
  },
  HACAM: {
    timeComplexity: "O(n³)",
    spaceComplexity: "O(n²)",
    traceKinds: ["initialize", "distance", "merge", "extract"],
    visualizations: ["대표점", "덴드로그램", "거리 합"],
    validation: "analytical-tests",
    limitations:
      "가장 좋은 쌍을 매번 전부 훑어 찾습니다. 병합 높이가 도로 낮아질 수 있어 합친 순서로 자릅니다.",
    references: ["https://ceur-ws.org/Vol-2993/paper-19.pdf"],
  },
  COBWEB: {
    timeComplexity: "O(n · B² log n · AV)",
    spaceComplexity: "O(n · AV)",
    traceKinds: [
      "initialize",
      "insert",
      "expand",
      "merge",
      "split",
      "assign",
      "finish",
    ],
    visualizations: ["개념 나무", "네 선택의 범주 효용", "개념별 대표 값"],
    validation: "analytical-tests",
    limitations:
      "범주형 속성만 다룹니다. 똑같은 행은 한 잎에 모으고, 나무를 줄이는 컷오프는 없습니다.",
    references: ["https://doi.org/10.1023/A:1022852608280"],
  },
  SLINK: {
    timeComplexity: "O(n²d)",
    spaceComplexity: "O(n)",
    traceKinds: ["initialize", "distance", "insert", "merge", "extract"],
    visualizations: ["포인터 연결", "병합 높이 Λ", "덴드로그램"],
    validation: "independent-sklearn",
    limitations:
      "유클리드 거리만 씁니다. 거리가 같은 쌍이 많으면 같은 높이의 병합 순서는 달라질 수 있습니다.",
    references: ["https://doi.org/10.1093/comjnl/16.1.30"],
  },
  CLINK: {
    timeComplexity: "O(n²d)",
    spaceComplexity: "O(n)",
    traceKinds: ["initialize", "distance", "insert", "merge", "extract"],
    visualizations: ["포인터 연결", "병합 높이 Λ", "덴드로그램"],
    validation: "analytical-tests",
    limitations:
      "입력 순서에 크게 좌우됩니다. 잘 떨어진 군집도 섞어 버릴 수 있고, 가장 가까운 쌍부터 합치는 최장 연결 계층과 다릅니다.",
    references: ["https://doi.org/10.1093/comjnl/20.4.364"],
  },
  "NN-Chain HAC": {
    timeComplexity: "O(n²)",
    spaceComplexity: "O(n²)",
    traceKinds: ["initialize", "visit", "merge", "extract"],
    visualizations: ["최근접 사슬", "덴드로그램", "병합 높이"],
    validation: "independent-sklearn",
    limitations:
      "중심·중앙값 연결은 사슬이 성립하지 않아 뺐습니다. 거리가 같은 쌍이 있으면 다른 구현과 병합이 다를 수 있습니다.",
    references: [
      "https://doi.org/10.1093/comjnl/26.4.354",
      "https://arxiv.org/abs/1109.2378",
    ],
  },
  "Evidence Accumulation Clustering": {
    timeComplexity: "O(R(nKTd + n²))",
    spaceComplexity: "O(n²)",
    traceKinds: ["initialize", "assign", "connect", "merge", "extract"],
    visualizations: ["매번의 분할", "함께 묶인 비율", "유지 구간"],
    validation: "analytical-tests",
    limitations:
      "K-Means 분할만 모읍니다. 분할마다 최대 20번 갱신하고, 쌍별 표를 모두 저장합니다.",
    references: ["https://doi.org/10.1109/TPAMI.2005.113"],
  },
  Leader: {
    timeComplexity: "O(nLd)",
    spaceComplexity: "O(n + Ld)",
    traceKinds: ["prototype", "assign", "finish"],
    visualizations: ["리더", "임계 거리 원"],
    validation: "analytical-tests",
    limitations:
      "한 번만 훑고 리더를 옮기지 않아 입력 순서에 따라 결과가 달라집니다.",
    references: ["https://cran.r-project.org/package=leaderCluster"],
  },
  Canopy: {
    timeComplexity: "O(nCd)",
    spaceComplexity: "O(nC)",
    traceKinds: ["initialize", "prototype", "assign", "prune", "finish"],
    visualizations: ["T1·T2 원", "겹친 소속", "남은 후보"],
    validation: "analytical-tests",
    limitations:
      "캐노피를 만드는 첫 단계만 실행합니다. 겹친 점의 군집 번호는 가장 가까운 중심을 따릅니다.",
    references: ["https://doi.org/10.1145/347090.347123"],
  },
} satisfies MoreDetails<"hierarchy">;
