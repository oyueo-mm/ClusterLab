import type { MoreDetails } from "../spec";

const limits =
  "층이 2~3개인 작은 완전연결 신경망과 표 자료만 다룹니다. 합성곱과 이미지 증강이 없습니다.";
const quadratic = "O(E·n·W), W는 가중치 수";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const deepDetails = {
  DEC: {
    timeComplexity: `${quadratic} + O(E·n·K)`,
    spaceComplexity: "O(W + nK)",
    traceKinds: [
      "initialize",
      "prototype",
      "assign",
      "move",
      "extract",
      "finish",
    ],
    visualizations: ["잠재 공간", "소속 확신", "KL 차이"],
    validation: "analytical-tests",
    limitations: `${limits} 층별 사전 학습 대신 한꺼번에 학습하고, SGD 대신 Adam을 씁니다.`,
    references: [
      "https://proceedings.mlr.press/v48/xieb16.html",
      "https://arxiv.org/abs/1511.06335",
    ],
  },
  IDEC: {
    timeComplexity: `${quadratic} + O(E·n·K)`,
    spaceComplexity: "O(W + nK)",
    traceKinds: [
      "initialize",
      "prototype",
      "assign",
      "move",
      "refine",
      "finish",
    ],
    visualizations: ["잠재 공간", "소속 확신", "복원 오차"],
    validation: "analytical-tests",
    limitations: `${limits} 목표 분포를 자료 전체를 훑을 때마다 새로 만듭니다.`,
    references: [
      "https://www.ijcai.org/proceedings/2017/243",
      "https://github.com/XifengGuo/IDEC",
    ],
  },
  VaDE: {
    timeComplexity: `${quadratic} + O(E·n·K)`,
    spaceComplexity: "O(W + nK)",
    traceKinds: [
      "initialize",
      "prototype",
      "assign",
      "expectation",
      "maximization",
      "finish",
    ],
    visualizations: ["잠재 공간", "정규분포 비중", "음의 하한"],
    validation: "analytical-tests",
    limitations: `${limits} 복원 분산을 0.1로 고정하고 학습률을 줄이지 않습니다.`,
    references: [
      "https://www.ijcai.org/proceedings/2017/273",
      "https://github.com/slim1017/VaDE",
    ],
  },
  DeepCluster: {
    timeComplexity: `${quadratic} + O(R·n·K·m)`,
    spaceComplexity: "O(W + nm)",
    traceKinds: ["initialize", "assign", "prototype", "finish"],
    visualizations: ["신경망 특징", "직전 군집과 일치"],
    validation: "analytical-tests",
    limitations: `${limits} 자르기와 뒤집기 대신 작은 잡음을 더합니다. 시드에 따라 결과가 크게 달라집니다.`,
    references: [
      "https://arxiv.org/abs/1807.05520",
      "https://github.com/facebookresearch/deepcluster",
    ],
  },
  "Deep K-Means (DKM)": {
    timeComplexity: `${quadratic} + O(E·n·K)`,
    spaceComplexity: "O(W + nK)",
    traceKinds: ["initialize", "representatives", "assign", "finish"],
    visualizations: ["잠재 공간", "소속 비율", "대표점"],
    validation: "analytical-tests",
    limitations: `${limits} 학습이 짧으면 무작위 시작에서 대표점 하나가 거의 비기 쉽습니다.`,
    references: [
      "https://arxiv.org/abs/1806.10069",
      "https://github.com/MaziarMF/deep-k-means",
    ],
  },
  N2D: {
    timeComplexity: "O(E·n·W + n²log n + T·n²)",
    spaceComplexity: "O(W + n²)",
    traceKinds: [
      "initialize",
      "prototype",
      "neighbors",
      "embedding",
      "expectation",
      "maximization",
      "finish",
    ],
    visualizations: ["잠재 공간", "이웃 평면", "정규분포 중심"],
    validation: "analytical-tests",
    limitations: `${limits} UMAP 대신 같은 이웃 그래프와 거리 곡선을 쓰는 작은 평면 배치를 직접 계산합니다.`,
    references: [
      "https://arxiv.org/abs/1908.05968",
      "https://github.com/rymc/n2d",
    ],
  },
  DipDECK: {
    timeComplexity: `${quadratic} + O(E·K²·n log n)`,
    spaceComplexity: "O(W + K² + n)",
    traceKinds: [
      "initialize",
      "prototype",
      "assign",
      "move",
      "representatives",
      "test",
      "merge",
      "finish",
    ],
    visualizations: ["잠재 공간", "p값 표", "남은 군집 수"],
    validation: "analytical-tests",
    limitations: `${limits} 표본이 적어 합치는 기준을 논문의 0.9보다 낮은 0.7로 둡니다. 휘어진 군집은 여러 조각으로 남습니다.`,
    references: [
      "https://doi.org/10.1145/3447548.3467316",
      "https://github.com/collinleiber/ClustPy",
    ],
  },
  DeepECT: {
    timeComplexity: `${quadratic} + O(E·n·L²)`,
    spaceComplexity: "O(W + n + L)",
    traceKinds: [
      "initialize",
      "prototype",
      "split",
      "assign",
      "extract",
      "finish",
    ],
    visualizations: ["잠재 공간", "군집 나무", "학습 손실"],
    validation: "analytical-tests",
    limitations: `${limits} 논문의 증강 확장을 빼고, 학습 앞 절반에 고르게 나누어 나무를 키웁니다.`,
    references: [
      "https://doi.org/10.1007/s41019-020-00134-0",
      "https://github.com/collinleiber/ClustPy",
    ],
  },
} satisfies MoreDetails<"deep">;
