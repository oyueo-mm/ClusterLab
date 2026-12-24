import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const recordsDetails = {
  Squeezer: {
    timeComplexity: "O(n · K · m)",
    spaceComplexity: "O(n + K · m · V)",
    traceKinds: ["initialize", "distance", "assign", "expand", "finish"],
    visualizations: ["군집마다의 닮음과 기준", "군집별 대표 값"],
    validation: "analytical-tests",
    limitations:
      "속성의 가중치는 모두 1입니다. 요약을 디스크에 두는 변형과 작은 군집을 이상치로 지우는 단계는 없습니다.",
    references: ["https://jcst.ict.ac.cn/article/id/859"],
  },
  CLOPE: {
    timeComplexity: "반복마다 O(n · K · A), A: 기록의 평균 품목 수",
    spaceComplexity: "O(n · A + K · V)",
    traceKinds: ["initialize", "expand", "assign", "move", "test", "finish"],
    visualizations: ["군집의 품목 히스토그램", "이익의 변화"],
    validation: "analytical-tests",
    limitations:
      "기록이 놓인 순서대로 읽습니다. '없음', '?'와 빈칸은 없는 품목으로 봅니다. 이익의 전역 최댓값은 보장하지 않습니다.",
    references: ["https://bibtex.github.io/KDD-2002-YangGY.html"],
  },
  CACTUS: {
    timeComplexity: "O(n · m²) + 요약에서 후보 찾기",
    spaceComplexity: "O(m² · V²)",
    traceKinds: [
      "initialize",
      "graph",
      "neighbors",
      "expand",
      "test",
      "finish",
    ],
    visualizations: ["함께 나온 횟수", "값 묶음", "후보 영역"],
    validation: "analytical-tests",
    limitations:
      "구별 수 κ는 2로 고정하고, 모든 속성에 걸친 군집만 찾습니다. 한 속성이라도 영역을 벗어난 기록은 군집에 넣지 않습니다. 한 쌍의 연결만 약해도 그 군집을 놓칠 수 있습니다. 겹친 영역의 기록은 큰 영역의 색으로 칠합니다.",
    references: [
      "https://www.cs.cornell.edu/johannes/papers/1999/kdd1999-cactus.pdf",
    ],
  },
  LIMBO: {
    timeComplexity: "O(n · B · h · V) + O(L³ + L² · V), L: 잎 요약의 수",
    spaceComplexity: "O(L · (V + L))",
    traceKinds: [
      "initialize",
      "insert",
      "merge",
      "tree-split",
      "aggregate",
      "assign",
      "finish",
    ],
    visualizations: ["합칠 때마다 잃은 정보", "남은 정보", "군집별 대표 값"],
    validation: "analytical-tests",
    limitations:
      "요약의 크기는 잃는 정보로만 제한하고 메모리 한도로 제한하는 변형은 없습니다. 전체 정보량은 입력을 먼저 한 번 읽어 구합니다. K는 직접 정합니다.",
    references: ["https://www.cs.uoi.gr/~tsap/publications/limbo.pdf"],
  },
  STREAM: {
    timeComplexity: "묶음마다 O(m · K log K)의 여닫기, 전체는 n에 비례",
    spaceComplexity: "O(m · log(n/m)/log(m/K))개의 점",
    traceKinds: [
      "initialize",
      "insert",
      "representatives",
      "swap",
      "aggregate",
      "assign",
      "extract",
      "finish",
    ],
    visualizations: ["무게를 단 중앙점", "여닫기의 비용"],
    validation: "analytical-tests",
    limitations:
      "묶음마다의 중간 답은 화면을 위해 따로 구합니다. 중앙점이 너무 많이 남으면 비용이 가장 적게 느는 것부터 닫습니다. 화면에 칠하려고 점의 소속을 따로 기억합니다.",
    references: [
      "https://cs.emory.edu/~cheung/Courses/584/Syllabus/papers/Clustering/2000-Guha-clustering.pdf",
      "https://ieeexplore.ieee.org/document/994785",
    ],
  },
  ClusTree: {
    timeComplexity: "점 하나에 O(h · d), 언제든 멈출 수 있음",
    spaceComplexity: "O(3ʰ · d)",
    traceKinds: [
      "initialize",
      "insert",
      "defer",
      "merge",
      "tree-split",
      "prune",
      "maximization",
      "extract",
      "finish",
    ],
    visualizations: ["잎의 미소군집", "기다리는 묶음"],
    validation: "analytical-tests",
    limitations:
      "점에 주는 시간은 다음 점까지의 간격으로 정합니다. 마디마다 요약은 셋까지입니다. 마지막 K-평균에는 기다리는 묶음도 넣습니다. 화면에 칠하려고 점의 소속을 따로 기억합니다.",
    references: [
      "https://moa.cms.waikato.ac.nz/the-clustree-indexing-micro-clusters-for-anytime-stream-mining/",
    ],
  },
  DBSTREAM: {
    timeComplexity: "점 하나에 O(M · d + p²), p: 겹친 미소군집의 수",
    spaceComplexity: "O(M · d + 겹친 쌍)",
    traceKinds: [
      "initialize",
      "insert",
      "expand",
      "connect",
      "prune",
      "finish",
    ],
    visualizations: ["미소군집의 반지름", "공유 밀도 연결"],
    validation: "analytical-tests",
    limitations:
      "유클리드 거리만 씁니다. 큰 군집의 수를 직접 정하는 방법과 가벼운 큰 군집을 버리는 기준은 없습니다. 화면에 칠하려고 점의 소속을 따로 기억합니다.",
    references: ["https://dblp.org/rec/journals/tkde/HahslerB16.html"],
  },
  "Soft-DTW K-Means": {
    timeComplexity: "O(반복 · n · (K + 기울기 횟수) · T²)",
    spaceComplexity: "O(n · T + T²)",
    traceKinds: ["initialize", "prototype", "assign", "maximization", "finish"],
    visualizations: ["부드러운 정렬", "중심 시계열", "soft-DTW의 합"],
    validation: "independent-numpy",
    limitations:
      "변수가 하나인 시계열만 다루고, 모두 평균 0, 표준편차 1로 맞춥니다. 중심의 길이는 처음 뽑은 시계열과 같습니다.",
    references: ["https://proceedings.mlr.press/v70/cuturi17a.html"],
  },
} satisfies MoreDetails<"records">;
