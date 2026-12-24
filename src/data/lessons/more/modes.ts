import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { modesLessons2 } from "./modes-2";
export const modesLessons = {
  ...modesLessons2,
  "DBSCAN++": {
    purpose:
      "점의 일부에서만 밀도를 재고 나머지는 가장 가까운 핵심점을 따르게 합니다. DBSCAN에서 가장 비싼 이웃 조회를 표본 수만큼으로 줄이면서 비슷한 결과를 얻습니다.",
    analogy:
      "도시의 모든 집을 찾아가는 대신 고루 뽑은 몇 집에서만 동네가 붐비는지 묻고, 나머지 집은 가장 가까운 붐비는 집과 같은 동네로 치는 것과 같습니다.",
    operations: [
      {
        title: "표본 고르기",
        input: "점 n개, 표본 비율, 시드",
        calculation:
          "첫 점을 무작위로 고르고, 이미 뽑힌 점들에서 가장 먼 점을 m개가 될 때까지 더합니다. 무작위 추출을 고를 수도 있습니다.",
        output: "표본 m개",
      },
      {
        title: "표본에서만 밀도 재기",
        input: "표본의 점, 전체 점, ε, MinPts",
        calculation:
          "표본의 점마다 전체 데이터에서 ε 안의 점을 셉니다. MinPts개 이상이면 핵심점입니다.",
        output: "핵심점",
      },
      {
        title: "핵심점 잇기",
        input: "핵심점, ε",
        calculation: "ε 안에 있는 핵심점끼리 이어 이어진 덩어리를 찾습니다.",
        output: "군집의 뼈대",
      },
      {
        title: "나머지 배정",
        input: "핵심점이 아닌 모든 점",
        calculation:
          "가장 가까운 핵심점의 군집을 따릅니다. 그 거리가 ε보다 길면 노이즈입니다.",
        output: "모든 점의 소속",
      },
    ],
    equations: [
      {
        title: "표본에서 찾는 핵심점",
        tex: "C=\\{x\\in S:\\ |\\{y\\in X:\\lVert x-y\\rVert\\le\\varepsilon\\}|\\ge \\mathrm{MinPts}\\}",
        symbols: "X: 전체 점, S: 표본, C: 핵심점, ε: 이웃 반경",
        meaning: "핵심점이 될 후보는 표본뿐이지만, 이웃은 전체 점에서 셉니다.",
        derivation: [
          "표본 안에서만 이웃을 세면 표본 비율만큼 밀도가 낮게 나옵니다.",
          "전체에서 세므로 MinPts의 뜻이 DBSCAN과 같습니다.",
        ],
      },
      {
        title: "조회 횟수",
        tex: "\\underbrace{m\\cdot n}_{\\text{DBSCAN++}}\\ \\le\\ \\underbrace{n\\cdot n}_{\\text{DBSCAN}},\\qquad m=\\lceil s\\,n\\rceil",
        symbols: "m: 표본 수, n: 점의 수, s: 표본 비율",
        meaning: "거리를 재는 횟수가 표본 비율만큼으로 줄어듭니다.",
        derivation: [
          "점 하나의 이웃을 색인 없이 세려면 거리 n개를 잽니다.",
          "DBSCAN은 모든 점에서, 이 방법은 표본 m개에서만 잽니다.",
          "표본 고르기와 마지막 배정도 각각 m·n번을 넘지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 여섯 점, 표본 비율 1/3",
      steps: [
        "점 0, 1, 2, 10, 11, 12에서 ε=2, MinPts=3입니다. 표본은 6 × 1/3 = 2개입니다.",
        "0을 먼저 뽑으면 가장 먼 점은 12입니다. 0 둘레에는 0, 1, 2가, 12 둘레에는 10, 11, 12가 있어 둘 다 핵심점입니다.",
        "두 핵심점의 거리는 12로 ε보다 길어 이어지지 않습니다. 군집은 둘입니다.",
        "나머지 네 점은 가까운 핵심점까지 2를 넘지 않으므로 {0, 1, 2}와 {10, 11, 12}가 됩니다. 밀도는 여섯 번이 아니라 두 번만 쟀습니다.",
      ],
    },
    parameters: [
      {
        key: "fraction",
        effect:
          "작을수록 빠르지만 뼈대의 간격이 벌어져 한 군집이 여러 조각으로 끊길 수 있습니다.",
        experiment: "0.3에서 0.1로 줄이며 초승달이 끊기는 지점을 찾아보세요.",
      },
      {
        key: "epsilon",
        effect:
          "표본 사이의 간격보다 넉넉해야 핵심점이 이어집니다. DBSCAN보다 조금 크게 잡는 편이 안전합니다.",
        experiment:
          "표본 비율을 줄인 뒤 ε를 키워 끊긴 군집을 다시 이어 보세요.",
      },
      {
        key: "minPts",
        effect: "키우면 더 붐비는 곳의 점만 핵심점이 됩니다.",
        experiment: "MinPts를 12로 올려 노이즈가 어디서 생기는지 보세요.",
      },
      {
        key: "initialization",
        effect:
          "가장 먼 점부터 고르면 표본이 고루 퍼지고, 무작위로 고르면 붐비는 곳에 몰립니다.",
        experiment: "같은 비율에서 두 방식을 바꾸며 조각 수를 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(mn), 논문이 권하는 m은 n보다 천천히 커집니다.",
      implementation:
        "표본 고르기, 밀도 재기, 마지막 배정이 각각 거리 m·n개를 잽니다.",
      space: "O(n)",
      cost: "표본 비율이 1이면 DBSCAN과 같은 비용입니다.",
    },
    implementation: [
      "저자의 Python 코드는 밀도용 ε와 연결용 ε를 따로 받지만, 여기서는 하나로 씁니다.",
      "저자의 코드는 표본 수를 p·n^(d/(d+4))로 정합니다. 여기서는 비율 × n으로 바로 정합니다.",
      "저자의 코드는 기본값으로 모든 점을 군집에 넣습니다. 여기서는 ε보다 먼 점을 노이즈로 남기는 선택지를 씁니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 모든 점에서 밀도를 잽니다. 표본 비율이 1이면 핵심점과 노이즈가 DBSCAN과 같고, 두 군집에 닿는 경계점만 다를 수 있습니다.",
      },
      {
        other: "GriDBSCAN",
        difference:
          "GriDBSCAN은 공간을 나눠 같은 답을 빠르게 구하고, DBSCAN++는 밀도를 재는 점을 줄여 근사한 답을 구합니다.",
      },
      {
        other: "K-Center",
        difference:
          "가장 먼 점을 고르는 절차가 같습니다. K-센터에서는 그 점이 군집의 대표이고, 여기서는 밀도를 잴 자리입니다.",
      },
    ],
    references: [
      {
        title:
          "Jang & Jiang (2019), DBSCAN++: Towards fast and scalable density clustering",
        url: "https://proceedings.mlr.press/v97/jang19a.html",
        note: "알고리즘과 표본 수에 대한 통계적 보장",
      },
      {
        title: "저자의 DBSCAN++ 구현",
        url: "https://github.com/jenniferjang/dbscanpp",
        note: "표본 고르기와 배정 규칙 확인",
      },
    ],
    preset: "moons",
    events: [
      "initialize",
      "representatives",
      "density",
      "expand",
      "assign",
      "finish",
    ],
    advanced: [
      "가장 먼 점부터 고르면 이상치도 일찍 뽑힙니다. 이상치는 이웃이 적어 핵심점이 되지 못하므로 결과를 해치지는 않고 표본만 하나 씁니다.",
      "밀도가 낮은 군집일수록 표본 사이의 간격이 커서 먼저 끊깁니다. 밀도 차이가 큰 데이터에서는 비율을 줄이기 어렵습니다.",
    ],
    experimentParams: {
      fraction: 0.3,
      epsilon: 0.09,
      minPts: 6,
      initialization: "kcenter",
    },
  },
  "RNN-DBSCAN": {
    purpose:
      "다른 점들이 나를 이웃으로 꼽은 횟수로 밀도를 잽니다. 거리 문턱이 없어 이웃 수 하나로 밀도가 서로 다른 군집을 함께 찾습니다.",
    analogy:
      "저마다 친한 친구 열 명을 적어 냈을 때, 열 번 넘게 이름이 나온 사람을 모임의 중심으로 보는 것과 같습니다. 큰 도시든 작은 마을이든 기준은 같습니다.",
    operations: [
      {
        title: "이웃 지목하기",
        input: "점 전체, 이웃 수 k",
        calculation: "점마다 가장 가까운 점 k개를 지목합니다.",
        output: "지목 관계",
      },
      {
        title: "지목받은 횟수 세기",
        input: "지목 관계",
        calculation: "k번 이상 지목받은 점을 핵심점으로 둡니다.",
        output: "핵심점",
      },
      {
        title: "군집 넓히기",
        input: "핵심점 하나",
        calculation:
          "그 점이 지목한 이웃과, 그 점을 지목한 핵심점을 군집에 넣고 새 핵심점에서 되풀이합니다.",
        output: "군집과 그 안의 가장 긴 핵심점 연결",
      },
      {
        title: "남은 점 붙이기",
        input: "군집에 들지 못한 점",
        calculation:
          "이웃 가운데 가장 가까운 핵심점까지의 거리가 그 군집의 가장 긴 연결 이하이면 붙이고, 아니면 노이즈로 둡니다.",
        output: "모든 점의 소속",
      },
    ],
    equations: [
      {
        title: "역최근접 이웃과 핵심점",
        tex: "R_k(x)=\\{y:\\ x\\in N_k(y)\\},\\qquad x\\text{ 핵심점}\\iff |R_k(x)|\\ge k",
        symbols: "N_k(y): y의 최근접 이웃 k개, R_k(x): x를 지목한 점들",
        meaning: "많은 점이 나를 가깝다고 꼽을수록 붐비는 곳입니다.",
        derivation: [
          "점마다 k개씩 지목하므로 지목은 모두 nk번입니다.",
          "따라서 지목받은 횟수의 평균은 늘 k입니다.",
          "k를 문턱으로 쓰면 평균 이상으로 지목받은 점이 핵심점입니다.",
        ],
      },
      {
        title: "군집의 밀도",
        tex: "\\mathrm{den}(C)=\\max_{\\substack{x,y\\in C\\text{ 핵심점}\\\\ y\\in N_k(x)}}\\lVert x-y\\rVert",
        symbols:
          "C: 군집, den: 군집 안에서 직접 이어진 핵심점 사이의 최대 거리",
        meaning:
          "군집마다 다른 거리 한도입니다. 남은 점은 이 한도 안에 있어야 붙습니다.",
        derivation: [
          "성긴 군집은 핵심점 사이가 멀어 한도가 크고, 촘촘한 군집은 한도가 작습니다.",
          "DBSCAN의 ε가 군집마다 저절로 정해지는 셈입니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 세 점, k=1",
      steps: [
        "점 0, 1, 3에서 0은 1을, 1은 0을, 3은 1을 지목합니다.",
        "지목받은 횟수는 0이 1번, 1이 2번, 3이 0번입니다. 핵심점은 0과 1입니다.",
        "두 핵심점이 군집을 이루고, 가장 긴 핵심점 연결은 1입니다.",
        "남은 점 3에서 가장 가까운 핵심점 1까지의 거리는 2로 1보다 깁니다. 3은 노이즈입니다.",
      ],
    },
    parameters: [
      {
        key: "neighbors",
        effect:
          "작으면 우연히 생긴 틈에서도 군집이 끊기고, 크면 가까운 군집이 합쳐집니다.",
        experiment: "5, 10, 20으로 바꾸며 군집 수가 멈추는 구간을 찾아보세요.",
      },
    ],
    complexity: {
      theory: "이웃을 구한 뒤 O(nk)",
      implementation:
        "이웃 찾기가 O(n² log n)으로 대부분을 차지하고, 확장은 지목 관계를 한 번씩 훑습니다.",
      space: "O(nk)",
      cost: "이웃 그래프를 한 번 만들면 여러 k를 싸게 시험할 수 있습니다.",
    },
    implementation: [
      "거리가 같은 이웃은 먼저 나온 점을 고릅니다.",
      "가장 긴 연결은 핵심점끼리만 셉니다. 공개된 Python 구현(sklearn-ann)은 경계점까지 세므로 남은 점이 조금 더 많이 붙습니다.",
      "새 군집의 첫 점은 앞선 군집의 경계점을 가져올 수 있습니다. 핵심점은 옮겨 가지 않습니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 정해진 거리 안의 점을 세고, 이 방법은 순위로 셉니다. 매개변수가 둘에서 하나로 줄어듭니다.",
      },
      {
        other: "SNN Clustering",
        difference:
          "SNN은 두 점이 이웃을 얼마나 함께 가졌는지를, 이 방법은 한 점이 몇 번 지목됐는지를 봅니다.",
      },
      {
        other: "HDBSCAN",
        difference:
          "HDBSCAN은 모든 밀도 수준을 계층으로 만든 뒤 고르고, 이 방법은 이웃 수 하나로 한 번에 나눕니다.",
      },
    ],
    references: [
      {
        title:
          "Bryant & Cios (2018), RNN-DBSCAN: A Density-Based Clustering Algorithm Using Reverse Nearest Neighbor Density Estimates",
        url: "https://doi.org/10.1109/TKDE.2017.2787640",
        note: "알고리즘 원 논문",
      },
      {
        title: "sklearn-ann의 RnnDBSCAN",
        url: "https://github.com/scikit-learn-contrib/sklearn-ann",
        note: "검증에 쓴 Python 구현",
      },
      {
        title: "matlab-rnn-dbscan",
        url: "https://github.com/tvannoy/matlab-rnn-dbscan",
        note: "군집 밀도의 정의를 확인한 MATLAB 구현",
      },
    ],
    preset: "density",
    events: ["initialize", "neighbors", "core", "expand", "assign", "finish"],
    advanced: [
      "점마다 똑같이 k개를 지목하므로, 군집의 가장자리에 있는 점은 안쪽 점보다 덜 지목됩니다. 촘촘한 군집의 가장자리가 노이즈로 남는 까닭입니다.",
      "가느다란 띠에서는 우연한 틈 하나가 지목 관계를 끊습니다. k를 키우면 이어지지만 그만큼 옆 군집과도 가까워집니다.",
    ],
    experimentParams: { neighbors: 10 },
  },
  "Multi Density DBSCAN": {
    purpose:
      "촘촘한 점부터 군집을 키우며 군집마다 다른 밀도 한도를 씁니다. 전체에 하나뿐인 ε 대신, 지금까지 모인 점들의 평균 간격이 기준이 됩니다.",
    analogy:
      "가장 붐비는 자리에서 모임을 시작해, 지금 모인 사람들의 평균 간격보다 두 배 넘게 떨어져 선 사람은 다른 모임으로 보는 것과 같습니다.",
    operations: [
      {
        title: "간격 재기",
        input: "점 전체, 이웃 수 k",
        calculation: "점마다 가까운 이웃 k개까지의 평균 거리를 구합니다.",
        output: "점마다의 평균 간격",
      },
      {
        title: "출발점 고르기",
        input: "아직 군집에 들지 않은 점",
        calculation: "평균 간격이 가장 짧은 점에서 새 군집을 시작합니다.",
        output: "점 하나짜리 군집",
      },
      {
        title: "이웃 넣기",
        input: "군집 구성원의 이웃",
        calculation:
          "간격이 짧은 이웃부터 살펴, 군집 평균 간격의 허용 배수 이내이면 넣고 평균을 고칩니다.",
        output: "커진 군집, 새 한도",
      },
      {
        title: "작은 군집 풀기",
        input: "더 자라지 않는 군집",
        calculation:
          "최소 크기보다 작으면 노이즈로 돌리고, 다음으로 촘촘한 점에서 다시 시작합니다.",
        output: "군집과 노이즈",
      },
    ],
    equations: [
      {
        title: "점의 평균 간격",
        tex: "d(x)=\\frac1k\\sum_{y\\in N_k(x)}\\lVert x-y\\rVert",
        symbols: "N_k(x): x의 최근접 이웃 k개, d: 평균 간격",
        meaning: "작을수록 촘촘한 곳에 있는 점입니다.",
        derivation: [
          "이웃 하나의 거리만 보면 우연에 흔들립니다.",
          "k개의 평균을 쓰면 둘레의 간격이 고르게 반영됩니다.",
        ],
      },
      {
        title: "군집에 들어올 조건",
        tex: "d(x)\\le v\\cdot\\bar d(C),\\qquad \\bar d(C\\cup\\{x\\})=\\bar d(C)+\\frac{d(x)-\\bar d(C)}{|C|+1}",
        symbols: "v: 허용 배수, C: 지금 군집, d̄(C): 구성원의 평균 간격",
        meaning: "한도가 군집의 밀도를 따라 움직입니다.",
        derivation: [
          "합은 |C|·d̄(C)이고, x가 들어오면 d(x)만큼 늘어납니다.",
          "|C|+1로 나누어 정리하면 위의 식이 됩니다.",
          "군집이 커질수록 한 점이 평균을 바꾸는 폭이 줄어 한도가 안정됩니다.",
        ],
      },
    ],
    numerical: {
      title: "간격이 다른 세 점씩, k=2, 허용 배수 2",
      steps: [
        "점 0, 1, 2, 10, 13, 16의 평균 간격은 1.5, 1, 1.5, 4.5, 3, 4.5입니다. 예를 들어 10은 (3+6)/2 = 4.5입니다.",
        "가장 촘촘한 1에서 시작합니다. 한도는 2 × 1 = 2이고, 0의 1.5가 들어옵니다. 평균은 1.25가 됩니다.",
        "한도 2.5 안에 2의 1.5가 들어와 {0, 1, 2}가 됩니다.",
        "남은 점 가운데 13이 가장 촘촘합니다. 한도는 2 × 3 = 6이므로 4.5인 10과 16이 들어와 {10, 13, 16}이 됩니다.",
      ],
    },
    parameters: [
      {
        key: "neighbors",
        effect:
          "작으면 간격이 우연에 흔들리고, 군집 크기보다 크면 다른 군집까지의 거리가 섞입니다.",
        experiment: "4와 20을 비교해 촘촘한 군집이 어떻게 달라지는지 보세요.",
      },
      {
        key: "upperThreshold",
        effect:
          "크면 밀도가 다른 이웃 군집까지 삼키고, 1에 가까우면 가장자리를 버립니다.",
        experiment: "2에서 2.5로 올려 두 군집이 합쳐지는지 확인하세요.",
      },
      {
        key: "minSize",
        effect: "가장자리에 남은 몇 점이 따로 군집이 되는 것을 막습니다.",
        experiment: "2로 낮춰 자투리 군집이 어디서 생기는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²)",
      implementation:
        "이웃 찾기에 O(n² log n)이 들고, 대기열은 넣을 때마다 다시 정렬합니다.",
      space: "O(nk)",
      cost: "거리 계산이 대부분이고 군집을 키우는 과정은 가볍습니다.",
    },
    implementation: [
      "원 논문의 본문은 확인하지 못했고, ClustPy 구현의 규칙을 읽고 같은 결과가 나오는지 견주었습니다.",
      "최소 군집 크기와, 풀린 점이 뒤의 군집에 다시 들어갈 수 있다는 점도 ClustPy를 따릅니다.",
      "간격이 같으면 먼저 나온 점을 앞세웁니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN의 ε는 데이터 전체에 하나이고, 여기서는 한도가 군집마다 다르며 자라는 동안에도 바뀝니다.",
      },
      {
        other: "LSDBC",
        difference:
          "LSDBC의 한도는 출발점의 반경으로 고정되고, 여기서는 구성원의 평균을 따라 움직입니다.",
      },
      {
        other: "OPTICS",
        difference:
          "OPTICS는 밀도 구조를 순서로 펼쳐 보여 주고 추출은 따로 합니다. 이 방법은 곧바로 군집을 냅니다.",
      },
    ],
    references: [
      {
        title: "Ashour & Sunoallah (2011), Multi Density DBSCAN",
        url: "https://link.springer.com/chapter/10.1007/978-3-642-23878-9_53",
        note: "알고리즘 원 논문",
      },
      {
        title: "ClustPy",
        url: "https://github.com/collinleiber/ClustPy",
        note: "검증에 쓴 MultiDensityDBSCAN 구현",
      },
    ],
    preset: "density",
    events: [
      "initialize",
      "neighbors",
      "rank",
      "core",
      "expand",
      "prune",
      "finish",
    ],
    advanced: [
      "촘촘한 군집을 먼저 끝내므로, 뒤에 자라는 성긴 군집이 촘촘한 군집을 삼키지 못합니다.",
      "밀도가 서서히 낮아지는 데이터에서는 평균이 함께 끌려 올라가 끊을 자리가 생기지 않습니다.",
    ],
    experimentParams: { neighbors: 10, upperThreshold: 2, minSize: 8 },
  },
  FDBSCAN: {
    purpose:
      "위치에 오차가 있는 점을 확률로 다뤄 밀도 군집을 찾습니다. 점마다 있을 수 있는 자리를 여럿 뽑아, 핵심점일 확률과 서로 닿을 확률이 기준을 넘는지 봅니다.",
    analogy:
      "안개 속의 배들을 볼 때, 위치가 흐릿한 배 몇 척이 두 선단 사이에 떠 있다고 해서 두 선단을 하나로 부르지 않는 것과 같습니다.",
    operations: [
      {
        title: "가까울 확률 재기",
        input: "두 점의 위치와 오차, ε",
        calculation:
          "두 점에서 있을 수 있는 자리를 s개씩 뽑아, s²쌍 가운데 거리가 ε 이하인 쌍의 비율을 셉니다.",
        output: "점의 쌍마다 확률",
      },
      {
        title: "핵심점일 확률",
        input: "한 점과 다른 점들이 가까울 확률",
        calculation:
          "ε 안에 MinPts개 이상 있을 확률을 한 점씩 더해 가며 계산합니다.",
        output: "점마다 핵심점일 확률",
      },
      {
        title: "닿을 확률",
        input: "핵심점 o, 다른 점 p",
        calculation:
          "p를 빼고도 o 둘레에 MinPts−1개 이상 있을 확률에, o와 p가 가까울 확률을 곱합니다.",
        output: "o에서 p로 닿을 확률",
      },
      {
        title: "군집 넓히기",
        input: "두 확률, 확률 기준",
        calculation:
          "핵심점일 확률이 기준 이상인 점에서 시작해, 닿을 확률이 기준 이상인 점을 계속 넣습니다.",
        output: "군집과 노이즈",
      },
    ],
    equations: [
      {
        title: "핵심점일 확률",
        tex: "P_{\\text{core}}(o)=\\sum_{\\substack{A\\subseteq D\\\\|A|\\ge \\mu}}\\ \\prod_{p\\in A}P_{po}\\prod_{p\\in D\\setminus A}(1-P_{po})",
        symbols: "D: 점 전체, μ: MinPts, P_po: p와 o의 거리가 ε 이하일 확률",
        meaning: "ε 안에 μ개 이상이 모이는 모든 경우의 확률을 더한 값입니다.",
        derivation: [
          "점들의 오차가 서로 독립이라고 보면 한 경우의 확률은 곱으로 나뉩니다.",
          "모든 부분집합을 나열하면 2ⁿ가지이지만, ‘지금까지 정확히 c개’일 확률만 들고 점을 하나씩 더하면 됩니다.",
          "점 p를 더할 때 f(c) ← f(c)(1−P_po) + f(c−1)P_po로 고칩니다.",
        ],
      },
      {
        title: "닿을 확률",
        tex: "P_{\\text{reach}}(p\\mid o)=P_{\\text{core}}^{\\,\\mu-1,\\,D\\setminus\\{p\\}}(o)\\cdot P_{po}",
        symbols: "o: 핵심점 후보, p: 닿으려는 점, D∖{p}: p를 뺀 점 전체",
        meaning: "o가 핵심점이면서 p가 그 안에 있을 확률입니다.",
        derivation: [
          "p가 o의 ε 안에 있다면 p가 이미 한 자리를 채웁니다.",
          "따라서 나머지에서 μ−1개만 있으면 o는 핵심점입니다.",
          "p와 나머지 점은 독립이므로 두 확률을 곱합니다.",
        ],
      },
    ],
    numerical: {
      title: "이웃 둘이 0.8과 0.5의 확률로 가까울 때",
      steps: [
        "o 자신은 늘 셉니다. MinPts=2이면 둘 중 하나만 가까우면 되므로 핵심점일 확률은 1 − 0.2 × 0.5 = 0.9입니다.",
        "MinPts=3이면 둘 다 가까워야 하므로 0.8 × 0.5 = 0.4입니다.",
        "MinPts=2에서 첫 이웃을 빼면 필요한 수는 1이고 o 자신이 채웁니다. 닿을 확률은 1 × 0.8 = 0.8입니다.",
        "둘째 이웃에 닿을 확률은 1 × 0.5 = 0.5입니다. 기준이 0.6이면 첫 이웃만 군집에 듭니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect:
          "오차보다 작으면 흐릿한 점은 어떤 점과도 가까울 확률이 낮아집니다.",
        experiment: "ε를 0.12로 키워 흐릿한 점들이 언제 다리를 놓는지 보세요.",
      },
      {
        key: "minPts",
        effect: "클수록 핵심점일 확률이 내려갑니다.",
        experiment: "3과 8을 비교해 확률 막대가 어떻게 바뀌는지 보세요.",
      },
      {
        key: "threshold",
        effect: "높이면 확실한 연결만 남고, 낮추면 흐릿한 점까지 이어집니다.",
        experiment: "0.5에서 0.1로 낮춰 두 무리가 이어지는지 보세요.",
      },
      {
        key: "sampleSize",
        effect: "확률의 눈금을 정합니다. 20이면 한 쌍을 400번 비교합니다.",
        experiment: "3으로 줄이고 시드를 바꾸며 결과가 흔들리는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²s²)에 확률 합산 O(n²·MinPts)",
      implementation:
        "뽑은 자리의 범위가 ε보다 멀리 떨어진 쌍은 건너뜁니다. 닿을 확률은 가까울 확률이 기준 이상인 쌍에서만 계산합니다.",
      space: "O(n² + ns)",
      cost: "오차가 클수록 건너뛸 수 있는 쌍이 줄어 느려집니다.",
    },
    implementation: [
      "마지막 열을 위치 오차의 표준편차로 읽고, 모든 방향으로 같은 정규분포에서 자리를 뽑습니다. 화면의 원은 표준편차의 두 배입니다.",
      "두 확률의 정의는 논문 원문을 보지 못하고 알려진 설명에 따라 적었습니다. ELKI 구현은 쌍의 확률만 기준과 비교하는 더 단순한 방식입니다.",
      "아무 점에도 기준 확률로 닿지 못하는 핵심점은 군집을 열지 않고 노이즈로 둡니다. 이 구현에서 정한 규칙입니다.",
      "오차가 0이면 핵심점과 노이즈가 DBSCAN과 같습니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 기록된 위치를 그대로 믿습니다. 기본 데이터에서 같은 ε와 MinPts를 쓰면 흐릿한 점들이 다리가 되어 두 무리가 하나로 합쳐집니다.",
      },
      {
        other: "GMM",
        difference:
          "GMM의 확률은 점이 어느 군집에서 나왔는지에 대한 것이고, 여기서는 점의 위치 자체에 대한 것입니다.",
      },
    ],
    references: [
      {
        title:
          "Kriegel & Pfeifle (2005), Density-based clustering of uncertain data",
        url: "https://dl.acm.org/doi/10.1145/1081870.1081955",
        note: "알고리즘 원 논문",
      },
      {
        title: "ELKI의 FDBSCANNeighborPredicate",
        url: "https://github.com/elki-project/elki",
        note: "표본 비교와 건너뛰기 규칙을 확인한 구현",
      },
    ],
    preset: "bridge",
    events: ["initialize", "distance", "core", "expand", "assign", "finish"],
    advanced: [
      "흐릿한 점 하나하나는 가까울 확률이 낮아도, 여럿이 모이면 핵심점일 확률은 높아질 수 있습니다. 그래도 어느 한 점에 닿을 확률이 낮으면 군집은 이어지지 않습니다.",
      "뽑은 자리를 여러 쌍에서 함께 쓰므로 쌍의 확률 추정은 서로 독립이 아닙니다. 표본 수를 늘리면 이 차이도 줄어듭니다.",
    ],
    experimentParams: {
      epsilon: 0.07,
      minPts: 5,
      threshold: 0.5,
      sampleSize: 20,
    },
    experimentDataset: {
      kind: "numeric",
      featureNames: ["가로 위치", "세로 위치", "위치 오차"],
      values: [
        [0.2, 0.3, 0.01],
        [0.23, 0.32, 0.01],
        [0.18, 0.34, 0.01],
        [0.24, 0.28, 0.01],
        [0.21, 0.36, 0.01],
        [0.26, 0.34, 0.01],
        [0.4, 0.42, 0.1],
        [0.5, 0.5, 0.1],
        [0.6, 0.58, 0.1],
        [0.76, 0.66, 0.01],
        [0.79, 0.68, 0.01],
        [0.74, 0.7, 0.01],
        [0.8, 0.64, 0.01],
        [0.77, 0.72, 0.01],
        [0.82, 0.7, 0.01],
      ],
    },
  },
} satisfies Record<MoreId<"modes">, Lesson>;
