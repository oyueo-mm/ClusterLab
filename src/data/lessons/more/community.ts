import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { communityLessons2 } from "./community-2";

const neighbors = {
  key: "neighbors" as const,
  effect:
    "점 데이터를 그래프로 바꿀 때 각 점에서 이을 이웃 수입니다. 많이 이으면 모임이 커집니다.",
  experiment: "이웃 수를 4와 15로 두고 모임 수를 비교해 보세요.",
};
const input =
  "점 데이터는 한쪽이라도 가까운 이웃이면 잇는 kNN 그래프로 바꾸고, 간선 무게는 모두 1로 둡니다.";

export const communityLessons = {
  ...communityLessons2,
  "SCAN (Structural Clustering)": {
    purpose:
      "이웃이 겹치는 노드끼리 묶고 허브와 이상치를 가려냅니다. DBSCAN의 핵심점 규칙을 그래프로 옮긴 방법입니다.",
    analogy:
      "두 사람이 아는 사이라는 것보다 함께 아는 친구가 얼마나 많은지를 봅니다. 여러 모임에 한두 명씩만 아는 사람은 모임의 회원이 아니라 다리를 놓는 사람입니다.",
    operations: [
      {
        title: "이웃 겹침 재기",
        input: "간선의 양 끝 노드",
        calculation:
          "두 노드의 이웃 집합에 자기 자신을 넣고, 겹치는 수를 두 집합 크기의 기하평균으로 나눕니다.",
        output: "간선마다 구조 유사도",
      },
      {
        title: "핵심 노드 찾기",
        input: "구조 유사도, 기준 ε과 μ",
        calculation:
          "유사도가 ε 이상인 이웃이 자기 자신을 포함해 μ개 이상이면 핵심 노드입니다.",
        output: "핵심 노드",
      },
      {
        title: "군집 넓히기",
        input: "핵심 노드",
        calculation:
          "핵심 노드의 닮은 이웃을 같은 군집에 넣고, 그 가운데 핵심 노드에서 다시 넓힙니다.",
        output: "군집",
      },
      {
        title: "남은 노드 나누기",
        input: "군집에 들지 못한 노드",
        calculation:
          "이웃이 서로 다른 군집 둘 이상에 있으면 허브, 아니면 이상치입니다.",
        output: "허브와 이상치",
      },
    ],
    equations: [
      {
        title: "구조 유사도",
        tex: "\\sigma(u,v)=\\frac{|\\Gamma(u)\\cap\\Gamma(v)|}{\\sqrt{|\\Gamma(u)|\\,|\\Gamma(v)|}}",
        symbols: "Γ(u): 노드 u와 u의 이웃을 모은 집합",
        meaning: "두 노드가 이웃을 얼마나 나누는지를 0과 1 사이로 나타냅니다.",
        derivation: [
          "두 이웃 집합을 0과 1로 된 벡터로 봅니다.",
          "두 벡터의 코사인 유사도를 구하면 겹치는 수를 크기의 기하평균으로 나눈 값이 됩니다.",
        ],
      },
      {
        title: "핵심 노드",
        tex: "|N_\\varepsilon(u)|\\ge\\mu,\\quad N_\\varepsilon(u)=\\{v\\in\\Gamma(u):\\sigma(u,v)\\ge\\varepsilon\\}",
        symbols: "ε: 구조 유사도 기준, μ: 핵심 노드에 필요한 닮은 이웃 수",
        meaning: "닮은 이웃이 충분한 노드만 군집을 넓힐 수 있습니다.",
        derivation: [
          "σ(u,u)=1이므로 자기 자신은 늘 셉니다.",
          "1−σ를 이어진 노드 사이의 거리로 쓰면 DBSCAN의 핵심점 조건과 같습니다.",
        ],
      },
    ],
    numerical: {
      title: "모두 이어진 네 노드와 매달린 하나",
      steps: [
        "A, B, C, D는 서로 모두 이어지고 E는 D에만 이어집니다. ε=0.7, μ=3입니다.",
        "A와 B의 집합은 똑같이 {A, B, C, D}라 유사도가 1입니다.",
        "D의 집합은 E까지 5개이므로 A와 D의 유사도는 4/√20 ≈ 0.894입니다.",
        "E의 집합은 {D, E}이므로 D와 E의 유사도는 2/√10 ≈ 0.632로 기준에 못 미칩니다.",
        "A, B, C, D가 한 군집이 되고, 군집 하나에만 닿는 E는 이상치입니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect: "올리면 군집이 촘촘한 속만 남고 허브와 이상치가 늘어납니다.",
        experiment: "ε을 0.4와 0.8로 바꾸며 허브가 군집에 삼켜지는지 보세요.",
      },
      {
        key: "minPts",
        effect: "올리면 작은 묶음이 군집이 되지 못합니다.",
        experiment: "μ를 2로 낮춰 두세 노드짜리 군집이 생기는지 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory: "간선마다 이웃을 비교하므로 O(Σ d²)",
      implementation:
        "모든 간선의 유사도를 먼저 구해 두고 노드를 한 번씩 봅니다.",
      space: "O(n+|E|)",
      cost: "군집을 넓히는 일보다 유사도 계산이 대부분을 차지합니다.",
    },
    implementation: [
      "원 논문처럼 간선 가중치를 쓰지 않습니다.",
      "노드는 입력 순서로 봅니다. 두 군집에 닿는 경계 노드는 먼저 찾은 군집에 남습니다.",
      input,
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 점 사이 거리를, SCAN은 이어진 노드의 이웃 겹침을 씁니다. 군집을 넓히는 규칙은 같습니다.",
      },
      {
        other: "Louvain",
        difference:
          "루뱅은 모든 노드를 어느 모임엔가 넣습니다. SCAN은 허브와 이상치를 남겨 둡니다.",
      },
    ],
    references: [
      {
        title:
          "Xu, Yuruk, Feng & Schweiger (2007), SCAN: A Structural Clustering Algorithm for Networks",
        url: "https://doi.org/10.1145/1281192.1281280",
        note: "구조 유사도와 허브·이상치의 정의",
      },
      {
        title: "CDlib: scan",
        url: "https://cdlib.readthedocs.io/en/v0.1.9/reference/cd_algorithms/algs/cdlib.algorithms.scan.html",
        note: "다른 구현과 파라미터 설명",
      },
    ],
    preset: "blobs",
    events: ["graph", "distance", "core", "expand", "visit", "test", "finish"],
    advanced: [
      "연결이 성기거나 이분 그래프처럼 삼각형이 없으면 이웃이 겹치지 않아 군집이 생기지 않습니다.",
      "ε을 줄여 가며 얻는 군집은 서로 포함되므로, OPTICS처럼 모든 ε의 결과를 한 순서로 정리할 수도 있습니다.",
    ],
  },
  SLPA: {
    purpose:
      "이웃에게 들은 이름을 기억해 겹치는 모임을 찾습니다. 오래 자주 들은 이름이 둘 이상이면 그 노드는 여러 모임에 속합니다.",
    analogy:
      "사람마다 들은 소문을 수첩에 적습니다. 이웃은 자기 수첩에서 자주 적힌 이름일수록 더 자주 말해 줍니다. 두 동네 사이에 사는 사람의 수첩에는 두 이름이 나란히 쌓입니다.",
    operations: [
      {
        title: "기억 만들기",
        input: "그래프",
        calculation: "노드마다 자기 이름 하나를 기억에 넣습니다.",
        output: "이름 하나씩 든 기억",
      },
      {
        title: "말하기",
        input: "듣는 노드의 이웃",
        calculation:
          "이웃마다 자기 기억에서 이름 하나를 뽑아 말합니다. 많이 쌓인 이름일수록 잘 뽑힙니다.",
        output: "들은 이름들",
      },
      {
        title: "듣고 기억하기",
        input: "들은 이름들",
        calculation: "가장 많이 들린 이름 하나를 기억에 더합니다.",
        output: "한 칸 늘어난 기억",
      },
      {
        title: "드문 이름 잊기",
        input: "T회차가 지난 기억, 기준 r",
        calculation:
          "기억에서 비율이 r보다 작은 이름을 지웁니다. 같은 이름이 남은 노드가 한 모임이고, 다른 모임에 통째로 든 모임은 버립니다.",
        output: "겹칠 수 있는 모임",
      },
    ],
    equations: [
      {
        title: "말할 이름의 확률",
        tex: "P(j\\text{가 } c\\text{를 말함})=\\frac{m_j(c)}{\\sum_{c'} m_j(c')}",
        symbols: "mⱼ(c): 노드 j의 기억에 이름 c가 든 횟수",
        meaning: "자주 기억한 이름을 자주 말합니다.",
        derivation: [
          "기억에 든 칸 하나를 고르게 뽑습니다.",
          "이름 c가 든 칸의 비율이 c를 말할 확률입니다.",
        ],
      },
      {
        title: "남기는 이름",
        tex: "C_i=\\Bigl\\{c:\\frac{m_i(c)}{T+1}\\ge r\\Bigr\\}",
        symbols: "T: 지난 회차, r: 기억 기준, Cᵢ: 노드 i가 속하는 모임",
        meaning: "기억의 비율이 r 이상인 이름이 모두 소속이 됩니다.",
        derivation: [
          "처음 이름 하나에 회차마다 하나씩 더해 기억은 T+1칸이 됩니다.",
          "r이 0.5보다 크면 이름이 둘 남을 수 없어 겹침이 사라집니다.",
        ],
      },
    ],
    numerical: {
      title: "아홉 회차가 지난 기억",
      steps: [
        "한 노드의 기억 10칸에 이름 1이 여섯 번, 2가 세 번, 3이 한 번 들어 있습니다.",
        "비율은 0.6, 0.3, 0.1입니다. r=0.2이면 1과 2가 남아 두 모임에 속합니다.",
        "r=0.35로 올리면 1만 남아 한 모임에만 속합니다.",
        "r=0.05로 내리면 셋 모두 남습니다.",
      ],
    },
    parameters: [
      {
        key: "iterations",
        effect: "회차가 많을수록 기억의 비율이 덜 흔들립니다.",
        experiment: "회차를 10과 200으로 두고 겹친 노드의 수를 비교해 보세요.",
      },
      {
        key: "threshold",
        effect: "올리면 겹치는 노드가 줄고 0.5를 넘으면 겹침이 없어집니다.",
        experiment: "r을 0.02에서 0.45까지 올리며 섞인 색이 줄어드는지 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory: "O(T·|E|)",
      implementation:
        "한 번 말할 때 기억에 든 이름 수만큼 훑습니다. 이름은 곧 몇 가지로 줄어듭니다.",
      space: "O(nT+|E|)",
      cost: "회차 수를 미리 정하므로 계산량을 예상할 수 있습니다.",
    },
    implementation: [
      "이웃의 말은 간선 무게만큼 셉니다. 비기면 무작위로 하나를 고릅니다.",
      "노드 하나뿐인 모임은 미소속으로 둡니다.",
      "진행 중에는 각 노드가 가장 많이 기억한 이름의 색으로 그립니다.",
      input,
    ],
    comparison: [
      {
        other: "Label Propagation",
        difference:
          "이름 전파는 마지막 이름 하나만 가집니다. SLPA는 지나온 이름을 모두 기억해 겹침을 찾습니다.",
      },
      {
        other: "BigCLAM",
        difference:
          "BigCLAM은 모임 수를 정하고 우도를 높입니다. SLPA는 모임 수를 정하지 않지만 높일 목적함수도 없습니다.",
      },
    ],
    references: [
      {
        title:
          "Xie, Szymanski & Liu (2011), SLPA: Uncovering Overlapping Communities in Social Networks via a Speaker-listener Interaction Dynamic Process",
        url: "https://arxiv.org/abs/1109.5720",
        note: "화자–청자 규칙과 후처리",
      },
      {
        title:
          "Xie, Kelley & Szymanski, Overlapping Community Detection in Networks: the State of the Art and Comparative Study",
        url: "https://arxiv.org/abs/1110.5813",
        note: "겹치는 모임을 찾는 방법들의 비교",
      },
    ],
    preset: "blobs",
    events: ["graph", "initialize", "messages", "visit", "prune", "finish"],
    advanced: [
      "같은 두 모임에 똑같이 속한 노드도 우연히 한 이름이 앞서면 그 이름이 점점 더 자주 들립니다. 그래서 겹침 일부를 놓칠 수 있습니다.",
      "모임이 없는 무작위 그래프에서도 이름이 남아 넓게 겹친 모임이 나옵니다.",
    ],
  },
  DEMON: {
    purpose:
      "노드마다 본 동네 모임을 합쳐 전체 모임을 만듭니다. 한눈에 전체를 보지 않고 한 노드의 이웃만 보는 일을 되풀이합니다.",
    analogy:
      "마을 사람 모두에게 자기 친구들이 어떤 무리로 나뉘는지 묻습니다. 누구나 자기 주변은 잘 압니다. 답이 많이 겹치는 무리끼리 합치면 마을의 모임이 드러납니다.",
    operations: [
      {
        title: "자기를 뺀 동네",
        input: "노드 하나와 그 이웃",
        calculation:
          "이웃과 이웃 사이의 간선만 남깁니다. 모두와 이어진 자기 자신을 빼야 무리가 나뉩니다.",
        output: "자기 중심망",
      },
      {
        title: "동네 안에서 이름 퍼뜨리기",
        input: "자기 중심망",
        calculation:
          "이웃이 가장 많이 쓰는 이름을 따릅니다. 비긴 이름은 모두 가집니다.",
        output: "동네 무리",
      },
      {
        title: "자기를 다시 넣기",
        input: "동네 무리",
        calculation: "무리마다 가운데 노드를 넣고 너무 작은 것은 버립니다.",
        output: "동네 모임",
      },
      {
        title: "전체 모임에 합치기",
        input: "동네 모임, 지금까지의 전체 모임",
        calculation:
          "작은 쪽의 ε 비율 이상이 겹치는 첫 모임에 합칩니다. 없으면 새 모임으로 둡니다.",
        output: "겹칠 수 있는 전체 모임",
      },
    ],
    equations: [
      {
        title: "합치는 조건",
        tex: "\\frac{|C\\cap D|}{\\min(|C|,|D|)}\\ge\\varepsilon",
        symbols: "C: 동네 모임, D: 전체 모임, ε: 합치는 기준",
        meaning: "작은 모임이 큰 모임에 얼마나 들어 있는지를 봅니다.",
        derivation: [
          "ε=1이면 작은 모임이 큰 모임에 완전히 들어 있을 때만 합칩니다.",
          "작은 쪽 크기로 나누므로 크기가 크게 달라도 포함 관계를 알아봅니다.",
        ],
      },
      {
        title: "한 노드가 보는 그래프",
        tex: "G_v=\\bigl(N(v),\\ \\{(a,b)\\in E: a,b\\in N(v)\\}\\bigr)",
        symbols: "N(v): 노드 v의 이웃, E: 전체 간선",
        meaning: "노드 v 자신과 v에 달린 간선은 빠집니다.",
        derivation: [
          "v를 남기면 이웃이 모두 두 걸음 안에 이어져 한 무리로 보입니다.",
          "v를 빼면 v가 속한 모임 수만큼 이웃이 갈라집니다.",
        ],
      },
    ],
    numerical: {
      title: "노드 하나를 나누는 두 삼각형",
      steps: [
        "삼각형 {A, B, C}와 {C, D, E}가 C를 나눕니다. ε=0.5, 최소 크기는 3입니다.",
        "C를 빼고 이웃을 보면 A–B와 D–E만 이어져 있어 두 무리입니다. C를 다시 넣으면 {A, B, C}와 {C, D, E}입니다.",
        "A가 보는 동네는 B–C 하나이므로 {A, B, C}를 다시 얻고, 똑같은 모임에 합쳐집니다.",
        "두 모임이 겹치는 비율은 1/3로 0.5보다 작아 따로 남습니다. C는 두 모임에 속합니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect: "낮추면 조금만 겹쳐도 합쳐져 모임이 커집니다.",
        experiment: "ε을 0.2와 0.9로 두고 모임 수를 비교해 보세요.",
      },
      {
        key: "minSize",
        effect: "올리면 작은 동네 모임을 무시해 잡음이 줄어듭니다.",
        experiment: "3으로 낮춰 삼각형 하나짜리 모임이 생기는지 보세요.",
      },
      {
        key: "iterations",
        effect:
          "동네가 작아 몇 회차면 충분합니다. 1이면 이름이 덜 퍼진 채 끝납니다.",
        experiment: "1과 10의 결과를 비교해 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory:
        "노드마다 이웃 안의 간선을 훑고, 동네 모임마다 전체 모임과 비교합니다.",
      implementation: "합칠 모임을 찾을 때 지금까지의 모임을 차례로 봅니다.",
      space: "O(모임 크기의 합+|E|)",
      cost: "이웃이 아주 많은 노드의 동네가 비용을 좌우합니다.",
    },
    implementation: [
      "저자가 공개한 코드의 한 단계 합치기를 따릅니다. 계층으로 다시 합치는 후속판은 없습니다.",
      "합친 모임은 목록에서 제자리에 둡니다. 저자의 코드는 순서를 정하지 않습니다.",
      "최소 크기는 가운데 노드까지 셉니다. 마지막에 다른 모임에 통째로 든 모임은 버립니다.",
      input,
    ],
    comparison: [
      {
        other: "Clique Percolation",
        difference:
          "클리크 퍼컬레이션은 크기가 정해진 클리크를 잇습니다. DEMON은 완전히 이어지지 않아도 동네에서 무리를 찾습니다.",
      },
      {
        other: "Label Propagation",
        difference:
          "이름 전파를 그래프 전체가 아니라 노드마다 그 이웃 안에서만 돌립니다.",
      },
    ],
    references: [
      {
        title:
          "Coscia, Rossetti, Giannotti & Pedreschi (2012), DEMON: a Local-First Discovery Method for Overlapping Communities",
        url: "https://doi.org/10.1145/2339530.2339630",
        note: "방법과 합치는 조건",
      },
      {
        title: "DEMON 저자 코드",
        url: "https://github.com/GiulioRossetti/DEMON",
        note: "이 구현이 따른 세부 규칙",
      },
      {
        title: "같은 논문의 공개본",
        url: "https://arxiv.org/abs/1206.0629",
        note: "본문과 실험",
      },
    ],
    preset: "blobs",
    events: ["graph", "neighbors", "merge", "finish"],
    advanced: [
      "모임을 합치는 기준이 추이적이지 않아 노드를 보는 순서가 결과에 남습니다.",
      "이웃끼리 거의 이어지지 않은 그래프에서는 동네 무리가 모두 최소 크기에 못 미쳐 미소속이 많아집니다.",
    ],
  },
  Spinglass: {
    purpose:
      "온도를 내리며 자석의 방향을 맞추듯 모임을 찾습니다. 에너지가 가장 낮은 상태가 모듈성이 가장 높은 분할입니다.",
    analogy:
      "뜨거운 쇠에서는 원자가 제멋대로 움직이고, 천천히 식히면 가지런히 자리를 잡습니다. 급하게 식히면 어긋난 채로 굳습니다. 노드의 모임도 같은 방식으로 굳힙니다.",
    operations: [
      {
        title: "무작위 상태",
        input: "노드, 상태 수 q",
        calculation: "노드마다 q가지 상태 가운데 하나를 뽑습니다.",
        output: "뒤섞인 상태",
      },
      {
        title: "뜨거운 온도 찾기",
        input: "뒤섞인 상태",
        calculation: "상태가 거의 자유롭게 바뀔 때까지 온도를 10%씩 올립니다.",
        output: "시작 온도",
      },
      {
        title: "한 노드 바꾸기",
        input: "뽑힌 노드, 이웃의 상태",
        calculation:
          "상태마다 에너지를 구해 낮은 상태일수록 높은 확률로 고릅니다.",
        output: "노드의 새 상태",
      },
      {
        title: "식히기",
        input: "온도",
        calculation:
          "온도에 정한 비율을 곱해 내리며 되풀이하고, 바뀌는 노드가 거의 없으면 멈춥니다.",
        output: "굳은 상태",
      },
      {
        title: "마지막 정리",
        input: "굳은 상태",
        calculation:
          "에너지가 낮아지는 이동만 더 하고, 쓰인 상태를 군집으로 읽습니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "에너지",
        tex: "H=-\\sum_{i<j}\\Bigl(A_{ij}-\\gamma\\frac{k_ik_j}{2m}\\Bigr)\\delta(s_i,s_j)",
        symbols:
          "Aᵢⱼ: 간선 무게, kᵢ: 연결 수, m: 간선 무게의 합, sᵢ: 노드의 상태, γ: 해상도",
        meaning:
          "예상보다 많이 이어진 두 노드가 같은 상태이면 에너지가 낮아집니다.",
        derivation: [
          "연결 수를 지키며 무작위로 이으면 i와 j 사이에는 kᵢkⱼ/2m의 간선이 기대됩니다.",
          "이보다 많이 이어진 쌍은 끌어당기고 적게 이어진 쌍은 밀어냅니다.",
          "γ=1이면 H = −mQ − Σkᵢ²/4m입니다. 뒤 항은 분할과 무관하므로 H가 가장 낮은 곳에서 모듈성 Q가 가장 높습니다.",
        ],
      },
      {
        title: "상태를 고를 확률",
        tex: "P(s_i=s)=\\frac{e^{-H_i(s)/T}}{\\sum_{s'}e^{-H_i(s')/T}}",
        symbols:
          "Hᵢ(s): 다른 노드를 그대로 두고 i를 상태 s로 둘 때의 에너지, T: 온도",
        meaning:
          "뜨거우면 모든 상태가 비슷하게 뽑히고 차가우면 가장 낮은 상태만 뽑힙니다.",
        derivation: [
          "볼츠만 분포에서 한 노드의 조건부 확률만 남긴 식입니다.",
          "이 방식은 열 저장고 갱신이며, 온도를 고정하면 볼츠만 분포를 유지합니다.",
        ],
      },
    ],
    numerical: {
      title: "간선 하나로 이은 두 삼각형",
      steps: [
        "간선은 7개, 연결 수는 삼각형마다 2, 2, 3입니다.",
        "삼각형을 서로 다른 상태로 두면 안쪽 간선 6개에서 기대값 2×16/14를 빼 H ≈ −3.714입니다.",
        "모두 같은 상태면 간선 7개에서 기대값 81/14를 빼 H ≈ −1.214입니다.",
        "나눈 쪽의 에너지가 더 낮습니다. 모듈성도 0에서 0.357로 오릅니다.",
      ],
    },
    parameters: [
      {
        key: "maxClusters",
        effect:
          "군집 수의 상한입니다. 필요한 수보다 넉넉하면 남는 상태는 비워집니다.",
        experiment: "3으로 줄여 모임이 억지로 합쳐지는지 보세요.",
      },
      {
        key: "resolution",
        effect: "올리면 작은 모임으로 더 나뉩니다.",
        experiment:
          "삼각형 고리에서 γ를 3, 상태 수를 20으로 올리면 삼각형마다 나뉘는지 보세요.",
      },
      {
        key: "damping",
        effect: "1에 가까우면 천천히 식어 더 낮은 에너지에 닿기 쉽습니다.",
        experiment: "0.5로 급하게 식혀 모듈성이 낮아지는지 보세요.",
      },
      {
        key: "iterations",
        effect: "한 온도에 오래 머물수록 그 온도의 분포에 가까워집니다.",
        experiment: "1과 50의 모듈성을 비교해 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory: "한 회차 O(|E|+nq)",
      implementation:
        "상태별 연결 수의 합을 들고 있어 한 노드를 이웃과 상태만 보고 바꿉니다.",
      space: "O(n+q+|E|)",
      cost: "온도 단계마다 여러 회차를 돌아 탐욕법보다 느립니다.",
    },
    implementation: [
      "식히는 방식은 igraph를 따랐습니다. 바뀌는 비율이 가능한 값의 95%인 온도에서 시작해 1% 밑이거나 온도가 0.01이면 멈춥니다.",
      "온도는 평균 간선 무게를 1로 놓고 잽니다.",
      "igraph와 달리 마지막에 온도 0의 정리를 더합니다.",
      "간선이 없는 노드는 미소속으로 두고, 음의 가중치와 다른 영모형은 다루지 않습니다.",
      input,
    ],
    comparison: [
      {
        other: "Louvain",
        difference:
          "루뱅은 모듈성이 오르는 이동만 합니다. 스핀 유리는 뜨거울 때 나빠지는 이동도 받아들여 국소 최적에서 빠져나옵니다.",
      },
      {
        other: "Leading Eigenvector",
        difference:
          "선행 고유벡터는 같은 모듈성을 둘로 나누기를 되풀이하며 높입니다. 스핀 유리는 여러 군집을 한꺼번에 찾습니다.",
      },
    ],
    references: [
      {
        title:
          "Reichardt & Bornholdt (2006), Statistical mechanics of community detection",
        url: "https://doi.org/10.1103/PhysRevE.74.016110",
        note: "에너지와 모듈성의 관계",
      },
      {
        title: "같은 논문의 공개본",
        url: "https://arxiv.org/abs/cond-mat/0603718",
        note: "본문",
      },
    ],
    preset: "blobs",
    events: ["graph", "initialize", "distance", "move", "refine", "finish"],
    advanced: [
      "γ=1에서는 간선 수에 비해 작은 모임이 이웃 모임과 합쳐집니다. 모듈성의 해상도 한계이며 식히는 속도와는 무관합니다.",
      "무작위 그래프에도 모듈성이 꽤 높은 분할이 있으므로, 모듈성 값만으로 모임이 있다고 말할 수 없습니다.",
    ],
  },
  "Leading Eigenvector": {
    purpose:
      "모듈성 행렬의 고유벡터 부호로 모임을 둘씩 나눕니다. 더 나눠도 모듈성이 오르지 않으면 멈춥니다.",
    analogy:
      "여러 사람이 줄다리기 줄에 매달려 있습니다. 서로 끌어당기는 사람은 같은 쪽으로, 밀어내는 사람은 반대쪽으로 움직입니다. 가장 세게 갈라지는 방향이 첫 번째 경계입니다.",
    operations: [
      {
        title: "모듈성 행렬",
        input: "그래프",
        calculation: "노드 쌍마다 이어진 무게에서 기대되는 무게를 뺍니다.",
        output: "모듈성 행렬 B",
      },
      {
        title: "가장 큰 고유벡터",
        input: "나눌 군집의 B",
        calculation: "가장 큰 고윳값과 그 벡터를 구합니다.",
        output: "노드마다 값 하나",
      },
      {
        title: "부호로 나누기",
        input: "고유벡터",
        calculation: "양수와 음수로 군집을 둘로 나눕니다.",
        output: "두 군집",
      },
      {
        title: "다듬기",
        input: "두 군집",
        calculation:
          "모든 노드를 한 번씩 건너편으로 옮겨 보고, 모듈성이 가장 높았던 순간으로 돌아갑니다. 더 오르지 않을 때까지 되풀이합니다.",
        output: "다듬은 두 군집",
      },
      {
        title: "되풀이하거나 멈추기",
        input: "새 군집들",
        calculation:
          "고윳값이 양수가 아니거나 모듈성이 오르지 않으면 그 군집을 더 나누지 않습니다.",
        output: "최종 군집",
      },
    ],
    equations: [
      {
        title: "모듈성 행렬",
        tex: "B_{ij}=A_{ij}-\\gamma\\frac{k_ik_j}{2m},\\qquad \\Delta Q=\\frac{1}{4m}s^{\\mathsf T}Bs",
        symbols:
          "Aᵢⱼ: 간선 무게, kᵢ: 연결 수, m: 간선 무게의 합, sᵢ: 어느 쪽인지 나타내는 ±1",
        meaning: "둘로 나눌 때의 모듈성을 벡터 s의 이차식으로 씁니다.",
        derivation: [
          "같은 쪽이면 (sᵢsⱼ+1)/2가 1이고 다른 쪽이면 0입니다.",
          "이 값을 모듈성에 넣으면 B의 행 합이 0이라 상수 항이 사라집니다.",
          "s를 실수로 풀어 주면 가장 큰 고윳값의 벡터가 답이고, 부호를 취해 ±1로 되돌립니다.",
        ],
      },
      {
        title: "다시 나눌 때의 행렬",
        tex: "B^{(g)}_{ij}=B_{ij}-\\delta_{ij}\\sum_{l\\in g}B_{il}",
        symbols: "g: 나누려는 군집, δᵢⱼ: i와 j가 같으면 1",
        meaning:
          "군집 안에서만 떼어 보지 않고 전체 그래프의 모듈성 변화를 정확히 셉니다.",
        derivation: [
          "나눈 뒤의 모듈성에서 나누기 전의 군집이 내던 값을 뺍니다.",
          "뺀 값을 대각선에 모으면 행의 합이 다시 0이 되어 같은 방법을 쓸 수 있습니다.",
        ],
      },
    ],
    numerical: {
      title: "간선 하나로 이은 두 삼각형",
      steps: [
        "간선은 7개이고 연결 수는 삼각형마다 2, 2, 3입니다.",
        "고유벡터의 부호는 두 삼각형에서 서로 반대입니다. s를 한쪽 +1, 다른 쪽 −1로 둡니다.",
        "sᵀAs는 안쪽 간선 6개에서 +12, 잇는 간선에서 −2라 10입니다. 연결 수의 합은 양쪽이 같아 기대 항은 0입니다.",
        "모듈성은 10/(4·7) ≈ 0.357 오릅니다.",
      ],
    },
    parameters: [
      {
        key: "selection",
        effect: "다듬으면 부호가 0 가까운 노드가 제자리를 찾습니다.",
        experiment: "두 방식의 모듈성을 비교해 보세요.",
      },
      {
        key: "resolution",
        effect: "올리면 기대되는 무게가 커져 더 잘게 나뉩니다.",
        experiment: "삼각형 고리에서 γ를 1과 3으로 두고 비교해 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory: "고유벡터 한 번에 O(반복·(n+|E|))",
      implementation:
        "행렬을 만들지 않고 B와 벡터의 곱만 계산합니다. 다듬을 때는 군집 크기의 제곱만큼 메모리를 씁니다.",
      space: "O(n+|E|), 다듬기 O(n²)",
      cost: "큰 고윳값 둘이 비슷하면 반복이 늘어납니다.",
    },
    implementation: [
      "논문의 거듭제곱법 대신 란초스 반복으로 고유벡터를 구합니다.",
      "다듬기를 끄면 igraph와 같은 방식입니다. 켜면 논문 5장의 노드 옮기기를 더합니다.",
      "해상도 γ는 논문에 없는 확장이며 1이면 원래 모듈성입니다.",
      "간선이 없는 노드는 미소속으로 둡니다.",
      input,
    ],
    comparison: [
      {
        other: "Spectral Clustering",
        difference:
          "스펙트럼 군집화는 라플라시안의 작은 고유벡터를 쓰고 K를 정합니다. 여기서는 모듈성 행렬의 가장 큰 고유벡터를 쓰고 스스로 멈춥니다.",
      },
      {
        other: "Louvain",
        difference:
          "루뱅은 작은 모임을 합쳐 올라가고, 이 방법은 전체를 나눠 내려갑니다.",
      },
    ],
    references: [
      {
        title:
          "Newman (2006), Finding community structure in networks using the eigenvectors of matrices",
        url: "https://doi.org/10.1103/PhysRevE.74.036104",
        note: "모듈성 행렬, 반복 이분, 다듬기",
      },
      {
        title: "같은 논문의 공개본",
        url: "https://arxiv.org/abs/physics/0605087",
        note: "본문",
      },
    ],
    preset: "blobs",
    events: [
      "graph",
      "initialize",
      "eigen",
      "test",
      "split",
      "refine",
      "finish",
    ],
    advanced: [
      "가장 큰 고윳값이 0이면 모듈성을 높이는 이분이 없습니다. 이 성질이 멈춤 규칙이 됩니다.",
      "양의 고윳값이 여럿이면 벡터 하나만 쓰는 이분은 정보를 버립니다. 셋으로 나눠야 하는 그래프에서 차이가 드러납니다.",
    ],
  },
} satisfies Record<MoreId<"community">, Lesson>;
