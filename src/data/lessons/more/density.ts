import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { densityStreamLessons } from "./density-2";
export const densityLessons: Record<MoreId<"density">, Lesson> = {
  ...densityStreamLessons,
  "SNN Clustering": {
    purpose:
      "두 점이 함께 아는 이웃의 수로 밀도를 재어 군집을 찾습니다. 거리의 절댓값을 쓰지 않으므로, 촘촘한 군집과 성긴 군집을 같은 기준으로 다룰 수 있습니다.",
    analogy:
      "두 사람이 얼마나 가까이 사는지보다 친한 친구를 몇 명이나 함께 두었는지로 같은 모임인지 판단하는 것과 같습니다.",
    operations: [
      {
        title: "이웃 목록 만들기",
        input: "점 전체, 이웃 수 k",
        calculation: "점마다 가장 가까운 k개를 적습니다. 자신은 넣지 않습니다.",
        output: "점별 이웃 목록",
      },
      {
        title: "공유 이웃 세기",
        input: "이웃 목록",
        calculation:
          "서로를 목록에 적은 쌍만 잇고, 두 목록에 함께 있는 점을 셉니다.",
        output: "공유 이웃 그래프",
      },
      {
        title: "핵심점 고르기",
        input: "그래프, 공유 이웃 문턱, MinPts",
        calculation:
          "문턱에 못 미치는 연결을 버리고, 남은 연결이 MinPts개 이상인 점을 찾습니다.",
        output: "핵심점",
      },
      {
        title: "핵심점 잇기",
        input: "핵심점, 남은 연결",
        calculation: "강하게 연결된 핵심점을 같은 군집으로 모읍니다.",
        output: "군집의 뼈대",
      },
      {
        title: "나머지 점 붙이기",
        input: "핵심점이 아닌 점",
        calculation:
          "가장 강하게 이어진 핵심점의 군집을 따릅니다. 그런 핵심점이 없으면 노이즈입니다.",
        output: "군집과 노이즈",
      },
    ],
    equations: [
      {
        title: "공유 이웃 유사도",
        tex: "s(p,q)=\\begin{cases}|N_k(p)\\cap N_k(q)| & p\\in N_k(q),\\ q\\in N_k(p)\\\\ 0 & \\text{그 밖}\\end{cases}",
        symbols: "N_k(p): p에서 가장 가까운 점 k개의 집합",
        meaning: "서로를 이웃으로 꼽은 두 점이 함께 아는 이웃의 수입니다.",
        derivation: [
          "한쪽만 이웃으로 꼽은 쌍은 밀도가 다른 곳에 걸친 경우가 많아 0으로 둡니다.",
          "거리 대신 개수를 쓰므로 데이터 전체를 늘이거나 줄여도 값이 같습니다.",
        ],
      },
      {
        title: "SNN 밀도",
        tex: "\\rho(p)=\\bigl|\\{q\\ne p: s(p,q)\\ge \\varepsilon\\}\\bigr|",
        symbols: "ε: 공유 이웃 문턱, ρ(p): p에 남은 연결의 수",
        meaning: "ρ(p)가 MinPts 이상이면 핵심점입니다.",
        derivation: [
          "DBSCAN의 반경 안 점의 수를 유사도 문턱을 넘는 점의 수로 바꾼 것입니다.",
          "s는 k를 넘지 못하므로 ρ도 k 이하입니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 일곱 점, k=2, 문턱 1, MinPts 2",
      steps: [
        "점 0, 1, 2, 5, 10, 11, 12에서 0의 이웃은 {1, 2}, 1의 이웃은 {0, 2}, 2의 이웃은 {1, 0}입니다.",
        "0과 1은 서로를 적었고 함께 아는 이웃은 2 하나이므로 유사도가 1입니다. 5는 2와 1을 적었지만 2와 1의 목록에는 5가 없어 연결이 없습니다.",
        "0, 1, 2는 연결이 둘씩이라 모두 핵심점입니다. 10, 11, 12도 같습니다. 군집은 {0, 1, 2}와 {10, 11, 12}이고 5는 노이즈입니다.",
      ],
    },
    parameters: [
      {
        key: "neighbors",
        effect:
          "k가 작으면 작은 틈에서도 군집이 갈라지고, 크면 이웃 군집이 이어집니다.",
        experiment:
          "k를 바꿀 때 공유 이웃 문턱도 k의 절반 가까이로 함께 옮겨 보세요.",
      },
      {
        key: "epsilon",
        effect: "문턱을 올리면 약한 연결이 먼저 끊어집니다.",
        experiment: "다리로 이어진 군집에서 문턱을 하나씩 올려 보세요.",
      },
      {
        key: "minPts",
        effect: "올리면 핵심점이 줄고 노이즈가 늘어납니다.",
        experiment: "SNN 밀도 막대의 기준선이 어느 점을 가르는지 확인하세요.",
      },
    ],
    complexity: {
      theory: "O(n²), 공간 색인이 있으면 이웃 탐색이 줄어듭니다.",
      implementation: "모든 쌍의 거리를 재고 정렬해 이웃 k개를 뽑습니다.",
      space: "O(nk)",
      cost: "공유 이웃은 서로 이웃인 쌍에서만 세므로 최대 nk/2쌍입니다.",
    },
    implementation: [
      "거리가 같으면 번호가 작은 점을 먼저 이웃으로 적습니다.",
      "연결 무게는 공유 이웃의 개수입니다. 이웃 순위에 따라 무게를 다르게 주는 변형은 넣지 않았습니다.",
      "MinPts는 자신을 뺀 연결 수와 비교합니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 고정 반경 안의 점을 세고, SNN은 이웃을 나눈 정도를 셉니다.",
      },
      {
        other: "ROCK",
        difference:
          "ROCK도 공통 이웃을 세지만 병합 계층을 만들고 군집 수를 미리 정합니다.",
      },
    ],
    references: [
      {
        title:
          "Ertöz, Steinbach & Kumar (2003), Finding Clusters of Different Sizes, Shapes, and Densities in Noisy, High Dimensional Data",
        url: "https://doi.org/10.1137/1.9781611972733.5",
        note: "공유 이웃 유사도와 핵심점 기반 군집화",
      },
      {
        title: "저자 공개본 (University of Minnesota)",
        url: "https://www-users.cse.umn.edu/~kumar001/papers/SIAM_snn.pdf",
        note: "단계별 절차",
      },
    ],
    preset: "blobs",
    events: ["neighbors", "graph", "prune", "core", "expand", "assign"],
    advanced: [
      "고차원에서는 거리들이 서로 비슷해지지만, 이웃의 순서는 비교적 안정되어 공유 이웃이 더 믿을 만합니다.",
      "문턱을 k에 가깝게 두면 군집이 조각나고, 0에 가깝게 두면 상호 k-이웃 그래프의 연결 성분과 비슷해집니다.",
    ],
    experimentParams: { neighbors: 3, epsilon: 1, minPts: 1 },
  },
  DENCLUE: {
    purpose:
      "점마다 밀도가 높아지는 쪽으로 올라가, 같은 봉우리에 닿은 점을 묶습니다. 밀도를 하나의 식으로 다루기 때문에 군집의 모양을 등고선으로 읽을 수 있습니다.",
    analogy:
      "안개 낀 산에서 모두가 오르막으로만 걷습니다. 같은 꼭대기에서 만난 사람이 한 무리이고, 낮은 언덕에서 멈춘 사람은 외톨이입니다.",
    operations: [
      {
        title: "밀도 함수 만들기",
        input: "점 전체, 커널 폭 h",
        calculation: "점마다 가우시안 언덕을 놓고 모두 더합니다.",
        output: "어디서나 값을 구할 수 있는 밀도",
      },
      {
        title: "언덕 오르기",
        input: "점의 위치",
        calculation:
          "모든 점의 영향력을 무게로 삼은 평균 위치로 옮기기를 멈출 때까지 되풀이합니다.",
        output: "오른 길과 봉우리",
      },
      {
        title: "낮은 봉우리 거르기",
        input: "봉우리의 밀도, 최소 밀도 ξ",
        calculation: "봉우리의 밀도가 ξ보다 낮으면 거기에 닿은 점을 버립니다.",
        output: "노이즈",
      },
      {
        title: "능선으로 잇기",
        input: "남은 봉우리",
        calculation:
          "밀도가 ξ 아래로 내려가지 않는 길이 있으면 두 봉우리를 합칩니다.",
        output: "임의 모양의 군집",
      },
    ],
    equations: [
      {
        title: "커널 밀도",
        tex: "\\hat f(x)=\\frac{1}{n(2\\pi h^2)^{d/2}}\\sum_{i=1}^{n}\\exp\\!\\left(-\\frac{\\lVert x-x_i\\rVert^2}{2h^2}\\right)",
        symbols: "h: 커널 폭, d: 차원, xᵢ: i번째 점",
        meaning: "점들의 영향력을 평균한 밀도입니다. 전체를 적분하면 1입니다.",
        derivation: [
          "가우시안 하나를 적분하면 (2πh²)^{d/2}이므로 그 값으로 나눕니다.",
          "점이 n개이므로 다시 n으로 나눕니다.",
        ],
      },
      {
        title: "한 걸음",
        tex: "x^{(t+1)}=\\frac{\\sum_i K_h(x^{(t)}-x_i)\\,x_i}{\\sum_i K_h(x^{(t)}-x_i)}",
        symbols: "K_h: 위 식의 지수 부분, x⁽ᵗ⁾: t번째 위치",
        meaning: "가까운 점에 무게를 더 준 평균으로 옮깁니다.",
        derivation: [
          "밀도의 기울기를 0으로 놓고 x에 대해 정리하면 이 식의 고정점이 됩니다.",
          "가우시안에서는 이렇게 옮긴 뒤의 밀도가 옮기기 전보다 작아지지 않습니다. 보폭을 따로 정할 필요가 없습니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 두 점 0과 1, h=1",
      steps: [
        "0에서 시작하면 두 점의 무게는 1과 e^{−0.5}=0.6065입니다. 다음 위치는 0.6065/1.6065=0.3775입니다.",
        "반대쪽 1에서 시작한 점도 대칭으로 움직여 둘 다 0.5에서 멈춥니다.",
        "평면에서 0.5의 밀도는 e^{−1/8}/(2π)=0.1405입니다. ξ=0.1이면 군집 하나, ξ=0.2이면 둘 다 노이즈입니다.",
      ],
    },
    parameters: [
      {
        key: "bandwidth",
        effect: "h를 키우면 언덕이 뭉개져 봉우리 수가 줄어듭니다.",
        experiment:
          "h를 0.01씩 바꾸며 봉우리 수가 오래 유지되는 구간을 찾아보세요.",
      },
      {
        key: "densityThreshold",
        effect: "ξ를 올리면 능선이 끊겨 군집이 갈라지고 노이즈가 늘어납니다.",
        experiment: "점선 등고선이 몇 조각인지와 군집 수를 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(n²T), T: 평균 걸음 수",
      implementation: "걸음마다 모든 점의 영향력을 더합니다.",
      space: "O(n)과 화면에 남기는 경로",
      cost: "원 논문은 점이 있는 격자 칸만 살펴 가까운 점의 영향만 더합니다.",
    },
    implementation: [
      "걸음이 h의 만분의 일보다 짧아지면 멈춥니다. 끝점끼리 h의 십분의 일 안이면 같은 봉우리로 봅니다.",
      "능선은 6h 안에 있는 데이터 점과 봉우리를 선분으로 이어 찾습니다. 선분 위의 밀도를 h/4 간격 이하로 검사합니다.",
      "밀도는 적분이 1이 되도록 맞췄습니다. 그래서 ξ는 데이터의 좌표 단위에 따라 달라집니다.",
    ],
    comparison: [
      {
        other: "Mean Shift",
        difference:
          "한 걸음의 계산은 같습니다. DENCLUE는 낮은 봉우리를 노이즈로 버리고 능선으로 이어진 봉우리를 합칩니다.",
      },
      {
        other: "DBSCAN",
        difference:
          "DBSCAN의 이웃 수는 반경에서 뚝 끊기지만, 여기서는 영향력이 거리에 따라 매끄럽게 줄어듭니다.",
      },
    ],
    references: [
      {
        title:
          "Hinneburg & Keim (1998), An Efficient Approach to Clustering in Large Multimedia Databases with Noise",
        url: "https://www.aaai.org/Papers/KDD/1998/KDD98-009.pdf",
        note: "영향 함수, 밀도 끌개, 임의 모양 군집",
      },
      {
        title:
          "Hinneburg & Gabriel (2007), DENCLUE 2.0: Fast Clustering Based on Kernel Density Estimation",
        url: "https://link.springer.com/doi/10.1007/978-3-540-74825-0_7",
        note: "보폭이 스스로 정해지는 언덕 오르기",
      },
    ],
    preset: "blobs",
    events: ["density", "move", "merge", "finish"],
    advanced: [
      "ξ=0이면 모든 봉우리가 하나로 이어집니다. 봉우리마다 군집을 두려면 ξ를 봉우리 사이 골짜기보다 높게 둡니다.",
      "오르는 길에서는 밀도가 줄지 않으므로, 밀도가 ξ 이상인 점은 언제나 자기 봉우리와 이어져 있습니다.",
    ],
    experimentParams: { bandwidth: 0.08, densityThreshold: 0.5 },
  },
  LSDBC: {
    purpose:
      "가장 촘촘한 점에서 시작해, 그 밀도의 일정 비율까지만 군집을 넓힙니다. 기준이 군집마다 따로 정해지므로 밀도가 다른 군집을 함께 찾습니다.",
    analogy:
      "마을마다 한가운데 집들의 간격을 먼저 재고, 간격이 그 두 배가 될 때까지만 같은 마을로 치는 것과 같습니다.",
    operations: [
      {
        title: "국소 반경 재기",
        input: "점 전체, 이웃 수 k",
        calculation: "점마다 k번째 이웃까지의 거리를 구합니다.",
        output: "작을수록 촘촘한 반경",
      },
      {
        title: "촘촘한 순서로 세우기",
        input: "점별 반경",
        calculation: "반경이 작은 점부터 정렬합니다.",
        output: "검사 순서",
      },
      {
        title: "출발점 찾기",
        input: "아직 군집이 없는 점",
        calculation:
          "이웃 k개 가운데 자신보다 촘촘한 점이 없으면 밀도 봉우리로 봅니다.",
        output: "새 군집의 출발점",
      },
      {
        title: "군집 넓히기",
        input: "출발점의 반경, α",
        calculation:
          "반경이 허용 한계 안인 점의 이웃을 차례로 넣습니다. 한계를 넘은 점은 넣되 더 넓히지 않습니다.",
        output: "군집과 경계점",
      },
    ],
    equations: [
      {
        title: "허용 반경",
        tex: "\\varepsilon(q)\\le 2^{\\alpha/d}\\,\\varepsilon(p)",
        symbols: "p: 출발점, q: 넓히는 점, ε: k번째 이웃까지의 거리, d: 차원",
        meaning: "출발점보다 너무 성긴 점에서는 확장을 멈춥니다.",
        derivation: [
          "반경 ε인 공의 부피는 ε의 d제곱에 비례하므로 밀도는 k/ε^d에 비례합니다.",
          "q의 밀도가 p의 밀도의 2^{−α}배 이상이라는 조건을 ε에 대해 풀면 위 식입니다.",
        ],
      },
      {
        title: "밀도 봉우리",
        tex: "\\varepsilon(p)\\le\\min_{q\\in N_k(p)}\\varepsilon(q)",
        symbols: "N_k(p): p에서 가장 가까운 점 k개의 집합",
        meaning: "이웃 가운데 가장 촘촘한 점만 군집을 시작합니다.",
        derivation: [
          "비탈에 있는 점은 더 촘촘한 이웃이 있어 조건을 어깁니다.",
          "따라서 이미 자란 군집의 가장자리에서 새 군집이 생기지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 다섯 점, k=2, α=2",
      steps: [
        "점 0, 1, 2, 3, 8의 반경은 차례로 2, 1, 1, 2, 6입니다. 평면에 놓았으므로 d=2이고 허용 배수는 2^{2/2}=2입니다.",
        "가장 촘촘한 1에서 시작해 이웃 0과 2를 넣습니다. 한계는 1×2=2이고, 2의 이웃인 3도 들어옵니다. 네 점의 반경이 모두 2 이하라 모두 핵심점입니다.",
        "8의 이웃 3과 2가 더 촘촘하므로 8은 출발점이 되지 못하고 노이즈로 남습니다. α=1이면 한계가 1.414로 줄어 0과 3은 경계점이 됩니다.",
      ],
    },
    parameters: [
      {
        key: "neighbors",
        effect: "k가 작으면 우연한 봉우리가 많아져 군집이 갈라집니다.",
        experiment: "출발점의 수가 군집 수와 같은지 보며 k를 늘려 보세요.",
      },
      {
        key: "alpha",
        effect:
          "α를 키우면 더 성긴 곳까지 넓어져 이웃 군집을 삼킬 수 있습니다.",
        experiment: "정렬된 반경에서 기준선이 어디까지 올라가는지 비교하세요.",
      },
    ],
    complexity: {
      theory: "이웃을 구한 뒤 O(nk)",
      implementation:
        "이웃은 모든 쌍의 거리를 정렬해 구하므로 O(n² log n)입니다.",
      space: "O(nk)",
      cost: "점마다 이웃 목록을 한 번만 훑습니다.",
    },
    implementation: [
      "반경이 같으면 번호가 작은 점을 먼저 봅니다.",
      "출발점이 되지 못한 점은 노이즈로 두었다가, 나중 군집이 닿으면 그 군집에 넣습니다.",
      "차원 d는 데이터의 열 수를 그대로 씁니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 반경 하나를 전체에 쓰지만, LSDBC는 출발점마다 허용 반경을 다시 정합니다.",
      },
      {
        other: "OPTICS",
        difference:
          "OPTICS는 여러 밀도를 한 순서에 담아 나중에 자르고, LSDBC는 바로 군집을 냅니다.",
      },
    ],
    references: [
      {
        title: "Biçici & Yuret (2007), Locally Scaled Density Based Clustering",
        url: "https://doi.org/10.1007/978-3-540-71618-1_82",
        note: "국소 척도와 밀도 봉우리에서의 확장",
      },
      {
        title: "저자의 C 구현",
        url: "https://github.com/ai-ku/lsdbc",
        note: "매개변수 k와 α",
      },
      {
        title: "ELKI LSDBC",
        url: "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/dbscan/LSDBC.java",
        note: "확장 규칙 대조. 코드는 옮기지 않았습니다.",
      },
    ],
    preset: "blobs",
    events: ["neighbors", "rank", "core", "expand", "visit"],
    advanced: [
      "촘촘한 군집부터 자라므로 맞닿은 경계점은 촘촘한 쪽이 먼저 가져갑니다.",
      "밀도가 한쪽으로 고르게 옅어지는 데이터에는 뚜렷한 봉우리가 없어, 어디서 끊길지는 α가 정합니다.",
    ],
    experimentParams: { neighbors: 3, alpha: 3 },
  },
  DeLiClu: {
    purpose:
      "가장 가까운 쌍을 차례로 이어, 반경을 정하지 않고 밀도 순서를 만듭니다. OPTICS와 같은 도달 거리를 얻으면서 최대 반경이라는 까다로운 입력을 없앱니다.",
    analogy:
      "전깃줄을 놓을 때 이미 연결된 집에서 가장 짧은 선 하나만 골라 잇는 일을 되풀이하는 것과 같습니다. 먼 동네는 상자째 뒤로 미뤄 둡니다.",
    operations: [
      {
        title: "상자 나무 쌓기",
        input: "점 전체",
        calculation:
          "가까운 점끼리 상자에 담고, 상자를 다시 큰 상자에 담습니다.",
        output: "R-트리",
      },
      {
        title: "핵심 거리 재기",
        input: "점, MinPts",
        calculation:
          "자신을 포함해 MinPts번째로 가까운 점까지의 거리를 잽니다.",
        output: "점별 핵심 거리",
      },
      {
        title: "가장 가까운 쌍 꺼내기",
        input: "상자 쌍과 점 쌍의 우선순위 큐",
        calculation:
          "상자 쌍이 나오면 열어 안쪽 쌍을 넣습니다. 점 쌍이 나오면 그 점을 순서에 잇습니다.",
        output: "다음 점과 도달 거리",
      },
      {
        title: "열린 쌍 다시 넣기",
        input: "방금 이은 점",
        calculation:
          "이미 연 상자 쌍 가운데 이 점이 든 것을 찾아, 이 점에서 나가는 쌍을 큐에 넣습니다.",
        output: "갱신된 큐",
      },
      {
        title: "순서 자르기",
        input: "도달 거리, 절단 높이",
        calculation:
          "절단 높이를 넘는 막대에서 군집을 끊습니다. 순서는 그대로입니다.",
        output: "군집과 노이즈",
      },
    ],
    equations: [
      {
        title: "도달 거리",
        tex: "\\operatorname{reach}(p\\leftarrow q)=\\max\\{\\operatorname{core}(q),\\ \\lVert p-q\\rVert\\}",
        symbols: "q: 이미 이은 점, p: 기다리는 점, core(q): q의 핵심 거리",
        meaning:
          "아주 가까운 점들의 차이를 핵심 거리로 눌러 우연한 사슬을 줄입니다.",
        derivation: [
          "q가 핵심점이 되려면 반경이 적어도 core(q)여야 합니다.",
          "p가 그 반경 안에 들려면 두 점 사이 거리도 넘어야 하므로 둘 중 큰 값입니다.",
        ],
      },
      {
        title: "상자 쌍의 하한",
        tex: "\\operatorname{mindist}(A,B)\\le\\min_{q\\in A,\\,p\\in B}\\operatorname{reach}(p\\leftarrow q)",
        symbols: "A: 이은 점이 든 상자, B: 기다리는 점이 든 상자",
        meaning:
          "큐에서 점 쌍이 먼저 나오면 열지 않은 상자에 더 가까운 쌍이 없습니다.",
        derivation: [
          "상자 사이의 최단 거리는 안쪽 어떤 두 점의 거리보다도 길지 않습니다.",
          "도달 거리는 거리보다 짧지 않으므로 같은 하한이 성립합니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 네 점, MinPts 2",
      steps: [
        "점 0, 1, 3, 10의 핵심 거리는 자신을 포함한 두 번째 거리이므로 1, 1, 2, 7입니다.",
        "0에서 시작합니다. 1까지는 max(1, 1)=1이라 먼저 잇습니다. 3까지는 1에서 max(1, 2)=2, 10까지는 3에서 max(2, 7)=7입니다.",
        "도달 거리는 ∞, 1, 2, 7입니다. 높이 3에서 자르면 {0, 1, 3}이 군집이고, 핵심 거리가 7인 10은 노이즈입니다.",
      ],
    },
    parameters: [
      {
        key: "minPts",
        effect: "키우면 막대가 매끄러워지고 작은 골짜기가 사라집니다.",
        experiment: "MinPts 2와 10에서 골짜기 수를 비교하세요.",
      },
      {
        key: "threshold",
        effect: "높이를 낮추면 성긴 군집이 먼저 노이즈로 바뀝니다.",
        experiment:
          "한 높이로는 밀도가 다른 세 군집을 모두 온전히 얻기 어렵다는 점을 확인하세요.",
      },
    ],
    complexity: {
      theory: "최악 O(n² log n)",
      implementation:
        "상자 쌍을 연 만큼만 거리를 재므로 군집이 떨어져 있을수록 적게 잽니다.",
      space: "큐와 연 상자 쌍 기록으로 최악 O(n²)",
      cost: "‘잰 거리’는 순서를 만들 때의 수이며, 핵심 거리를 구할 때의 n²번은 뺀 값입니다.",
    },
    implementation: [
      "상자 하나에 점이나 상자를 여섯 개까지 담습니다. 원 논문의 디스크용 R*-트리를 메모리에 한 번에 쌓는 R-트리로 바꾸었습니다.",
      "핵심 거리는 k-이웃 조인 대신 전수 탐색으로 구합니다.",
      "도달 거리가 같은 점이 여럿이면 어느 것을 먼저 이어도 되므로, 다른 구현과 순서가 다를 수 있습니다.",
      "절단은 원 논문의 순서에 색을 입히려고 더한 단계입니다.",
    ],
    comparison: [
      {
        other: "OPTICS",
        difference:
          "OPTICS는 최대 반경 안에서만 이웃을 찾고, DeLiClu는 가장 가까운 쌍을 골라 반경 없이 순서를 완성합니다.",
      },
      {
        other: "HDBSCAN",
        difference:
          "HDBSCAN은 두 점의 핵심 거리를 모두 쓰고, 한 높이가 아니라 안정성으로 군집을 고릅니다.",
      },
    ],
    references: [
      {
        title:
          "Achtert, Böhm & Kröger (2006), DeLi-Clu: Boosting Robustness, Completeness, Usability, and Efficiency of Hierarchical Clustering by a Closest Pair Ranking",
        url: "https://doi.org/10.1007/11731139_16",
        note: "최근접 쌍 순위와 열린 쌍의 재삽입",
      },
      {
        title: "ELKI DeLiClu",
        url: "https://elki-project.github.io/releases/current/doc/elki/clustering/optics/DeLiClu.html",
        note: "알고리즘 설명과 매개변수",
      },
    ],
    preset: "blobs",
    events: ["grid", "core", "visit", "expand", "extract"],
    advanced: [
      "MinPts를 1로 두면 핵심 거리가 0이 되어 단일 연결 계층과 같아집니다.",
      "덴드로그램은 순서에 쓴 연결을 짧은 것부터 합쳐 그린 것입니다. 점이 150개를 넘으면 그리지 않습니다.",
    ],
    experimentParams: { minPts: 3, threshold: 0.12 },
  },
};
