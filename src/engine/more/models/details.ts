import type { MoreDetails } from "../spec";

/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const modelsDetails = {
  "HMM Clustering": {
    timeComplexity: "O(n²TM² + E·nKTM²), T는 길이, M은 상태 수, E는 반복 수",
    spaceComplexity: "O(n² + TM)",
    traceKinds: [
      "initialize",
      "visit",
      "distance",
      "merge",
      "prototype",
      "expectation",
      "maximization",
      "finish",
    ],
    visualizations: ["모형을 바꿔 끼운 거리 행렬", "군집별 상태 표"],
    validation: "independent-reference-fixture",
    limitations:
      "값이 하나인 시계열과 상태마다 정규분포 하나만 다룹니다. 논문처럼 교차 검증으로 군집 수를 고르지 않습니다.",
    references: [
      "https://papers.nips.cc/paper/1217-clustering-sequences-with-hidden-markov-models",
      "https://github.com/hmmlearn/hmmlearn",
    ],
  },
  "Mixture of Regressions": {
    timeComplexity: "O(R·E·nK), R은 시작 횟수, E는 반복 수",
    spaceComplexity: "O(nK)",
    traceKinds: ["initialize", "expectation", "maximization", "finish"],
    visualizations: ["직선과 퍼짐 띠", "위아래 오차", "직선 표"],
    validation: "independent-numpy",
    limitations:
      "설명 변수는 x 하나이고 위아래 오차만 정규분포로 봅니다. 성분을 줄이거나 K를 고르지 않습니다.",
    references: [
      "https://ideas.repec.org/a/eee/csdana/v8y1989i3p227-245.html",
      "https://econpapers.repec.org/RePEc:jss:jstsof:v:011:i08",
    ],
  },
  HDDC: {
    timeComplexity: "O(R·E·K(np² + p³)), p는 특성 수, R은 시작 횟수",
    spaceComplexity: "O(nK + Kp²)",
    traceKinds: ["initialize", "expectation", "maximization", "finish"],
    visualizations: ["군집별 축", "축별 퍼짐 막대", "부분공간 표"],
    validation: "independent-sklearn",
    limitations:
      "논문의 여러 모형 가운데 제약이 없는 하나만 구현했습니다. BIC로 모형이나 K를 고르지 않습니다.",
    references: [
      "https://hal.archives-ouvertes.fr/hal-00022183",
      "https://cran.r-project.org/web/packages/HDclassif/refman/HDclassif.html",
    ],
  },
  GTM: {
    timeComplexity: "O(E(nQp + QM² + M³)), Q는 마디 수, M은 기저 수",
    spaceComplexity: "O(nQ + QM)",
    traceKinds: ["initialize", "expectation", "maximization", "finish"],
    visualizations: ["휘는 격자", "마디별 점의 양"],
    validation: "independent-reference-fixture",
    limitations:
      "군집을 읽는 규칙은 원 논문에 없는 이 프로그램의 선택입니다. 빈 마디 기준에 따라 군집 수가 달라집니다.",
    references: [
      "https://research.aston.ac.uk/en/publications/gtm-the-generative-topographic-mapping",
      "https://publications.aston.ac.uk/id/eprint/1245/1/NCRG_98_024.pdf",
    ],
  },
  "NMF Clustering": {
    timeComplexity: "O(R·E·nmK), m은 열 수, R은 시작 횟수",
    spaceComplexity: "O(nm + (n+m)K)",
    traceKinds: ["initialize", "assign", "prototype", "finish"],
    visualizations: ["행과 열의 블록", "오차"],
    validation: "independent-sklearn",
    limitations:
      "무작위 시작만 쓰며 희소성 벌점이 없습니다. 열의 소속은 그림을 위한 것입니다.",
    references: [
      "https://www.doi.org/10.1038/44565",
      "https://papers.nips.cc/paper/1861-algorithms-for-non-negative-matrix-factorization",
    ],
  },
  "Archetypal Analysis": {
    timeComplexity:
      "O(R·E·nK·s), s는 가장 가까운 볼록 결합을 찾는 비용, R은 시작 횟수",
    spaceComplexity: "O(nK)",
    traceKinds: ["initialize", "assign", "prototype", "finish"],
    visualizations: ["원형을 이은 도형", "원형을 만든 점", "남은 오차"],
    validation: "independent-reference-fixture",
    limitations:
      "가장 큰 비율을 군집으로 읽는 것은 덧붙인 규칙입니다. 외딴 점의 무게를 줄이지 않습니다.",
    references: [
      "https://www.stat.cmu.edu/technometrics/90-00/vol-36-04/v3604338.pdf",
      "https://www.jstatsoft.org/article/view/v030i08",
    ],
  },
} satisfies MoreDetails<"models">;
