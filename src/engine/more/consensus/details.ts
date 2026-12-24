import type { MoreDetails } from "../spec";

const paper = "https://www.jmlr.org/papers/v3/strehl02a.html";
const metis = "https://doi.org/10.1137/S1064827595287997";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const consensusDetails = {
  CSPA: {
    timeComplexity: "O(n²Kr)",
    spaceComplexity: "O(n²)",
    traceKinds: [
      "assign",
      "connect",
      "aggregate",
      "expand",
      "refine",
      "finish",
    ],
    visualizations: ["모은 분할", "함께 묶인 비율", "조각을 다듬는 과정"],
    validation: "independent-numpy",
    limitations:
      "모든 쌍의 유사도를 저장하고, 군집 크기를 비슷하게 맞춥니다. 크기가 크게 다른 군집은 쪼개집니다. METIS 대신 작은 다단계 분할기를 직접 구현했습니다.",
    references: [paper, metis],
  },
  HGPA: {
    timeComplexity: "O(nKr)",
    spaceComplexity: "O(nr)",
    traceKinds: [
      "assign",
      "connect",
      "aggregate",
      "expand",
      "refine",
      "finish",
    ],
    visualizations: ["모은 분할", "끈으로 묶인 점", "잘리지 않은 끈"],
    validation: "independent-numpy",
    limitations:
      "끈이 조금 잘렸는지 절반이 잘렸는지는 구별하지 않고, 군집 크기를 비슷하게 맞춥니다. hMETIS 대신 작은 다단계 분할기를 직접 구현했고, 이득이 있는 점을 훑어서 찾으므로 표의 이론값보다 느립니다.",
    references: [paper, metis],
  },
  MCLA: {
    timeComplexity: "O(nK²r²)",
    spaceComplexity: "O(nK + K²r²)",
    traceKinds: [
      "assign",
      "prototype",
      "connect",
      "aggregate",
      "expand",
      "refine",
      "finish",
    ],
    visualizations: ["모은 분할", "군집끼리의 겹침", "점마다 소속 비율"],
    validation: "independent-numpy",
    limitations:
      "분할마다 서로 짝이 되는 군집이 있다고 봅니다. 분할의 K가 크거나 모양이 굽으면 짝이 맞지 않습니다. 점을 얻지 못한 묶음이 사라져 K개보다 적게 남을 수 있습니다. METIS 대신 작은 다단계 분할기를 직접 구현했습니다.",
    references: [paper, metis],
  },
  "NR-Kmeans": {
    timeComplexity: "O(RT(nKd² + d³))",
    spaceComplexity: "O(nd + d²)",
    traceKinds: ["initialize", "rank", "assign", "eigen", "extract", "finish"],
    visualizations: ["두 분할의 공간", "축을 나누는 값", "두 분할의 교차표"],
    validation: "independent-numpy",
    limitations:
      "분할은 둘까지, 축이 남는 공간은 하나까지 둡니다. 군집 수는 직접 정합니다. 화면의 색은 한 번에 한 분할만 보여 주고, 마지막에는 첫째 분할을 남깁니다.",
    references: [
      "https://doi.org/10.1145/3219819.3219945",
      "https://github.com/collinleiber/ClustPy",
    ],
  },
  "Co-Regularized Spectral Clustering": {
    timeComplexity: "O(n²d + Tn³)",
    spaceComplexity: "O(n²)",
    traceKinds: [
      "initialize",
      "graph",
      "eigen",
      "embedding",
      "refine",
      "test",
      "assign",
      "finish",
    ],
    visualizations: ["시점마다의 그래프", "맞추어 가는 좌표", "일치도"],
    validation: "independent-numpy",
    limitations:
      "특성을 앞뒤 절반으로 나눈 두 시점만 다룹니다. 두 시점이 같은 군집을 가리킨다고 가정하므로, 서로 무관한 시점이면 결과가 오히려 나빠질 수 있습니다.",
    references: [
      "https://papers.nips.cc/paper/4360-co-regularized-multi-view-spectral-clustering",
      "https://github.com/mvlearn/mvlearn",
    ],
  },
} satisfies MoreDetails<"consensus">;
