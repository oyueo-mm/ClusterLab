import type { Lesson } from "../types";

const neighbors = {
  key: "neighbors" as const,
  effect:
    "점 데이터를 그래프로 바꿀 때 각 점에서 이을 이웃 수입니다. 많이 이으면 모임이 커집니다.",
  experiment: "이웃 수를 4와 15로 두고 모임 수를 비교해 보세요.",
};
const input =
  "점 데이터는 한쪽이라도 가까운 이웃이면 잇는 kNN 그래프로 바꾸고, 간선 무게는 모두 1로 둡니다.";

export const communityLessons2 = {
  Paris: {
    purpose:
      "함께 뽑힐 확률이 높은 노드부터 합쳐 계층을 만듭니다. 작은 모임과 큰 모임을 한 덴드로그램에서 함께 볼 수 있습니다.",
    analogy:
      "간선 하나를 눈감고 집어 양 끝의 이름을 적습니다. 두 사람이 우연보다 훨씬 자주 함께 적히면 같은 모임입니다. 자주 함께 적히는 순서대로 묶어 갑니다.",
    operations: [
      {
        title: "쌍의 거리",
        input: "군집 둘과 사이 간선",
        calculation:
          "따로 뽑힐 확률의 곱을 함께 뽑힐 확률로 나눕니다. 함께 자주 뽑힐수록 가깝습니다.",
        output: "거리",
      },
      {
        title: "사슬 잇기",
        input: "군집 하나",
        calculation: "가장 가까운 군집으로 계속 옮겨 갑니다.",
        output: "점점 짧아지는 거리의 사슬",
      },
      {
        title: "서로 가까우면 합치기",
        input: "사슬의 마지막 둘",
        calculation:
          "서로가 서로에게 가장 가까우면 합치고 간선 무게를 더합니다.",
        output: "새 군집",
      },
      {
        title: "계층 자르기",
        input: "모든 병합",
        calculation: "거리순으로 다시 세우고 K개가 남는 곳에서 자릅니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "노드 쌍 표본의 거리",
        tex: "d(a,b)=\\frac{p(a)\\,p(b)}{p(a,b)}=\\frac{w_aw_b}{w_{ab}\\,w}",
        symbols:
          "wₐ: 군집 a에 달린 간선 무게의 합, wₐb: a와 b 사이 간선 무게, w: 모든 노드의 무게 합",
        meaning: "1보다 작으면 우연보다 자주 함께 뽑히는 쌍입니다.",
        derivation: [
          "무게에 비례해 간선 방향 하나를 뽑으면 양 끝이 a와 b일 확률은 p(a,b)=wₐb/w입니다.",
          "한 끝만 보면 p(a)=wₐ/w입니다.",
          "두 식을 나누면 w 하나가 남습니다.",
        ],
      },
      {
        title: "합친 군집까지의 거리",
        tex: "d(a\\cup b,c)=\\Bigl(\\frac{p(a)}{p(a\\cup b)}\\frac{1}{d(a,c)}+\\frac{p(b)}{p(a\\cup b)}\\frac{1}{d(b,c)}\\Bigr)^{-1}",
        symbols: "a, b: 합친 두 군집, c: 다른 군집",
        meaning:
          "두 거리의 가중 조화평균이므로 더 가까운 쪽보다 가까워지지 않습니다.",
        derivation: [
          "p(a∪b)=p(a)+p(b)이고 p(a∪b,c)=p(a,c)+p(b,c)입니다.",
          "이 값을 거리 식에 넣어 정리합니다.",
          "합쳐도 거리가 줄지 않으므로 사슬 방법이 전체 최솟값 탐색과 같은 계층을 줍니다.",
        ],
      },
    ],
    numerical: {
      title: "한 줄로 이은 네 노드",
      steps: [
        "A–B의 무게는 3, B–C는 1, C–D는 3입니다. 노드의 무게는 3, 4, 4, 3이고 모두 더해 14입니다.",
        "A와 B의 거리는 3·4/(3·14) ≈ 0.286, B와 C는 4·4/(1·14) ≈ 1.143입니다.",
        "A와 B를 합치고 C와 D를 합칩니다. 둘 다 거리 0.286입니다.",
        "두 군집의 무게는 7씩이라 마지막 거리는 7·7/(1·14)=3.5입니다. K=2이면 여기서 자릅니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "같은 계층을 다른 높이에서 자릅니다. 병합 순서는 그대로입니다.",
        experiment:
          "두 단계 그래프에서 K를 6과 3으로 두어 작은 모임과 큰 모임을 번갈아 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory: "성긴 그래프에서 보통 O(|E|)에 가까움",
      implementation:
        "군집마다 이어진 군집과 무게만 들고 있어 거리 행렬을 만들지 않습니다.",
      space: "O(n+|E|)",
      cost: "이웃이 많은 군집이 사슬에 오를 때마다 그 이웃을 모두 훑습니다.",
    },
    implementation: [
      "노드 자신에게 이어진 간선은 뺍니다.",
      "거리가 같으면 사슬의 앞 군집을, 그다음 번호가 작은 군집을 고릅니다.",
      "서로 이어지지 않은 덩어리는 합치지 않습니다. 저자의 코드는 무한대 거리로 합칩니다.",
      "거리가 가장 크게 뛰는 K는 참고 값으로만 보여 줍니다.",
      input,
    ],
    comparison: [
      {
        other: "Louvain",
        difference:
          "루뱅은 해상도 하나에서 분할 하나를 줍니다. 파리의 병합 거리 역수는 두 군집을 합칠 만한 해상도의 상한이라 모든 해상도를 한 번에 봅니다.",
      },
      {
        other: "NN-Chain HAC",
        difference:
          "같은 사슬 방법을 쓰지만 점 사이 거리가 아니라 간선에서 얻은 확률의 비를 씁니다.",
      },
    ],
    references: [
      {
        title:
          "Bonald, Charpentier, Galland & Hollocou (2018), Hierarchical Graph Clustering using Node Pair Sampling",
        url: "https://arxiv.org/abs/1806.01664",
        note: "거리의 정의와 줄지 않는 성질",
      },
      {
        title: "Paris 저자 코드",
        url: "https://github.com/tbonald/paris",
        note: "사슬 구현과 비긴 거리의 처리",
      },
    ],
    preset: "blobs",
    events: ["graph", "initialize", "visit", "merge", "extract"],
    advanced: [
      "해상도 γ의 모듈성은 두 군집을 합칠 때 d(a,b) < 1/γ이면 오르고 아니면 내립니다.",
      "첫 병합은 간선 몇 개로 정해지므로, 바깥과 우연히 많이 이어진 노드 하나가 엉뚱한 모임에 일찍 붙을 수 있습니다.",
    ],
  },
  COPRA: {
    purpose:
      "이웃의 소속 계수를 평균 내어 겹치는 모임을 찾습니다. 한 노드가 가질 수 있는 이름의 수를 v로 제한합니다.",
    analogy:
      "사람마다 어느 모임에 얼마나 속하는지를 합이 1인 비율로 적습니다. 매일 모두가 동시에 친구들의 비율을 평균 내어 새로 적고, 너무 작은 비율은 지웁니다.",
    operations: [
      {
        title: "자기 이름",
        input: "그래프",
        calculation: "노드마다 자기 이름을 계수 1로 가집니다.",
        output: "이름과 소속 계수",
      },
      {
        title: "이웃 평균",
        input: "이웃의 이름과 계수",
        calculation: "이름마다 이웃의 계수를 더해 이웃 수로 나눕니다.",
        output: "새 계수",
      },
      {
        title: "작은 계수 지우기",
        input: "새 계수, 최대 소속 수 v",
        calculation:
          "1/v보다 작은 이름을 지우고 합이 1이 되게 다시 나눕니다. 모두 지워지면 가장 큰 이름 하나를 남깁니다.",
        output: "많아야 v개의 이름",
      },
      {
        title: "멈출 때 알기",
        input: "이름별 노드 수",
        calculation:
          "이름의 종류가 그대로인 동안 이름별 최소 노드 수를 기억하고, 그 값이 변하지 않으면 멈춥니다.",
        output: "마지막 소속",
      },
      {
        title: "모임 정리",
        input: "이름별 노드",
        calculation:
          "다른 모임에 통째로 든 모임을 지우고 끊어진 모임은 나눕니다.",
        output: "겹칠 수 있는 모임",
      },
    ],
    equations: [
      {
        title: "소속 계수 갱신",
        tex: "b_t(c,x)=\\frac{\\sum_{y\\in N(x)}w_{xy}\\,b_{t-1}(c,y)}{\\sum_{y\\in N(x)}w_{xy}}",
        symbols:
          "b(c,x): 노드 x가 이름 c에 속하는 정도, N(x): x의 이웃, wₓᵧ: 간선 무게",
        meaning: "이웃이 속한 만큼 나도 속하게 됩니다.",
        derivation: [
          "이웃마다 계수의 합이 1입니다.",
          "가중 평균을 내도 합은 1로 유지됩니다.",
          "모든 노드가 앞 회차의 값만 보고 함께 바뀝니다.",
        ],
      },
      {
        title: "남기는 이름",
        tex: "b_t(c,x)\\ge\\frac1v",
        symbols: "v: 한 노드가 가질 수 있는 이름의 최대 수",
        meaning: "계수가 1/v보다 작은 소속은 버립니다.",
        derivation: [
          "계수의 합이 1이므로 1/v 이상인 이름은 많아야 v개입니다.",
          "v=1이면 계수가 1인 이름만 남으므로 거의 늘 가장 큰 이름 하나를 고르게 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "이웃이 넷인 노드, v=3",
      steps: [
        "이웃 셋은 이름 1, 1, 3을 계수 1로 가지고, 나머지 하나는 이름 1과 2를 절반씩 가집니다.",
        "평균은 이름 1이 2.5/4=0.625, 이름 2가 0.125, 이름 3이 0.25입니다.",
        "1/3보다 작은 2와 3을 지우고 다시 나누면 이름 1만 계수 1로 남습니다.",
        "v=2이고 이웃 둘이 서로 다른 이름이면 0.5와 0.5라 둘 다 남습니다.",
      ],
    },
    parameters: [
      {
        key: "level",
        effect:
          "올리면 한 노드가 더 많은 모임에 속할 수 있지만 이름 하나가 전체로 퍼지기도 쉽습니다.",
        experiment: "v를 1, 3, 8로 바꾸며 겹친 노드의 수를 세어 보세요.",
      },
      {
        key: "iterations",
        effect: "스스로 멈추지 못할 때 끊는 한도입니다.",
        experiment: "3으로 줄여 이름이 덜 퍼진 결과를 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory: "한 회차 O(v·|E|·log(v·|E|/n))",
      implementation: "회차마다 간선을 양쪽에서 한 번씩 보고 이름을 더합니다.",
      space: "O(nv+|E|)",
      cost: "보통 열 번 남짓한 회차에 멈춥니다.",
    },
    implementation: [
      "멈춤 규칙과 정리 순서는 논문을 따랐습니다. 논문 원문은 직접 보지 못했고, 공개된 두 구현과 논문 요약으로 확인했습니다.",
      "평균에 간선 무게를 씁니다. 무게가 모두 1이면 원래 식과 같습니다.",
      "최대 회차를 두었고, 노드 하나뿐인 모임은 미소속으로 둡니다.",
      input,
    ],
    comparison: [
      {
        other: "Label Propagation",
        difference:
          "이름을 하나만 가지면 이름 전파와 같은 생각입니다. COPRA는 이름마다 계수를 두고 모든 노드를 함께 바꿉니다.",
      },
      {
        other: "SLPA",
        difference:
          "SLPA는 지나온 이름의 횟수로 겹침을 판단하고, COPRA는 지금 이웃의 평균만 봅니다.",
      },
    ],
    references: [
      {
        title:
          "Gregory (2010), Finding overlapping communities in networks by label propagation",
        url: "https://doi.org/10.1088/1367-2630/12/10/103018",
        note: "소속 계수와 멈춤 규칙",
      },
      {
        title: "같은 논문의 공개본",
        url: "https://arxiv.org/abs/0910.5516",
        note: "본문",
      },
    ],
    preset: "blobs",
    events: ["graph", "initialize", "assign", "visit", "prune", "finish"],
    advanced: [
      "기준 1/v이 모든 노드에 똑같아, 어떤 노드는 한 모임에 어떤 노드는 여러 모임에 속하는 그래프에서 알맞은 v를 고르기 어렵습니다.",
      "모든 노드가 동시에 바뀌므로 이분 그래프에서는 두 이름이 자리를 맞바꾸며 흔들릴 수 있습니다. 이름별 최소 크기를 보는 멈춤 규칙이 이런 경우도 끝냅니다.",
    ],
  },
  LFM: {
    purpose:
      "노드 하나에서 시작해 적합도가 오르는 동안 모임을 키웁니다. 이미 다른 모임에 든 노드도 다시 들어올 수 있어 겹침이 생깁니다.",
    analogy:
      "한 사람이 모임을 만들고 회원을 모읍니다. 회원끼리 많이 알고 바깥사람은 적게 아는 사람을 먼저 부릅니다. 들어온 뒤에 겉도는 사람은 내보냅니다. 다른 모임의 회원인지는 묻지 않습니다.",
    operations: [
      {
        title: "시작 노드",
        input: "아직 모임이 없는 노드",
        calculation: "그 가운데 하나를 무작위로 고릅니다.",
        output: "노드 하나짜리 모임",
      },
      {
        title: "가장 좋은 이웃 넣기",
        input: "모임과 닿은 이웃",
        calculation:
          "이웃마다 넣었을 때의 적합도를 구해 가장 많이 오르는 노드를 넣습니다.",
        output: "커진 모임",
      },
      {
        title: "겉도는 회원 빼기",
        input: "모임의 회원",
        calculation: "뺐을 때 적합도가 오르는 회원을 내보냅니다.",
        output: "다듬은 모임",
      },
      {
        title: "모두 덮을 때까지",
        input: "모임이 없는 노드",
        calculation:
          "넣을 이웃이 없으면 모임을 확정하고, 남은 노드에서 다시 시작합니다.",
        output: "겹칠 수 있는 모임들",
      },
    ],
    equations: [
      {
        title: "모임의 적합도",
        tex: "f(G)=\\frac{k_{\\text{in}}}{(k_{\\text{in}}+k_{\\text{out}})^{\\alpha}}",
        symbols:
          "k_in: 모임 안 간선 무게의 두 배, k_out: 바깥으로 나가는 간선 무게, α: 모임 크기를 정하는 값",
        meaning: "안쪽 연결이 전체 연결에서 차지하는 비율입니다.",
        derivation: [
          "안쪽 간선은 양 끝에서 한 번씩 세어 두 배가 됩니다.",
          "α=1이면 안쪽 연결의 비율 그대로입니다.",
          "α를 키우면 연결이 많은 큰 모임일수록 분모가 빨리 커져 불리합니다.",
        ],
      },
      {
        title: "노드의 적합도",
        tex: "f_i=f(G\\cup\\{i\\})-f(G\\setminus\\{i\\})",
        symbols: "G: 지금 모임, i: 넣거나 뺄 노드",
        meaning: "양수이면 모임에 두는 편이 낫고 음수이면 빼는 편이 낫습니다.",
        derivation: [
          "바깥 노드라면 넣은 뒤에서 지금 값을 뺀 것입니다.",
          "안쪽 노드라면 지금 값에서 뺀 뒤의 값을 뺀 것입니다.",
        ],
      },
    ],
    numerical: {
      title: "간선 하나로 이은 두 삼각형, α=1",
      steps: [
        "A에서 시작합니다. B를 넣으면 안쪽 2, 바깥 2라 적합도는 2/4=0.5입니다.",
        "C를 넣으면 안쪽 6, 바깥 1이라 6/7 ≈ 0.857입니다.",
        "건너편 D까지 넣으면 안쪽 8, 바깥 2라 0.8로 내려갑니다.",
        "더 넣을 노드가 없어 {A, B, C}가 한 모임입니다. 남은 노드에서 시작하면 {D, E, F}를 얻습니다.",
      ],
    },
    parameters: [
      {
        key: "alpha",
        effect:
          "작으면 모임이 커지고 크면 작아집니다. 0.5 밑에서는 흔히 전체가 한 모임이 됩니다.",
        experiment:
          "두 단계 그래프에서 α를 0.8과 1.3으로 두고 큰 모임과 작은 모임을 비교해 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory: "최악 O(n²·log n)",
      implementation:
        "노드마다 모임으로 들어가는 무게를 들고 있어 적합도를 바로 구합니다.",
      space: "O(모임 크기의 합+|E|)",
      cost: "모임이 클수록 넣을 때마다 빼 볼 회원이 많아집니다.",
    },
    implementation: [
      "비기면 번호가 작은 노드를 고릅니다. 적합도가 그대로인 이웃은 넣지 않습니다.",
      "똑같은 모임이 다시 나오면 목록에 넣지 않습니다. 거의 같은 모임은 그대로 남습니다.",
      "여러 α를 훑어 안정된 단계를 찾는 계층 분석은 넣지 않았습니다.",
      input,
    ],
    comparison: [
      {
        other: "OSLOM",
        difference:
          "OSLOM은 노드를 넣을 때 우연일 확률을 따집니다. LFM은 안쪽 연결의 비율만 봅니다.",
      },
      {
        other: "Louvain",
        difference:
          "루뱅은 그래프 전체의 모듈성을 높이는 분할을 찾고, LFM은 모임 하나의 적합도만 높입니다.",
      },
    ],
    references: [
      {
        title:
          "Lancichinetti, Fortunato & Kertész (2009), Detecting the overlapping and hierarchical community structure in complex networks",
        url: "https://doi.org/10.1088/1367-2630/11/3/033015",
        note: "적합도와 자연 모임",
      },
      {
        title: "같은 논문의 공개본",
        url: "https://arxiv.org/abs/0802.1218",
        note: "본문",
      },
      {
        title: "CDlib: lfm",
        url: "https://cdlib.readthedocs.io/en/v0.2.6/reference/cd_algorithms/algs/cdlib.algorithms.lfm.html",
        note: "α의 범위 안내",
      },
    ],
    preset: "blobs",
    events: ["graph", "initialize", "expand", "prune", "extract", "finish"],
    advanced: [
      "모든 노드에서 자연 모임을 구하면 시작 순서의 영향이 사라지지만 계산이 크게 늘어납니다.",
      "모임이 없는 무작위 그래프에서도 큰 모임 여럿이 서로 거의 겹친 채로 나옵니다.",
    ],
  },
  MCODE: {
    purpose:
      "그래프에서 유난히 촘촘한 덩어리만 골라냅니다. 단백질 상호작용망에서 함께 일하는 분자 복합체를 찾으려고 만든 방법입니다.",
    analogy:
      "넓은 광장에서 서로 모두 아는 작은 무리를 찾습니다. 주변이 가장 촘촘한 사람에게서 시작해, 비슷하게 촘촘한 곳에 있는 사람만 따라가며 무리를 넓힙니다.",
    operations: [
      {
        title: "노드 점수",
        input: "노드와 그 이웃",
        calculation:
          "둘레에서 k가 가장 큰 k-코어를 찾아 그 밀도에 k를 곱합니다.",
        output: "노드마다 점수",
      },
      {
        title: "복합체 넓히기",
        input: "점수가 가장 높은 안 쓴 노드",
        calculation:
          "시작 점수에서 허용 폭만큼 낮은 점수까지 이웃을 따라가며 넣습니다.",
        output: "복합체 후보",
      },
      {
        title: "거르기",
        input: "복합체 후보",
        calculation:
          "서로 두 번 이상 이어진 부분이 없는 후보를 버리고, 원하면 한 줄로 매달린 노드를 자릅니다.",
        output: "복합체",
      },
      {
        title: "둘레 붙이기",
        input: "복합체, 둘레 밀도 기준",
        calculation:
          "선택하면 둘레가 충분히 촘촘한 이웃을 붙입니다. 이때 한 노드가 두 복합체에 들 수 있습니다.",
        output: "넓힌 복합체",
      },
      {
        title: "순위 매기기",
        input: "복합체",
        calculation: "밀도에 노드 수를 곱한 점수로 줄을 세웁니다.",
        output: "복합체 순위",
      },
    ],
    equations: [
      {
        title: "노드 점수",
        tex: "w(v)=k\\cdot D(K_v),\\qquad D(K)=\\frac{2|E_K|}{|K|(|K|-1)}",
        symbols:
          "Kᵥ: v의 둘레에서 k가 가장 큰 k-코어, D: 밀도, E_K: K 안의 간선",
        meaning: "서로 많이 이어지고 빈틈이 적은 곳에 있는 노드가 높습니다.",
        derivation: [
          "k-코어는 모든 노드가 안에서 k번 이상 이어진 가장 큰 부분입니다.",
          "이어진 수가 적은 노드를 되풀이해 지우면 얻습니다.",
          "이웃이 많기만 한 허브는 코어가 얕아 점수가 낮습니다.",
        ],
      },
      {
        title: "넣는 조건",
        tex: "w(u)>(1-p)\\,w(s)",
        symbols: "s: 시작 노드, u: 넣어 볼 이웃, p: 점수 허용 폭",
        meaning: "시작 노드와 비슷하게 촘촘한 곳에만 들어갑니다.",
        derivation: [
          "p=0이면 시작 노드보다 점수가 높은 이웃만 넣습니다.",
          "p를 키우면 덜 촘촘한 둘레까지 넓어집니다.",
        ],
      },
    ],
    numerical: {
      title: "모두 이어진 네 노드와 매달린 하나",
      steps: [
        "A, B, C, D는 서로 모두 이어지고 E는 D에만 이어집니다.",
        "A의 둘레는 3-코어이고 밀도가 1이라 점수는 3입니다. D도 E를 지우면 같은 코어라 3입니다.",
        "E의 둘레는 D–E 하나뿐인 1-코어라 점수는 1입니다.",
        "A에서 시작하면 기준은 0.8·3=2.4입니다. B, C, D는 들어오고 E는 빠집니다.",
        "복합체 점수는 밀도 1에 노드 4개를 곱해 4입니다.",
      ],
    },
    parameters: [
      {
        key: "fraction",
        effect: "올리면 점수가 더 낮은 이웃까지 들어와 복합체가 커집니다.",
        experiment: "0.05와 0.6으로 두고 복합체의 크기를 비교해 보세요.",
      },
      {
        key: "selection",
        effect:
          "매달린 노드를 자르거나 둘레를 붙여 가장자리를 바꿉니다. 붙일 때만 복합체가 겹칠 수 있습니다.",
        experiment: "둘레 붙이기로 바꿔 미소속 노드가 줄어드는지 보세요.",
      },
      {
        key: "densityThreshold",
        effect: "낮추면 성긴 곳의 이웃까지 붙입니다.",
        experiment: "둘레 붙이기를 고르고 0.2와 0.7을 비교해 보세요.",
      },
      neighbors,
    ],
    complexity: {
      theory: "O(n·|E|·h³), h는 평균 이웃 수",
      implementation: "점수를 구할 때 노드마다 둘레의 k-코어를 다시 찾습니다.",
      space: "O(n+|E|)",
      cost: "점수 계산이 대부분이고 복합체를 넓히는 일은 노드마다 한 번입니다.",
    },
    implementation: [
      "둘레에는 노드 자신을 넣고, 밀도는 자기 자신과의 간선을 세지 않습니다.",
      "둘레 붙이기는 이웃 노드의 둘레 전체 밀도를 기준과 비교합니다.",
      "간선 가중치는 쓰지 않습니다. 원하는 노드에서 직접 시작하는 방식은 없습니다.",
      input,
    ],
    comparison: [
      {
        other: "Markov Clustering (MCL)",
        difference:
          "MCL은 모든 노드를 나눕니다. MCODE는 촘촘한 곳만 뽑고 나머지는 남겨 둡니다.",
      },
      {
        other: "Clique Percolation",
        difference:
          "클리크 퍼컬레이션은 완전히 이어진 부분을 요구합니다. MCODE는 밀도 점수를 써 간선 몇 개가 빠져도 됩니다.",
      },
    ],
    references: [
      {
        title:
          "Bader & Hogue (2003), An automated method for finding molecular complexes in large protein interaction networks",
        url: "https://doi.org/10.1186/1471-2105-4-2",
        note: "점수, 넓히기, 후처리",
      },
      {
        title: "Bader Lab: MCODE",
        url: "https://baderlab.org/Software/MCODE",
        note: "저자 연구실의 프로그램 안내",
      },
    ],
    preset: "blobs",
    events: [
      "graph",
      "density",
      "core",
      "expand",
      "prune",
      "extract",
      "refine",
      "finish",
    ],
    advanced: [
      "노드를 한 번만 쓰므로 먼저 시작한 복합체가 경계의 노드를 가져갑니다.",
      "점수가 노드마다 조금씩 다른 성긴 모임에서는 한 모임이 토막 나고 많은 노드가 빠집니다.",
    ],
  },
  "Link Communities": {
    purpose:
      "노드 대신 간선을 묶어 겹치는 모임을 드러냅니다. 간선은 한 모임에만 속해도 노드는 자기 간선이 속한 모든 모임에 속합니다.",
    analogy:
      "한 사람은 가족이면서 동료이지만, 두 사람 사이의 관계는 보통 가족이거나 동료 가운데 하나입니다. 사람 대신 관계를 나누면 겹침이 저절로 풀립니다.",
    operations: [
      {
        title: "간선 쌍의 유사도",
        input: "노드 하나를 나누는 두 간선",
        calculation: "나누지 않는 두 끝 노드의 이웃이 얼마나 겹치는지 셉니다.",
        output: "간선 쌍마다 유사도",
      },
      {
        title: "간선 합치기",
        input: "유사도",
        calculation:
          "가장 닮은 쌍부터 간선 묶음을 합칩니다. 유사도가 같은 쌍은 함께 합칩니다.",
        output: "간선의 계층",
      },
      {
        title: "분할 밀도",
        input: "단계마다의 간선 묶음",
        calculation:
          "묶음이 나무에서 완전 그래프까지 얼마나 가까운지를 간선 수로 평균합니다.",
        output: "단계별 밀도",
      },
      {
        title: "가장 높은 곳에서 자르기",
        input: "단계별 밀도",
        calculation:
          "밀도가 가장 높은 단계를 고르고 간선 묶음을 노드 모임으로 읽습니다.",
        output: "겹치는 모임",
      },
    ],
    equations: [
      {
        title: "간선의 유사도",
        tex: "S(e_{ik},e_{jk})=\\frac{|n_+(i)\\cap n_+(j)|}{|n_+(i)\\cup n_+(j)|}",
        symbols: "k: 두 간선이 나누는 노드, n₊(i): 노드 i와 i의 이웃",
        meaning: "나머지 두 끝이 같은 무리에 있으면 두 간선도 닮았습니다.",
        derivation: [
          "나누는 노드 k는 빼고 두 끝만 봅니다. k가 허브여도 영향이 없습니다.",
          "두 이웃 집합의 자카드 유사도를 구합니다.",
          "나누는 노드가 없는 간선 쌍은 비교하지 않습니다.",
        ],
      },
      {
        title: "분할 밀도",
        tex: "D=\\frac{2}{M}\\sum_c m_c\\frac{m_c-(n_c-1)}{(n_c-2)(n_c-1)}",
        symbols:
          "M: 전체 간선 수, m_c: 묶음 c의 간선 수, n_c: 묶음 c가 닿는 노드 수",
        meaning: "묶음마다 나무이면 0, 완전 그래프이면 1인 밀도의 평균입니다.",
        derivation: [
          "노드 n개를 잇는 데 필요한 최소 간선은 n−1개, 최대는 n(n−1)/2개입니다.",
          "지금 간선 수가 그 사이 어디인지를 0과 1 사이로 나타냅니다.",
          "간선 수로 가중해 평균하면 위의 식이 됩니다. 노드 둘인 묶음은 0으로 둡니다.",
        ],
      },
    ],
    numerical: {
      title: "노드 하나를 나누는 두 삼각형",
      steps: [
        "삼각형 {A, B, C}와 {C, D, E}가 C를 나눕니다.",
        "A–C와 B–C는 A와 B의 이웃이 똑같아 유사도가 1입니다. A–B와 A–C는 {A, B, C}와 전체를 비교해 3/5=0.6입니다.",
        "A–C와 C–D는 A와 D가 C만 나누어 1/5=0.2입니다.",
        "0.6까지 합치면 삼각형 둘이 되고, 삼각형마다 간선 3개, 노드 3개라 D=(2/6)·(1.5+1.5)=1입니다.",
        "여기서 자르면 C의 간선은 두 묶음에 둘씩 들어가므로 C는 두 모임에 속합니다.",
      ],
    },
    parameters: [neighbors],
    complexity: {
      theory: "O(P·log P), P는 노드를 나누는 간선 쌍의 수",
      implementation:
        "모든 쌍을 정렬하고 합집합 찾기로 합치며 밀도를 고쳐 갑니다.",
      space: "O(P+|E|)",
      cost: "연결이 d개인 노드 하나가 쌍 d(d−1)/2개를 만들어 허브가 비용을 좌우합니다.",
    },
    implementation: [
      "간선 가중치를 쓰지 않습니다. 논문에는 가중치를 쓰는 확장이 있습니다.",
      "밀도가 같으면 저자의 코드처럼 더 합친 쪽을 고릅니다.",
      "간선 하나뿐인 묶음은 모임으로 치지 않습니다. 그런 간선만 가진 노드는 미소속입니다.",
      "노드의 색은 자기 간선이 묶음마다 몇 개씩 있는지에 따라 섞입니다.",
      input,
    ],
    comparison: [
      {
        other: "Clique Percolation",
        difference:
          "클리크 퍼컬레이션은 클리크 크기를 정해야 합니다. 간선 군집화는 분할 밀도로 자를 곳을 스스로 정합니다.",
      },
      {
        other: "SLINK",
        difference: "똑같이 최단 연결로 합치지만 점이 아니라 간선을 합칩니다.",
      },
    ],
    references: [
      {
        title:
          "Ahn, Bagrow & Lehmann (2010), Link communities reveal multiscale complexity in networks",
        url: "https://doi.org/10.1038/nature09182",
        note: "간선 유사도와 분할 밀도",
      },
      {
        title: "같은 논문의 공개본",
        url: "https://arxiv.org/abs/0903.3178",
        note: "본문",
      },
      {
        title: "저자 코드 linkcomm",
        url: "https://github.com/bagrow/linkcomm",
        note: "결과를 비교한 구현",
      },
    ],
    preset: "blobs",
    events: ["graph", "initialize", "merge", "extract", "finish"],
    advanced: [
      "두 모임에 함께 속한 두 노드가 서로 이어지면 그 간선이 양쪽 묶음을 잇는 다리가 되어, 최단 연결에서는 두 모임이 일찍 합쳐질 수 있습니다.",
      "분할 밀도는 모듈성과 달리 묶음 안만 보므로 그래프 크기에 따른 해상도 한계가 없습니다. 대신 성긴 그래프에서 작은 묶음을 아주 많이 만듭니다.",
    ],
  },
} satisfies Record<string, Lesson>;
