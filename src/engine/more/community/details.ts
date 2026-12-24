import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const communityDetails = {
  "SCAN (Structural Clustering)": {
    timeComplexity: "O(Σ d²)",
    spaceComplexity: "O(n+|E|)",
    traceKinds: [
      "graph",
      "distance",
      "core",
      "expand",
      "visit",
      "test",
      "finish",
    ],
    visualizations: ["핵심 노드", "허브 표시", "간선의 구조 유사도"],
    validation: "independent-sklearn",
    limitations:
      "간선 가중치는 쓰지 않습니다. 두 군집에 닿는 경계 노드는 먼저 찾은 쪽에 남습니다.",
    references: ["https://doi.org/10.1145/1281192.1281280"],
  },
  SLPA: {
    timeComplexity: "O(T·|E|)",
    spaceComplexity: "O(nT+|E|)",
    traceKinds: ["graph", "initialize", "messages", "visit", "prune", "finish"],
    visualizations: ["노드의 기억", "겹친 소속의 색"],
    validation: "analytical-tests",
    limitations:
      "수렴 검사가 없는 무작위 방법. 시드에 따라 이웃 모임이 한 이름으로 합쳐질 수 있습니다.",
    references: ["https://arxiv.org/abs/1109.5720"],
  },
  DEMON: {
    timeComplexity: "정해진 상한 없음",
    spaceComplexity: "O(n·모임 수+|E|)",
    traceKinds: ["graph", "neighbors", "merge", "finish"],
    visualizations: ["자기 중심망", "모임 합치기", "겹친 소속의 색"],
    validation: "analytical-tests",
    limitations:
      "노드를 보는 순서에 따라 합쳐지는 짝이 달라집니다. 계층으로 다시 합치는 후속판은 없습니다.",
    references: ["https://doi.org/10.1145/2339530.2339630"],
  },
  Spinglass: {
    timeComplexity: "한 회차 O(|E|+nq)",
    spaceComplexity: "O(n+q+|E|)",
    traceKinds: ["graph", "initialize", "distance", "move", "refine", "finish"],
    visualizations: ["식으며 굳는 상태", "모듈성", "상태별 노드 수"],
    validation: "independent-igraph",
    limitations:
      "가장 낮은 에너지를 보장하지 않습니다. 음의 가중치와 다른 영모형은 없습니다.",
    references: ["https://doi.org/10.1103/PhysRevE.74.016110"],
  },
  "Leading Eigenvector": {
    timeComplexity: "한 번 나누기 O(반복·(n+|E|))",
    spaceComplexity: "O(n+|E|), 다듬기 O(n²)",
    traceKinds: [
      "graph",
      "initialize",
      "eigen",
      "test",
      "split",
      "refine",
      "finish",
    ],
    visualizations: ["고유벡터 성분", "군집 나누기", "모듈성"],
    validation: "independent-igraph",
    limitations:
      "둘로만 나누기를 되풀이하므로 셋으로 나눠야 가장 좋은 경우를 놓칠 수 있습니다.",
    references: ["https://doi.org/10.1103/PhysRevE.74.036104"],
  },
  Paris: {
    timeComplexity: "보통 O(|E|·계층 깊이)",
    spaceComplexity: "O(n+|E|)",
    traceKinds: ["graph", "initialize", "visit", "merge", "extract"],
    visualizations: ["최근접 사슬", "덴드로그램", "병합 거리"],
    validation: "independent-scikit-network",
    limitations:
      "이어지지 않은 덩어리는 합치지 않습니다. 거리가 같은 쌍이 있으면 다른 구현과 병합이 다를 수 있습니다.",
    references: ["https://arxiv.org/abs/1806.01664"],
  },
  COPRA: {
    timeComplexity: "한 회차 O(v·|E|·log(v·|E|/n))",
    spaceComplexity: "O(nv+|E|)",
    traceKinds: ["graph", "initialize", "assign", "visit", "prune", "finish"],
    visualizations: ["소속 계수", "남은 이름 수", "겹친 소속의 색"],
    validation: "analytical-tests",
    limitations:
      "비긴 이름을 무작위로 골라 시드마다 결과가 다릅니다. v를 키우면 한 모임이 전체를 덮기 쉽습니다.",
    references: ["https://doi.org/10.1088/1367-2630/12/10/103018"],
  },
  LFM: {
    timeComplexity: "최악 O(n²·log n)",
    spaceComplexity: "O(n·모임 수+|E|)",
    traceKinds: ["graph", "initialize", "expand", "prune", "extract", "finish"],
    visualizations: ["자라는 모임", "적합도", "겹친 소속의 색"],
    validation: "independent-cdlib",
    limitations:
      "시작 노드의 순서에 따라 거의 같은 모임이 여러 번 나올 수 있습니다. 여러 α를 훑는 계층 탐색은 없습니다.",
    references: ["https://doi.org/10.1088/1367-2630/11/3/033015"],
  },
  MCODE: {
    timeComplexity: "O(n·|E|·h³), h는 평균 이웃 수",
    spaceComplexity: "O(n+|E|)",
    traceKinds: [
      "graph",
      "density",
      "core",
      "expand",
      "prune",
      "extract",
      "refine",
      "finish",
    ],
    visualizations: ["노드 점수", "복합체 순위"],
    validation: "independent-networkx",
    limitations:
      "간선 가중치는 쓰지 않습니다. 촘촘한 곳만 찾으므로 많은 노드가 미소속으로 남습니다.",
    references: ["https://doi.org/10.1186/1471-2105-4-2"],
  },
  "Link Communities": {
    timeComplexity: "O(P·log P), P는 노드를 나누는 간선 쌍",
    spaceComplexity: "O(P+|E|)",
    traceKinds: ["graph", "initialize", "merge", "extract", "finish"],
    visualizations: ["간선의 소속", "분할 밀도", "겹친 소속의 색"],
    validation: "independent-reference",
    limitations:
      "간선 가중치는 쓰지 않습니다. 성긴 그래프에서는 작은 간선 묶음이 아주 많이 나옵니다.",
    references: ["https://doi.org/10.1038/nature09182"],
  },
} satisfies MoreDetails<"community">;
