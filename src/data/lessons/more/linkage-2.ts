import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
export const linkageLessons2 = {
  "Convex Clustering": {
    purpose:
      "점마다 중심을 하나씩 두고 서로 끌어당겨 하나로 모읍니다. 볼록 최적화 문제라 시작점에 따라 답이 달라지지 않고, 당기는 힘을 키우면 계층 같은 경로가 나옵니다.",
    analogy:
      "점마다 고무줄로 묶인 구슬을 두고 이웃 구슬끼리 끈으로 당깁니다. 끈을 조금씩 세게 당기면 가까운 구슬부터 한곳에 붙습니다.",
    operations: [
      {
        title: "중심과 끈 준비",
        input: "점, 이웃 수, 거리 감쇠",
        calculation:
          "중심을 점과 같은 자리에 두고, 가까운 이웃 사이에 무게를 줍니다.",
        output: "중심 n개, 무게 그래프",
      },
      {
        title: "세기 λ에서 최적화",
        input: "λ, 바로 앞 세기의 답",
        calculation:
          "점에서 멀어지는 비용과 이웃 중심끼리 떨어진 비용의 합을 줄입니다.",
        output: "움직인 중심",
      },
      {
        title: "합쳐진 중심 찾기",
        input: "이웃 중심의 차이",
        calculation: "차이가 정확히 0이 된 끈을 따라 중심을 묶습니다.",
        output: "λ에서의 군집",
      },
      {
        title: "λ 키우기",
        input: "군집 수",
        calculation:
          "K곳이 될 때까지 λ를 키웁니다. 한 번에 K보다 줄면 두 값 사이를 다시 살핍니다.",
        output: "경로와 군집 K개",
      },
    ],
    equations: [
      {
        title: "목적함수",
        tex: "\\min_{U}\\;\\frac12\\sum_{i}\\lVert x_i-u_i\\rVert^2+\\lambda\\sum_{i<j}w_{ij}\\lVert u_i-u_j\\rVert",
        symbols: "xᵢ: 점, uᵢ: 그 점의 중심, w_ij: 이웃 무게, λ: 묶는 힘",
        meaning:
          "둘째 항의 노름은 제곱하지 않으므로 중심의 차이를 정확히 0으로 만듭니다.",
        derivation: [
          "K-Means의 제약 '서로 다른 중심은 K개'는 조합 문제라 풀기 어렵습니다.",
          "중심 차이가 0이 아닌 쌍을 세는 대신 차이의 길이를 더하면 볼록해집니다.",
          "첫 항이 강볼록이므로 λ마다 답은 하나뿐입니다.",
        ],
      },
      {
        title: "쌍대 갱신 (AMA)",
        tex: "\\begin{aligned}u_i&=x_i+\\sum_{l:\\,l_1=i}\\mu_l-\\sum_{l:\\,l_2=i}\\mu_l\\\\ \\mu_l&\\leftarrow P_{\\lambda w_l}\\bigl(\\mu_l-\\nu(u_{l_1}-u_{l_2})\\bigr)\\end{aligned}",
        symbols:
          "μ_l: 끈 l의 당김, l₁과 l₂: 끈의 두 끝, ν: 걸음 크기, P_c: 길이를 c 이하로 자르는 투영",
        meaning:
          "끈마다 당김을 고치되 λw보다 세게 당기지 못하게 하고, 중심은 당김의 합만큼 움직입니다.",
        derivation: [
          "v_l = u_{l₁}−u_{l₂}라는 제약을 두고 라그랑주 함수를 만듭니다.",
          "u에 대해 줄이면 첫 식이 나옵니다.",
          "쌍대 문제는 길이 제약이 있는 최소제곱이 되어 투영 경사법으로 풀립니다.",
          "당김이 한도보다 짧으면 두 중심은 붙어 있습니다.",
        ],
      },
    ],
    numerical: {
      title: "점 0과 4, 무게 1",
      steps: [
        "u₁+u₂ = 4로 일정하고, 목적함수의 기울기를 0으로 두면 u₁ = λ, u₂ = 4−λ입니다.",
        "λ=1이면 중심은 1과 3입니다. 목적함수는 ½(1+1)+1·2 = 3입니다.",
        "λ=2에서 두 중심이 2에서 만납니다. 그 뒤로는 λ를 키워도 움직이지 않습니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "중심이 이 수만큼 남을 때까지 경로를 따라갑니다.",
        experiment: "1로 두고 모든 중심이 평균에 모이는 과정을 보세요.",
      },
      {
        key: "neighbors",
        effect:
          "늘리면 먼 군집끼리도 당겨 함께 움직입니다. 적으면 그래프가 끊긴 모양대로 묶입니다.",
        experiment: "5와 20에서 중심의 자취가 어떻게 달라지는지 보세요.",
      },
      {
        key: "gamma",
        effect:
          "0이면 모든 이웃을 같은 힘으로 당깁니다. 키우면 가까운 이웃이 먼저 붙습니다.",
        experiment: "0과 10에서 합쳐지는 순서를 비교해 보세요.",
      },
      {
        key: "learningRate",
        effect:
          "작으면 경로의 단계가 늘고 합쳐지는 순간을 자세히 볼 수 있습니다.",
        experiment: "0.1과 0.5에서 단계 수를 비교해 보세요.",
      },
      {
        key: "iterations",
        effect: "적으면 최적해에 닿기 전에 다음 세기로 넘어갈 수 있습니다.",
        experiment: "20으로 줄여 쌍대 간격이 얼마나 남는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(LTmd)",
      implementation:
        "λ 값 L개마다 최대 T번 반복하고, 반복마다 끈 m개를 한 번씩 훑습니다.",
      space: "O(md + Ln)",
      cost: "끈이 모든 쌍이면 m이 n²이 되므로 가까운 이웃만 남깁니다.",
    },
    implementation: [
      "무게는 exp(−φd²/s²)이고 s²은 모든 쌍 거리 제곱의 평균입니다.",
      "그래프가 K보다 많은 조각이면 K개로 모일 수 없어 이웃 수를 하나씩 늘립니다.",
      "모멘텀을 더한 AMA를 쓰고, 상대 쌍대 간격이 1e-5 아래면 멈춥니다. 앞 세기의 답에서 이어서 풉니다.",
      "K보다 적게 합쳐진 세기를 만나면 여덟 번까지 그 사이를 다시 찾습니다. 그래도 없으면 가까운 결과를 냅니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means는 시작점에 따라 답이 달라집니다. 볼록 군집화는 λ와 무게가 같으면 답이 하나입니다.",
      },
      {
        other: "Mean Shift",
        difference:
          "Mean Shift의 점은 밀도의 봉우리로, 볼록 군집화의 중심은 이웃과의 비용이 가장 작은 자리로 갑니다.",
      },
      {
        other: "AGNES",
        difference:
          "AGNES는 한 번에 한 쌍을 합치고 되돌리지 않습니다. 여기서는 모든 중심이 함께 움직이다 붙습니다.",
      },
    ],
    references: [
      {
        title: "Chi, Lange (2015), Splitting Methods for Convex Clustering",
        url: "https://arxiv.org/abs/1304.0499",
        note: "AMA와 ADMM 풀이의 공개본",
      },
      {
        title: "cvxclustr",
        url: "https://github.com/cran/cvxclustr",
        note: "저자의 R·C 구현. 갱신식과 합침 판정을 여기서 확인했습니다.",
      },
      {
        title: "Tan, Witten, Statistical Properties of Convex Clustering",
        url: "https://arxiv.org/pdf/1503.08340",
        note: "통계적 성질",
      },
    ],
    preset: "moons",
    events: ["initialize", "move", "extract"],
    advanced: [
      "모든 무게가 같으면 결과가 최단 연결이나 K-Means보다 나쁠 수 있습니다. 실제로는 이웃 무게가 결과를 크게 좌우합니다.",
      "무게를 잘못 정하면 λ를 키울 때 붙었던 중심이 다시 떨어질 수도 있습니다.",
      "λ가 커지면 연결된 조각마다 중심이 그 조각의 평균으로 모입니다.",
    ],
    experimentParams: { k: 2, neighbors: 5, gamma: 0.5 },
  },
  "Power Iteration Clustering": {
    purpose:
      "점마다 숫자 하나를 두고 이웃의 평균으로 바꾸기를 되풀이합니다. 같은 군집의 값이 먼저 같아지는 때에 멈추면, 고유벡터를 구하지 않고도 그 숫자로 군집을 나눕니다.",
    analogy:
      "방마다 온도가 다른 집에서 문을 조금 열어 둔 것과 같습니다. 방 안의 온도는 금세 고르게 되고, 집 전체가 같아지는 데는 오래 걸립니다. 그 사이에 재면 방을 알 수 있습니다.",
    operations: [
      {
        title: "유사도 그래프",
        input: "점, 커널 폭 σ",
        calculation:
          "가까운 쌍일수록 큰 값을 주고, 행의 합이 1이 되게 나눕니다.",
        output: "전이 행렬 W",
      },
      {
        title: "처음 숫자",
        input: "연결의 합",
        calculation: "점마다 연결의 합을 전체 합으로 나누어 시작값으로 둡니다.",
        output: "벡터 v",
      },
      {
        title: "거듭 곱하기",
        input: "W와 v",
        calculation:
          "v를 이웃 값의 가중 평균으로 바꾸고 절댓값의 합이 1이 되게 맞춥니다.",
        output: "새 v와 바뀐 양 δ",
      },
      {
        title: "일찍 멈추기",
        input: "앞뒤 δ의 차이",
        calculation: "바뀌는 속도가 거의 일정하면 멈춥니다.",
        output: "점마다 숫자 하나",
      },
      {
        title: "숫자 나누기",
        input: "v, K",
        calculation: "한 숫자만 가지고 K-Means를 실행합니다.",
        output: "군집 K개",
      },
    ],
    equations: [
      {
        title: "거듭제곱 반복",
        tex: "v^{t+1}=\\frac{W v^{t}}{\\lVert W v^{t}\\rVert_1},\\qquad W=D^{-1}A",
        symbols:
          "A: 유사도 행렬, D: 연결의 합을 대각선에 둔 행렬, vᵗ: t번째 숫자들",
        meaning: "점의 값이 이웃 값의 가중 평균으로 바뀝니다.",
        derivation: [
          "W의 고유벡터 e로 v⁰ = Σcₖeₖ라 쓰면 Wᵗv⁰ = Σcₖλₖᵗeₖ입니다.",
          "λ₁=1의 고유벡터는 모든 값이 같아 정보가 없습니다.",
          "작은 λ의 성분은 빨리 사라지고, 군집을 가르는 1에 가까운 λ의 성분은 오래 남습니다.",
        ],
      },
      {
        title: "멈추는 때",
        tex: "\\delta^{t}=\\lVert v^{t}-v^{t-1}\\rVert_1,\\qquad |\\delta^{t}-\\delta^{t-1}|\\le\\frac{10^{-5}}{n}",
        symbols: "δᵗ: t번째에 바뀐 양의 합, n: 점의 수",
        meaning:
          "군집 안이 고르게 된 뒤에는 변화가 느리고 일정해집니다. 그때 멈춥니다.",
        derivation: [
          "초반의 δ는 작은 λ의 성분이 사라지며 빠르게 줄어듭니다.",
          "남은 성분은 λ가 1에 가까워 δ가 거의 그대로입니다.",
          "δ 자체가 0이 될 때까지 기다리면 모든 값이 같아져 쓸모가 없습니다.",
        ],
      },
    ],
    numerical: {
      title: "삼각형 하나와 이어진 두 점",
      steps: [
        "점 1, 2, 3이 서로 이어지고 점 4, 5가 이어져 있습니다. 무게는 모두 1이고 연결의 합은 2, 2, 2, 1, 1입니다.",
        "합 8로 나누면 v = (0.25, 0.25, 0.25, 0.125, 0.125)입니다.",
        "이웃의 평균을 내도 값이 그대로입니다. 군집마다 값이 같고 서로 다르므로 바로 나눌 수 있습니다.",
        "삼각형의 값이 (0.6, 0.3, 0.1)이었다면 한 번에 (0.2, 0.35, 0.45)로 가까워집니다.",
      ],
    },
    parameters: [
      {
        key: "bandwidth",
        effect:
          "작으면 그래프가 여러 조각으로 끊기고, 크면 군집 사이가 이어져 값이 빨리 섞입니다.",
        experiment: "0.03, 0.06, 0.12에서 정렬한 값의 계단을 비교해 보세요.",
      },
      {
        key: "iterations",
        effect: "너무 적으면 군집 안의 값이 아직 고르지 않습니다.",
        experiment: "5번과 50번에서 멈춘 결과를 비교해 보세요.",
      },
      {
        key: "k",
        effect:
          "마지막에 숫자를 나눌 묶음 수입니다. 반복 과정과는 관계없습니다.",
        experiment: "계단의 수와 다르게 정해 보세요.",
      },
      {
        key: "initialization",
        effect:
          "연결의 합은 군집마다 밀도가 다를 때 잘 갈라지고, 무작위는 시드에 따라 달라집니다.",
        experiment: "무작위로 두고 시드를 바꾸어 보세요.",
      },
      {
        key: "seed",
        effect: "무작위 시작값과 K-Means의 시작을 정합니다.",
        experiment: "무작위 시작에서 여러 시드를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(T·간선 수)",
      implementation: "모든 쌍의 유사도를 쓰므로 반복마다 O(n²)입니다.",
      space: "O(n²)",
      cost: "희소 그래프에서는 반복마다 간선만 훑으면 되어 고유벡터를 구하는 것보다 훨씬 빠릅니다.",
    },
    implementation: [
      "행렬 하나와 벡터 하나만 되풀이해 곱하며 고유벡터를 따로 구하지 않습니다.",
      "반복 중간의 색은 그때의 숫자를 K-Means로 나누어 본 결과입니다. 반복 계산에는 쓰이지 않습니다.",
      "숫자의 차이가 매우 작아 K-Means 앞에서 0과 1 사이로 늘립니다. 나누는 결과는 바뀌지 않습니다.",
    ],
    comparison: [
      {
        other: "Spectral Clustering",
        difference:
          "스펙트럼 군집화는 고유벡터 K개를 구합니다. 이 방법은 여러 고유벡터가 섞인 벡터 하나로 대신합니다.",
      },
      {
        other: "Markov Clustering (MCL)",
        difference:
          "MCL은 행렬 전체를 거듭제곱하며 부풀리고, 이 방법은 벡터 하나만 곱합니다.",
      },
    ],
    references: [
      {
        title: "Lin, Cohen (2010), Power Iteration Clustering",
        url: "https://icml.cc/Conferences/2010/papers/387.pdf",
        note: "ICML 2010, 원 논문",
      },
      {
        title: "Apache Spark MLlib, Power iteration clustering",
        url: "https://spark.apache.org/docs/latest/mllib-clustering.html",
        note: "널리 쓰이는 구현. 정지 기준과 시작값을 이 소스에서 확인했습니다.",
      },
    ],
    preset: "moons",
    events: ["graph", "initialize", "eigen", "assign"],
    advanced: [
      "숫자 하나에 여러 군집을 담으므로, 군집이 많거나 밀도가 비슷하면 서로 다른 군집의 값이 겹칠 수 있습니다.",
      "그래프가 완전히 끊긴 조각은 저마다 한 값에 머뭅니다. 두 조각의 값이 우연히 같으면 구별하지 못합니다.",
    ],
    experimentParams: { k: 2, bandwidth: 0.06, initialization: "degree" },
  },
  "Self-Tuning Spectral Clustering": {
    purpose:
      "점마다 주변의 붐빔에 맞는 거리 척도를 스스로 정해 나눕니다. 고유벡터를 돌려 좌표축에 가장 잘 맞는 수를 군집 수로 고르므로 K도 직접 정하지 않습니다.",
    analogy:
      "시골에서는 1km 떨어진 집도 이웃이고 도심에서는 옆 건물도 멉니다. 사는 곳에 맞는 자로 이웃을 정하는 셈입니다.",
    operations: [
      {
        title: "점마다 척도 정하기",
        input: "점, 이웃 순번 s",
        calculation: "s번째로 가까운 이웃까지의 거리를 잽니다.",
        output: "척도 σᵢ",
      },
      {
        title: "유사도 만들기",
        input: "거리, 두 점의 척도",
        calculation: "거리의 제곱을 두 척도의 곱으로 나누어 지수로 줄입니다.",
        output: "연결 행렬",
      },
      {
        title: "고유벡터 구하기",
        input: "정규화한 연결 행렬",
        calculation: "큰 고유값의 고유벡터를 최대 K개까지 구합니다.",
        output: "점마다 새 좌표",
      },
      {
        title: "축에 맞추어 돌리기",
        input: "앞의 K개 고유벡터",
        calculation:
          "점마다 좌표 하나만 크게 남도록 회전합니다. K를 하나씩 늘리며 되풀이합니다.",
        output: "K마다 어긋남 J",
      },
      {
        title: "K와 소속 정하기",
        input: "K마다 맞춤 품질",
        calculation:
          "가장 잘 맞는 K 가운데 가장 큰 것을 고르고, 점마다 가장 큰 좌표의 축에 배정합니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "국소 척도 유사도",
        tex: "A_{ij}=\\exp\\!\\left(-\\frac{d(x_i,x_j)^2}{\\sigma_i\\,\\sigma_j}\\right),\\qquad \\sigma_i=d(x_i,x_{(s)})",
        symbols: "σᵢ: 점 i의 척도, x₍ₛ₎: s번째로 가까운 이웃, s: 보통 7",
        meaning:
          "촘촘한 곳에서는 짧은 거리도 멀게, 성긴 곳에서는 긴 거리도 가깝게 봅니다.",
        derivation: [
          "점 i에서 재면 거리는 d/σᵢ, 점 j에서 재면 d/σⱼ입니다.",
          "둘을 곱하면 d²/(σᵢσⱼ)가 되어 두 점에서 본 값이 같습니다.",
        ],
      },
      {
        title: "축과의 어긋남",
        tex: "J=\\sum_{i=1}^{n}\\sum_{j=1}^{K}\\frac{Z_{ij}^2}{M_i^2},\\qquad Z=XR,\\;M_i=\\max_j|Z_{ij}|",
        symbols:
          "X: 고유벡터 K개를 세운 행렬, R: 회전, Zᵢⱼ: 돌린 좌표, M_i: 행에서 가장 큰 크기",
        meaning: "모든 점이 축 위에 있으면 J는 n이고, 어긋날수록 커집니다.",
        derivation: [
          "군집이 완전히 떨어져 있으면 고유벡터는 군집을 나타내는 벡터들을 임의로 돌린 것입니다.",
          "알맞게 되돌리면 행마다 0이 아닌 값이 하나만 남습니다.",
          "가장 큰 값으로 나누어 더하면 그런 행은 1, 아닌 행은 1보다 큽니다.",
        ],
      },
      {
        title: "맞춤 품질",
        tex: "Q_K=1-\\frac{J/n-1}{K}",
        symbols: "Q_K: K에서의 품질, J: 회전 뒤 남은 어긋남, n: 점의 수",
        meaning: "K가 달라도 견줄 수 있도록 0과 1 사이로 맞춘 값입니다.",
        derivation: [
          "행 하나의 값은 1과 K 사이이므로 J/n−1은 0과 K−1 사이입니다.",
          "K로 나누어 1에서 빼면 완전히 맞을 때 1이 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "좌표 두 개, 점 두 개",
      steps: [
        "행이 (1, 1)과 (1, −1)이면 행마다 (1+1)÷1 = 2, J = 4입니다. 품질은 1−(4/2−1)/2 = 0.5입니다.",
        "45도 돌리면 행이 (0, √2)와 (√2, 0) 꼴이 됩니다.",
        "행마다 2÷2 = 1, J = 2, 품질은 1입니다. 두 점은 서로 다른 축에 놓여 두 군집이 됩니다.",
      ],
    },
    parameters: [
      {
        key: "neighbors",
        effect:
          "작으면 우연한 이웃에 흔들리고, 군집 크기보다 크면 척도가 옆 군집까지 닿습니다.",
        experiment: "2와 7, 20에서 고른 K를 비교해 보세요.",
      },
      {
        key: "maxClusters",
        effect:
          "시험할 K의 범위입니다. 진짜 군집 수보다 커야 찾을 수 있습니다.",
        experiment: "2로 줄여 세 무리가 어떻게 묶이는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n³) 고유분해, K마다 O(nK²)",
      implementation:
        "대칭 행렬 전체를 고유분해하고, 두 축의 쌍마다 각도를 직선 탐색합니다.",
      space: "O(n²)",
      cost: "고유분해는 한 번이면 되고, K를 늘릴 때 앞의 회전에서 이어 갑니다.",
    },
    implementation: [
      "회전은 경사하강 대신 두 축씩 돌리며 J가 가장 작은 각을 찾습니다. J는 늘지 않지만 전체에서 가장 작은 값이라고 보장하지는 않습니다.",
      "품질 차이가 0.001 이하면 같은 것으로 보고 큰 K를 고릅니다. 이 기준은 원저자 코드에 대한 기억에 따랐고 다시 확인하지 못했습니다.",
      "겹친 점 때문에 척도가 0이면 0이 아닌 가장 짧은 거리를 씁니다.",
      "잡음이 많을 때 K-Means로 마무리하는 선택 단계는 넣지 않았습니다.",
    ],
    comparison: [
      {
        other: "Spectral Clustering",
        difference:
          "보통의 스펙트럼 군집화는 척도 하나와 K를 정해 주어야 합니다. 여기서는 둘 다 데이터에서 얻습니다.",
      },
      {
        other: "HDBSCAN",
        difference:
          "HDBSCAN도 밀도 차이를 다루지만 성긴 점을 잡음으로 뺄 수 있습니다. 여기서는 모든 점이 군집에 들어갑니다.",
      },
    ],
    references: [
      {
        title: "Zelnik-Manor, Perona (2004), Self-Tuning Spectral Clustering",
        url: "https://papers.neurips.cc/paper/2619-self-tuning-spectral-clustering.pdf",
        note: "NIPS 17, 원 논문",
      },
      {
        title: "scluster",
        url: "https://github.com/kgori/scluster",
        note: "공개 구현의 설명. 이웃 순번 7의 근거",
      },
    ],
    preset: "three-rings",
    events: [
      "initialize",
      "neighbors",
      "graph",
      "eigen",
      "refine",
      "test",
      "extract",
    ],
    advanced: [
      "고유값이 1인 개수로 K를 정하는 방법은 군집이 완전히 떨어졌을 때만 통합니다. 회전은 조금 이어진 군집에도 쓸 수 있습니다.",
      "K=1의 품질은 늘 1이라 비교할 수 없습니다. 구조가 없어도 둘 이상으로 나눕니다.",
    ],
    experimentParams: { neighbors: 7, maxClusters: 6 },
  },
  SpecialK: {
    purpose:
      "두 군집이 한 무리였을 확률의 상한이 작을 때만 군집 수를 늘립니다. 데이터가 어떤 분포를 따른다고 가정하지 않으며, 구조가 없으면 한 군집이라고 답합니다.",
    analogy:
      "반을 나누자는 제안이 올 때마다 '우연히도 이만큼 갈릴 수 있는가'를 따집니다. 우연으로 설명되는 순간 더 나누지 않습니다.",
    operations: [
      {
        title: "이웃 그래프",
        input: "점, 이웃 수",
        calculation: "가까운 점끼리 잇고 연결의 합으로 정규화합니다.",
        output: "유사도 행렬 W",
      },
      {
        title: "스펙트럼 좌표",
        input: "W의 큰 고유값과 고유벡터",
        calculation: "고유벡터의 절댓값에 고유값 크기의 제곱근을 곱합니다.",
        output: "점마다 새 좌표",
      },
      {
        title: "한 군집 더 나누기",
        input: "새 좌표, K",
        calculation: "K-Means로 K개 군집을 만듭니다.",
        output: "후보 분할",
      },
      {
        title: "군집 쌍 시험",
        input: "연결이 많은 군집 쌍",
        calculation:
          "두 군집이 한 분포에서 나왔을 때 이만큼 갈릴 확률의 상한을 구합니다.",
        output: "쌍마다 상한",
      },
      {
        title: "늘리거나 멈추기",
        input: "상한과 유의수준",
        calculation:
          "모든 쌍이 유의수준 아래면 K를 하나 늘리고, 하나라도 넘으면 앞의 K를 씁니다.",
        output: "군집 수와 군집",
      },
    ],
    equations: [
      {
        title: "스펙트럼 좌표",
        tex: "D=|V|\\,|\\Lambda|^{1/2},\\qquad W\\approx V\\Lambda V^{\\top}",
        symbols:
          "V: 고유벡터를 세운 행렬, Λ: 고유값의 대각 행렬, |·|: 성분마다 절댓값",
        meaning: "가까이 이어진 점들의 행이 비슷해지는 좌표입니다.",
        derivation: [
          "W를 두 행렬의 곱 DDᵀ로 나타내면 군집화가 K-Means 꼴의 문제가 됩니다.",
          "음의 고유값과 부호 때문에 절댓값을 씁니다.",
        ],
      },
      {
        title: "한 무리일 확률의 상한",
        tex: "p\\le n\\exp\\!\\left(-\\frac12\\cdot\\frac{t^2}{\\sigma^2 d+t/3}\\right),\\qquad t=\\max_{c}\\frac{\\lVert Z^{\\top}y_c\\rVert^2}{|y_c|}-\\sigma^2 d",
        symbols:
          "Z: 두 군집의 행을 열마다 크기로 나누고 평균을 뺀 행렬, y_c: 군집 c의 소속 벡터, σ²: Z 성분 제곱의 평균, n과 d: 행과 열의 수",
        meaning:
          "두 군집의 합이 우연으로 기대되는 크기보다 클수록 상한이 빠르게 작아집니다.",
        derivation: [
          "한 분포에서 나왔다면 ZZᵀ는 서로 독립인 열들의 행렬을 더한 값입니다.",
          "행렬 번스타인 부등식이 이런 합의 가장 큰 고유값이 기댓값에서 멀어질 확률을 제한합니다.",
          "소속 벡터로 잰 값은 가장 큰 고유값보다 클 수 없으므로 같은 상한이 성립합니다.",
        ],
      },
    ],
    numerical: {
      title: "점 20개씩인 두 군집, 좌표가 모두 0과 1",
      steps: [
        "좌표가 40개면 열마다 크기는 √20이고, 평균을 뺀 값은 ±0.5/√20입니다. σ² = 0.25 ÷ 20 = 0.0125입니다.",
        "군집 하나의 값은 40 × 0.25 = 10이므로 t = 10 − 0.0125·40 = 9.5입니다.",
        "로그 상한은 ln 40 − ½·9.5² ÷ (0.5+9.5/3) ≈ 3.69 − 12.31 = −8.62입니다. 확률로 0.0002이니 나눕니다.",
        "좌표가 10개뿐이면 t = 2.375, 로그 상한은 3.69 − 3.08 = 0.61입니다. 상한이 1을 넘어 나눌 근거가 되지 않습니다.",
      ],
    },
    parameters: [
      {
        key: "significance",
        effect: "작게 하면 더 강한 근거가 있어야 군집을 늘립니다.",
        experiment: "0.5와 0.0001에서 고른 K를 비교해 보세요.",
      },
      {
        key: "latent",
        effect:
          "좌표가 적으면 상한이 느슨해 나누지 못합니다. 너무 많으면 잡음 방향이 섞입니다.",
        experiment: "20으로 줄이면 한 군집으로 남는지 보세요.",
      },
      {
        key: "neighbors",
        effect: "군집 안은 이어지고 군집 사이는 끊길 만큼이 알맞습니다.",
        experiment: "5와 20에서 그래프와 결과를 함께 비교해 보세요.",
      },
      {
        key: "affinity",
        effect:
          "가까운 이웃 잇기는 밀도 차이에 덜 민감하고, 반경 잇기는 촘촘한 곳을 더 강하게 묶습니다.",
        experiment: "두 그래프에서 고른 K가 같은지 보세요.",
      },
      {
        key: "maxClusters",
        effect: "시험을 멈출 군집 수입니다.",
        experiment: "진짜 군집 수보다 작게 두어 보세요.",
      },
    ],
    complexity: {
      theory: "O(n³) 고유분해, K마다 K-Means 한 번",
      implementation:
        "대칭 행렬 전체를 고유분해하고 K마다 연결이 많은 쌍을 열 개까지 시험합니다.",
      space: "O(n²)",
      cost: "표본을 다시 뽑는 시험이 아니라 공식 하나라서 쌍마다 O(nd)입니다.",
    },
    implementation: [
      "간선 무게를 모두 1로 둡니다. 저자의 공개 코드와 ClustPy는 가까운 이웃 그래프의 간선에 거리를 그대로 씁니다.",
      "반경 그래프의 반경은 점의 99%가 정한 수 이상의 이웃을 갖는 가장 작은 값입니다.",
      "K-Means는 열 번 시작해 가장 좋은 결과를 씁니다.",
      "임베딩 차원은 점의 수보다 하나 작은 값까지만 쓸 수 있습니다.",
    ],
    comparison: [
      {
        other: "Self-Tuning Spectral Clustering",
        difference:
          "자가 조정 방식은 가장 잘 맞는 K를 고르므로 늘 둘 이상으로 나눕니다. SpecialK는 한 군집이라고 답할 수 있습니다.",
      },
      {
        other: "Dip-Means",
        difference:
          "Dip-Means는 거리 분포의 봉우리 수를, SpecialK는 스펙트럼 좌표의 치우침을 시험합니다.",
      },
      {
        other: "Spectral Clustering",
        difference: "스펙트럼 군집화에는 K를 미리 정해 주어야 합니다.",
      },
    ],
    references: [
      {
        title:
          "Hess, Duivesteijn (2019), k is the Magic Number – Inferring the Number of Clusters Through Nonparametric Concentration Inequalities",
        url: "https://arxiv.org/pdf/1907.02343",
        note: "원 논문의 공개본, ECML PKDD 2019",
      },
      {
        title: "SpecialK",
        url: "https://github.com/Sibylse/SpecialK",
        note: "저자의 공개 코드. 상한의 계산식을 여기서 확인했습니다.",
      },
    ],
    preset: "three-rings",
    events: ["initialize", "graph", "embedding", "assign", "test", "extract"],
    advanced: [
      "상한은 넉넉하게 잡힙니다. 점이 백 개보다 적으면 뚜렷한 군집도 하나로 남을 수 있습니다.",
      "K를 하나씩만 늘리므로, 어느 K에서 두 군집이 억지로 쪼개지면 그 뒤에 더 좋은 K가 있어도 멈춥니다.",
    ],
    experimentParams: { neighbors: 10, latent: 100 },
  },
} satisfies Partial<Record<MoreId<"linkage">, Lesson>>;
