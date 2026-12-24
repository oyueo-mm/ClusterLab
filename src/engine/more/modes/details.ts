import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const modesDetails = {
  "DBSCAN++": {
    timeComplexity: "O(mn)",
    spaceComplexity: "O(n)",
    traceKinds: [
      "initialize",
      "representatives",
      "density",
      "expand",
      "assign",
      "finish",
    ],
    visualizations: ["뽑힌 표본", "핵심점 연결"],
    validation: "independent-sklearn",
    limitations:
      "밀도와 연결에 같은 ε를 씁니다. 표본 수는 비율 × 점 수이고, 이웃은 색인 없이 전수 탐색으로 찾습니다.",
    references: ["https://proceedings.mlr.press/v97/jang19a.html"],
  },
  "RNN-DBSCAN": {
    timeComplexity: "O(n² log n + nk)",
    spaceComplexity: "O(nk)",
    traceKinds: [
      "initialize",
      "neighbors",
      "core",
      "expand",
      "assign",
      "finish",
    ],
    visualizations: ["지목받은 횟수", "이웃 연결"],
    validation: "independent-sklearn",
    limitations:
      "이웃은 색인 없이 전수 탐색으로 찾습니다. 거리가 같은 이웃은 먼저 나온 점을 고릅니다.",
    references: ["https://doi.org/10.1109/TKDE.2017.2787640"],
  },
  "Multi Density DBSCAN": {
    timeComplexity: "O(n² log n)",
    spaceComplexity: "O(nk)",
    traceKinds: [
      "initialize",
      "neighbors",
      "rank",
      "core",
      "expand",
      "visit",
      "prune",
      "finish",
    ],
    visualizations: ["이웃까지의 평균 거리", "군집별 한도"],
    validation: "independent-numpy",
    limitations:
      "이웃은 색인 없이 전수 탐색으로 찾습니다. 최소 군집 크기는 ClustPy 구현을 따른 것입니다.",
    references: ["https://doi.org/10.1007/978-3-642-23878-9_53"],
  },
  FDBSCAN: {
    timeComplexity: "O(n²s² + n²·MinPts)",
    spaceComplexity: "O(n² + ns)",
    traceKinds: [
      "initialize",
      "distance",
      "core",
      "expand",
      "assign",
      "finish",
    ],
    visualizations: ["위치 오차 원", "핵심점일 확률"],
    validation: "independent-sklearn",
    limitations:
      "마지막 열을 위치의 표준편차로 읽고, 오차는 모든 방향으로 같은 정규분포라고 봅니다. 색인은 쓰지 않습니다.",
    references: ["https://doi.org/10.1145/1081870.1081955"],
  },
  DBCLASD: {
    timeComplexity: "O(n² log n + tn), t는 검정 횟수",
    spaceComplexity: "O(n²)",
    traceKinds: [
      "initialize",
      "test",
      "expand",
      "defer",
      "stability",
      "finish",
    ],
    visualizations: ["넓이를 재는 격자", "거리의 구간별 개수"],
    validation: "analytical-tests",
    limitations:
      "두 차원만 다룹니다. 원 논문을 직접 확인하지 못해 검정 구간(최대 10개)과 후보 반경의 여유(1.5배)는 이 구현에서 정했습니다. 점은 30개보다 넉넉히 많아야 합니다.",
    references: ["https://doi.org/10.1109/ICDE.1998.655795"],
  },
  "Quick Shift": {
    timeComplexity: "O(n²d)",
    spaceComplexity: "O(n)",
    traceKinds: ["initialize", "density", "connect", "rank", "split", "finish"],
    visualizations: ["높은 밀도로 가는 연결", "연결 길이"],
    validation: "independent-sklearn",
    limitations:
      "모든 점의 쌍을 비교합니다. 밀도가 같으면 먼저 나온 점을 더 높다고 봅니다. 나무의 계층은 τ 하나로 자른 결과만 보여 줍니다.",
    references: ["https://doi.org/10.1007/978-3-540-88693-8_52"],
  },
  ToMATo: {
    timeComplexity: "O(n² + E log n)",
    spaceComplexity: "O(n + E)",
    traceKinds: [
      "initialize",
      "density",
      "graph",
      "stability",
      "core",
      "expand",
      "merge",
      "prune",
      "finish",
    ],
    visualizations: ["이웃 그래프", "봉우리가 솟은 높이"],
    validation: "independent-numpy",
    limitations:
      "밀도는 최댓값을 1로 맞춘 가우시안 커널 추정만 씁니다. 거리는 유클리드이고 이웃 그래프는 반경 하나로 만듭니다.",
    references: ["https://doi.org/10.1145/2535927"],
  },
  SkinnyDip: {
    timeComplexity: "O(n log n + tn²), t는 검정 횟수",
    spaceComplexity: "O(nd)",
    traceKinds: [
      "initialize",
      "dimension",
      "test",
      "extract",
      "split",
      "finish",
    ],
    visualizations: ["축마다 좁혀지는 상자", "축에 모은 점의 수"],
    validation: "independent-numpy",
    limitations:
      "주어진 축으로만 눌러 봅니다. p값은 균등 표본 400개씩으로 만든 표에서 읽어 0.0025보다 작은 값은 구별하지 못합니다. 봉우리가 여럿일 때의 처리와 이웃 구간 합치기는 ClustPy 구현을 따릅니다.",
    references: ["https://doi.org/10.1145/2939672.2939740"],
  },
} satisfies MoreDetails<"modes">;
