import type { Lesson } from "../types";

/** The three engines that cluster rows and columns of a table together. */
export const matrixLessons = {
  "Spectral Co-Clustering": {
    purpose:
      "표의 행과 열을 서로 짝지어 함께 나눕니다. 문서와 단어처럼 행 묶음마다 유난히 자주 쓰는 열 묶음이 따로 있는 표에 맞습니다.",
    analogy:
      "손님과 메뉴를 선으로 잇고 주문 횟수를 선의 굵기로 둡니다. 굵은 선을 되도록 끊지 않으면서 손님과 메뉴를 함께 몇 무리로 가릅니다.",
    operations: [
      {
        title: "이분 그래프로 보기",
        input: "0 이상의 표",
        calculation:
          "행과 열을 노드로, 칸의 값을 둘을 잇는 간선 무게로 봅니다.",
        output: "행과 열을 잇는 그래프",
      },
      {
        title: "크기 맞추기",
        input: "행 합과 열 합",
        calculation: "칸마다 행 합과 열 합의 제곱근으로 나눕니다.",
        output: "정규화한 표 Aₙ",
      },
      {
        title: "특이벡터",
        input: "Aₙ",
        calculation:
          "첫 벡터는 전체 크기만 담으므로 버리고, 둘째부터 ⌈log₂K⌉개를 씁니다.",
        output: "행과 열의 짧은 좌표",
      },
      {
        title: "한꺼번에 나누기",
        input: "행 좌표와 열 좌표",
        calculation: "행과 열을 같은 공간에 놓고 K-Means로 나눕니다.",
        output: "행과 열이 섞인 묶음 K개",
      },
    ],
    equations: [
      {
        title: "정규화 절단",
        tex: "\\mathrm{Ncut}=\\sum_{c=1}^{K}\\frac{\\mathrm{cut}(V_c,\\bar V_c)}{\\mathrm{vol}(V_c)}",
        symbols:
          "V_c: c번째 묶음의 행과 열, cut: 묶음 밖으로 나가는 값의 합, vol: 묶음에 든 행 합과 열 합의 합",
        meaning: "묶음 사이로 새는 비율이며, 작을수록 짝이 뚜렷합니다.",
        derivation: [
          "새는 값만 줄이면 노드 하나를 떼어 내는 답이 나옵니다.",
          "묶음의 크기로 나눠 고르게 나누도록 합니다.",
        ],
      },
      {
        title: "특이벡터로 풀기",
        tex: "A_n=D_1^{-1/2}AD_2^{-1/2},\\qquad Z=\\begin{bmatrix}D_1^{-1/2}U\\\\ D_2^{-1/2}V\\end{bmatrix}",
        symbols:
          "D₁, D₂: 행 합과 열 합의 대각행렬, U, V: 왼쪽과 오른쪽 특이벡터 2, …, 1+⌈log₂K⌉번째",
        meaning: "Z의 한 줄이 행 하나 또는 열 하나의 좌표입니다.",
        derivation: [
          "이분 그래프의 정규화 라플라시안 고유값 문제를 행 쪽과 열 쪽으로 나눠 씁니다.",
          "두 식이 합쳐져 Aₙ의 특이값 문제가 되고, 고유값은 1−σ입니다.",
          "둘로 나눌 때 Ncut은 1−σ₂보다 작을 수 없습니다.",
        ],
      },
    ],
    numerical: {
      title: "2×2 표 [[3, 1], [1, 3]], K=2",
      steps: [
        "행 합과 열 합이 모두 4이므로 Aₙ = [[0.75, 0.25], [0.25, 0.75]]입니다.",
        "특이값은 1과 0.5이고, 둘째 벡터의 부호는 (+, −)입니다.",
        "행 1과 열 1, 행 2와 열 2가 짝이 됩니다.",
        "두 묶음에서 2씩 새고 크기는 8씩이므로 Ncut은 0.25+0.25 = 0.5입니다. 하한 1−0.5와 같아 더 줄일 수 없습니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "행과 열을 함께 나눌 묶음의 수입니다.",
        experiment: "블록이 셋인 표에서 K를 2와 4로 바꿔 보세요.",
      },
      {
        key: "iterations",
        effect: "좌표를 나누는 K-Means의 반복 한도입니다.",
        experiment: "1로 두고 새는 정도가 얼마나 큰지 보세요.",
      },
    ],
    complexity: {
      theory: "O(nm·min(n,m)+min(n,m)³)",
      implementation:
        "작은 쪽 크기의 대칭 행렬을 만들어 고유값을 모두 구합니다.",
      space: "O(nm)",
      cost: "크고 성긴 표에는 앞쪽 벡터만 구하는 반복법이 빠릅니다.",
    },
    implementation: [
      "K-Means는 열 곳에서 시작해 오차가 가장 작은 과정을 보여 줍니다.",
      "합이 0인 행과 열은 이을 곳이 없어 묶음에서 뺍니다.",
      "음수가 있는 표는 받지 않습니다.",
    ],
    comparison: [
      {
        other: "Spectral Clustering",
        difference:
          "스펙트럼 군집화는 한 종류의 노드를 나눕니다. 공동 군집화는 행과 열이라는 두 종류를 함께 나눕니다.",
      },
      {
        other: "Bimax",
        difference:
          "바이맥스는 모두 1인 겹치는 블록을 찾습니다. 공동 군집화는 모든 행과 열을 한 번씩만 배정합니다.",
      },
    ],
    references: [
      {
        title:
          "Dhillon (2001), Co-clustering documents and words using bipartite spectral graph partitioning",
        url: "https://doi.org/10.1145/502512.502550",
        note: "이분 그래프와 특이벡터의 관계",
      },
      {
        title: "scikit-learn 이중 군집화 안내",
        url: "https://scikit-learn.org/stable/modules/biclustering.html",
        note: "결과를 비교한 구현",
      },
    ],
    preset: "blobs",
    events: [
      "initialize",
      "laplacian",
      "eigen",
      "embedding",
      "assign",
      "move",
      "finish",
    ],
    advanced: [
      "K가 2보다 클 때 1−σ₂ 하한은 그대로 쓸 수 없습니다. 특이벡터 K개를 쓰는 다른 하한이 필요합니다.",
      "한 행 묶음이 열 묶음 둘에서 모두 높다면 바둑판 구조이므로 스펙트럼 이중 군집화가 맞습니다.",
    ],
    experimentParams: { k: 2 },
    experimentDataset: {
      kind: "matrix",
      values: [
        [6, 5, 0, 1],
        [5, 7, 1, 0],
        [7, 6, 0, 0],
        [0, 1, 6, 5],
        [1, 0, 5, 7],
        [0, 0, 7, 6],
      ],
    },
  },
  "Spectral Biclustering": {
    purpose:
      "행과 열을 따로 나눠 표를 바둑판처럼 만듭니다. 행 묶음과 열 묶음이 만나는 칸마다 값의 수준이 고르면 잘 맞습니다.",
    analogy:
      "뒤섞인 바둑판의 가로줄과 세로줄을 다시 늘어놓는 일과 같습니다. 줄을 알맞게 모으면 칸마다 색이 고르게 드러납니다.",
    operations: [
      {
        title: "크기 맞추기",
        input: "표",
        calculation:
          "행마다, 열마다 다른 전체 크기를 없앱니다. 나누기를 되풀이하거나 로그를 취해 평균을 뺍니다.",
        output: "정규화한 표",
      },
      {
        title: "특이벡터",
        input: "정규화한 표",
        calculation:
          "앞쪽 특이벡터 몇 개를 구하고, 전체 크기만 담은 첫 벡터는 버립니다.",
        output: "행 벡터와 열 벡터의 짝",
      },
      {
        title: "계단 모양 고르기",
        input: "후보 벡터",
        calculation:
          "값이 몇 층의 계단으로 나뉘는지 K-Means로 재서 오차가 작은 벡터를 고릅니다.",
        output: "행을 나눌 벡터, 열을 나눌 벡터",
      },
      {
        title: "비춰서 나누기",
        input: "고른 벡터",
        calculation:
          "행은 열 쪽 벡터에, 열은 행 쪽 벡터에 비춘 뒤 각각 K-Means로 나눕니다.",
        output: "행 묶음 × 열 묶음의 바둑판",
      },
    ],
    equations: [
      {
        title: "바둑판과 계단 벡터",
        tex: "Ev=\\lambda u,\\qquad E^{\\top}u=\\mu v",
        symbols: "E: 바둑판 모양의 표, u: 행 쪽 벡터, v: 열 쪽 벡터",
        meaning:
          "바둑판 표에 열 묶음마다 일정한 v를 곱하면 행 묶음마다 일정한 u가 나옵니다.",
        derivation: [
          "한 행 묶음 안에서는 행이 모두 같으므로 Ev의 값도 같습니다.",
          "거꾸로 곱해도 마찬가지라 특이벡터가 계단 모양이 됩니다.",
          "계단의 층이 곧 묶음입니다.",
        ],
      },
      {
        title: "로그 상호작용",
        tex: "K_{ij}=L_{ij}-\\bar L_{i\\cdot}-\\bar L_{\\cdot j}+\\bar L_{\\cdot\\cdot},\\qquad L=\\log A",
        symbols: "L̄ᵢ.: 행 평균, L̄.ⱼ: 열 평균, L̄..: 전체 평균",
        meaning: "행 크기와 열 크기의 곱으로 설명되는 부분을 모두 없앱니다.",
        derivation: [
          "크기의 곱에 로그를 취하면 합이 됩니다.",
          "두 평균을 빼면 합으로 된 부분이 사라집니다.",
        ],
      },
    ],
    numerical: {
      title: "4×2 표의 로그 상호작용",
      steps: [
        "표는 [[4, 1], [8, 2], [1, 4], [2, 8]]입니다. 밑이 2인 로그는 [[2, 0], [3, 1], [0, 2], [1, 3]]입니다.",
        "행 평균은 1, 2, 1, 2이고 열 평균과 전체 평균은 1.5입니다.",
        "첫 칸은 2−1−1.5+1.5 = 1입니다. 결과는 [[1, −1], [1, −1], [−1, 1], [−1, 1]]입니다.",
        "크기가 두 배 다른 1행과 2행이 똑같아져 행은 {1, 2}와 {3, 4}로 나뉩니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "행을 나눌 묶음의 수입니다.",
        experiment:
          "행 묶음이 셋인 표에서 2로 줄이면 어느 둘이 합쳐지는지 보세요.",
      },
      {
        key: "biclusterCount",
        effect: "열을 나눌 묶음의 수입니다. 칸 수는 두 묶음 수의 곱입니다.",
        experiment: "열 묶음을 3으로 늘려 보세요.",
      },
      {
        key: "laplacian",
        effect: "행과 열의 크기 차이를 없애는 방법입니다.",
        experiment: "세 방법에서 버려지는 특이벡터가 달라지는지 보세요.",
      },
      {
        key: "latent",
        effect: "계단 모양인지 살펴볼 특이벡터의 수입니다.",
        experiment: "1로 줄여도 행 묶음 셋이 나뉘는지 보세요.",
      },
      {
        key: "level",
        effect: "실제로 쓸 특이벡터의 수입니다. 너무 많으면 잡음도 들어옵니다.",
        experiment: "1과 6의 결과를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(nm·min(n,m)+min(n,m)³)",
      implementation: "행·열 나누기는 최대 1000번까지 되풀이합니다.",
      space: "O(nm)",
      cost: "K-Means를 후보 벡터마다 두 번, 마지막에 두 번 돌립니다.",
    },
    implementation: [
      "scikit-learn처럼 음수가 있으면 표 전체를 올린 뒤 나누고, 로그를 쓸 때는 가장 작은 값이 1 이상이 되게 합니다.",
      "scikit-learn은 원래 표를 벡터에 비추지만, 여기서는 정규화한 표를 비춥니다. 행의 전체 크기가 달라도 같은 묶음에 들도록 하기 위해서입니다.",
      "K-Means는 언제나 열 곳에서 시작해 오차가 가장 작은 것을 씁니다.",
    ],
    comparison: [
      {
        other: "Spectral Co-Clustering",
        difference:
          "공동 군집화는 행 묶음과 열 묶음이 하나씩 짝을 이룹니다. 이중 군집화는 모든 조합이 칸이 됩니다.",
      },
      {
        other: "Cheng–Church Biclustering",
        difference:
          "쳉–처치는 잔차가 작은 부분표를 하나씩 찾습니다. 이중 군집화는 표 전체를 한 번에 나눕니다.",
      },
    ],
    references: [
      {
        title: "Kluger et al. (2003), Spectral Biclustering of Microarray Data",
        url: "https://genome.cshlp.org/content/13/4/703",
        note: "바둑판과 특이벡터, 세 정규화",
      },
      {
        title: "scikit-learn 이중 군집화 안내",
        url: "https://scikit-learn.org/stable/modules/biclustering.html",
        note: "결과를 비교한 구현",
      },
    ],
    preset: "checker",
    events: [
      "initialize",
      "laplacian",
      "eigen",
      "embedding",
      "assign",
      "finish",
    ],
    advanced: [
      "행 묶음이 R개이고 열 묶음이 C개인 완전한 바둑판의 계수는 min(R, C)를 넘지 않습니다. 그보다 뒤의 벡터는 잡음입니다.",
      "행과 열이 여러 묶음에 겹쳐 들어가는 표라면 플레이드 모형이 맞습니다.",
    ],
    experimentParams: { k: 2, biclusterCount: 2 },
    experimentDataset: {
      kind: "matrix",
      values: [
        [8, 7, 2, 1],
        [16, 15, 3, 4],
        [9, 8, 1, 2],
        [2, 1, 8, 9],
        [3, 4, 15, 16],
        [1, 2, 7, 8],
      ],
    },
  },
  "Plaid Model": {
    purpose:
      "표를 바탕값 위에 직사각형 층이 더해진 것으로 풀어냅니다. 층은 겹칠 수 있고, 어느 층에도 들지 않는 행과 열이 남을 수 있습니다.",
    analogy:
      "투명한 색 셀로판지를 겹친 체크무늬와 같습니다. 겹친 곳은 색이 더 짙습니다. 무늬만 보고 셀로판지를 한 장씩 떼어 냅니다.",
    operations: [
      {
        title: "바탕 빼기",
        input: "표",
        calculation: "전체 평균을 빼고 남은 값을 봅니다.",
        output: "남은 값 Z",
      },
      {
        title: "층 하나 맞추기",
        input: "Z, 행과 열의 소속",
        calculation:
          "층의 높이와 소속을 번갈아 최소제곱으로 구합니다. 단계마다 소속을 0이나 1 쪽으로 조금씩 밀어붙입니다.",
        output: "층의 행, 열, 높이",
      },
      {
        title: "맞지 않는 줄 빼기",
        input: "층의 행과 열",
        calculation: "층이 그 줄의 변동을 τ만큼 설명하지 못하면 뺍니다.",
        output: "다듬은 층",
      },
      {
        title: "우연과 견주기",
        input: "층의 크기",
        calculation:
          "남은 값을 뒤섞은 표에서도 층을 찾아, 가장 큰 것보다 커야 받아들입니다.",
        output: "층을 더하거나 멈춤",
      },
      {
        title: "모든 층 다시 맞추기",
        input: "지금까지의 층",
        calculation:
          "소속은 그대로 두고 바탕과 층의 높이를 차례로 다시 구합니다.",
        output: "다음 층을 찾을 남은 값",
      },
    ],
    equations: [
      {
        title: "층을 더한 모형",
        tex: "Y_{ij}=\\mu_0+\\sum_{k=1}^{K}(\\mu_k+\\alpha_{ik}+\\beta_{jk})\\,\\rho_{ik}\\,\\kappa_{jk}",
        symbols:
          "μ₀: 바탕값, μₖ: 층의 높이, αᵢₖ와 βⱼₖ: 행 효과와 열 효과, ρᵢₖ와 κⱼₖ: 행과 열이 층에 드는지(0 또는 1)",
        meaning: "두 층에 모두 든 칸에는 두 높이가 더해집니다.",
        derivation: [
          "행도 열도 층에 들어야 ρκ가 1이 됩니다.",
          "소속에 제한이 없으므로 층끼리 겹치거나 비는 칸이 생길 수 있습니다.",
        ],
      },
      {
        title: "층의 높이",
        tex: "\\mu=\\frac{\\sum_{ij}\\rho_i\\kappa_j Z_{ij}}{\\sum_i\\rho_i^2\\sum_j\\kappa_j^2}",
        symbols: "Zᵢⱼ: 다른 층을 모두 뺀 값",
        meaning: "소속이 0과 1이면 층 안의 평균입니다.",
        derivation: [
          "Σ(Zᵢⱼ−μρᵢκⱼ)²를 μ로 미분해 0으로 둡니다.",
          "행 효과와 열 효과는 평균을 뺀 나머지에서 같은 방법으로 구합니다.",
        ],
      },
      {
        title: "층의 크기",
        tex: "\\sigma_k^2=\\sum_{ij}\\rho_{ik}\\kappa_{jk}(\\mu_k+\\alpha_{ik}+\\beta_{jk})^2",
        symbols: "σₖ²: 층 k가 설명하는 제곱합",
        meaning: "뒤섞은 표에서 나온 층의 크기와 견줄 값입니다.",
        derivation: ["층에 든 칸의 높이를 제곱해 더합니다."],
      },
    ],
    numerical: {
      title: "2×2 층 [[5, 7], [3, 5]]",
      steps: [
        "높이는 네 값의 평균인 5입니다.",
        "행 효과는 6−5 = 1과 4−5 = −1, 열 효과는 4−5 = −1과 6−5 = 1입니다.",
        "첫 칸은 5+1−1 = 5로 정확히 맞습니다. 다른 칸도 모두 맞습니다.",
        "층의 크기는 25+49+9+25 = 108입니다.",
      ],
    },
    parameters: [
      {
        key: "biclusterCount",
        effect: "찾을 층의 한도입니다. 우연보다 큰 층이 없으면 먼저 멈춥니다.",
        experiment: "층이 둘인 표에서 1로 줄여 남은 제곱합을 보세요.",
      },
      {
        key: "selection",
        effect: "층 안에서 행과 열마다 높이가 다른 것을 허용할지 정합니다.",
        experiment: "높이만 쓰면 층의 행과 열이 달라지는지 보세요.",
      },
      {
        key: "threshold",
        effect: "클수록 층에 확실히 맞는 행과 열만 남습니다.",
        experiment: "0.2와 0.8에서 층의 크기를 비교해 보세요.",
      },
      {
        key: "runs",
        effect: "많이 섞을수록 우연히 생긴 층을 받아들일 일이 줄어듭니다.",
        experiment: "잡음만 있는 표에서 1로 두고 시드를 바꿔 보세요.",
      },
      {
        key: "iterations",
        effect: "소속을 천천히 굳힐수록 처음 후보에서 벗어날 기회가 많습니다.",
        experiment: "1과 20에서 후보의 크기가 어떻게 변하는지 보세요.",
      },
    ],
    complexity: {
      theory: "층마다 O(P·S·nm), P: 섞는 횟수, S: 굳히기 단계",
      implementation: "층 하나마다 시작 후보 네 가지를 모두 맞춰 봅니다.",
      space: "O(nm)",
      cost: "시간 대부분은 섞은 표에서 층을 찾는 데 듭니다.",
    },
    implementation: [
      "바탕은 상수 하나로 둡니다. 바탕에 행 효과나 열 효과를 넣지는 않습니다.",
      "처음 소속은 남은 값의 첫 특이벡터에서 얻고, 부호 조합 네 가지 중 가장 큰 층을 남깁니다. 이 시작 방법은 논문과 다를 수 있습니다.",
      "다시 맞추기는 층을 더할 때마다 세 바퀴 돕니다.",
      "행이나 열이 하나만 남은 층은 받아들이지 않습니다.",
    ],
    comparison: [
      {
        other: "Cheng–Church Biclustering",
        difference:
          "쳉–처치는 찾은 부분을 무작위 값으로 덮고 다음을 찾습니다. 플레이드는 층을 빼므로 겹친 칸의 높이를 나눠 설명합니다.",
      },
      {
        other: "Spectral Biclustering",
        difference:
          "스펙트럼 이중 군집화는 표 전체를 바둑판으로 나눕니다. 플레이드는 겹치거나 비는 곳을 남깁니다.",
      },
    ],
    references: [
      {
        title: "Lazzeroni & Owen (2002), Plaid models for gene expression data",
        url: "https://www3.stat.sinica.edu.tw/statistica/J12N1/j12n14/j12n14.htm",
        note: "모형과 층을 더하는 방법",
      },
      {
        title: "biclust 패키지의 BCPlaid 문서",
        url: "https://search.r-project.org/library/biclust/html/BCPlaid.html",
        note: "Turner 등이 고친 다른 구현",
      },
    ],
    preset: "blobs",
    events: [
      "initialize",
      "representatives",
      "refine",
      "prune",
      "test",
      "extract",
      "maximization",
      "finish",
    ],
    advanced: [
      "행 효과와 열 효과를 모두 쓰면 층 하나가 넓은 변동을 흡수해 층의 수가 줄 수 있습니다.",
      "층의 순서는 크기에 따라 정해집니다. 큰 층을 잘못 고르면 뒤의 층도 영향을 받습니다.",
    ],
    experimentParams: { biclusterCount: 2, runs: 5 },
    experimentDataset: {
      kind: "matrix",
      values: [
        [6, 6.2, 5.9, 1, 1.1, 0.9],
        [5.8, 6.1, 6, 1.2, 1, 1],
        [6.1, 5.9, 6.2, 0.9, 1, 1.1],
        [1, 1.1, 0.9, 1, 1.2, 1],
        [1.1, 1, 1, 0.9, 1, 1.1],
        [0.9, 1, 1.1, 1, 0.9, 1],
      ],
    },
  },
} satisfies Record<string, Lesson>;
