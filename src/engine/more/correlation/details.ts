import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const correlationDetails = {
  DiSH: {
    timeComplexity: "O(n²(d + log n))",
    spaceComplexity: "O(nd)",
    traceKinds: [
      "initialize",
      "dimension",
      "neighbors",
      "visit",
      "refine",
      "prune",
      "rank",
      "connect",
      "finish",
    ],
    visualizations: ["선호하는 축", "부분공간 차원 막대", "포함 관계"],
    validation: "analytical-tests",
    limitations:
      "선호 벡터는 탐욕적 교집합으로만 구합니다(Apriori 생략). ε은 모든 축에 같은 값입니다.",
    references: ["https://doi.org/10.1007/978-3-540-71703-4_15"],
  },
  HiSC: {
    timeComplexity: "O(n²(d + log n))",
    spaceComplexity: "O(nd)",
    traceKinds: [
      "initialize",
      "dimension",
      "neighbors",
      "visit",
      "extract",
      "finish",
    ],
    visualizations: ["선호하는 축", "부분공간 차원 막대", "군집 나무"],
    validation: "analytical-tests",
    limitations:
      "논문의 결과는 방문 순서와 막대입니다. 군집과 나무는 막대의 구간에서 읽습니다. 여러 부모를 나타낼 수 없습니다.",
    references: ["https://doi.org/10.1007/11871637_42"],
  },
  "4C": {
    timeComplexity: "O(n²d² + nd³)",
    spaceComplexity: "O(n² + nd²)",
    traceKinds: [
      "initialize",
      "eigen",
      "core",
      "expand",
      "extract",
      "assign",
      "finish",
    ],
    visualizations: ["점마다 방향", "핵심점", "분산비 막대", "군집 직선"],
    validation: "analytical-tests",
    limitations:
      "공간 색인 없이 전수 비교합니다. 교점처럼 방향이 섞인 곳에서 군집이 끊깁니다.",
    references: ["https://doi.org/10.1145/1007568.1007620"],
  },
  CASH: {
    timeComplexity: "O(S·n), S = 만든 구간 수",
    spaceComplexity: "O(S·n)",
    traceKinds: ["initialize", "grid", "split", "density", "assign", "finish"],
    visualizations: ["후보 직선 띠", "곡선이 겹친 수", "찾은 직선"],
    validation: "analytical-tests",
    limitations:
      "2차원 점의 직선만 찾습니다. 고차원 초평면과 그 안의 재귀 탐색은 하지 않습니다.",
    references: [
      "https://doi.org/10.1002/sam.10012",
      "https://doi.org/10.1137/1.9781611972788.69",
    ],
  },
  LMCLUS: {
    timeComplexity: "O(K·m·n·kd)",
    spaceComplexity: "O(nd + b)",
    traceKinds: ["initialize", "test", "split", "assign", "finish"],
    visualizations: ["뽑은 직선", "거리 히스토그램", "군집 직선"],
    validation: "analytical-tests",
    limitations:
      "뚜렷이 갈라지지 않는 나머지는 군집이라도 노이즈로 남습니다. 교차가 많으면 군집을 찾지 못할 수 있습니다.",
    references: ["https://doi.org/10.1016/j.patcog.2007.01.020"],
  },
  COPAC: {
    timeComplexity: "O(n²d² + nd³)",
    spaceComplexity: "O(n² + nd²)",
    traceKinds: [
      "initialize",
      "eigen",
      "dimension",
      "core",
      "expand",
      "extract",
      "assign",
      "finish",
    ],
    visualizations: ["점마다 방향", "상관 차원 묶음", "군집 직선"],
    validation: "analytical-tests",
    limitations:
      "공간 색인 없이 전수 비교합니다. 방향은 비교하지 않아 교차하는 직선이 합쳐질 수 있습니다.",
    references: ["https://doi.org/10.1137/1.9781611972771.37"],
  },
  ERiC: {
    timeComplexity: "O(n²d² + nd³)",
    spaceComplexity: "O(n² + nd²)",
    traceKinds: [
      "initialize",
      "eigen",
      "dimension",
      "core",
      "expand",
      "extract",
      "assign",
      "rank",
      "connect",
      "finish",
    ],
    visualizations: ["점마다 방향", "선과 평면", "포함 관계"],
    validation: "analytical-tests",
    limitations:
      "공간 색인 없이 전수 비교합니다. 2차원 점에서는 선만 나와 포함 관계가 생기지 않습니다.",
    references: ["https://doi.org/10.1109/SSDBM.2007.21"],
  },
} satisfies MoreDetails<"correlation">;
