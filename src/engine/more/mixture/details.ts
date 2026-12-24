import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const mixtureDetails = {
  "Bayesian GMM / DP-GMM": {
    timeComplexity: "O(RTnKd² + RTKd³)",
    spaceComplexity: "O(TnK)",
    traceKinds: [
      "initialize",
      "assign",
      "maximization",
      "expectation",
      "finish",
    ],
    visualizations: ["소속 확률", "1σ·2σ 타원", "성분별 기대 비율"],
    validation: "independent-sklearn",
    limitations:
      "집중도 α는 고정합니다. 성분을 합치거나 쪼개는 이동이 없어, 한 군집을 두 성분이 나눠 가진 채 멈출 수 있습니다.",
    references: [
      "https://doi.org/10.1214/06-BA104",
      "https://scikit-learn.org/stable/modules/mixture.html",
    ],
  },
  "Student-t Mixture": {
    timeComplexity: "O(RTnKd² + RTKd³)",
    spaceComplexity: "O(TnK)",
    traceKinds: [
      "initialize",
      "assign",
      "maximization",
      "expectation",
      "finish",
    ],
    visualizations: ["소속 확률", "척도 행렬 타원", "점마다의 영향력"],
    validation: "independent-numpy",
    limitations:
      "자유도는 1에서 100 사이로 제한하고, 척도 행렬의 고윳값은 전체 분산의 1만 분의 1 아래로 내려가지 않습니다. 이상치도 어느 한 군집에 속합니다.",
    references: [
      "https://doi.org/10.1023/A:1008981510081",
      "https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.multivariate_t.html",
    ],
  },
  "Mixture of Factor Analyzers": {
    timeComplexity: "O(RTnKd² + RTKd³)",
    spaceComplexity: "O(TnK)",
    traceKinds: [
      "initialize",
      "assign",
      "maximization",
      "expectation",
      "finish",
    ],
    visualizations: ["소속 확률", "요인 방향", "특성별 잡음 분산"],
    validation: "independent-sklearn",
    limitations:
      "특성별 잡음은 원 보고서처럼 모든 군집이 함께 씁니다. 요인 수는 특성 수보다 적어야 하며, 넘으면 하나 적게 줄입니다.",
    references: [
      "https://mlg.eng.cam.ac.uk/zoubin/papers/tr-96-1.pdf",
      "https://doi.org/10.1016/S0167-9473(02)00183-4",
    ],
  },
  "von Mises–Fisher Mixture": {
    timeComplexity: "O(RTnKd)",
    spaceComplexity: "O(TnK)",
    traceKinds: [
      "initialize",
      "assign",
      "maximization",
      "expectation",
      "finish",
    ],
    visualizations: ["소속 확률", "평균 방향", "집중도 κ"],
    validation: "independent-numpy",
    limitations:
      "모든 값이 0인 행은 방향이 없어 받지 않습니다. 집중도 κ는 2000까지만 커집니다.",
    references: [
      "https://jmlr.org/papers/v6/banerjee05a.html",
      "https://doi.org/10.1007/s00180-011-0232-x",
    ],
  },
  "Latent Class Analysis": {
    timeComplexity: "O(RTnKd)",
    spaceComplexity: "O(TnK)",
    traceKinds: ["initialize", "maximization", "expectation", "finish"],
    visualizations: ["소속 확률", "문항별 응답 확률", "응답 지도"],
    validation: "independent-numpy",
    limitations:
      "유형이 같으면 문항 응답이 서로 독립이라고 봅니다. 빠진 응답과 공변량은 다루지 않으며, 문항이 적으면 답이 하나로 정해지지 않습니다.",
    references: [
      "https://doi.org/10.1093/biomet/61.2.215",
      "https://www.jstatsoft.org/article/view/v042i10",
    ],
  },
  "Gaussian–Uniform Mixture": {
    timeComplexity: "O(n² log n + RTnKd² + RTKd³)",
    spaceComplexity: "O(TnK)",
    traceKinds: [
      "initialize",
      "assign",
      "maximization",
      "expectation",
      "finish",
    ],
    visualizations: ["소속 확률", "1σ·2σ 타원", "잡음 비율"],
    validation: "independent-numpy",
    limitations:
      "잡음은 데이터를 감싸는 상자 안에 고르게 퍼졌다고 봅니다. 처음 잡음 후보는 다섯 번째 이웃이 먼 점이며, 원 논문이 쓰는 전용 잡음 제거법은 넣지 않았습니다.",
    references: [
      "https://doi.org/10.2307/2532201",
      "https://sites.stat.washington.edu/raftery/Research/PDF/fraley2002.pdf",
    ],
  },
  "Beta Mixture": {
    timeComplexity: "O(RTnKd)",
    spaceComplexity: "O(TnK)",
    traceKinds: [
      "initialize",
      "assign",
      "maximization",
      "expectation",
      "finish",
    ],
    visualizations: ["소속 확률", "치우친 등밀도선", "모양 모수"],
    validation: "independent-numpy",
    limitations:
      "0과 1 사이의 값만 받습니다. 정확히 0이나 1인 값은 0.001만큼 안으로 옮깁니다. 한 군집 안에서 두 축은 서로 독립이라고 봅니다.",
    references: [
      "https://doi.org/10.1093/bioinformatics/bti318",
      "https://dblp.dagstuhl.de/rec/journals/pami/MaL11.html",
    ],
  },
  "Mixture of Probabilistic PCA": {
    timeComplexity: "O(RTnKd² + RTKd³)",
    spaceComplexity: "O(TnK)",
    traceKinds: [
      "initialize",
      "assign",
      "maximization",
      "expectation",
      "finish",
    ],
    visualizations: ["소속 확률", "군집별 주축", "나머지 분산"],
    validation: "independent-sklearn",
    limitations:
      "모든 군집이 같은 수의 주축을 씁니다. 주축 수는 특성 수보다 적어야 하며, 넘으면 하나 적게 줄입니다. 특성이 둘뿐이면 일반 가우시안 혼합과 같은 모형입니다.",
    references: [
      "https://publications.aston.ac.uk/id/eprint/38367/1/NCRG_97_010.pdf",
      "https://www.cs.columbia.edu/~blei/seminar/2020-representation/readings/TippingBishop1999.pdf",
    ],
  },
} satisfies MoreDetails<"mixture">;
