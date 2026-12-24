import type { Lesson } from "../types";

const network =
  "신경망은 층 2~3개짜리 완전연결이고 활성 함수는 tanh입니다. 논문의 합성곱 신경망과 이미지 자료는 쓰지 않습니다.";

export const latentModelLessons = {
  DeepDPM: {
    purpose:
      "군집 수를 정하지 않고 학습하는 도중에 나누고 합칩니다. 군집마다 작은 군집 두 개를 미리 품고 있다가, 나누는 편이 더 그럴듯하면 정말 나눕니다.",
    analogy:
      "부서마다 두 팀으로 나눈 안을 늘 준비해 두고, 정기 점검 때 나누는 편이 나은 부서만 나누며 너무 닮은 부서는 합치는 것과 같습니다.",
    operations: [
      {
        title: "특성 만들기",
        input: "표준화한 행",
        calculation:
          "줄였다가 되살리는 신경망을 학습하고 줄인 좌표를 고정합니다.",
        output: "잠재 좌표",
      },
      {
        title: "소속 배우기",
        input: "잠재 좌표, 정규분포 K개",
        calculation:
          "정규분포들이 계산한 소속 확률을 분류 신경망이 따라 하게 합니다.",
        output: "행마다 부드러운 소속",
      },
      {
        title: "분포 다시 재기",
        input: "부드러운 소속과 사전 믿음",
        calculation:
          "소속을 무게로 삼아 평균과 퍼짐을 구하고 사전 믿음 쪽으로 조금 당깁니다.",
        output: "새 정규분포",
      },
      {
        title: "나누기 제안",
        input: "군집마다 작은 군집 두 개",
        calculation:
          "하나일 때와 둘일 때 자료가 나올 확률을 견주어 둘이 크면 나눕니다.",
        output: "늘어난 군집",
      },
      {
        title: "합치기 제안",
        input: "중심이 가까운 군집 짝",
        calculation: "같은 비율을 뒤집어, 하나일 때가 크면 합칩니다.",
        output: "줄어든 군집",
      },
    ],
    equations: [
      {
        title: "소속의 손실",
        tex: "L=\\frac1n\\sum_i\\mathrm{KL}\\bigl(r_i^{E}\\Vert r_i\\bigr),\\quad r_{ik}^{E}\\propto\\pi_k\\,\\mathcal N(z_i;\\mu_k,\\Sigma_k)",
        symbols:
          "r: 분류 신경망의 소속, rᴱ: 정규분포로 계산한 소속, π, μ, Σ: 비율, 평균, 퍼짐",
        meaning: "신경망이 혼합모형의 기댓값 단계를 흉내 냅니다.",
        derivation: [
          "지금의 정규분포로 베이즈 정리를 쓰면 rᴱ가 나옵니다.",
          "rᴱ를 상수로 보면 KL의 기울기는 신경망 출력에서 r − rᴱ입니다.",
        ],
      },
      {
        title: "사전 믿음이 섞인 퍼짐",
        tex: "\\Sigma_k=\\frac{\\Psi+S_k+\\frac{\\kappa N_k}{\\kappa+N_k}(\\bar z_k-m)(\\bar z_k-m)^{\\top}}{\\nu+N_k+D+2}",
        symbols:
          "S_k: 군집 안의 흩어짐, N_k: 소속의 합, Ψ, ν, κ, m: 사전 믿음의 퍼짐, 세기, 평균의 세기, 평균",
        meaning: "점이 적은 군집은 사전 믿음을, 많은 군집은 자료를 따릅니다.",
        derivation: [
          "정규-역위샤트 사전분포는 정규분포와 곱해도 같은 꼴로 남습니다.",
          "갱신된 분포에서 확률이 가장 큰 자리를 읽으면 위 식이 됩니다.",
        ],
      },
      {
        title: "나누기의 비율",
        tex: "\\log H=\\log\\frac{\\alpha\\,\\Gamma(N_1)\\Gamma(N_2)}{\\Gamma(N)}+\\log\\frac{f(Z_1)f(Z_2)}{f(Z)}",
        symbols:
          "f: 평균과 퍼짐을 모두 적분해 없앤 자료의 확률, N₁과 N₂: 두 조각의 크기, α: 새 군집을 꺼리지 않는 정도",
        meaning: "0보다 크면 나누는 편이 더 그럴듯합니다.",
        derivation: [
          "첫 항은 디리클레 과정이 군집 크기에 주는 확률의 비율입니다. 크기를 나누면 늘 손해입니다.",
          "둘째 항은 두 분포로 설명할 때 자료의 확률이 커지는 만큼입니다. 둘을 더해 남으면 나눕니다.",
        ],
      },
    ],
    numerical: {
      title: "−1과 1 둘레에 열 점씩 놓인 군집",
      steps: [
        "크기 항은 log 10 + 2·logΓ(10) − logΓ(20) = 2.303 + 25.604 − 39.340 ≈ −11.43입니다.",
        "각 조각의 점이 중심에서 0.1씩만 떨어져 있으면 자료의 확률은 나눌 때 로그로 41.83 커집니다. 사전 믿음은 ψ=0.1, κ=0.0001, ν=3입니다.",
        "합은 −11.43 + 41.83 ≈ 30.4로 0보다 훨씬 크므로 나눕니다.",
        "열 점씩 똑같은 자리에 겹친 두 조각이면 확률이 거의 커지지 않아 합이 0보다 작고, 나누지 않습니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "시작점일 뿐이지만, 크게 시작하면 합치는 데 시간이 듭니다.",
        experiment: "1과 10에서 시작해 마지막 수가 같은지 보세요.",
      },
      {
        key: "shrink",
        effect:
          "작으면 군집이 좁다고 믿어 더 나누려 하고, 크면 가까운 집단을 하나로 두기도 합니다.",
        experiment: "0.005와 2에서 마지막 군집 수를 비교하세요.",
      },
      {
        key: "iterations",
        effect: "적으면 다 나누기 전에 끝납니다.",
        experiment: "3으로 줄여 군집이 몇 개에서 멈추는지 보세요.",
      },
      {
        key: "epochs",
        effect: "적으면 신경망이 나뉜 군집을 배우기 전에 다음 제안이 옵니다.",
        experiment: "2와 15에서 소속 오차를 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(T·E·n·(W + K·D²))",
      implementation:
        "T는 차례 수, D는 잠재 차원입니다. 정규분포마다 D×D 행렬을 다룹니다.",
      space: "O(K·W + nK)",
      cost: "군집마다 작은 신경망이 하나씩 있어 K가 늘면 느려집니다.",
    },
    implementation: [
      network,
      "논문은 군집 결과로 특성 신경망을 다시 고치는 일을 번갈아 합니다. 여기서는 사전 학습한 좌표를 그대로 두고 나누기와 합치기에 집중합니다.",
      "저자 코드는 비율이 1보다 작아도 그 비율만큼의 확률로 받아들입니다. 여기서는 1보다 클 때만 받아들입니다.",
      "나눌 때와 합칠 때의 α는 10, 다섯 행보다 큰 조각만 나누는 규칙은 저자 코드와 같습니다.",
      "사전 믿음의 퍼짐 ψ는 저자 기본값 0.005보다 크게 잡았습니다. 작은 값에서는 시드에 따라 한 집단을 더 나누는 일이 있었습니다.",
    ],
    comparison: [
      {
        other: "Bayesian GMM / DP-GMM",
        difference:
          "정해 둔 최대 수에서 시작해 필요 없는 분포의 비율을 줄이지만, DeepDPM은 나누고 합쳐 수를 직접 바꾸고 소속은 신경망이 맡습니다.",
      },
      {
        other: "DipDECK",
        difference:
          "DipDECK은 많이 만들어 두고 합치기만 하지만, DeepDPM은 나누기도 하므로 하나에서 시작할 수 있습니다.",
      },
      {
        other: "X-Means",
        difference:
          "X-Means는 BIC로 나누기만 결정하고, DeepDPM은 퍼짐까지 적분한 확률로 나누기와 합치기를 모두 판정합니다.",
      },
    ],
    references: [
      {
        title:
          "Ronen, Finder & Freifeld (2022), DeepDPM: Deep Clustering With an Unknown Number of Clusters",
        url: "https://arxiv.org/abs/2203.14309",
        note: "원 논문",
      },
      {
        title: "저자 구현 (BGU-CS-VIL/DeepDPM)",
        url: "https://github.com/BGU-CS-VIL/DeepDPM",
        note: "나누기·합치기 규칙과 기본값을 확인한 코드",
      },
    ],
    preset: "blobs",
    events: ["initialize", "prototype", "test", "split", "finish"],
    advanced: [
      "비율은 군집이 정규분포라는 가정 위에서만 옳습니다. 초승달처럼 휜 집단은 여러 조각으로 덮는 편이 정말 더 그럴듯합니다.",
      "나눌 조각이 나쁘면 나누어야 할 군집도 거절됩니다. 그래서 작은 군집 두 개를 따로 계속 학습시킵니다.",
    ],
  },
  ClusterGAN: {
    purpose:
      "군집 번호로 가짜 행을 짓고, 그 번호를 되찾는 법을 배웁니다. 되찾는 신경망에 진짜 행을 넣으면 그 행의 군집 번호가 나옵니다.",
    analogy:
      "번호가 적힌 틀로 모조품을 만들게 하고, 감정사가 진짜와 견주는 동안 다른 사람은 모조품만 보고 틀 번호를 맞힙니다. 솜씨가 늘면 진짜에도 번호를 붙일 수 있습니다.",
    operations: [
      {
        title: "번호와 잡음 뽑기",
        input: "군집 수 K",
        calculation: "번호 하나를 고르게 뽑고 작은 정규 잡음을 붙입니다.",
        output: "짓기의 재료 z",
      },
      {
        title: "심판 학습",
        input: "진짜 행과 지은 행",
        calculation:
          "진짜에는 높은 점수, 지은 행에는 낮은 점수를 주되 점수가 너무 가파르지 않게 합니다.",
        output: "두 분포의 거리",
      },
      {
        title: "짓기와 되찾기 학습",
        input: "심판의 점수, 되찾은 번호와 잡음",
        calculation:
          "점수를 올리면서, 지은 행에서 번호와 잡음을 다시 알아낼 수 있게 고칩니다.",
        output: "새 짓는 신경망과 되찾는 신경망",
      },
      {
        title: "진짜 행의 번호 읽기",
        input: "진짜 행",
        calculation: "되찾는 신경망이 가장 크게 본 번호를 고릅니다.",
        output: "군집 번호",
      },
    ],
    equations: [
      {
        title: "재료",
        tex: "z=(z_n,z_c),\\quad z_n\\sim\\mathcal N(0,0.1^2 I),\\quad z_c=e_k,\\ k\\sim\\mathcal U\\{1,\\dots,K\\}",
        symbols:
          "z_n: 연속 잡음, z_c: 한 자리만 1인 번호, e_k: k번째 자리가 1인 벡터",
        meaning:
          "잡음이 작아 서로 다른 번호의 재료는 겹치지 않습니다. 군집이 재료에 미리 새겨져 있습니다.",
        derivation: [
          "정규 잡음만 쓰면 재료가 한 덩어리라 되찾아도 군집이 나오지 않습니다.",
          "번호 사이의 거리는 √2이고 잡음의 표준편차는 0.1이라 번호가 뚜렷이 갈립니다.",
        ],
      },
      {
        title: "심판의 손실",
        tex: "L_D=\\mathbb E[D(G(z))]-\\mathbb E[D(x)]+10\\,\\mathbb E\\bigl[(\\lVert\\nabla_{\\hat x}D(\\hat x)\\rVert-1)^2\\bigr]",
        symbols: "D: 심판의 점수, G: 짓는 신경망, x̂: 진짜와 지은 행을 섞은 점",
        meaning:
          "점수 차이가 두 분포의 거리가 되게 하고, 기울기가 1에서 벗어나면 벌을 줍니다.",
        derivation: [
          "기울기가 1을 넘지 않는 점수 가운데 가장 큰 점수 차이가 바서슈타인 거리입니다.",
          "이 조건을 두 분포 사이의 점에서 벌로 바꾸면 셋째 항이 됩니다.",
        ],
      },
      {
        title: "짓기와 되찾기의 손실",
        tex: "L_{GE}=-\\mathbb E[D(G(z))]+\\beta_n\\,\\mathrm{MSE}(z_n,\\hat z_n)+\\beta_c\\,\\mathrm{CE}(z_c,\\hat z_c)",
        symbols:
          "ẑ = E(G(z)): 되찾은 재료, MSE: 제곱 오차의 평균, CE: 교차 엔트로피, β: 두 되찾기의 비중",
        meaning:
          "번호를 무시하고 같은 행만 지으면 되찾을 수 없으므로, 번호마다 다른 행을 짓게 됩니다.",
        derivation: [
          "심판만 있으면 짓는 신경망이 번호를 쓰지 않아도 벌이 없습니다.",
          "되찾기 항은 번호와 지은 행이 일대일로 짝지어질 때 가장 작습니다.",
        ],
      },
    ],
    numerical: {
      title: "점수가 D(x) = 3x₁ + 4x₂인 심판",
      steps: [
        "기울기는 어디서나 (3, 4)이고 길이는 5입니다. 벌은 10×(5−1)² = 160입니다.",
        "진짜 행 (1, 0)의 점수는 3, 지은 행 (−1, 1)의 점수는 1입니다. 심판의 손실은 1 − 3 + 160 = 158입니다.",
        "가중치 3은 벌에서 10×2×4×3/5 = 48의 기울기를 받아 줄어듭니다. 길이가 1이 될 때까지 심판이 완만해집니다.",
      ],
    },
    parameters: [
      {
        key: "gamma",
        effect: "0이면 번호가 지은 행과 이어지지 않아 군집이 나오지 않습니다.",
        experiment: "0과 1에서 번호 되찾기 오차를 비교하세요.",
      },
      {
        key: "beta",
        effect: "군집 안의 차이를 잡음이 얼마나 맡을지 정합니다.",
        experiment: "0과 10에서 꼭짓점 둘레의 퍼짐을 비교하세요.",
      },
      {
        key: "epochs",
        effect: "적으면 지은 행이 진짜와 달라 번호가 진짜에 통하지 않습니다.",
        experiment: "100과 900에서 진짜와 가짜의 차이를 보세요.",
      },
      {
        key: "k",
        effect: "번호를 고르게 뽑으므로 군집 크기도 비슷해지려 합니다.",
        experiment:
          "크기가 다른 다섯 집단에서 어느 집단이 둘로 갈라지는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(T·B·W)",
      implementation:
        "T는 갱신 횟수, B는 묶음 크기입니다. 자료의 행 수와 상관없습니다.",
      space: "O(W + nK)",
      cost: "한 번 고칠 때마다 심판을 세 번 고치고, 벌의 기울기에 두 배쯤 더 듭니다.",
    },
    implementation: [
      network,
      "심판은 저자 코드의 다섯 번 대신 세 번 고칩니다. 벌의 비중 10과 Adam의 두 관성 값 0.5, 0.9는 같습니다.",
      "되찾기의 두 비중은 저자 기본값 10 대신 1입니다. 이 크기의 자료에서는 10일 때 시드에 따라 결과가 더 흔들렸습니다.",
      "저자 코드는 되찾은 재료에 K-평균을 한 번 더 씁니다. 여기서는 가장 큰 번호를 바로 읽습니다.",
      "화면은 번호마다 정다각형의 꼭짓점을 하나씩 주고 되찾은 확률로 섞은 그림입니다. 꼭짓점 사이의 거리에는 뜻이 없습니다.",
      "이 도감의 작은 자료에서는 원본에 K-평균을 바로 쓴 것보다 낫지 않고, 시드에 따라 조금 못할 때도 있습니다.",
    ],
    comparison: [
      {
        other: "VaDE",
        difference:
          "VaDE는 확률의 아래 한계를 키우며 복원으로 배우고, ClusterGAN은 심판과 겨루며 배웁니다. 원본 행을 되살리는 항이 없습니다.",
      },
      {
        other: "K-Means",
        difference:
          "K-평균은 원본 거리로 나누지만, 여기서는 지은 행으로만 번호를 배우고 진짜 행은 마지막에 읽기만 합니다.",
      },
    ],
    references: [
      {
        title:
          "Mukherjee, Asnani, Lin & Kannan (2019), ClusterGAN: Latent Space Clustering in Generative Adversarial Networks",
        url: "https://arxiv.org/abs/1809.03627",
        note: "원 논문",
      },
      {
        title: "저자 구현 (sudiptodip15/ClusterGAN)",
        url: "https://github.com/sudiptodip15/ClusterGAN",
        note: "손실과 비중을 확인한 코드",
      },
    ],
    preset: "blobs",
    events: ["initialize", "assign", "prototype", "finish"],
    advanced: [
      "되찾는 신경망은 진짜 행을 한 번도 보지 않고 배웁니다. 지은 행이 진짜 분포를 덮지 못한 곳에서는 번호를 믿을 수 없습니다.",
      "벌의 기울기에는 미분의 미분이 필요합니다. 한 방향의 변화를 앞으로 함께 흘려보낸 뒤 한 번 거슬러 오면 전체 이계 미분 없이 구할 수 있습니다.",
    ],
  },
  "Contrastive Clustering": {
    purpose:
      "한 행을 두 가지로 바꿔 놓고 둘이 같은 행임을 알아보게 합니다. 행끼리의 대조와 군집끼리의 대조를 한 신경망에서 함께 배웁니다.",
    analogy:
      "같은 노래를 크게 튼 것과 작게 튼 것을 들려주며 같은 노래라고 가르치면, 소리 크기가 아니라 가락으로 나누게 되는 것과 같습니다.",
    operations: [
      {
        title: "두 변형 만들기",
        input: "행 하나",
        calculation:
          "세기를 바꾸고, 일부 특성을 다른 행의 값으로 바꾸고, 잡음을 더하는 일을 두 번 합니다.",
        output: "같은 행의 두 모습",
      },
      {
        title: "행 대조",
        input: "행을 구별하는 출력",
        calculation:
          "묶음 안의 모든 출력 가운데 자기 짝을 가장 비슷하게 만듭니다.",
        output: "행 대조 손실",
      },
      {
        title: "군집 대조",
        input: "군집 확률표의 열",
        calculation:
          "두 변형에서 같은 군집의 열은 비슷하게, 다른 군집의 열은 다르게 만듭니다.",
        output: "군집 대조 손실",
      },
      {
        title: "한곳으로 쏠림 막기",
        input: "군집마다 평균 확률",
        calculation: "평균 확률이 고를수록 작아지는 항을 더합니다.",
        output: "빈 군집 없는 소속",
      },
      {
        title: "소속",
        input: "바꾸지 않은 행",
        calculation: "군집 확률이 가장 큰 군집을 고릅니다.",
        output: "군집 번호",
      },
    ],
    equations: [
      {
        title: "행 대조 손실",
        tex: "\\ell_i=-\\log\\frac{\\exp(s(u_i,u_{i'})/\\tau_I)}{\\sum_{j\\ne i}\\exp(s(u_i,u_j)/\\tau_I)}",
        symbols:
          "u: 행을 구별하는 출력, i′: 같은 행의 다른 변형, s: 두 벡터의 코사인, τ_I = 0.5: 온도",
        meaning: "2B개의 출력 속에서 짝을 찾는 문제의 교차 엔트로피입니다.",
        derivation: [
          "코사인을 온도로 나눈 값을 점수로 삼아 소프트맥스를 만듭니다.",
          "정답은 짝 하나이므로 그 확률의 로그에 음수를 붙입니다.",
        ],
      },
      {
        title: "군집 대조 손실",
        tex: "\\hat\\ell_k=-\\log\\frac{\\exp(s(y_k,y_{k'})/\\tau_C)}{\\sum_{j\\ne k}\\exp(s(y_k,y_j)/\\tau_C)}",
        symbols:
          "y_k: 확률표의 k번째 열, k′: 다른 변형의 같은 열, τ_C = 1: 온도",
        meaning: "군집을 그 군집에 든 행들의 목록으로 보고 같은 대조를 합니다.",
        derivation: [
          "확률표에서 행은 점의 소속이고 열은 군집의 구성원입니다.",
          "열끼리 겹치지 않으려면 점마다 한 군집에 확률을 몰아야 하므로 소속도 뚜렷해집니다.",
        ],
      },
      {
        title: "쏠림을 막는 항",
        tex: "R=\\sum_{v\\in\\{a,b\\}}\\Bigl(\\log K+\\sum_k P_k^{v}\\log P_k^{v}\\Bigr)",
        symbols: "P_k: 묶음에서 군집 k의 평균 확률, v: 두 변형 가운데 하나",
        meaning: "모든 군집이 1/K씩 맡으면 0, 하나가 다 맡으면 2·log K입니다.",
        derivation: [
          "평균 확률의 엔트로피는 고를 때 log K로 가장 큽니다.",
          "가장 큰 값에서 지금의 엔트로피를 빼 벌로 씁니다.",
        ],
      },
    ],
    numerical: {
      title: "출력이 (1, 0)과 (0, 1)인 두 행",
      steps: [
        "변형이 원래와 똑같다면 짝과의 코사인은 1, 다른 두 출력과는 0입니다.",
        "온도 0.5에서 짝의 확률은 e²/(e²+2) = 7.389/9.389 ≈ 0.787이고 손실은 0.240입니다.",
        "두 행이 서로 다른 군집에 확률 1로 들면 열도 (1, 0)과 (0, 1)입니다. 온도 1에서 손실은 −log(e/(e+2)) ≈ 0.551입니다.",
        "두 군집이 반씩 맡으므로 쏠림의 벌은 0입니다. 한 군집이 다 맡으면 2·log 2 ≈ 1.386이 더해집니다.",
      ],
    },
    parameters: [
      {
        key: "delta",
        effect:
          "행 전체의 세기를 무시하라고 가르칩니다. 0이 없음을 뜻하는 값에만 맞습니다.",
        experiment:
          "세기가 제각각인 무늬에서 0과 0.8을 비교하세요. 0이면 센 행과 약한 행이 갈라집니다.",
      },
      {
        key: "fraction",
        effect:
          "크면 특성 몇 개에 기대지 않게 되지만, 너무 크면 군집 정보까지 지웁니다.",
        experiment: "0.1과 0.7을 비교하세요.",
      },
      {
        key: "epsilon",
        effect: "잡음보다 작은 차이는 무시하게 됩니다.",
        experiment: "0.1과 1에서 평균 확신을 비교하세요.",
      },
      {
        key: "k",
        effect: "모든 군집이 비슷한 몫을 맡으려 합니다.",
        experiment: "K를 6으로 올려도 빈 군집이 거의 없는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(E·n·(W + B·h + K²))",
      implementation:
        "B는 묶음 크기, h는 특징 수입니다. 묶음 안의 모든 짝을 잽니다.",
      space: "O(W + B² + nK)",
      cost: "묶음이 크면 대조할 짝이 많아 좋지만 시간은 제곱으로 늡니다.",
    },
    implementation: [
      network,
      "이미지의 자르기, 색 바꾸기, 흐리기 대신 세기 변화, 다른 행의 값 넣기, 정규 잡음을 씁니다. 이 선택은 논문이 아니라 이 구현의 것입니다.",
      "복원하는 신경망과 사전 학습이 없고, 두 손실은 저자 코드처럼 그대로 더합니다.",
      "묶음은 60행입니다. 묶음이 작으면 확률표의 열이 짧아 군집 대조가 흔들립니다.",
      "추천 자료에서 K-평균을 크게 앞서는 까닭은 세기를 무시해도 된다는 사실을 변형으로 알려 주었기 때문입니다. 세기 변화를 0으로 두면 이 이득이 대부분 사라집니다.",
    ],
    comparison: [
      {
        other: "DeepCluster",
        difference:
          "DeepCluster는 K-평균의 답을 정답 삼아 번갈아 배우지만, 여기서는 군집 확률을 바로 내어 K-평균 단계가 없습니다.",
      },
      {
        other: "DEC",
        difference:
          "DEC는 가까운 중심에 대한 확신을 키우고, 대조 군집화는 변형해도 같은 답이 나오는지를 기준으로 삼습니다.",
      },
    ],
    references: [
      {
        title: "Li, Hu, Liu, Peng, Zhou & Peng (2021), Contrastive Clustering",
        url: "https://arxiv.org/abs/2009.09687",
        note: "원 논문",
      },
      {
        title: "저자 구현 (Yunfan-Li/Contrastive-Clustering)",
        url: "https://github.com/Yunfan-Li/Contrastive-Clustering",
        note: "두 손실과 온도를 확인한 코드",
      },
    ],
    preset: "blobs",
    events: ["initialize", "assign", "prototype", "finish"],
    advanced: [
      "행 대조는 같은 군집의 다른 행도 밀어냅니다. 군집 대조가 이를 되돌리므로 두 손실이 조금씩 맞섭니다.",
      "변형은 무엇이 달라도 같은 것인지를 사람이 정하는 자리입니다. 군집을 바꾸는 변형을 쓰면 신경망은 틀린 것을 배웁니다.",
    ],
  },
} satisfies Record<"DeepDPM" | "ClusterGAN" | "Contrastive Clustering", Lesson>;
