import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const graphDetails = {
  "Chinese Whispers": {
    timeComplexity: "O(T·|E|)",
    spaceComplexity: "O(n+|E|)",
    traceKinds: ["graph", "initialize", "assign", "visit", "finish"],
    visualizations: ["이름이 퍼지는 과정", "회차별 바뀐 노드"],
    validation: "analytical-tests",
    limitations:
      "수렴 보장이 없는 무작위 방법. 비긴 이름이 계속 바뀌면 최대 회차에서 멈춥니다.",
    references: ["https://aclanthology.org/W06-3812/"],
  },
  Infomap: {
    timeComplexity: "한 회차 O(|E|)",
    spaceComplexity: "O(n+|E|)",
    traceKinds: [
      "graph",
      "walk",
      "test",
      "move",
      "aggregate",
      "refine",
      "finish",
    ],
    visualizations: ["부호 길이", "모임별 흐름"],
    validation: "independent-infomap",
    limitations:
      "방향이 없는 그래프의 두 단계 지도만 찾습니다. 다단계 계층과 순간이동은 없습니다.",
    references: ["https://doi.org/10.1073/pnas.0706851105"],
  },
  BigCLAM: {
    timeComplexity: "한 회차 O(K·|E|)",
    spaceComplexity: "O(nK+|E|)",
    traceKinds: [
      "graph",
      "initialize",
      "distance",
      "move",
      "maximization",
      "finish",
    ],
    visualizations: ["소속 세기 F", "겹친 소속의 색", "로그우도"],
    validation: "analytical-tests",
    limitations:
      "모임 수를 직접 정하고 간선 가중치는 쓰지 않습니다. 병렬 갱신도 없습니다.",
    references: ["https://doi.org/10.1145/2433396.2433471"],
  },
  "Stochastic Block Model": {
    timeComplexity: "한 회차 O(n²K²)",
    spaceComplexity: "O(nK+K²+|E|)",
    traceKinds: ["graph", "test", "initialize", "move", "extract", "finish"],
    visualizations: ["블록 사이 연결 수", "로그우도"],
    validation: "analytical-tests",
    limitations:
      "블록 수를 직접 정합니다. 국소 탐색이라 가장 높은 우도를 보장하지 않습니다.",
    references: ["https://doi.org/10.1103/PhysRevE.83.016107"],
  },
  OSLOM: {
    timeComplexity: "정해진 상한 없음",
    spaceComplexity: "O(n+|E|)",
    traceKinds: [
      "graph",
      "initialize",
      "expand",
      "prune",
      "test",
      "split",
      "extract",
      "finish",
    ],
    visualizations: ["묶음 다듬기", "바깥 노드의 우연 확률"],
    validation: "analytical-tests",
    limitations:
      "한 단계만 찾는 축소판입니다. 방향, 가중치, 계층과 원 논문의 합집합 검사는 없습니다.",
    references: ["https://doi.org/10.1371/journal.pone.0018961"],
  },
  "Spectral Co-Clustering": {
    timeComplexity: "O(nm·min(n,m)+min(n,m)³)",
    spaceComplexity: "O(nm)",
    traceKinds: [
      "initialize",
      "laplacian",
      "eigen",
      "embedding",
      "assign",
      "move",
      "finish",
    ],
    visualizations: ["행·열 묶음", "특이벡터의 부호"],
    validation: "independent-sklearn",
    limitations: "0 이상의 표만 다룹니다. 행과 열은 각각 한 묶음에만 속합니다.",
    references: ["https://doi.org/10.1145/502512.502550"],
  },
  "Spectral Biclustering": {
    timeComplexity: "O(nm·min(n,m)+min(n,m)³)",
    spaceComplexity: "O(nm)",
    traceKinds: [
      "initialize",
      "laplacian",
      "eigen",
      "embedding",
      "assign",
      "move",
      "finish",
    ],
    visualizations: ["체커보드 칸", "특이벡터의 부호"],
    validation: "independent-sklearn",
    limitations:
      "모든 행과 열이 바둑판 칸에 들어갑니다. 겹치거나 비는 칸은 표현하지 못합니다.",
    references: ["https://doi.org/10.1101/gr.648603"],
  },
  "Plaid Model": {
    timeComplexity: "층마다 O(P·S·nm)",
    spaceComplexity: "O(nm)",
    traceKinds: [
      "initialize",
      "representatives",
      "refine",
      "prune",
      "test",
      "extract",
      "maximization",
      "finish",
    ],
    visualizations: ["층의 행과 열", "남은 제곱합"],
    validation: "analytical-tests",
    limitations:
      "바탕은 상수 하나입니다. 층을 하나씩 더하는 탐욕법이라 전체 최적을 보장하지 않습니다.",
    references: [
      "https://www3.stat.sinica.edu.tw/statistica/J12N1/j12n14/j12n14.htm",
    ],
  },
} satisfies MoreDetails<"graph">;
