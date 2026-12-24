import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const cutsDetails = {
  "Border-Peeling": {
    timeComplexity: "O(n² log n + tn²), t는 껍질 수",
    spaceComplexity: "O(n²)",
    traceKinds: ["initialize", "density", "prune", "core", "merge", "finish"],
    visualizations: ["지목받은 정도", "안쪽 점으로 가는 연결"],
    validation: "independent-numpy",
    limitations:
      "이웃은 색인 없이 전수 탐색으로 찾습니다. 중심부를 합칠 때 저자의 코드가 빠뜨리는 가장 가까운 이웃까지 봅니다. 진행 중의 색은 그 순간 멈췄을 때의 군집입니다.",
    references: [
      "https://doi.org/10.1109/TPAMI.2019.2924953",
      "https://github.com/nadavbar/BorderPeelingClustering",
    ],
  },
  "Blurring Mean Shift": {
    timeComplexity: "O(tn²d), t는 반복 수",
    spaceComplexity: "O(nd)",
    traceKinds: ["initialize", "distance", "move", "merge", "finish"],
    visualizations: ["움직이는 점", "지나온 길"],
    validation: "analytical-tests",
    limitations:
      "가우시안 커널만 씁니다. 엔트로피로 멈추는 규칙은 2006년 논문의 방식이지만 본문을 확인하지 못해 기억에 따라 적었습니다. 폭의 1/50보다 가까운 점을 같은 자리로 봅니다.",
    references: [
      "https://doi.org/10.1109/34.400568",
      "https://doi.org/10.1145/1143844.1143864",
    ],
  },
  "Robust Continuous Clustering": {
    timeComplexity: "O(n² log n + tmc), m은 연결 수, c는 켤레기울기 반복",
    spaceComplexity: "O(n² + nk)",
    traceKinds: ["graph", "move", "refine", "connect", "finish"],
    visualizations: ["움직이는 대표", "연결이 당기는 힘"],
    validation: "analytical-tests",
    limitations:
      "논문 본문과 저자의 코드를 열지 못해 μ와 λ의 일정은 기억에 따라 적었습니다. 점 수백 개에서 군집이 모이도록 λ를 배수로 키우고, μ의 하한과 합치는 거리를 평균 연결 길이로 정합니다.",
    references: ["https://doi.org/10.1073/pnas.1700770114"],
  },
  "Normalized Cut": {
    timeComplexity: "O(sn³), s는 살펴본 조각 수",
    spaceComplexity: "O(n²)",
    traceKinds: ["graph", "eigen", "test", "split", "stability", "finish"],
    visualizations: ["두 번째 고유벡터", "자르는 자리별 Ncut"],
    validation: "independent-numpy",
    limitations:
      "모든 쌍의 유사도를 밀집 행렬로 씁니다. 고유벡터 값의 히스토그램으로 안정성을 보는 검사는 최소 조각 크기로 대신합니다.",
    references: ["https://doi.org/10.1109/34.868688"],
  },
  "Correlation Clustering": {
    timeComplexity: "O(rn² + mn²), r은 Pivot 횟수, m은 훑은 횟수",
    spaceComplexity: "O(n²)",
    traceKinds: ["graph", "representatives", "visit", "refine", "finish"],
    visualizations: ["어긋난 쌍", "순서별 어긋난 정도"],
    validation: "analytical-tests",
    limitations:
      "Pivot 뒤에 한 노드씩 옮기는 국소 탐색을 더했습니다. 음수 간선이 있는 그래프에서 없는 간선은 판단하지 않은 쌍으로 보며, 이때는 세 배 보장이 성립하지 않습니다.",
    references: [
      "https://doi.org/10.1023/B:MACH.0000033116.57574.95",
      "https://doi.org/10.1145/1411509.1411513",
    ],
  },
  HCS: {
    timeComplexity: "O(cn³), c는 절단 수",
    spaceComplexity: "O(n²)",
    traceKinds: ["graph", "split", "core", "assign", "finish"],
    visualizations: ["끊은 간선", "단계별 절단 크기"],
    validation: "independent-networkx",
    limitations:
      "간선 가중치는 쓰지 않습니다. 크기가 같은 최소 절단이 여럿이면 찾은 것 가운데 가장 고르게 나누는 것을 씁니다. 혼자 남은 점을 들이는 기준(간선 둘 이상)은 이 구현에서 정했습니다.",
    references: [
      "https://doi.org/10.1016/S0020-0190(00)00142-3",
      "https://doi.org/10.1145/263867.263872",
    ],
  },
} satisfies MoreDetails<"cuts">;
