import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { correlationFlatLessons } from "./correlation-2";

const source =
  "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/";
/** Axis-parallel subspace hierarchies; oblique ones are in correlation-2. */
export const correlationLessons = {
  ...correlationFlatLessons,
  DiSH: {
    purpose:
      "서로 다른 축 부분공간에 놓인 군집과 그 포함 관계를 찾습니다. 한 군집이 여러 군집에 동시에 담기는 구조도 나타냅니다.",
    analogy:
      "두 도로가 만나는 광장은 가로 도로에도, 세로 도로에도 속합니다. DiSH는 광장 위에 두 도로를 모두 부모로 적습니다.",
    operations: [
      {
        title: "점마다 모이는 축 고르기",
        input: "점, 폭 ε, 최소 점 수 μ",
        calculation:
          "축마다 ±ε 안의 점을 셉니다. μ개 이상인 축을 교집합이 큰 순서로 더하되, 교집합이 μ개보다 작아지면 멈춥니다.",
        output: "선호 벡터 w(p)",
      },
      {
        title: "부분공간 거리 재기",
        input: "두 점의 선호 벡터",
        calculation:
          "둘 다 모이는 축만 남기고, 남지 않은 축의 수를 차원으로 셉니다. 나란하지만 떨어진 두 부분공간이면 1을 더합니다.",
        output: "(차원, 길이) 쌍",
      },
      {
        title: "가까운 점부터 방문하기",
        input: "부분공간 거리",
        calculation:
          "차원이 낮은 쪽을 먼저, 같으면 길이가 짧은 쪽을 먼저 방문합니다. μ번째로 가까운 거리보다 작아지지 않게 합니다.",
        output: "방문 순서와 도달 거리",
      },
      {
        title: "군집으로 묶기",
        input: "방문 순서",
        calculation:
          "공통으로 모이는 축이 같고, 그 축에서 중심과 2ε 이내이면 같은 군집에 넣습니다.",
        output: "부분공간 군집",
      },
      {
        title: "포함 관계 잇기",
        input: "차원 순으로 늘어놓은 군집",
        calculation:
          "낮은 차원 군집이 높은 차원 군집의 부분공간 안에 있으면 부모로 잇습니다. 다른 부모를 거쳐 이미 이어졌으면 생략합니다.",
        output: "군집 포함 그래프",
      },
    ],
    equations: [
      {
        title: "부분공간 차원",
        tex: "\\lambda(p,q)=\\#\\{j: w_j(p)\\,w_j(q)=0\\}+\\Delta(p,q)",
        symbols:
          "w_j(p): 점 p에서 축 j가 모이면 1, Δ: 나란히 떨어진 부분공간이면 1, 아니면 0",
        meaning: "두 점을 함께 담는 가장 작은 부분공간의 차원입니다.",
        derivation: [
          "두 점 모두에서 모이는 축은 값이 거의 고정된 축입니다.",
          "나머지 축은 자유롭게 변하므로 그 수가 부분공간의 차원입니다.",
          "한쪽 벡터가 공통 벡터와 같은데 그 축에서 2ε보다 멀면 서로 다른 평행 부분공간이므로 한 차원을 더합니다.",
        ],
      },
      {
        title: "도달 거리",
        tex: "\\mathrm{reach}(p,q)=\\max\\left(d_\\mu(p),\\,(\\lambda(p,q),\\,\\lVert p-q\\rVert_{\\bar w})\\right)",
        symbols:
          "d_μ(p): p에서 μ번째로 작은 부분공간 거리, w̄: 공통으로 모이지 않는 축",
        meaning:
          "차원을 먼저, 길이를 나중에 비교하는 사전식 최댓값으로 우연한 연결을 막습니다.",
        derivation: [
          "두 쌍은 차원이 다르면 차원으로, 같으면 길이로 크기를 정합니다.",
          "μ번째 거리보다 작은 값은 그 거리로 올려, 점 몇 개가 다리처럼 이어지는 일을 줄입니다.",
        ],
      },
    ],
    numerical: {
      title: "십자 모양 아홉 점, ε=0.1, μ=3",
      steps: [
        "가로 (1,0), (2,0), (3,0)과 세로 (0,1), (0,2), (0,3), 그리고 (0,0)에 점이 세 개 있습니다. (0,0)에서는 두 축 모두 ±0.1 안에 6개가 있고 교집합이 3개라 w=(1,1)입니다.",
        "(1,0)의 첫째 축에는 자기뿐이고 둘째 축에는 6개가 있어 w=(0,1)입니다. (0,1)은 w=(1,0)입니다.",
        "(0,0)과 (1,0)의 공통 벡터는 (0,1), 차원은 1입니다. (1,0)과 (0,1)은 공통 축이 없어 차원이 2입니다.",
        "군집은 가운데 3개, 가로 3개, 세로 3개이고, 가운데 군집의 부모는 둘입니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect:
          "넓히면 흩어진 선도 모인 축으로 보지만, 멀리 있는 평행한 군집이 합쳐집니다.",
        experiment:
          "ε을 두 배로 늘려 두 선 가까이의 잡음이 어디로 가는지 보세요.",
      },
      {
        key: "minPts",
        effect: "높이면 점이 적은 축과 작은 군집이 사라집니다.",
        experiment: "가운데 덩어리의 점 수보다 크게 올려 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²d)",
      implementation:
        "선호 벡터와 방문마다 모든 점과의 거리를 재고, 거리를 정렬해 O(n² log n)이 더해집니다.",
      space: "O(nd)",
      cost: "군집 중심을 넣을 때마다 다시 구해 큰 군집에서 느려집니다.",
    },
    implementation: [
      "선호 벡터는 논문의 두 방법 가운데 교집합을 키우는 탐욕법만 씁니다. Apriori 방법은 뺐습니다.",
      "ε은 모든 축에 같은 값을 씁니다. 축마다 단위가 다르면 미리 맞춰야 합니다.",
      "점이 μ개보다 적은 군집은 자신을 담는 군집에 합치고, 없으면 노이즈로 둡니다.",
      "군집을 연 점의 바로 앞 점은 더 좁은 부분공간의 군집으로만 옮깁니다.",
      "나무 그림은 부모를 하나만 보여 줍니다. 모든 부모는 표에 적습니다.",
    ],
    comparison: [
      {
        other: "HiSC",
        difference:
          "HiSC는 방문 순서만으로 계층을 읽어 부모가 하나인 구조로 이어지고, DiSH는 여러 부모를 허용합니다.",
      },
      {
        other: "CLIQUE",
        difference:
          "CLIQUE는 고정된 격자의 조밀한 칸을 잇고, DiSH는 점마다 고른 축으로 거리를 정합니다.",
      },
    ],
    references: [
      {
        title:
          "Achtert et al. (2007), Detection and Visualization of Subspace Cluster Hierarchies",
        url: "https://doi.org/10.1007/978-3-540-71703-4_15",
        note: "부분공간 거리, 군집 추출, 여러 부모를 가진 계층",
      },
      {
        title: "ELKI · DiSH",
        url: "https://elki-project.github.io/releases/current/doc/elki/clustering/subspace/DiSH.html",
        note: "원저자 그룹의 구현 문서",
      },
    ],
    preset: "cross",
    events: [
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
    advanced: [
      "축에 평행한 부분공간만 다룹니다. 기울어진 선은 ERiC나 COPAC으로 찾습니다.",
      "선호 벡터는 한 축에 투영한 이웃으로 정하므로, 서로 다른 군집이 같은 좌표에 겹쳐 보이면 그 축을 잘못 고를 수 있습니다.",
    ],
    experimentParams: { epsilon: 0.05, minPts: 3 },
  },
  HiSC: {
    purpose:
      "축 부분공간 군집의 상하 관계를 방문 순서로 드러냅니다. 점마다 값이 모이는 축을 고르고, 같은 부분공간에 있는 점부터 차례로 찾아갑니다.",
    analogy:
      "층, 복도, 방 순서로 주소를 읽는 일과 같습니다. 같은 방 사람을 먼저 만나고, 다음에 같은 복도, 마지막에 같은 층으로 넓힙니다.",
    operations: [
      {
        title: "가까운 이웃 모으기",
        input: "점, 이웃 수 k",
        calculation: "전체 공간에서 가장 가까운 k개를 고릅니다.",
        output: "점마다 이웃 k개",
      },
      {
        title: "모이는 축 고르기",
        input: "이웃 k개, 분산 한도 α",
        calculation:
          "축마다 점을 기준으로 이웃의 평균 제곱 차이를 구하고 α 이하인 축을 고릅니다.",
        output: "선호 벡터 w(p)",
      },
      {
        title: "부분공간 순서로 방문하기",
        input: "두 점의 공통 축",
        calculation:
          "공통으로 모이지 않는 축의 수가 작은 점부터 방문하고, 같으면 공통 축에서 가까운 점을 먼저 방문합니다.",
        output: "방문 순서와 차원 막대",
      },
      {
        title: "차원 막대에서 계층 읽기",
        input: "차원 막대",
        calculation:
          "차원이 기준 이하로 이어지는 구간을 군집으로 봅니다. 기준을 한 차원씩 낮추면 안쪽 군집이 나옵니다.",
        output: "군집 나무",
      },
    ],
    equations: [
      {
        title: "축 하나의 이웃 분산",
        tex: "v_j(p)=\\frac{1}{k}\\sum_{q\\in N_k(p)}(q_j-p_j)^2,\\qquad w_j(p)=[\\,v_j(p)\\le\\alpha\\,]",
        symbols: "N_k(p): p와 가까운 k개 점(자기 포함), α: 분산 한도",
        meaning: "이웃이 p의 좌표에 바짝 모인 축만 1이 됩니다.",
        derivation: [
          "평균이 아니라 점 p 자신을 기준으로 차이를 잽니다.",
          "가로선 위의 점은 세로 좌표가 거의 같아 세로 축만 α 아래로 내려갑니다.",
        ],
      },
      {
        title: "부분공간 차원",
        tex: "\\lambda(p,q)=\\#\\{j:w_j(p)w_j(q)=0\\}+[\\max(d_{w(p)},d_{w(q)})>\\varepsilon]",
        symbols:
          "d_{w(p)}: p가 고른 축에서만 잰 두 점의 거리, ε: 나란한 부분공간을 나누는 거리",
        meaning: "작을수록 두 점이 더 좁은 부분공간을 함께 씁니다.",
        derivation: [
          "공통으로 모인 축을 뺀 나머지 축의 수를 셉니다.",
          "각자 고른 축에서 ε보다 멀면 평행한 다른 부분공간이므로 1을 더합니다.",
        ],
      },
    ],
    numerical: {
      title: "여섯 점의 차원 막대 읽기",
      steps: [
        "방문 순서대로 도달 차원이 ∞, 1, 0, 0, 1, 2라고 합니다.",
        "1차원 이하로 끊기지 않는 구간은 앞의 다섯 점과 마지막 한 점입니다.",
        "0차원으로 이어지는 구간은 둘째부터 넷째까지 세 점입니다. 둘째 점의 막대는 1이지만 뒤의 0이 이 점에서 출발합니다.",
        "세 점짜리 군집이 다섯 점짜리 군집 안에 들어갑니다.",
      ],
    },
    parameters: [
      {
        key: "alpha",
        effect:
          "높이면 느슨한 축까지 모인 축이 되어 낮은 차원 군집이 늘어납니다.",
        experiment:
          "α를 열 배로 키우면 선 위의 점도 덩어리로 보이는지 확인하세요.",
      },
      {
        key: "neighbors",
        effect: "늘리면 방향이 안정되지만 작은 덩어리가 주변에 묻힙니다.",
        experiment: "이웃 수를 덩어리의 점 수보다 크게 해 보세요.",
      },
      {
        key: "epsilon",
        effect:
          "줄이면 나란한 군집을 잘 나누지만 이어진 선이 끊어질 수 있습니다.",
        experiment: "ε을 절반으로 줄이고 새 구간의 수를 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(n²d)",
      implementation:
        "이웃을 찾는 데 O(n²d + n² log n), 방문에 O(n²d)가 듭니다.",
      space: "O(nd)",
      cost: "거리 행렬을 저장하지 않고 방문할 때마다 다시 잽니다.",
    },
    implementation: [
      "ELKI는 평행 부분공간을 나누는 거리로 α를 함께 씁니다. 여기서는 단위가 다른 두 값을 ε과 α로 나눴습니다.",
      "차원이 같을 때의 길이는 ELKI 0.8처럼 공통으로 모인 축에서 잽니다.",
      "논문의 결과는 순서와 막대 그림입니다. 군집 색과 나무는 막대의 구간을 읽어 덧붙인 것입니다.",
      "점마다 가장 안쪽 군집의 색을 칠합니다. 최소 크기보다 짧은 구간은 군집으로 세지 않습니다.",
    ],
    comparison: [
      {
        other: "OPTICS",
        difference:
          "OPTICS는 거리 하나로 순서를 정하고, HiSC는 부분공간의 차원을 먼저 비교합니다.",
      },
      {
        other: "DiSH",
        difference:
          "두 선이 만나는 덩어리에서 HiSC는 두 선을 한 군집으로 잇고, DiSH는 두 군집으로 나눕니다.",
      },
    ],
    references: [
      {
        title:
          "Achtert et al. (2006), Finding Hierarchies of Subspace Clusters",
        url: "https://doi.org/10.1007/11871637_42",
        note: "선호 벡터와 부분공간 거리의 정의",
      },
      {
        title: "ELKI · HiSC",
        url: source + "subspace/HiSC.java",
        note: "공통 축 거리와 방문 순서의 비교 기준",
      },
    ],
    preset: "cross",
    events: [
      "initialize",
      "dimension",
      "neighbors",
      "visit",
      "extract",
      "finish",
    ],
    advanced: [
      "차원이 L 이하인 구간은 λ≤L인 점쌍을 이은 그래프의 연결 요소와 같습니다. 그래서 단일 연결처럼 사슬로 이어지는 약점도 있습니다.",
      "방문 순서는 부모가 하나인 계층만 나타냅니다. 이 한계를 풀려고 나온 방법이 DiSH입니다.",
    ],
    experimentParams: { alpha: 0.001, minSize: 3, neighbors: 3 },
  },
} satisfies Record<MoreId<"correlation">, Lesson>;
