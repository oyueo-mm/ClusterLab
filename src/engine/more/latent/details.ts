import type { MoreDetails } from "../spec";

const limits =
  "층이 2~3개인 작은 완전연결 신경망과 표 자료만 다룹니다. 합성곱과 이미지 증강이 없습니다.";
const network = "O(E·n·W), W는 가중치 수";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const latentDetails = {
  DCN: {
    timeComplexity: `${network} + O(E·n·K)`,
    spaceComplexity: "O(W + nK)",
    traceKinds: ["initialize", "prototype", "assign", "move", "finish"],
    visualizations: ["잠재 공간", "중심 이동률", "복원 오차"],
    validation: "analytical-tests",
    limitations: `${limits} 층별 사전 학습 대신 한꺼번에 학습하고, SGD 대신 Adam을 씁니다.`,
    references: [
      "https://proceedings.mlr.press/v70/yang17b.html",
      "https://github.com/boyangumn/DCN",
    ],
  },
  DipEncoder: {
    timeComplexity: `${network} + O(E·K·n log n)`,
    spaceComplexity: "O(W + nK + K²m), m은 잠재 차원",
    traceKinds: ["initialize", "prototype", "assign", "move", "test", "finish"],
    visualizations: ["잠재 공간", "축 위 좌표와 경계", "축별 딥 값"],
    validation: "independent-reference-fixture",
    limitations: `${limits} 묶음 하나는 25K행이며, 묶음에 10행보다 적게 든 군집은 그 차례에 딥을 재지 않습니다.`,
    references: [
      "https://doi.org/10.1145/3534678.3539407",
      "https://github.com/collinleiber/ClustPy",
    ],
  },
  "ACe/DeC": {
    timeComplexity: `${network} + O(E·n·(m² + Km)), m은 잠재 차원`,
    spaceComplexity: "O(W + nK + m²)",
    traceKinds: ["initialize", "prototype", "dimension", "assign", "finish"],
    visualizations: ["군집 축 두 개", "축마다 군집 비율 β", "축의 역할"],
    validation: "analytical-tests",
    limitations: `${limits} 공통 축의 β는 0이 아니라 0.5 가까이에 머물 수 있습니다.`,
    references: [
      "https://www.ijcai.org/proceedings/2021/389",
      "https://github.com/collinleiber/ClustPy",
    ],
  },
  SHADE: {
    timeComplexity: `O(n²) + ${network}`,
    spaceComplexity: "O(n² + W)",
    traceKinds: ["initialize", "mst", "embedding", "condense", "finish"],
    visualizations: ["잠재 공간", "가까운 이음 나무", "다리 길이"],
    validation: "independent-reference-fixture",
    limitations: `${limits} 행이 적으면 우연한 틈에서도 군집이 갈라지고, 외딴 점이 가까운 군집에 들어갈 때가 많습니다.`,
    references: [
      "https://arxiv.org/abs/2410.06265",
      "https://github.com/pasiweber/SHADE",
    ],
  },
  DeepDPM: {
    timeComplexity: `${network} + O(T·n·(K m² + W)), m은 잠재 차원`,
    spaceComplexity: "O(W·K + nK)",
    traceKinds: [
      "initialize",
      "prototype",
      "assign",
      "maximization",
      "test",
      "split",
      "merge",
      "finish",
    ],
    visualizations: ["잠재 공간", "군집 수", "나누기·합치기 판정"],
    validation: "independent-reference-fixture",
    limitations: `${limits} 특성 학습과 군집화를 번갈아 하지 않고 사전 학습한 좌표를 고정합니다. 정규분포 모양이 아닌 군집은 여러 개로 갈라지거나 하나로 남습니다.`,
    references: [
      "https://arxiv.org/abs/2203.14309",
      "https://github.com/BGU-CS-VIL/DeepDPM",
    ],
  },
  ClusterGAN: {
    timeComplexity: "O(T·B·W), T는 갱신 횟수, B는 묶음 크기",
    spaceComplexity: "O(W + nK)",
    traceKinds: ["initialize", "assign", "prototype", "finish"],
    visualizations: ["되찾은 군집 번호와 잡음", "번호별 점의 수"],
    validation: "analytical-tests",
    limitations: `${limits} 번호를 고르게 뽑으므로 크기가 많이 다른 집단에서는 큰 집단이 갈라지기 쉽습니다. 심판은 다섯 번 대신 세 번 고칩니다.`,
    references: [
      "https://arxiv.org/abs/1809.03627",
      "https://github.com/sudiptodip15/ClusterGAN",
    ],
  },
  "Contrastive Clustering": {
    timeComplexity: `${network} + O(E·n·B·h), B는 묶음 크기, h는 특징 수`,
    spaceComplexity: "O(W + B² + nK)",
    traceKinds: ["initialize", "assign", "prototype", "finish"],
    visualizations: ["공통 신경망의 특징", "군집이 맡은 비율"],
    validation: "analytical-tests",
    limitations: `${limits} 자르기와 색 바꾸기 대신 세기 변화, 값 바꿔 넣기, 잡음을 쓰며, 어떤 변형이 군집을 바꾸지 않는지는 사용자가 알아야 합니다. 크기가 많이 다른 집단에서는 큰 집단이 갈라집니다.`,
    references: [
      "https://arxiv.org/abs/2009.09687",
      "https://github.com/Yunfan-Li/Contrastive-Clustering",
    ],
  },
} satisfies MoreDetails<"latent">;
