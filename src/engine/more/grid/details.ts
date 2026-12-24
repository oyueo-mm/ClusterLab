import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const gridDetails = {
  STING: {
    timeComplexity: "통계 O(n+G), 질의 O(G), G는 맨 아래층 칸 수",
    spaceComplexity: "O(G+n)",
    traceKinds: [
      "initialize",
      "aggregate",
      "grid",
      "expand",
      "connect",
      "finish",
    ],
    visualizations: ["층별 격자 칸", "칸별 통계 표", "이어지는 영역"],
    validation: "analytical-tests",
    limitations:
      "점의 좌표만 있으므로 밀도 조건만 질의합니다. 분포 유형과 속성 범위의 신뢰구간은 쓰지 않습니다.",
    references: ["https://www.vldb.org/conf/1997/P186.PDF"],
  },
  WaveCluster: {
    timeComplexity: "O(n+G), G는 격자 칸 수",
    spaceComplexity: "O(n+G)",
    traceKinds: [
      "initialize",
      "grid",
      "embedding",
      "prune",
      "connect",
      "extract",
      "finish",
    ],
    visualizations: ["격자 칸", "웨이블릿 부대역 행렬", "맞닿은 칸"],
    validation: "analytical-tests",
    limitations:
      "2차원만 다룹니다. 문턱값은 양의 평균 계수에 대한 배수이고, 여러 해상도의 결과는 단계를 바꿔 하나씩 봅니다.",
    references: ["https://www.vldb.org/conf/1998/p428.pdf"],
  },
  BANG: {
    timeComplexity: "분할 O(nL), 병합 O(B log B + 2^L), B는 블록 수, L은 깊이",
    spaceComplexity: "O(n+2^L)",
    traceKinds: [
      "initialize",
      "split",
      "rank",
      "insert",
      "merge",
      "prune",
      "finish",
    ],
    visualizations: ["중첩 블록", "밀도 지수 막대", "계통도"],
    validation: "analytical-tests",
    limitations:
      "점을 하나씩 넣는 디스크 디렉터리 대신 전체 점으로 블록을 한 번에 만듭니다. 2차원만 다룹니다.",
    references: ["https://doi.org/10.1007/BFb0052867"],
  },
  ORCLUS: {
    timeComplexity: "O(k₀³d³ + k₀nd²), k₀는 초기 씨앗 수",
    spaceComplexity: "O(k₀d² + k₀² + nd)",
    traceKinds: ["initialize", "assign", "eigen", "merge", "finish"],
    visualizations: ["군집 타원", "가장 길게 퍼진 방향", "방향별 분산"],
    validation: "analytical-tests",
    limitations:
      "선택 사항인 이상치 제거를 하지 않습니다. 씨앗에 따라 결과가 달라지며 여러 번 돌려 고르지 않습니다.",
    references: [
      "https://doi.org/10.1145/342009.335383",
      "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/correlation/ORCLUS.java",
    ],
  },
  SUBCLU: {
    timeComplexity: "최악 O(2^d n²)",
    spaceComplexity: "O(n² + 부분공간 군집의 총 크기)",
    traceKinds: ["initialize", "dimension", "prune", "finish"],
    visualizations: ["검사 중인 부분공간", "부분공간 군집 표"],
    validation: "analytical-tests",
    limitations:
      "점의 색은 하나뿐이라 가장 높은 차원의 군집만 색으로 보이고, 겹치는 군집은 표에 남습니다. 색인 없이 모든 쌍의 거리를 잽니다.",
    references: [
      "https://doi.org/10.1137/1.9781611972740.23",
      "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/subspace/SUBCLU.java",
    ],
  },
  PreDeCon: {
    timeComplexity: "O(dn²)",
    spaceComplexity: "O(n²)",
    traceKinds: [
      "initialize",
      "dimension",
      "core",
      "expand",
      "connect",
      "finish",
    ],
    visualizations: ["축별 이웃 분산", "핵심점", "군집별 모인 축"],
    validation: "independent-sklearn",
    limitations:
      "축과 나란한 방향만 구분합니다. 가중치 κ는 논문의 값 100으로 고정하고 색인 없이 모든 쌍을 비교합니다.",
    references: [
      "https://doi.org/10.1109/ICDM.2004.10087",
      "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/subspace/PreDeCon.java",
    ],
  },
  DOC: {
    timeComplexity: "O(n d^(C+1)), C는 α와 β로 정해지는 상수",
    spaceComplexity: "O(nd)",
    traceKinds: [
      "initialize",
      "dimension",
      "visit",
      "extract",
      "prune",
      "finish",
    ],
    visualizations: ["처음 두 축에 비친 상자", "군집별 묶은 축"],
    validation: "analytical-tests",
    limitations:
      "군집 하나에 표본을 최대 40만 번 뽑습니다. 이 한도에 걸리면 논문의 확률 보장은 약해집니다.",
    references: [
      "https://doi.org/10.1145/564691.564739",
      "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/subspace/DOC.java",
    ],
  },
  P3C: {
    timeComplexity: "구간 검정 O(nd), 조합 최악 O(2^p n), 다듬기 O(TKnd²)",
    spaceComplexity: "O(n·조합 수 + nK)",
    traceKinds: [
      "initialize",
      "test",
      "dimension",
      "core",
      "assign",
      "expectation",
      "prune",
      "finish",
    ],
    visualizations: ["축별 막대그래프", "겹친 구간", "군집별 축과 범위"],
    validation: "analytical-tests",
    limitations:
      "이상치는 강건 추정 없이 평균과 공분산의 마할라노비스 거리로 가립니다. 점이 수십 개면 검정력이 부족합니다.",
    references: [
      "https://doi.org/10.1109/ICDM.2006.123",
      "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/subspace/P3C.java",
    ],
  },
} satisfies MoreDetails<"grid">;
