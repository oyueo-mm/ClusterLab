import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const coclusteringDetails = {
  xMOTIFs: {
    timeComplexity: "묶음마다 O(m·D·nm), 상태 찾기 O(nm³)",
    spaceComplexity: "O(nm)",
    traceKinds: [
      "initialize",
      "dimension",
      "visit",
      "test",
      "expand",
      "extract",
      "finish",
    ],
    visualizations: ["묶음의 행과 열"],
    validation: "analytical-tests",
    limitations:
      "행 수만 최대로 하므로, 우연히 맞은 행 하나를 더 얻으려고 열을 여럿 잃을 수 있습니다. 행은 한 묶음에만 듭니다.",
    references: ["https://bioinformatics.cs.vt.edu/~murali/papers/xmotif.html"],
  },
  ISA: {
    timeComplexity: "O(RT·nm)",
    spaceComplexity: "O(nm)",
    traceKinds: [
      "initialize",
      "laplacian",
      "representatives",
      "refine",
      "extract",
      "merge",
      "prune",
      "finish",
    ],
    visualizations: ["묶음의 행과 열"],
    validation: "independent-numpy",
    limitations:
      "잡음만 있는 표에서도 묶음을 내놓습니다. 우연인지 가리는 검정과 기준값을 여러 개 훑는 과정은 넣지 않았습니다.",
    references: ["https://doi.org/10.1103/PhysRevE.67.031902"],
  },
  FLOC: {
    timeComplexity: "순서마다 O(K(n+m)nm)",
    spaceComplexity: "O(nm+K(n+m))",
    traceKinds: ["initialize", "representatives", "refine", "finish"],
    visualizations: ["묶음의 행과 열", "평균 잔차"],
    validation: "analytical-tests",
    limitations:
      "무작위 시작에 따라 묶음 일부만 찾거나 두 묶음에 걸친 답에 머물 수 있습니다. 빈 칸은 다루지 않습니다.",
    references: [
      "https://research.ibm.com/publications/enhanced-biclustering-on-expression-data",
    ],
  },
  "Information-Theoretic Co-Clustering": {
    timeComplexity: "O(RT·nm(K+L))",
    spaceComplexity: "O(nm)",
    traceKinds: ["initialize", "assign", "finish"],
    visualizations: ["행 묶음 × 열 묶음", "잃은 정보"],
    validation: "analytical-tests",
    limitations:
      "0 이상의 표만 다룹니다. 묶음 수를 미리 정해야 하고, 여러 번 풀어도 가장 덜 잃는 답을 놓칠 수 있습니다.",
    references: [
      "https://www.cs.utexas.edu/~inderjit/public_papers/kdd_cocluster.pdf",
    ],
  },
} satisfies MoreDetails<"coclustering">;
