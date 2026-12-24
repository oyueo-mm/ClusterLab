import type { Lesson } from "../types";

export const consensusLessons2 = {
  "NR-Kmeans": {
    purpose:
      "같은 점을 서로 다른 관점에서 두 가지로 나눕니다. 좌표축을 돌려 분할마다 자기에게 맞는 축을 갖게 하고, 그 축 안에서 K-Means를 합니다.",
    analogy:
      "도형 카드를 색으로도 모양으로도 분류할 수 있습니다. 한 가지 분류만 찾으면 다른 하나를 놓치므로, 색을 보는 축과 모양을 보는 축을 갈라 따로 분류합니다.",
    operations: [
      {
        title: "축을 무작위로 돌려 나누기",
        input: "특성 d개, 두 분할의 K",
        calculation:
          "서로 직각인 축 d개를 무작위 방향으로 잡아 두 분할에 나누어 줍니다. 첫 중심은 서로 먼 점으로 고릅니다.",
        output: "회전 V, 분할마다의 축과 중심",
      },
      {
        title: "자기 공간에서 배정하기",
        input: "분할 하나의 축과 중심",
        calculation:
          "자기 축에 비친 거리만 써서 가까운 중심에 점을 넣고, 중심을 평균으로 옮깁니다.",
        output: "분할마다의 소속",
      },
      {
        title: "흩어진 정도 비교하기",
        input: "두 분할의 소속",
        calculation:
          "분할마다 점이 중심에서 흩어진 정도를 행렬로 만들고, 그 차이의 고유값을 구합니다.",
        output: "축 방향과 고유값",
      },
      {
        title: "축 다시 나누기",
        input: "고유값",
        calculation:
          "음수인 축은 첫째 분할이, 나머지 축은 둘째 분할이 가집니다. 소속이 그대로일 때까지 배정과 축 나누기를 되풀이합니다.",
        output: "두 분할과 두 공간",
      },
      {
        title: "가장 좋은 시작 고르기",
        input: "여러 시작의 결과",
        calculation: "두 분할의 오차를 더한 값이 가장 작은 결과를 고릅니다.",
        output: "마지막 두 분할",
      },
    ],
    equations: [
      {
        title: "줄이려는 오차",
        tex: "\\mathcal J=\\sum_{j}\\sum_{c=1}^{K_j}\\sum_{x\\in C_{j,c}}\\bigl\\lVert P_j^{\\top}V^{\\top}(x-\\mu_{j,c})\\bigr\\rVert^2",
        symbols:
          "V: 직교 회전, Pⱼ: 분할 j의 축만 고르는 행렬, Cⱼ,c: 분할 j의 c번째 군집, μ: 그 평균",
        meaning:
          "분할마다 자기 공간에서 잰 K-Means 오차를 더합니다. 축 하나는 한 분할에만 속합니다.",
        derivation: [
          "V가 직교이므로 회전해도 전체 거리는 바뀌지 않습니다.",
          "축이 정해지면 분할마다 보통의 K-Means 문제가 되어, 가까운 중심 배정과 평균 이동이 오차를 늘리지 않습니다.",
        ],
      },
      {
        title: "축을 나누는 기준",
        tex: "V_{12}^{\\top}(S_1-S_2)V_{12}=U\\,\\operatorname{diag}(e_1,\\dots,e_m)\\,U^{\\top}",
        symbols:
          "Sⱼ: 분할 j의 군집 안 산포 행렬 Σ(x−μ)(x−μ)ᵀ, V₁₂: 두 분할이 가진 축, eᵢ: 고유값",
        meaning: "eᵢ < 0이면 그 축에서는 첫째 분할의 오차가 더 작습니다.",
        derivation: [
          "축 v를 첫째에 주면 오차가 vᵀS₁v, 둘째에 주면 vᵀS₂v만큼 늘어납니다.",
          "두 값의 차이 vᵀ(S₁−S₂)v가 음수인 축을 첫째에 주어야 합이 작아집니다.",
          "직교 축들로 음수 부분의 합을 가장 작게 하는 답이 고유벡터입니다.",
        ],
      },
    ],
    numerical: {
      title: "네 꼭짓점을 두 가지로 나누기",
      steps: [
        "점은 (1,1), (1,−1), (−1,1), (−1,−1)입니다. 첫째 분할은 가로 부호, 둘째 분할은 세로 부호로 나눕니다.",
        "첫째는 중심이 (±1,0)이라 세로로만 흩어집니다. S₁ = diag(0, 4)입니다. 둘째는 S₂ = diag(4, 0)입니다.",
        "S₁ − S₂ = diag(−4, 4)이므로 고유값은 가로축 −4, 세로축 4입니다.",
        "가로축은 첫째, 세로축은 둘째가 가집니다. 오차 합은 0입니다. 축을 바꾸어 주면 4 + 4 = 8입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "첫째 분할이 찾을 군집 수입니다. 어느 공간을 맡을지에도 영향을 줍니다.",
        experiment:
          "두 분할의 K를 서로 바꾸면 화면의 색이 어떻게 달라지는지 보세요.",
      },
      {
        key: "maxClusters",
        effect: "둘째 분할이 찾을 군집 수입니다.",
        experiment: "4에서 2로 줄여 둘째 분할의 오차를 비교해 보세요.",
      },
      {
        key: "selection",
        effect:
          "군집이 하나뿐인 공간을 더해, 두 분할 모두에 쓸모없는 축을 맡깁니다.",
        experiment: "축을 섞은 6차원 데이터에서 공간의 차원을 비교해 보세요.",
      },
      {
        key: "runs",
        effect: "나쁜 시작에 갇힐 가능성을 줄입니다.",
        experiment: "1과 10에서 시드를 바꾸며 오차 합을 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(RT(nKd² + d³))",
      implementation:
        "R번의 시작마다 T번 반복합니다. 반복마다 산포 행렬을 새로 만들고 고유값을 구합니다.",
      space: "점과 산포 행렬에 O(nd + d²)",
      cost: "차원이 커지면 고유값 계산이, 점이 많으면 산포 행렬 계산이 오래 걸립니다.",
    },
    implementation: [
      "분할은 둘로 고정하고, 원하면 군집이 하나인 공간을 더합니다. 원래 방법은 분할 수에 제한이 없습니다.",
      "갱신 순서와 사라진 군집의 처리는 공개 구현 ClustPy를 따릅니다. 이상치와 군집 수를 자동으로 정하는 확장은 넣지 않았습니다.",
      "두 분할이 함께 가진 축만 고유값으로 다시 나눕니다. 공간이 셋이면 두 개씩 차례로 합니다.",
      "여러 시작을 모두 계산한 뒤 가장 좋은 시작의 과정을 기록합니다.",
      "화면은 한 번에 한 분할의 색만 보여 줍니다. 둘째 분할은 끝나기 바로 전 단계에 있습니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "모든 특성을 한꺼번에 써서 분할 하나만 찾습니다. 두 구조가 섞여 있으면 둘을 곱한 만큼의 군집이 필요합니다.",
      },
      {
        other: "ORCLUS",
        difference:
          "ORCLUS는 군집마다 부분공간이 다르고 점을 한 번만 나눕니다. NR-Kmeans는 분할마다 부분공간이 다르고 점을 여러 번 나눕니다.",
      },
      {
        other: "PROCLUS",
        difference:
          "PROCLUS는 원래 특성 가운데서만 고르고 축을 돌리지 않습니다.",
      },
    ],
    references: [
      {
        title:
          "Mautz, Ye, Plant & Böhm (2018), Discovering Non-Redundant K-means Clusterings in Optimal Subspaces",
        url: "https://doi.org/10.1145/3219819.3219945",
        note: "NR-Kmeans를 제안한 논문",
      },
      {
        title:
          "Non-Redundant Subspace Clusterings with Nr-Kmeans and Nr-DipMeans",
        url: "https://eprints.cs.univie.ac.at/6600",
        note: "군집 수를 스스로 정하는 확장",
      },
      {
        title: "ClustPy",
        url: "https://github.com/collinleiber/ClustPy",
        note: "비교에 쓴 공개 구현",
      },
    ],
    preset: "four",
    events: ["initialize", "rank", "assign", "eigen", "extract", "finish"],
    advanced: [
      "단계마다 오차 합이 늘지 않으므로 유한한 반복 뒤에 멈춥니다. 다만 가장 좋은 답이라는 보장은 없습니다.",
      "두 공간이 직교한다고 해서 두 분할이 통계적으로 독립인 것은 아닙니다. 마지막 NMI가 0에 가까우면 서로 다른 정보를 담은 분할입니다.",
      "데이터에 구조가 하나뿐이면 둘째 분할은 남은 축의 잡음을 나눕니다.",
    ],
  },
  "Co-Regularized Spectral Clustering": {
    purpose:
      "두 시점의 스펙트럼 좌표를 서로 닮게 맞추며 군집을 찾습니다. 시점마다 일부만 보일 때, 한쪽이 아는 구분을 다른 쪽에 전합니다.",
    analogy:
      "한 사람은 위에서, 다른 사람은 옆에서 물건을 봅니다. 각자 정리한 그림을 번갈아 보여 주며 고치면, 혼자서는 겹쳐 보이던 물건도 구별합니다.",
    operations: [
      {
        title: "시점마다 유사도 만들기",
        input: "앞 절반과 뒤 절반의 특성",
        calculation:
          "시점마다 거리의 중앙값에 맞춘 폭으로 유사도를 구하고, 점마다의 합으로 정규화합니다.",
        output: "정규화한 유사도 L₁, L₂",
      },
      {
        title: "따로 좌표 얻기",
        input: "L₁, L₂",
        calculation: "시점마다 고유값이 큰 고유벡터 K개를 구합니다.",
        output: "첫 좌표 U₁, U₂",
      },
      {
        title: "번갈아 맞추기",
        input: "한 시점의 L과 다른 시점의 U",
        calculation:
          "다른 시점의 좌표로 만든 유사도 λUUᵀ를 L에 더하고 고유벡터를 다시 구합니다.",
        output: "상대와 가까워진 좌표",
      },
      {
        title: "이어 붙여 나누기",
        input: "U₁과 U₂",
        calculation:
          "두 좌표를 옆으로 잇고 점마다 길이를 1로 맞춘 뒤 K-Means로 나눕니다.",
        output: "군집 K개",
      },
    ],
    equations: [
      {
        title: "함께 키우는 목적함수",
        tex: "\\max_{U_1,U_2}\\ \\operatorname{tr}(U_1^{\\top}L_1U_1)+\\operatorname{tr}(U_2^{\\top}L_2U_2)+\\lambda\\operatorname{tr}(U_1U_1^{\\top}U_2U_2^{\\top}),\\quad U_v^{\\top}U_v=I",
        symbols:
          "Lᵥ: 시점 v의 정규화 유사도 D^(−1/2)KD^(−1/2), Uᵥ: 좌표 n×K, λ: 맞추는 세기",
        meaning:
          "앞의 두 항은 시점마다 좋은 스펙트럼 군집화이고, 마지막 항은 두 좌표가 나타내는 유사도가 닮을수록 커집니다.",
        derivation: [
          "좌표에서 두 점의 유사도를 UUᵀ로 봅니다.",
          "두 시점의 차이 ‖U₁U₁ᵀ − U₂U₂ᵀ‖²을 펼치면 2K − 2tr(U₁U₁ᵀU₂U₂ᵀ)입니다.",
          "2K는 일정하므로 차이를 줄이는 것과 마지막 항을 키우는 것이 같습니다.",
        ],
      },
      {
        title: "한 시점의 갱신",
        tex: "U_1\\leftarrow \\text{top-}K\\ \\text{eigenvectors of}\\ \\ L_1+\\lambda U_2U_2^{\\top}",
        symbols: "top-K eigenvectors: 고유값이 큰 순서로 고른 고유벡터 K개",
        meaning: "상대 좌표를 고정하면 보통의 스펙트럼 군집화 문제가 됩니다.",
        derivation: [
          "U₂가 고정되면 마지막 항은 tr(U₁ᵀ(λU₂U₂ᵀ)U₁)입니다.",
          "첫 항과 합치면 tr(U₁ᵀ(L₁+λU₂U₂ᵀ)U₁)이고, 최댓값은 고유값이 큰 고유벡터 K개에서 나옵니다.",
          "번갈아 최댓값을 고르므로 목적함수는 줄지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "점 두 개, K=1, λ=1",
      steps: [
        "L₁ = diag(0.6, 0.5)이면 첫 좌표는 u₁ = (1, 0)입니다. 상대는 u₂ = (1, 1)/√2라고 둡니다.",
        "일치도 (u₁·u₂)²은 0.5입니다.",
        "L₁ + u₂u₂ᵀ = [[1.1, 0.5], [0.5, 1.0]]의 큰 고유값은 1.05 + √(0.05² + 0.5²) ≈ 1.5525입니다.",
        "그 고유벡터는 약 (0.741, 0.671)이고 일치도는 약 0.9975로 오릅니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "군집 수이자 시점마다 쓰는 고유벡터의 수입니다.",
        experiment: "네 무리 데이터에서 2와 4를 비교해 보세요.",
      },
      {
        key: "lambda",
        effect:
          "0이면 두 시점을 따로 풀어 이어 붙입니다. 너무 크면 각 시점의 유사도보다 서로 맞추기가 앞섭니다.",
        experiment: "0, 0.5, 5에서 일치도와 군집을 비교해 보세요.",
      },
      {
        key: "bandwidth",
        effect: "작으면 아주 가까운 점만 잇고, 크면 먼 점도 비슷하게 봅니다.",
        experiment: "0.3, 1, 2를 비교해 보세요.",
      },
      {
        key: "iterations",
        effect: "번갈아 맞추는 횟수의 한도입니다.",
        experiment: "1과 10에서 일치도를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²d + Tn³)",
      implementation:
        "점이 160개를 넘으면 필요한 고유벡터 K개만 반복해서 구하고, 오차를 확인합니다.",
      space: "유사도 행렬에 O(n²)",
      cost: "반복마다 시점 수만큼 고유값 문제를 풉니다.",
    },
    implementation: [
      "두 좌표를 짝지어 맞추는 방식을 구현했습니다. 논문의 다른 방식인 공통 좌표에 맞추기는 넣지 않았습니다.",
      "특성을 앞뒤 절반으로 나누어 두 시점으로 삼습니다. 특성 수가 홀수면 시점 1이 하나 더 가집니다.",
      "공개 구현 mvlearn처럼 회차마다 시점 2를 먼저 고칩니다. 목적함수가 거의 늘지 않으면 일찍 멈춥니다.",
      "회차마다 보이는 색은 그때의 좌표를 K-Means로 나눈 것입니다. 다음 회차의 계산에는 쓰지 않습니다.",
      "K-Means는 열 번 시작해 오차가 가장 작은 결과를 씁니다.",
    ],
    comparison: [
      {
        other: "Spectral Clustering",
        difference:
          "특성 전체로 그래프 하나를 만듭니다. 단위가 큰 특성이 거리를 지배하면 다른 시점의 정보를 잃습니다.",
      },
      {
        other: "Constrained Spectral Clustering",
        difference:
          "사람이 준 연결과 분리 조건을 씁니다. 여기서는 다른 시점이 그 역할을 합니다.",
      },
    ],
    references: [
      {
        title:
          "Kumar, Rai & Daumé III (2011), Co-regularized Multi-view Spectral Clustering",
        url: "https://papers.nips.cc/paper/4360-co-regularized-multi-view-spectral-clustering",
        note: "짝지어 맞추기와 공통 좌표에 맞추기를 제안한 논문",
      },
      {
        title: "mvlearn",
        url: "https://github.com/mvlearn/mvlearn",
        note: "비교에 쓴 공개 구현",
      },
    ],
    preset: "four",
    events: [
      "initialize",
      "graph",
      "eigen",
      "embedding",
      "refine",
      "test",
      "assign",
      "finish",
    ],
    advanced: [
      "일치도는 tr(U₁U₁ᵀU₂U₂ᵀ)/K로, 두 좌표 공간이 같으면 1입니다. 군집이 맞다는 뜻은 아닙니다.",
      "번갈아 풀기는 가까운 극댓값에 멈출 수 있어 두 시점의 순서와 λ에 따라 답이 달라지기도 합니다.",
      "시점이 셋 이상이면 자기 말고 모든 시점의 UUᵀ를 더합니다.",
    ],
  },
} satisfies Record<string, Lesson>;
