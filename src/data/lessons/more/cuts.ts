import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { cutsLessons2 } from "./cuts-2";
export const cutsLessons = {
  ...cutsLessons2,
  "Border-Peeling": {
    purpose:
      "가장자리의 점을 한 껍질씩 벗겨 군집의 중심부를 드러냅니다. 벗긴 점은 가까운 안쪽 점에 이어 두었다가 중심부의 군집을 따르게 합니다.",
    analogy:
      "양파를 겉에서부터 벗기면 맞닿아 있던 두 양파의 심이 따로 남습니다. 벗긴 껍질마다 어느 심에서 나왔는지 실로 이어 두는 것과 같습니다.",
    operations: [
      {
        title: "촘촘함 재기",
        input: "남은 점, 이웃 수 k",
        calculation:
          "점마다 가까운 이웃 k개를 지목합니다. 지목은 멀수록 약하고, 많이 지목받은 점일수록 안쪽에 있습니다.",
        output: "점마다 지목받은 정도",
      },
      {
        title: "가장자리 벗기기",
        input: "지목받은 정도, 벗길 비율",
        calculation: "값이 가장 낮은 10%를 가장자리로 보고 떼어 냅니다.",
        output: "벗긴 점과 남은 점",
      },
      {
        title: "안쪽에 잇기",
        input: "벗긴 점, 점마다의 연결 한도",
        calculation:
          "벗긴 점을 가장 가까운 남은 점에 잇습니다. 한도보다 멀면 잇지 않고 따로 둡니다.",
        output: "바깥에서 안쪽으로 가는 연결",
      },
      {
        title: "연결 한도 고치기",
        input: "벗긴 점들의 연결 길이",
        calculation:
          "남은 점의 한도를 둘레에서 벗긴 점 k개의 연결 길이 평균의 C배로 바꿉니다. 처음 한도를 넘지는 못합니다.",
        output: "자리마다 다른 한도",
      },
      {
        title: "중심부 합치기",
        input: "멈췄을 때 남은 점과 따로 둔 점",
        calculation:
          "한도 안에 있는 점끼리 합치고, 벗긴 점은 연결을 따라 같은 군집에 넣습니다.",
        output: "군집과 노이즈",
      },
    ],
    equations: [
      {
        title: "지목받은 정도",
        tex: "b_i=\\sum_{j:\\ x_i\\in N_k(x_j)}\\exp\\!\\left(-\\frac{\\lVert x_i-x_j\\rVert^2}{\\sigma_j^2}\\right),\\qquad \\sigma_j=\\lVert x_j-N_k^{(k)}(x_j)\\rVert",
        symbols:
          "N_k(x_j): x_j의 가까운 이웃 k개, σ_j: x_j에서 k번째 이웃까지의 거리",
        meaning: "나를 가까운 이웃으로 꼽는 점이 많고 가까울수록 커집니다.",
        derivation: [
          "가장자리의 점은 한쪽에만 이웃이 있어 지목받는 횟수가 적습니다.",
          "거리를 지목한 점의 σ로 나누므로 성긴 군집의 안쪽 점도 높은 값을 얻습니다.",
          "껍질을 벗길 때마다 남은 점만으로 다시 계산합니다.",
        ],
      },
      {
        title: "연결 한도",
        tex: "l_i\\leftarrow \\min\\!\\left(\\lambda,\\ \\frac{C}{k}\\sum_{j\\in B_k(x_i)} l_j\\right)",
        symbols:
          "λ: 처음 한도(이웃 거리의 평균 + 표준편차), B_k(x_i): x_i에서 가장 가까운 벗긴 점 k개, l_j: 그 점의 연결 길이",
        meaning:
          "촘촘한 자리에서는 짧은 연결만, 성긴 자리에서는 긴 연결도 허락합니다.",
        derivation: [
          "이은 점의 l은 실제로 이은 거리로 바뀝니다.",
          "가까운 벗긴 점의 l을 평균하면 그 자리의 점 간격을 알 수 있습니다.",
          "C배까지 여유를 주되 λ보다 커지지 않게 막습니다.",
        ],
      },
      {
        title: "멈추는 때",
        tex: "\\frac{\\bar b_t}{\\bar b_{t-1}}-\\frac{\\bar b_{t-1}}{\\bar b_{t-2}}>\\tau",
        symbols: "b̄_t: t번째 껍질의 평균 촘촘함, τ: 멈춤 기준(0.15)",
        meaning: "껍질이 갑자기 촘촘해지면 중심부에 닿은 것으로 봅니다.",
        derivation: [
          "바깥 껍질의 평균은 천천히 커집니다.",
          "늘어나는 비율이 앞 껍질보다 τ 넘게 뛰면 그 껍질은 벗기지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 네 점 0, 1, 2, 3에서 k=2",
      steps: [
        "0은 1과 2를, 1은 0과 2를, 2는 1과 3을, 3은 2와 1을 지목합니다. σ는 차례로 2, 1, 1, 2입니다.",
        "0을 지목한 점은 1뿐이라 값이 e^(−1) = 0.368입니다. 1은 0, 2, 3에게 지목받아 e^(−1/4) + 2e^(−1) = 1.515입니다. 3과 2도 똑같습니다.",
        "이웃 거리 여덟 개의 평균은 1.25, 표준편차는 0.433이므로 처음 한도는 1.683입니다.",
        "값이 가장 낮은 0과 3을 벗겨 거리 1인 1과 2에 잇습니다. 1과 2의 거리도 1로 한도 안이라 네 점이 한 군집이 됩니다.",
      ],
    },
    parameters: [
      {
        key: "neighbors",
        effect:
          "작으면 우연한 빈틈에도 민감해 군집이 끊기고, 크면 작은 군집의 가장자리를 가려내지 못합니다.",
        experiment: "20에서 8로 줄이며 굽은 띠가 끊기는지 보세요.",
      },
      {
        key: "fraction",
        effect: "크면 몇 번 만에 중심부에 닿지만 껍질이 거칠어집니다.",
        experiment: "0.1과 0.3에서 남는 중심부의 모양을 비교하세요.",
      },
      {
        key: "expansion",
        effect: "크면 중심부끼리 더 쉽게 합쳐집니다.",
        experiment: "3에서 1.5로 줄여 군집이 몇 조각이 되는지 보세요.",
      },
      {
        key: "threshold",
        effect: "크면 더 깊이 벗겨 중심부가 작아집니다.",
        experiment: "0.15를 1로 올려 끝까지 벗겨 보세요.",
      },
      {
        key: "minSize",
        effect: "이보다 작은 묶음을 노이즈로 돌립니다.",
        experiment: "1로 낮추면 외딴 점이 저마다 군집이 됩니다.",
      },
    ],
    complexity: {
      theory:
        "껍질마다 k-최근접 이웃을 다시 찾습니다. 색인을 쓰면 껍질 하나에 약 O(n log n)입니다.",
      implementation: "거리를 전수로 재어 O(tn²)입니다. t는 껍질 수입니다.",
      space: "정렬된 이웃 목록을 모두 두어 O(n²)입니다.",
      cost: "껍질마다 10%가 줄어 뒤로 갈수록 빨라집니다.",
    },
    implementation: [
      "저자의 Python 코드를 읽고 새로 작성했으며, 같은 입력에서 저자의 코드와 결과를 비교했습니다.",
      "저자의 코드는 중심부를 합칠 때 가장 가까운 이웃 하나를 건너뜁니다. 여기서는 그 이웃도 봅니다. 비교한 열 가지 입력에서는 결과가 같았습니다.",
      "진행 중에 보이는 색은 그 순간 벗기기를 멈췄다면 나올 군집입니다. 알고리즘의 판단에는 쓰지 않습니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 밀도 기준 하나로 핵심점을 정합니다. 여기서는 남은 점끼리 견주어 벗기므로 성긴 군집도 중심부가 남습니다. 추천 데이터에서는 DBSCAN도 ε를 잘 고르면 비슷한 결과를 냅니다.",
      },
      {
        other: "K-Means",
        difference:
          "군집 수를 정할 필요가 없고 굽은 모양도 찾습니다. 군집이 둥글고 크기가 비슷하면 K-Means로 충분합니다.",
      },
      {
        other: "RNN-DBSCAN",
        difference:
          "지목받은 횟수로 촘촘함을 재는 점은 같습니다. RNN-DBSCAN은 한 번만 재고, 여기서는 껍질마다 다시 잽니다.",
      },
    ],
    references: [
      {
        title:
          "Averbuch-Elor, Bar & Cohen-Or (2020), Border-Peeling Clustering",
        url: "https://doi.org/10.1109/TPAMI.2019.2924953",
        note: "학술지에 실린 논문",
      },
      {
        title: "저자의 Border-Peeling 구현",
        url: "https://github.com/nadavbar/BorderPeelingClustering",
        note: "계산 순서와 기본값을 확인하고 결과를 비교한 코드",
      },
      {
        title: "Border-Peeling Clustering (arXiv)",
        url: "https://arxiv.org/abs/1612.04869",
        note: "공개된 원고",
      },
    ],
    preset: "density",
    events: ["initialize", "density", "prune", "core", "merge", "finish"],
    advanced: [
      "군집이 깊이 겹치면 겹친 자리가 가장 촘촘해 가장자리로 벗겨지지 않습니다. 이때는 중심부가 하나로 남아 한 군집이 됩니다.",
      "벗긴 점의 연결은 언제나 더 나중까지 남은 점을 향하므로 고리가 생기지 않습니다.",
      "기본값 k=20, 10%, C=3은 저자가 공개한 실행 코드의 값입니다. 점이 600개로 늘면 추천 데이터에서도 띠가 여러 조각으로 갈라질 수 있습니다.",
    ],
  },
  "Blurring Mean Shift": {
    purpose:
      "모든 점을 둘레의 평균 자리로 한꺼번에 옮기기를 되풀이합니다. 데이터 자체가 또렷해지면서 군집마다 한 자리로 모입니다.",
    analogy:
      "광장의 사람들이 저마다 가까운 사람들의 한가운데로 한 걸음씩 옮기는 일을 되풀이하면, 몇 번 만에 무리마다 한곳에 모입니다.",
    operations: [
      {
        title: "가중치 매기기",
        input: "지금의 점 위치, 커널 폭 h",
        calculation:
          "점마다 다른 모든 점에 가까울수록 큰 가우시안 가중치를 줍니다.",
        output: "쌍마다의 가중치",
      },
      {
        title: "평균 자리 구하기",
        input: "가중치, 지금의 점 위치",
        calculation: "점마다 가중 평균을 구합니다.",
        output: "점마다의 새 위치",
      },
      {
        title: "한꺼번에 옮기기",
        input: "새 위치",
        calculation:
          "모든 점을 동시에 옮깁니다. 다음 번에는 옮겨진 점들이 데이터가 됩니다.",
        output: "더 또렷해진 데이터",
      },
      {
        title: "멈추기",
        input: "점마다 옮긴 거리",
        calculation:
          "옮긴 거리의 히스토그램이 더 바뀌지 않으면 점들이 무리째로만 움직이는 것이므로 멈춥니다.",
        output: "모인 점들",
      },
      {
        title: "묶기",
        input: "모인 점들",
        calculation: "거의 같은 자리에 있는 점끼리 잇습니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "블러링 한 번",
        tex: "x_i^{(t+1)}=\\frac{\\sum_j e^{-\\lVert x_i^{(t)}-x_j^{(t)}\\rVert^2/2h^2}\\,x_j^{(t)}}{\\sum_j e^{-\\lVert x_i^{(t)}-x_j^{(t)}\\rVert^2/2h^2}}",
        symbols: "x_i^(t): t번 옮긴 뒤의 i번째 점, h: 커널 폭",
        meaning: "평균을 내는 대상도 함께 움직인 점들입니다.",
        derivation: [
          "평균 이동은 오른쪽의 x_j를 처음 데이터로 고정합니다.",
          "여기서는 x_j도 지금 위치로 바꿉니다. 점이 모일수록 평균을 끄는 힘도 한곳에 모입니다.",
        ],
      },
      {
        title: "정규분포 군집이 줄어드는 빠르기",
        tex: "s_{t+1}=\\frac{s_t^{3}}{h^2+s_t^{2}}",
        symbols: "s_t: t번 옮긴 뒤 군집의 표준편차, h: 커널 폭",
        meaning:
          "s가 h보다 작아지면 다음 폭은 s³에 비례합니다. 몇 번이면 한 점이 됩니다.",
        derivation: [
          "데이터가 분산 s²인 정규분포이고 점이 아주 많다고 합시다.",
          "x에서의 가중 평균은 두 정규분포의 곱의 평균이라 x·s²/(h²+s²)입니다.",
          "모든 점에 같은 수가 곱해지므로 표준편차도 s²/(h²+s²)배가 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "0과 2에 있는 두 점, h=1",
      steps: [
        "두 점의 가운데는 1이고 가운데까지의 거리는 a=1입니다. 상대 점의 가중치는 e^(−2²/2) = 0.135입니다.",
        "새 거리는 a·(1−0.135)/(1+0.135) = 0.762입니다. 일반식은 a·tanh(a²/h²)입니다. 점은 0.238과 1.762로 옮깁니다.",
        "같은 식을 되풀이하면 거리가 0.762 → 0.398 → 0.0626 → 0.00024로 줄어듭니다. 가까워질수록 더 빨리 줄어듭니다.",
      ],
    },
    parameters: [
      {
        key: "bandwidth",
        effect:
          "크면 먼 무리까지 하나로 모이고, 작으면 한 군집이 여러 자리로 나뉘어 모입니다.",
        experiment: "0.06에서 0.12로 키우며 다섯 자리가 합쳐지는지 보세요.",
      },
      {
        key: "iterations",
        effect: "대개 열 번 안팎이면 멈추므로 한도에 닿는 일은 드뭅니다.",
        experiment: "3으로 줄여 아직 모이지 않은 점들을 보세요.",
      },
    ],
    complexity: {
      theory: "반복마다 O(n²d)입니다.",
      implementation:
        "모든 쌍의 가중치를 다시 구합니다. 이미 모인 점을 하나로 합치는 가속은 쓰지 않습니다.",
      space: "O(nd)",
      cost: "평균 이동보다 반복이 훨씬 적습니다.",
    },
    implementation: [
      "커널은 가우시안 하나입니다. 잘린 커널을 쓰는 형태는 다루지 않습니다.",
      "멈추는 규칙은 카레이라페르피냥의 방식을 따르지만, 논문 본문을 확인하지 못해 구간 수(0.9n)와 허용 오차는 기억에 따라 적었습니다.",
      "멈춘 뒤 h의 1/50보다 가까운 점을 잇습니다. 모인 점들의 간격은 이보다 훨씬 작습니다.",
    ],
    comparison: [
      {
        other: "Mean Shift",
        difference:
          "평균 이동은 처음 데이터의 밀도를 그대로 두고 봉우리로 오릅니다. 여기서는 데이터가 함께 움직여 훨씬 빨리 모이지만, 멈추지 않으면 언젠가 모두 한 점이 됩니다.",
      },
      {
        other: "SyncNet",
        difference:
          "점들이 서로 끌려 한데 모인다는 점이 닮았습니다. SyncNet은 진동자의 위상을, 여기서는 좌표 자체를 맞춥니다.",
      },
      {
        other: "K-Means",
        difference:
          "군집 수 대신 커널 폭을 정합니다. 추천 데이터처럼 둥근 군집이 떨어져 있으면 K를 아는 K-Means도 같은 답을 냅니다.",
      },
    ],
    references: [
      {
        title: "Cheng (1995), Mean shift, mode seeking, and clustering",
        url: "https://doi.org/10.1109/34.400568",
        note: "블러링이라는 이름과 수렴을 다룬 논문",
      },
      {
        title:
          "Carreira-Perpiñán (2006), Fast nonparametric clustering with Gaussian blurring mean-shift",
        url: "https://doi.org/10.1145/1143844.1143864",
        note: "멈추는 규칙과 수렴 속도",
      },
      {
        title:
          "Carreira-Perpiñán (2015), A review of mean-shift algorithms for clustering",
        url: "https://arxiv.org/abs/1503.00687",
        note: "두 방식을 함께 정리한 글",
      },
    ],
    preset: "five",
    events: ["initialize", "distance", "move", "merge", "finish"],
    advanced: [
      "후쿠나가와 호스테틀러가 1975년에 제안한 처음의 평균 이동이 바로 데이터를 함께 옮기는 이 방식입니다. 데이터를 고정하는 방식은 뒤에 널리 쓰였습니다.",
      "가우시안 커널은 아무리 멀어도 0이 아니어서 군집 자리들도 아주 천천히 서로 다가갑니다. 그래서 멈추는 규칙이 꼭 필요합니다.",
      "초승달처럼 긴 군집은 길이 방향으로도 뭉쳐 여러 자리로 나뉩니다.",
    ],
  },
  "Robust Continuous Clustering": {
    purpose:
      "점마다 둔 대표가 이웃의 대표와 서로 끌어당겨 뭉치게 합니다. 끝내 멀리 남은 연결은 힘을 잃게 해 다른 군집에 끌려가지 않습니다.",
    analogy:
      "이웃한 사람끼리 고무줄을 잡고 서로 당깁니다. 너무 길게 늘어난 고무줄은 끊어지므로, 다른 무리와 잘못 이어진 줄은 결국 힘을 쓰지 못합니다.",
    operations: [
      {
        title: "서로 이웃 잇기",
        input: "원본 행, 이웃 수 k",
        calculation:
          "서로를 가까운 이웃 k개 안에 꼽는 쌍만 잇고, 연결이 많은 점의 연결은 가볍게 둡니다.",
        output: "가중 연결",
      },
      {
        title: "연결의 힘 정하기",
        input: "지금의 대표, 벌점의 폭 μ",
        calculation: "대표 사이가 멀수록 연결의 힘을 0에 가깝게 줄입니다.",
        output: "연결마다 0과 1 사이의 힘",
      },
      {
        title: "대표 옮기기",
        input: "원본 행, 연결의 힘, 균형값 λ",
        calculation:
          "자기 점에서 멀어지는 비용과 이웃 대표와 떨어진 비용의 합이 가장 작은 자리를 연립방정식으로 구합니다.",
        output: "새 대표",
      },
      {
        title: "벌점 좁히기",
        input: "μ",
        calculation:
          "네 번 옮길 때마다 μ를 반으로 줄여 먼 연결이 더 빨리 힘을 잃게 합니다.",
        output: "더 엄격한 벌점",
      },
      {
        title: "덩어리 찾기",
        input: "마지막 대표, 합치는 거리",
        calculation: "대표 사이가 기준보다 가까운 연결만 남깁니다.",
        output: "이어진 덩어리, 곧 군집",
      },
    ],
    equations: [
      {
        title: "목적함수",
        tex: "C(U)=\\tfrac12\\sum_i\\lVert x_i-u_i\\rVert^2+\\tfrac{\\lambda}{2}\\sum_{(p,q)\\in E}w_{pq}\\,\\frac{\\mu\\lVert u_p-u_q\\rVert^2}{\\mu+\\lVert u_p-u_q\\rVert^2}",
        symbols:
          "x_i: 점, u_i: 그 대표, E: 연결, w_pq: 연결의 무게, λ: 두 항의 균형, μ: 벌점의 폭",
        meaning:
          "대표는 자기 점 가까이 있으면서 이웃의 대표와 모이려 합니다. 두 번째 항은 μ를 넘지 못합니다.",
        derivation: [
          "거리의 제곱을 그대로 벌점으로 쓰면 잘못 이어진 먼 연결이 전체를 끌고 갑니다.",
          "제먼–매클루어 벌점은 가까울 때 거리의 제곱과 같고, 멀어지면 μ에서 멈춥니다.",
          "μ가 크면 거의 볼록한 문제입니다. 여기서 풀기 시작해 μ를 줄이면 나쁜 답에 갇힐 위험이 줄어듭니다.",
        ],
      },
      {
        title: "번갈아 풀기",
        tex: "l_{pq}=\\left(\\frac{\\mu}{\\mu+\\lVert u_p-u_q\\rVert^2}\\right)^{2},\\qquad \\Big(I+\\lambda\\sum_{(p,q)}w_{pq}l_{pq}(e_p-e_q)(e_p-e_q)^{\\top}\\Big)U=X",
        symbols:
          "l_pq: 연결의 힘, e_p: p번째만 1인 벡터, U와 X: 대표와 점을 쌓은 행렬",
        meaning: "힘을 고정하면 대표는 선형 방정식의 답입니다.",
        derivation: [
          "힘 l을 변수로 더해 μ(√l−1)²의 비용을 붙이면 벌점이 l에 관한 최솟값과 같아집니다.",
          "U를 고정하고 l로 미분하면 왼쪽 식이 나옵니다.",
          "l을 고정하고 U로 미분하면 오른쪽 식이 나옵니다. 번갈아 풀면 μ가 같은 동안 목적함수가 커지지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "0과 2에 있는 이어진 두 점, λ=1, μ=4, w=1",
      steps: [
        "처음 대표는 점과 같아 거리가 2입니다. 연결의 힘은 (4/(4+4))² = 0.25이고 목적함수는 ½ × 4×4/(4+4) = 1입니다.",
        "두 점뿐이면 방정식의 답은 거리가 2/(1+2×0.25) = 1.333인 자리입니다. 대표는 0.333과 1.667입니다.",
        "목적함수는 1/9 + ½ × 4×1.778/5.778 = 0.727로 줄어듭니다.",
        "다시 힘을 구하면 (4/5.778)² = 0.479로 세지고, 거리는 2/(1+0.959) = 1.021이 됩니다.",
      ],
    },
    parameters: [
      {
        key: "neighbors",
        effect:
          "작으면 연결이 끊겨 군집이 조각나고, 크면 군집 사이의 연결이 늘어납니다.",
        experiment: "20에서 8로 줄여 조각의 수를 세어 보세요.",
      },
      {
        key: "threshold",
        effect: "작으면 대표가 거의 겹쳐야만 한 군집이 됩니다.",
        experiment: "0.5를 0.2로 줄여 성긴 군집부터 갈라지는지 보세요.",
      },
      {
        key: "lambda",
        effect:
          "크면 대표가 서로에게 더 끌립니다. 너무 크면 맞닿은 군집이 합쳐집니다.",
        experiment: "20을 1로 낮추면 점들이 거의 모이지 못합니다.",
      },
      {
        key: "iterations",
        effect: "너무 작으면 벌점을 다 좁히기 전에 멈춥니다.",
        experiment: "5로 줄여 아직 힘이 남은 먼 연결을 보세요.",
      },
    ],
    complexity: {
      theory:
        "그래프를 만든 뒤에는 반복마다 희소 연립방정식 하나를 풉니다. 연결 수에 거의 비례합니다.",
      implementation:
        "이웃 찾기는 O(n² log n), 연립방정식은 켤레기울기법으로 풉니다.",
      space: "이웃을 찾을 때 O(n²), 그 뒤로는 O(nk)",
      cost: "반복은 대개 스무 번 안팎입니다.",
    },
    implementation: [
      "논문 본문과 저자의 MATLAB 코드를 열지 못했습니다. 목적함수와 풀이는 논문의 것이고, μ의 시작값과 절반씩 줄이는 간격, λ를 정하는 비율은 기억에 따라 적었습니다.",
      "기억한 규칙 그대로는 평면의 점 수백 개가 수십 조각으로 남았습니다. 원래 규칙과 다르게 적었을 수도 있습니다. 여기서는 λ에 곱하는 배수를 두고 기본값을 20으로 했습니다.",
      "μ는 평균 연결 길이의 제곱에서 멈추고, 합치는 거리도 평균 연결 길이의 배수로 정합니다.",
      "계산 전에 점을 가운데로 옮기고 표준편차 하나로 나눕니다. λ의 규칙이 데이터의 단위에 따라 달라지기 때문입니다.",
    ],
    comparison: [
      {
        other: "Convex Clustering",
        difference:
          "점마다 대표를 두고 서로 당기는 틀은 같습니다. 볼록 군집화의 벌점은 거리에 비례해 계속 커지고, 여기서는 한도에서 멈춰 잘못된 연결을 무시할 수 있습니다. 대신 답이 하나로 정해진다는 보장은 없습니다.",
      },
      {
        other: "K-Means",
        difference:
          "군집 수를 정하지 않습니다. 추천 데이터처럼 둥근 군집에서는 K를 아는 K-Means도 비슷한 답을 냅니다. 비스듬히 늘어난 군집에서는 차이가 드러납니다.",
      },
    ],
    references: [
      {
        title: "Shah & Koltun (2017), Robust continuous clustering",
        url: "https://doi.org/10.1073/pnas.1700770114",
        note: "PNAS 원 논문",
      },
      {
        title: "Robust continuous clustering (PMC)",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5603997",
        note: "공개된 전문",
      },
      {
        title: "pyrcc",
        url: "https://github.com/yhenon/pyrcc",
        note: "저자의 MATLAB 코드를 옮긴 Python 구현",
      },
    ],
    preset: "density",
    events: ["graph", "move", "refine", "connect", "finish"],
    advanced: [
      "연결의 힘이 0에 가까워진 간선은 사실상 끊긴 것입니다. 군집을 나누는 결정이 최적화 안에서 저절로 일어납니다.",
      "서로 이웃이 하나도 없는 외딴 점은 끌어당길 상대가 없어 혼자 군집이 됩니다.",
      "겹친 군집에서는 겹친 자리의 짧은 연결이 힘을 잃지 않아 한 덩어리로 합쳐집니다.",
    ],
  },
} satisfies Record<MoreId<"cuts">, Lesson>;
