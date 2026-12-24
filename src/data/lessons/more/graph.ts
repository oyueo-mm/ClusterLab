import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { matrixLessons } from "./graph-2";

const neighbors = {
  key: "neighbors" as const,
  effect:
    "점 데이터를 그래프로 바꿀 때 각 점에서 이을 이웃 수입니다. 많이 이으면 모임이 커집니다.",
  experiment: "이웃 수를 4와 15로 두고 군집 수를 비교해 보세요.",
};
const input =
  "점 데이터는 한쪽이라도 가까운 이웃이면 잇는 kNN 그래프로 바꾸고, 간선 무게는 모두 1로 둡니다.";

export const graphLessons: Record<MoreId<"graph">, Lesson> = {
  ...matrixLessons,
  "Chinese Whispers": {
    purpose:
      "이웃이 가장 많이 쓰는 이름을 따라 하며 모임을 찾습니다. 군집 수를 정하지 않으며, 한 회차에 간선을 한 번씩만 보므로 아주 큰 그래프에도 쓸 수 있습니다.",
    analogy:
      "처음에는 모두 자기 이름을 외칩니다. 차례가 온 사람은 주변에서 가장 크게 들리는 이름으로 바꿔 외칩니다. 몇 바퀴 돌면 자주 어울리는 사람끼리 같은 이름을 외칩니다.",
    operations: [
      {
        title: "각자 다른 이름",
        input: "그래프",
        calculation: "노드마다 서로 다른 이름을 붙입니다.",
        output: "노드 수만큼의 이름",
      },
      {
        title: "차례 섞기",
        input: "노드 전체, 시드",
        calculation: "이번 회차에 노드를 볼 순서를 무작위로 정합니다.",
        output: "노드 순서",
      },
      {
        title: "가장 무거운 이름 따르기",
        input: "이웃의 이름과 간선 무게",
        calculation:
          "이름마다 간선 무게를 더해 가장 큰 이름을 고릅니다. 비기면 무작위로 뽑고, 바꾼 이름은 곧바로 다음 노드에 쓰입니다.",
        output: "노드의 새 이름",
      },
      {
        title: "회차 반복",
        input: "바뀐 노드 수",
        calculation:
          "한 회차 동안 아무도 바뀌지 않거나 정한 회차가 되면 멈춥니다.",
        output: "이름이 같은 노드 묶음",
      },
    ],
    equations: [
      {
        title: "이름 고르기",
        tex: "c_i\\leftarrow\\arg\\max_{c}\\sum_{j\\in N(i),\\,c_j=c} w_{ij}\\,v_j",
        symbols:
          "cᵢ: 노드 i의 이름, N(i): i의 이웃, wᵢⱼ: 간선 무게, vⱼ: 이웃 표의 무게",
        meaning: "이웃 가운데 가장 무거운 이름을 가져옵니다.",
        derivation: [
          "이웃을 이름별로 모읍니다.",
          "모은 간선 무게를 이름마다 더합니다.",
          "합이 가장 큰 이름을 고릅니다.",
        ],
      },
      {
        title: "허브의 표 줄이기",
        tex: "v_j\\in\\Bigl\\{1,\\ \\tfrac{1}{d_j},\\ \\tfrac{1}{\\log(2+d_j)}\\Bigr\\}",
        symbols: "dⱼ: 이웃 j에 달린 간선 무게의 합",
        meaning: "연결이 많은 노드가 모든 이웃을 끌고 가는 것을 막습니다.",
        derivation: [
          "허브의 이름은 많은 노드가 동시에 듣습니다.",
          "표를 연결 수로 나누면 허브 하나가 퍼뜨리는 영향의 합이 일정해집니다.",
        ],
      },
    ],
    numerical: {
      title: "한 줄로 이은 네 노드",
      steps: [
        "A–B의 무게는 3, B–C는 1, C–D는 3입니다.",
        "B는 A의 이름에서 3을, C의 이름에서 1을 듣습니다. 3이 커서 A의 이름을 따릅니다.",
        "C도 같은 이유로 D의 이름을 따릅니다. A와 D는 이웃이 하나뿐이라 그 이름을 씁니다.",
        "순서와 상관없이 {A, B}와 {C, D}로 끝납니다.",
      ],
    },
    parameters: [
      {
        key: "affinity",
        effect: "이웃의 표를 연결 수로 나눌지 정합니다.",
        experiment:
          "허브가 있는 그래프에서 세 방식을 바꿔 가며 군집 수를 보세요.",
      },
      {
        key: "iterations",
        effect: "회차가 적으면 이름이 다 퍼지기 전에 멈춥니다.",
        experiment: "회차를 1로 두고 남은 이름의 수를 세어 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory: "O(T·|E|)",
      implementation: "회차마다 노드의 이웃을 한 번씩 훑습니다.",
      space: "O(n+|E|)",
      cost: "보통 몇 회차 만에 대부분의 이름이 정해집니다.",
    },
    implementation: [
      "논문은 회차 수를 정해 두지만, 여기서는 바뀐 노드가 없으면 먼저 멈춥니다.",
      "연결 수의 로그로 나눌 때는 log(2+d)를 써서 0으로 나누는 일을 피합니다.",
      "이웃이 없는 노드는 자기 이름을 그대로 둡니다.",
      input,
    ],
    comparison: [
      {
        other: "Label Propagation",
        difference:
          "규칙은 거의 같습니다. 차이니즈 위스퍼스는 간선 무게와 허브 보정을 쓰고 완전한 수렴을 기다리지 않습니다.",
      },
      {
        other: "Louvain",
        difference:
          "루뱅은 모듈성을 높이는 이동만 합니다. 차이니즈 위스퍼스에는 높일 목적함수가 없습니다.",
      },
    ],
    references: [
      {
        title:
          "Biemann (2006), Chinese Whispers – an Efficient Graph Clustering Algorithm",
        url: "https://aclanthology.org/W06-3812/",
        note: "알고리즘과 표의 무게",
      },
      {
        title: "Biemann (2006), 저자 기관의 PDF",
        url: "https://www.inf.uni-hamburg.de/en/inst/ab/lt/publications/2006-biemann-cw-textgraph.pdf",
        note: "수렴하지 않는 예와 실험",
      },
    ],
    preset: "blobs",
    events: ["graph", "initialize", "assign", "visit", "finish"],
    advanced: [
      "비긴 이름 사이에서 뽑기가 계속되면 끝없이 바뀔 수 있습니다. 그래서 회차 한도가 필요합니다.",
      "모임이 없는 무작위 그래프에서도 이름이 퍼져 군집이 나옵니다. 결과가 우연보다 나은지는 따로 살펴야 합니다.",
    ],
  },
  Infomap: {
    purpose:
      "무작위로 걷는 사람의 길을 가장 짧게 적는 모임을 찾습니다. 한번 들어가면 오래 머무는 곳을 모임으로 보며, 군집 수는 정하지 않습니다.",
    analogy:
      "도시마다 거리 이름을 따로 붙이면 같은 이름을 다시 쓸 수 있어 주소가 짧아집니다. 대신 도시를 옮길 때마다 도시 이름을 적어야 합니다. 둘을 합친 길이가 가장 짧은 경계가 답입니다.",
    operations: [
      {
        title: "머무는 비율 구하기",
        input: "그래프",
        calculation:
          "방향이 없는 그래프에서 걷는 사람이 노드에 있을 확률은 간선 무게의 합에 비례합니다.",
        output: "노드별 방문 확률",
      },
      {
        title: "노드 옮기기",
        input: "모임별 방문 확률과 나가는 확률",
        calculation:
          "노드를 이웃 모임으로 옮겨 부호가 가장 많이 줄면 옮깁니다.",
        output: "더 짧은 부호",
      },
      {
        title: "모임을 접기",
        input: "지금 모임",
        calculation:
          "모임 하나를 노드 하나로 접은 그래프에서 같은 이동을 합니다.",
        output: "더 큰 모임",
      },
      {
        title: "다시 다듬기",
        input: "접기를 마친 모임",
        calculation:
          "노드를 하나씩, 그다음에는 모임 안의 작은 조각을 통째로 옮겨 봅니다. 둘 다 부호를 줄이지 못하면 멈춥니다.",
        output: "마지막 모임",
      },
    ],
    equations: [
      {
        title: "지도 방정식",
        tex: "L(M)=q\\,H(\\mathcal Q)+\\sum_{m}p_{m}^{\\circlearrowright}H(\\mathcal P_m)",
        symbols:
          "q: 모임을 옮길 확률, H(𝒬): 모임 이름의 엔트로피, pₘ↻: 모임 m의 부호를 쓰는 비율, H(𝒫ₘ): 모임 m 안의 엔트로피",
        meaning: "한 걸음을 적는 데 드는 평균 비트 수입니다.",
        derivation: [
          "모임을 옮길 때는 모임 이름을 적습니다. 그 비율이 q입니다.",
          "모임 안에서는 노드 이름과 '나감' 표시를 적습니다. 그 비율이 pₘ↻입니다.",
          "각 이름표의 가장 짧은 평균 길이는 섀넌 엔트로피입니다.",
        ],
      },
      {
        title: "계산에 쓰는 모양",
        tex: "L=f(q)-2\\sum_m f(q_m)-\\sum_\\alpha f(p_\\alpha)+\\sum_m f\\bigl(q_m+\\textstyle\\sum_{\\alpha\\in m}p_\\alpha\\bigr)",
        symbols:
          "f(x)=x·log₂x, qₘ: 모임 m에서 나갈 확률, pα: 노드 α의 방문 확률",
        meaning:
          "노드를 옮길 때 두 모임의 qₘ과 pₘ만 바뀌므로 차이를 빠르게 구합니다.",
        derivation: [
          "엔트로피를 풀어 쓰고 비율의 합으로 묶습니다.",
          "노드 항은 모임과 상관없어 이동할 때 변하지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "간선 하나로 이은 삼각형 두 개",
      steps: [
        "간선은 7개이고 노드의 연결 수는 2, 2, 3, 3, 2, 2입니다. 방문 확률은 연결 수를 14로 나눈 값입니다.",
        "모두 한 모임이면 방문 확률의 엔트로피인 2.557비트가 듭니다.",
        "삼각형마다 모임으로 두면 각각 1/14의 확률로 나갑니다. 모임 이름에 0.143비트, 모임 안에 2.178비트가 듭니다.",
        "합은 2.321비트로 더 짧으므로 둘로 나눕니다.",
      ],
    },
    parameters: [
      {
        key: "runs",
        effect: "많이 시도할수록 더 짧은 부호를 찾기 쉽습니다.",
        experiment:
          "무작위 그래프에서 시도마다 부호 길이가 얼마나 다른지 표를 보세요.",
      },
      {
        key: "iterations",
        effect: "한도가 작으면 옮길 노드가 남아도 다음 단계로 넘어갑니다.",
        experiment: "1과 20에서 부호 길이를 비교해 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory: "한 회차 O(|E|)",
      implementation:
        "이동 하나는 그 노드의 이웃 수만큼 걸립니다. 시도 횟수만큼 되풀이합니다.",
      space: "O(n+|E|)",
      cost: "접은 그래프는 빠르게 작아져 첫 단계가 시간 대부분을 씁니다.",
    },
    implementation: [
      "방향이 없는 두 단계 지도 방정식을 씁니다. 여러 단계 지도와 방향 그래프의 순간이동은 없습니다.",
      "여러 번 찾은 뒤 가장 짧은 부호를 낸 과정을 같은 시드로 다시 돌려 보여 줍니다.",
      "공식 프로그램과 이동 순서가 달라, 모임이 뚜렷하지 않은 그래프에서는 부호가 조금 더 길 수 있습니다.",
      input,
    ],
    comparison: [
      {
        other: "Louvain",
        difference:
          "루뱅은 간선 수를 우연과 견주는 모듈성을, 인포맵은 걷는 길의 부호 길이를 씁니다. 찾는 순서는 비슷합니다.",
      },
      {
        other: "Walktrap",
        difference:
          "워크트랩은 짧은 걸음의 확률로 노드 사이 거리를 재고 합칩니다. 인포맵은 끝없이 걷는 흐름을 압축합니다.",
      },
    ],
    references: [
      {
        title:
          "Rosvall & Bergstrom (2008), Maps of random walks on complex networks",
        url: "https://doi.org/10.1073/pnas.0706851105",
        note: "지도 방정식의 정의",
      },
      {
        title: "Community Detection with the Map Equation and Infomap",
        url: "https://arxiv.org/abs/2311.04036",
        note: "탐색 과정과 확장",
      },
    ],
    preset: "blobs",
    events: ["graph", "walk", "test", "move", "aggregate", "refine", "finish"],
    advanced: [
      "걷는 사람이 머물지 않는 구조는 찾지 못합니다. 서로 다른 편끼리만 이은 그래프는 한 모임이 됩니다.",
      "점을 kNN 그래프로 바꾸면 한 덩어리도 여러 모임으로 갈라지기 쉽습니다. 걷는 사람이 가까운 이웃 사이에만 오래 머물기 때문입니다.",
    ],
    experimentParams: { runs: 3 },
  },
  BigCLAM: {
    purpose:
      "노드마다 여러 모임에 속하는 세기를 구합니다. 함께 속한 모임이 많고 셀수록 연결될 확률이 높다고 보므로, 모임이 겹치는 곳을 자연스럽게 설명합니다.",
    analogy:
      "같은 동아리에 다니면 아는 사이가 되기 쉽고, 두 동아리에 함께 다니면 더 쉽습니다. 친구 관계만 보고 누가 어느 동아리에 얼마나 열심인지 거꾸로 짐작합니다.",
    operations: [
      {
        title: "시작 모임 고르기",
        input: "그래프, 모임 수 K",
        calculation:
          "노드와 그 이웃을 한 묶음으로 보고, 바깥으로 새는 간선의 비율이 주변보다 낮은 묶음을 고릅니다.",
        output: "처음 소속 세기 F",
      },
      {
        title: "한 노드의 기울기",
        input: "노드 u의 소속, 이웃의 소속",
        calculation:
          "이웃과는 소속을 맞추고 이웃이 아닌 노드와는 어긋나게 하는 방향을 구합니다.",
        output: "로그우도의 기울기",
      },
      {
        title: "걸음 크기 정하기",
        input: "기울기",
        calculation:
          "크게 걸어 보고 로그우도가 충분히 오르지 않으면 걸음을 줄입니다. 음수가 된 세기는 0으로 둡니다.",
        output: "새 소속 세기",
      },
      {
        title: "소속 가리기",
        input: "수렴한 F",
        calculation: "세기가 기준 δ를 넘는 모임에 속한다고 봅니다.",
        output: "겹칠 수 있는 모임",
      },
    ],
    equations: [
      {
        title: "연결될 확률",
        tex: "P(u\\sim v)=1-\\exp(-F_u^{\\top}F_v)",
        symbols: "Fᵤ: 노드 u가 K개 모임에 속하는 세기(0 이상)",
        meaning: "함께 속한 모임마다 연결될 기회가 따로 있습니다.",
        derivation: [
          "모임 c가 둘을 잇지 못할 확률을 exp(−F_uc·F_vc)로 둡니다.",
          "모든 모임이 잇지 못해야 연결이 없으므로 확률을 곱합니다.",
          "1에서 빼면 하나라도 이을 확률입니다.",
        ],
      },
      {
        title: "로그우도",
        tex: "\\ell(F)=\\sum_{(u,v)\\in E}\\log\\bigl(1-e^{-F_u^{\\top}F_v}\\bigr)-\\sum_{(u,v)\\notin E}F_u^{\\top}F_v",
        symbols: "E: 간선의 집합, Fᵤ: 노드 u의 소속 세기",
        meaning: "간선은 설명하고 없는 간선에는 벌을 줍니다.",
        derivation: [
          "간선이 있는 쌍에는 연결 확률의 로그를 더합니다.",
          "간선이 없는 쌍에는 연결되지 않을 확률의 로그인 −Fᵤ·Fᵥ를 더합니다.",
        ],
      },
      {
        title: "소속 기준",
        tex: "\\delta=\\sqrt{-\\log(1-\\varepsilon)},\\qquad \\varepsilon=\\frac{2|E|}{n(n-1)}",
        symbols: "ε: 그래프 전체의 평균 연결 확률",
        meaning: "두 노드가 모두 세기 δ이면 그 모임만으로 평균만큼 연결됩니다.",
        derivation: ["1−exp(−δ²)=ε을 δ에 대해 풉니다."],
      },
    ],
    numerical: {
      title: "노드 셋, 모임 하나",
      steps: [
        "세기는 1, 1, 0.5이고 간선은 1번과 2번 사이에만 있습니다.",
        "간선의 몫은 log(1−e⁻¹) = −0.459입니다.",
        "없는 간선 두 개의 몫은 −0.5씩이므로 로그우도는 −1.459입니다.",
        "1번의 기울기는 1/(e−1)−0.5 = 0.082입니다. 양수이므로 세기를 조금 키웁니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "모임 수가 적으면 여러 모임이 합쳐지고, 많으면 한 모임이 쪼개집니다.",
        experiment: "네 모임 그래프에서 K를 3과 6으로 바꿔 보세요.",
      },
      {
        key: "iterations",
        effect: "많을수록 로그우도가 더 오를 기회가 생깁니다.",
        experiment: "5회차와 100회차의 로그우도를 비교해 보세요.",
      },
      {
        key: "tolerance",
        effect: "작을수록 더 오래 다듬습니다.",
        experiment: "0.01로 키우면 몇 회차 만에 멈추는지 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory: "한 회차 O(K·|E|)",
      implementation:
        "전체 소속의 합을 저장해 두어, 이웃이 아닌 노드를 하나씩 보지 않습니다.",
      space: "O(nK+|E|)",
      cost: "걸음 크기를 여러 번 시험하는 만큼 더 걸립니다.",
    },
    implementation: [
      "같은 모임이 없는 이웃 때문에 로그우도가 무한대가 되지 않도록, 모든 쌍에 1/n의 바탕 연결 확률을 더했습니다.",
      "모임 수는 직접 정합니다. 논문처럼 일부 간선을 가려 두고 고르는 과정은 없습니다.",
      "간선 무게는 쓰지 않고, 노드는 한 번에 하나씩 고칩니다.",
      input,
    ],
    comparison: [
      {
        other: "Clique Percolation",
        difference:
          "클릭 침투는 완전히 연결된 조각을 이어 붙입니다. 빅클램은 확률 모형이라 간선이 조금 빠져도 됩니다.",
      },
      {
        other: "Fuzzy C-Means",
        difference:
          "퍼지 C-평균의 소속도는 합이 1입니다. 빅클램의 세기는 모임마다 따로라서 두 모임에 모두 강하게 속할 수 있습니다.",
      },
    ],
    references: [
      {
        title:
          "Yang & Leskovec (2013), Overlapping Community Detection at Scale",
        url: "https://doi.org/10.1145/2433396.2433471",
        note: "모형, 기울기, 소속 기준",
      },
      {
        title: "Webis 서지 정보",
        url: "https://ir.webis.de/anthology/2013.wsdm_conference-2013.62/",
        note: "WSDM 2013 수록 정보",
      },
    ],
    preset: "overlap",
    events: [
      "graph",
      "initialize",
      "distance",
      "move",
      "maximization",
      "finish",
    ],
    advanced: [
      "로그우도에는 봉우리가 여럿입니다. 시작 모임 둘이 같은 모임에서 나오면 한 모임이 둘로 갈라진 채 끝날 수 있습니다.",
      "이 모형에서는 겹친 곳의 간선이 더 촘촘합니다. 겹친 곳이 성긴 그래프에는 맞지 않습니다.",
    ],
    experimentParams: { k: 2 },
  },
  "Stochastic Block Model": {
    purpose:
      "연결하는 습관이 비슷한 노드를 한 블록으로 묶습니다. 블록 사이의 연결 확률로 그래프를 설명하므로, 안쪽이 촘촘한 모임뿐 아니라 서로 상대편과만 잇는 무리도 찾습니다.",
    analogy:
      "반 배정표를 잃어버리고 쪽지 기록만 남았습니다. 어느 반이 어느 반과 얼마나 쪽지를 주고받는지가 가장 또렷해지도록 반을 다시 짭니다.",
    operations: [
      {
        title: "무작위로 나누기",
        input: "그래프, 블록 수 K",
        calculation: "노드를 K개 블록에 무작위로 넣습니다.",
        output: "블록 사이 연결 수",
      },
      {
        title: "가장 나은 이동",
        input: "아직 옮기지 않은 노드",
        calculation:
          "모든 이동 가운데 로그우도를 가장 많이 올리거나 가장 덜 내리는 것을 고릅니다.",
        output: "노드 하나의 새 블록",
      },
      {
        title: "가장 좋았던 때로",
        input: "한 회차의 모든 상태",
        calculation:
          "노드를 모두 한 번씩 옮긴 뒤 로그우도가 가장 높던 상태로 돌아갑니다.",
        output: "회차의 결과",
      },
      {
        title: "반복과 재시작",
        input: "회차의 결과",
        calculation:
          "더 오르지 않을 때까지 되풀이하고, 다른 무작위 배정에서도 시작해 가장 좋은 것을 남깁니다.",
        output: "블록",
      },
    ],
    equations: [
      {
        title: "연결 수를 보정한 로그우도",
        tex: "\\mathcal L(G\\mid g)=\\sum_{r,s} m_{rs}\\log\\frac{m_{rs}}{\\kappa_r\\kappa_s}",
        symbols:
          "mᵣₛ: 블록 r과 s 사이의 간선 수(r=s이면 두 배), κᵣ: 블록 r의 연결 수 합",
        meaning:
          "노드의 연결 수만으로 기대되는 것보다 블록 사이 연결이 치우칠수록 큽니다.",
        derivation: [
          "두 노드 사이 간선 수를 평균 θᵢθⱼω의 푸아송 분포로 봅니다.",
          "θ와 ω를 가장 그럴듯한 값 kᵢ/κ와 m으로 바꿔 넣습니다.",
          "블록 배정과 상관없는 항을 지우면 이 식이 남습니다.",
        ],
      },
      {
        title: "보정하지 않은 로그우도",
        tex: "\\mathcal L(G\\mid g)=\\sum_{r,s} m_{rs}\\log\\frac{m_{rs}}{n_r n_s}",
        symbols: "nᵣ: 블록 r의 노드 수",
        meaning:
          "한 블록의 노드는 연결 수도 비슷하다고 보므로, 허브와 그 밖의 노드로 갈리기 쉽습니다.",
        derivation: ["θᵢ를 모두 같게 두면 κ가 노드 수로 바뀝니다."],
      },
    ],
    numerical: {
      title: "간선 하나로 이은 삼각형 두 개, K=2",
      steps: [
        "삼각형마다 블록으로 두면 안쪽은 6, 블록 사이는 1이고 κ는 모두 7입니다.",
        "로그우도는 2·6·log(6/49)+2·1·log(1/49) = −32.98입니다.",
        "한 블록이면 14·log(14/196) = −36.95입니다. 둘로 나눈 쪽이 높습니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "블록이 많을수록 우도는 오르므로 우도만으로 K를 고를 수 없습니다.",
        experiment: "K를 늘리며 로그우도가 덜 오르기 시작하는 곳을 찾아보세요.",
      },
      {
        key: "selection",
        effect: "보정하지 않으면 연결 수가 비슷한 노드끼리 묶이기 쉽습니다.",
        experiment: "허브가 있는 그래프에서 보정을 켜고 꺼 보세요.",
      },
      {
        key: "runs",
        effect: "여러 배정에서 시작해 나쁜 봉우리에 갇힐 위험을 줄입니다.",
        experiment: "시작별 결과표에서 로그우도의 차이를 보세요.",
      },
      {
        key: "iterations",
        effect: "회차 한도입니다. 더 오르지 않으면 먼저 멈춥니다.",
        experiment: "1회차만 하면 로그우도가 얼마나 낮은지 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory: "한 회차 O(n²K²)",
      implementation:
        "이동마다 남은 노드와 블록을 모두 견주고, 우도의 차이만 계산합니다.",
      space: "O(nK+K²+|E|)",
      cost: "노드가 두 배가 되면 한 회차가 네 배 걸립니다.",
    },
    implementation: [
      "Karrer와 Newman의 모형과 노드 이동 방법을 그대로 씁니다. 블록 수는 추정하지 않습니다.",
      "여러 시작 가운데 우도가 가장 높은 과정을 같은 시드로 다시 돌려 보여 줍니다.",
      "간선이 없는 노드는 어느 블록이어도 우도가 거의 같으므로 따로 표시합니다.",
      input,
    ],
    comparison: [
      {
        other: "Louvain",
        difference:
          "루뱅은 안쪽이 촘촘한 모임만 찾습니다. 블록 모형은 블록 사이 연결이 어떤 모양이든 됩니다.",
      },
      {
        other: "Bernoulli Mixture",
        difference:
          "베르누이 혼합은 열이 고정된 표를 설명합니다. 블록 모형은 행과 열이 모두 같은 노드입니다.",
      },
    ],
    references: [
      {
        title:
          "Karrer & Newman (2011), Stochastic blockmodels and community structure in networks",
        url: "https://arxiv.org/abs/1008.3926",
        note: "두 로그우도와 노드 이동 방법",
      },
      {
        title:
          "Stochastic block models: A comparison of variants and inference",
        url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6478296/",
        note: "여러 변형과 추정법의 비교",
      },
    ],
    preset: "blobs",
    events: ["graph", "test", "initialize", "move", "extract", "finish"],
    advanced: [
      "일부러 우도가 내려가는 이동도 끝까지 해 봅니다. 노드 여러 개를 함께 옮겨야 넘을 수 있는 골짜기를 지나기 위해서입니다.",
      "K를 고르려면 우도에 모형의 복잡도를 더한 기준이 필요합니다.",
    ],
    experimentParams: { k: 2 },
  },
  OSLOM: {
    purpose:
      "우연으로는 생기기 어려운 모임만 찾습니다. 노드마다 모임과 이어진 정도를 무작위 그래프와 견주므로, 어디에도 속하지 않는 노드와 겹치는 모임이 나올 수 있습니다.",
    analogy:
      "모임에 지인이 셋 있다고 단골은 아닙니다. 발이 넓은 사람이라면 우연히도 그럴 수 있습니다. 발 넓이를 생각했을 때 뜻밖일 만큼 지인이 많아야 단골로 봅니다.",
    operations: [
      {
        title: "시작 묶음",
        input: "무작위로 고른 노드",
        calculation: "노드와 그 이웃을 모두 묶습니다.",
        output: "후보 묶음",
      },
      {
        title: "우연 확률",
        input: "바깥 노드의 연결 수, 묶음과 이은 간선 수",
        calculation:
          "연결 수는 그대로 두고 간선을 무작위로 다시 이을 때 이만큼 이어질 확률을 구합니다.",
        output: "노드별 확률 r",
      },
      {
        title: "넣기",
        input: "작은 순으로 늘어놓은 r",
        calculation:
          "가장 작은 값들이 바깥 노드 수를 생각해도 너무 작으면 그 노드들을 넣습니다.",
        output: "커진 묶음",
      },
      {
        title: "빼기",
        input: "묶음 안에서 가장 약한 노드",
        calculation:
          "바깥에 있다고 치고 같은 검사를 합니다. 통과하지 못하면 빼고 다음으로 약한 노드를 봅니다.",
        output: "다듬은 묶음",
      },
      {
        title: "인정하기",
        input: "여러 번 다듬은 결과",
        calculation:
          "절반 넘게 남은 노드만 모임으로 둡니다. 안에 더 뚜렷한 모임이 있으면 나누고, 많이 겹치는 모임끼리는 우연 확률이 작은 쪽을 남깁니다.",
        output: "의미 있는 모임",
      },
    ],
    equations: [
      {
        title: "묶음과 이어질 확률",
        tex: "p(k)=A\\,\\frac{2^{-k}}{(d-k)!\\;k!\\;(m-k)!\\;(M/2)!}",
        symbols:
          "k: 묶음과 이은 간선 수, d: 노드의 연결 수, m: 묶음이 밖으로 낸 간선 수, M: 나머지끼리 이어지는 간선 끝의 수, A: 합을 1로 만드는 상수",
        meaning: "연결 수를 지키며 무작위로 이은 그래프에서의 분포입니다.",
        derivation: [
          "간선을 반으로 잘라 끝을 무작위로 짝짓습니다.",
          "노드의 끝 k개가 묶음의 끝과 만나는 짝짓기의 수를 셉니다.",
          "나머지 끝끼리 짝짓는 수 M!/(2^{M/2}(M/2)!)을 곱하고, k와 상관없는 항을 A로 모읍니다. M은 k가 1 늘 때 2씩 늘어납니다.",
        ],
      },
      {
        title: "순위의 확률",
        tex: "\\Omega_q(r)=\\sum_{i=q}^{N}\\binom{N}{i}r^{i}(1-r)^{N-i}",
        symbols: "N: 바깥 노드 수, r: q번째로 작은 우연 확률",
        meaning:
          "N개가 모두 우연일 때 q번째 값이 r보다 작을 확률입니다. 후보가 많으면 작은 값 하나쯤은 흔합니다.",
        derivation: [
          "우연이라면 확률값은 0과 1 사이에 고르게 퍼집니다.",
          "q번째 값이 r보다 작다는 말은 r보다 작은 값이 q개 이상이라는 말입니다.",
        ],
      },
      {
        title: "넣을지 정하기",
        tex: "c=\\min_q\\Omega_q(r_{(q)}),\\qquad \\Pr(\\min_q\\Omega_q\\le c)<P",
        symbols: "r₍q₎: q번째로 작은 값, P: 유의 수준",
        meaning: "가장 뜻밖인 순위를 골랐다는 점까지 셈에 넣습니다.",
        derivation: [
          "여러 순위에서 최솟값을 고르면 작은 값이 나오기 쉬워집니다.",
          "그래서 최솟값 자체의 분포로 다시 확률을 구합니다.",
        ],
      },
    ],
    numerical: {
      title: "간선 끝이 여섯 개 남았을 때",
      steps: [
        "노드의 끝 2개, 묶음의 끝 2개, 나머지의 끝 2개를 무작위로 짝짓습니다. 노드의 끝끼리, 묶음의 끝끼리는 잇지 않습니다.",
        "묶음과 1개가 이어지는 짝짓기는 8가지, 2개는 2가지입니다. 확률은 0.8과 0.2입니다.",
        "바깥 노드가 4개이고 가장 작은 우연 확률이 0.02라면 Ω₁ = 1−0.98⁴ = 0.078입니다. 0.02보다 네 배쯤 흔한 일입니다.",
      ],
    },
    parameters: [
      {
        key: "significance",
        effect: "작을수록 뚜렷한 모임만 남고 미소속 노드가 늘어납니다.",
        experiment:
          "겹치는 그래프에서 0.01과 0.3의 미소속 노드 수를 비교해 보세요.",
      },
      {
        key: "runs",
        effect: "많을수록 경계에 있는 노드의 판정이 안정됩니다.",
        experiment:
          "1번과 20번에서 시드를 바꿀 때 결과가 얼마나 달라지는지 보세요.",
      },
      {
        key: "minSize",
        effect: "이보다 작은 모임은 인정하지 않습니다.",
        experiment: "최소 크기를 모임보다 크게 잡아 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory:
        "정해진 상한이 없습니다. 다듬기를 몇 번 되풀이하는지에 달렸습니다.",
      implementation:
        "검사 한 번에 바깥 노드를 모두 정렬합니다. 노드 600개면 10초쯤 걸립니다.",
      space: "O(n+|E|)",
      cost: "모임이 없는 그래프에서 모든 노드를 시작점으로 써 보느라 가장 오래 걸립니다.",
    },
    implementation: [
      "계층 없이 한 단계만 찾는 축소판입니다. 방향과 간선 무게는 쓰지 않습니다.",
      "시작 묶음은 언제나 노드와 이웃 전체입니다. 순위 검사는 가장 작은 50개까지만 하고, 그 최솟값의 분포는 근사 없이 계산합니다.",
      "논문의 합집합 검사 대신, 절반 넘게 겹치는 모임 가운데 우연 확률이 작은 쪽을 남깁니다. 모임 안의 모임은 한 번만 찾아봅니다.",
      "확률이 계단처럼 뛰지 않도록 이웃한 두 값 사이에서 무작위로 뽑는 것은 논문과 같습니다.",
      input,
    ],
    comparison: [
      {
        other: "Louvain",
        difference:
          "루뱅은 무작위 그래프에서도 모임을 내놓습니다. 오슬롬은 우연으로 설명되면 모임이 없다고 답합니다.",
      },
      {
        other: "Clique Percolation",
        difference:
          "둘 다 겹침과 미소속을 허용합니다. 클릭 침투는 모양으로, 오슬롬은 확률로 가립니다.",
      },
    ],
    references: [
      {
        title:
          "Lancichinetti et al. (2011), Finding Statistically Significant Communities in Networks",
        url: "https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0018961",
        note: "순서 통계 검사와 다듬기",
      },
      {
        title: "arXiv 1012.2363",
        url: "https://arxiv.org/abs/1012.2363",
        note: "같은 논문의 공개본",
      },
    ],
    preset: "blobs",
    events: [
      "graph",
      "initialize",
      "expand",
      "prune",
      "test",
      "extract",
      "finish",
    ],
    advanced: [
      "모임에 붙은 확률은 가장 약한 노드의 값입니다. 모임 전체가 우연히 생길 확률이 아닙니다.",
      "노드들의 확률이 서로 독립이라고 보고 계산합니다. 작은 그래프에서는 이 가정이 덜 맞습니다.",
    ],
  },
};
