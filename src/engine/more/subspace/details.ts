import type { MoreDetails } from "../spec";

const evaluation = "https://www.doi.org/10.14778/1687627.1687770";
const oneColour =
  "점의 색은 하나뿐이라, 겹치는 군집은 차원이 높고 큰 것부터 칠하고 나머지는 표에만 남습니다.";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const subspaceDetails = {
  "K-Subspaces": {
    timeComplexity: "O(RT(nKqd + nd² + Kd³))",
    spaceComplexity: "O(nd + Kqd)",
    traceKinds: ["initialize", "assign", "eigen", "move", "finish"],
    visualizations: ["맞춘 직선", "거리 제곱합", "시작마다의 결과"],
    validation: "analytical-tests",
    limitations:
      "직선을 끝없이 긴 것으로 보아, 같은 직선 위에 멀리 떨어진 두 무리를 나누지 못합니다. 모든 군집의 차원이 같다고 가정합니다. 시작에 따라 국소 최적에 머뭅니다.",
    references: [
      "https://www.doi.org/10.1023/A:1004678431677",
      "https://minds.wisc.edu/items/fd73e46e-d03b-4c6b-8ec0-f010a8234764",
    ],
  },
  "Sparse Subspace Clustering": {
    timeComplexity: "O(sn²d + n³)",
    spaceComplexity: "O(n²)",
    traceKinds: ["initialize", "connect", "eigen", "assign", "finish"],
    visualizations: ["서로를 만드는 관계", "고유벡터 좌표", "작은 고유값"],
    validation: "independent-sklearn",
    limitations:
      "부분공간이 원점을 지난다고 가정합니다. 원점을 지나지 않는 직선은 나누지 못합니다. 크게 벗어난 점을 따로 떼는 항은 넣지 않아 이상치도 어느 군집에 들어갑니다.",
    references: ["https://arxiv.org/abs/1203.1005"],
  },
  "Low-Rank Representation": {
    timeComplexity: "O(T(ndr + nr² + r³) + n³)",
    spaceComplexity: "O(n²)",
    traceKinds: ["initialize", "refine", "graph", "eigen", "assign", "finish"],
    visualizations: ["갈라 낸 오차", "표의 특잇값", "고유벡터 좌표"],
    validation: "independent-numpy",
    limitations:
      "부분공간이 원점을 지나고 서로 독립이어야 합니다. 3차원에서 평면 하나와 직선 둘처럼 차원의 합이 전체보다 크면 틀립니다. 이상치도 어느 군집에 들어갑니다.",
    references: [
      "https://icml.cc/imls/conferences/2010/papers/521.pdf",
      "https://arxiv.org/abs/1010.2955",
    ],
  },
  MAFIA: {
    timeComplexity: "O(c^q + nqc)",
    spaceComplexity: "O(nd + 촘촘한 칸의 총 크기)",
    traceKinds: [
      "initialize",
      "grid",
      "density",
      "connect",
      "dimension",
      "finish",
    ],
    visualizations: ["폭이 다른 칸", "창 높이", "군집 표"],
    validation: "analytical-tests",
    limitations: `${oneColour} 창의 수는 점이 수백 개인 데이터에 맞춰 줄였습니다. 병렬 처리는 넣지 않았습니다. 축에 비친 그림자가 겹치는 군집은 칸이 갈라지지 않아 합쳐집니다.`,
    references: [
      "https://users.ece.northwestern.edu/~sgoil/mafia.html",
      "https://www.math.unipd.it/~dulli/corso04/sdm01_07.pdf",
    ],
  },
  SCHISM: {
    timeComplexity: "최악 O(n(1+ξ)^d)",
    spaceComplexity: "O(nd + 영역의 총 크기)",
    traceKinds: ["initialize", "visit", "extract", "merge", "finish"],
    visualizations: ["살펴보는 칸", "차원별 기준", "영역 표"],
    validation: "analytical-tests",
    limitations: `${oneColour} 구간의 경계가 군집을 가르면 군집이 기준에 못 미칠 수 있습니다. 영역을 되풀이해 다듬는 저자 프로그램의 단계는 넣지 않았습니다.`,
    references: [
      "https://www.inderscience.com/offers.php?id=8360",
      "https://github.com/zakimjz/SCHISM",
      evaluation,
    ],
  },
  FIRES: {
    timeComplexity: "O(dn² + b²n)",
    spaceComplexity: "O(nd + b²)",
    traceKinds: [
      "initialize",
      "density",
      "prune",
      "neighbors",
      "merge",
      "refine",
      "finish",
    ],
    visualizations: ["축별 군집", "나눠 가진 점의 수", "군집 표"],
    validation: "analytical-tests",
    limitations: `${oneColour} 축 하나만 보아 몰린 곳이 없으면 찾지 못합니다. 밑그림 하나에서 가장 큰 군집 하나만 남깁니다. 핵심 군집이 되는 데 필요한 상대 수(minClu)는 1로 고정했습니다.`,
    references: [
      "https://www.dbs.ifi.lmu.de/Publikationen/Papers/kriegel-subspace.pdf",
      "https://search.r-project.org/CRAN/refmans/subspace/html/FIRES.html",
      evaluation,
    ],
  },
  INSCY: {
    timeComplexity: "최악 O(2^d n²)",
    spaceComplexity: "O(n² + dn)",
    traceKinds: [
      "initialize",
      "dimension",
      "prune",
      "density",
      "expand",
      "finish",
    ],
    visualizations: ["들어간 구역", "겹쳐서 건너뛴 구역", "군집 표"],
    validation: "analytical-tests",
    limitations: `${oneColour} SCY-트리 대신 구역마다 점 목록을 두어 결과는 같지만 원래의 속도 이점은 없습니다.`,
    references: [
      "https://dbis.ipd.kit.edu/mitarbeiter/muellere/publications/ICDM2008.pdf",
      "https://edbt2021proceedings.github.io/docs/p31.pdf",
      evaluation,
    ],
  },
} satisfies MoreDetails<"subspace">;
