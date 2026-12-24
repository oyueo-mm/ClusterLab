import type { Lesson } from "../types";
export const partitionLessons2 = {
  "Entropy-Weighted K-Means": {
    purpose:
      "군집마다 중요한 축을 따로 정하며 K개로 나눕니다. 어떤 군집은 이 축에서, 다른 군집은 저 축에서만 뭉치는 고차원 자료에 씁니다.",
    analogy:
      "동아리마다 뽑는 기준이 다른 것과 같습니다. 농구부는 키를, 합창부는 목소리를 눈여겨봅니다.",
    operations: [
      {
        title: "시작",
        input: "점 전체, K",
        calculation:
          "점 K개를 중심으로 고르고 모든 축의 가중치를 1/d로 둡니다.",
        output: "중심과 고른 가중치",
      },
      {
        title: "가중 거리로 배정",
        input: "중심, 군집별 가중치",
        calculation:
          "군집마다 자기 가중치로 잰 제곱거리가 가장 작은 곳에 넣습니다.",
        output: "소속",
      },
      {
        title: "평균",
        input: "군집의 점",
        calculation:
          "보통의 평균을 냅니다. 가중치는 평균에 영향을 주지 않습니다.",
        output: "새 중심",
      },
      {
        title: "가중치 고치기",
        input: "군집마다 축마다의 산포",
        calculation: "산포가 작은 축일수록 지수함수로 크게 줍니다.",
        output: "군집마다 합이 1인 가중치",
      },
    ],
    equations: [
      {
        title: "엔트로피를 더한 목적함수",
        tex: "F=\\sum_{l=1}^{K}\\left[\\sum_{i\\in C_l}\\sum_{j=1}^{d}w_{lj}(x_{ij}-z_{lj})^2+\\lambda\\sum_{j=1}^{d}w_{lj}\\log w_{lj}\\right]",
        symbols:
          "w_lj: 군집 l이 축 j에 주는 가중치, z_l: 중심, λ: 엔트로피 강도",
        meaning:
          "앞은 가중 산포, 뒤는 가중치가 한 축에 몰리는 것을 막는 항입니다.",
        derivation: [
          "앞 항만 있으면 산포가 가장 작은 축 하나에 가중치가 모두 몰립니다.",
          "뒤 항은 가중치가 고를수록 작아져 여러 축을 함께 쓰게 합니다.",
        ],
      },
      {
        title: "가중치의 닫힌 식",
        tex: "w_{lj}=\\frac{\\exp(-D_{lj}/\\lambda)}{\\sum_{t}\\exp(-D_{lt}/\\lambda)},\\qquad D_{lj}=\\sum_{i\\in C_l}(x_{ij}-z_{lj})^2",
        symbols: "D_lj: 군집 l의 축 j 산포, λ: 엔트로피 강도",
        meaning: "산포가 작은 축의 가중치가 큽니다.",
        derivation: [
          "합이 1이라는 조건에 라그랑주 승수를 붙여 w_lj로 미분합니다.",
          "D_lj + λ(log w_lj + 1) − μ = 0에서 w_lj는 exp(−D_lj/λ)에 비례합니다.",
          "합이 1이 되도록 나눕니다.",
        ],
      },
    ],
    numerical: {
      title: "축 두 개의 산포가 1과 3, λ=2",
      steps: [
        "지수값은 exp(−1/2) ≈ 0.607, exp(−3/2) ≈ 0.223입니다.",
        "합 0.830으로 나누면 가중치는 0.731과 0.269입니다.",
        "λ를 200으로 키우면 0.5025와 0.4975가 되어 보통의 K-평균에 가까워집니다.",
      ],
    },
    parameters: [
      {
        key: "lambda",
        effect:
          "작으면 축 하나에 몰리고 크면 모든 축을 고르게 봅니다. 산포의 단위를 따르므로 점이 많으면 함께 키웁니다.",
        experiment: "0.05와 5에서 가중치 표가 어떻게 달라지는지 보세요.",
      },
      {
        key: "runs",
        effect:
          "시작점이 나쁘면 엉뚱한 축을 고른 채 멈추므로 여러 번 해 봅니다.",
        experiment: "1로 두고 시드를 바꾸어 결과가 갈리는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(TnKd)",
      implementation: "시작점마다 배정, 평균, 산포를 되풀이합니다.",
      space: "O(nd + Kd)",
      cost: "가중치 계산은 K×d뿐이라 K-평균과 비슷합니다.",
    },
    implementation: [
      "R 패키지 wskm처럼 가중치가 0.0001/d 아래로 내려가지 않게 하고 다시 합을 1로 맞춥니다.",
      "빈 군집이 생기면 시작점을 다시 뽑습니다. 열 번까지 되풀이합니다.",
      "여러 시작점 가운데 목적함수가 가장 작은 계산을 보여 주는 것은 여기서 더한 부분입니다.",
      "wskm은 변화량을 부호가 있는 목적함수로 나누어 값이 음수면 바로 멈춥니다. 여기서는 절댓값으로 나눕니다.",
    ],
    comparison: [
      {
        other: "PROCLUS",
        difference:
          "PROCLUS는 군집마다 쓸 축을 골라 넣거나 빼고, 여기서는 모든 축에 0보다 큰 가중치를 줍니다.",
      },
      {
        other: "K-Means",
        difference:
          "λ가 아주 크면 모든 가중치가 1/d가 되어 K-평균과 같아집니다.",
      },
    ],
    references: [
      {
        title:
          "Jing, Ng & Huang (2007), An Entropy Weighting k-Means Algorithm for Subspace Clustering of High-Dimensional Sparse Data",
        url: "https://dblp1.uni-trier.de/rec/journals/tkde/JingNH07.html",
        note: "IEEE TKDE 19(8), 1026–1041, 원 논문의 서지",
      },
      {
        title: "wskm: ewkm.c",
        url: "https://raw.githubusercontent.com/cran/wskm/master/src/ewkm.c",
        note: "같은 시작점에서 결과를 맞춰 본 C 구현",
      },
    ],
    preset: "elongated",
    events: ["initialize", "assign", "move", "dimension", "finish"],
    advanced: [
      "축마다 단위가 다르면 산포도 단위를 따라가므로 먼저 표준화합니다.",
      "문서 군집에서는 큰 가중치를 받은 단어가 그 군집의 주제어가 됩니다.",
      "가중치를 군집마다 두지 않고 모두에게 하나만 두면 단순한 변수 가중 K-평균이 됩니다.",
    ],
    experimentParams: { k: 3 },
  },
  SubKmeans: {
    purpose:
      "군집이 드러나는 방향만 찾아 그 안에서 K-평균을 합니다. 나머지 방향은 잡음 공간으로 떼어 놓으며 차원 수도 스스로 정합니다.",
    analogy:
      "세 줄로 선 사람들을 옆에서 보면 한 덩어리지만 위에서 보면 줄이 갈립니다. 잘 갈려 보이는 자리로 옮겨 가며 줄을 세는 일입니다.",
    operations: [
      {
        title: "무작위 회전",
        input: "d차원 점",
        calculation: "직교 축을 무작위로 잡고 앞의 절반을 군집 축으로 둡니다.",
        output: "회전 V, 군집 축의 수 m",
      },
      {
        title: "군집 공간에서 배정",
        input: "앞의 m개 축으로 투영한 점",
        calculation:
          "가장 가까운 중심에 넣습니다. 잡음 축의 거리는 재지 않습니다.",
        output: "소속",
      },
      {
        title: "평균과 산포",
        input: "소속",
        calculation: "원래 공간에서 평균과 군집 안 산포 행렬을 구합니다.",
        output: "중심과 산포",
      },
      {
        title: "축 돌리기",
        input: "군집 안 산포의 합과 전체 산포",
        calculation:
          "두 행렬의 차이를 고유분해해 고윳값이 작은 순서로 축을 놓습니다.",
        output: "새 회전",
      },
      {
        title: "차원 정하기",
        input: "고윳값",
        calculation: "0보다 작은 고윳값의 수를 군집 축의 수로 삼습니다.",
        output: "새 m",
      },
    ],
    equations: [
      {
        title: "두 공간의 비용",
        tex: "J=\\sum_{k}\\sum_{i\\in C_k}\\lVert P_C^{\\top}V^{\\top}(x_i-\\mu_k)\\rVert^2+\\sum_{i}\\lVert P_N^{\\top}V^{\\top}(x_i-\\mu)\\rVert^2",
        symbols:
          "V: 직교 회전, P_C: 군집 축을 고르는 행렬, P_N: 잡음 축을 고르는 행렬, μ_k: 군집 중심, μ: 전체 평균",
        meaning:
          "군집 공간에서는 자기 중심까지, 잡음 공간에서는 전체 평균까지의 제곱거리를 셉니다.",
        derivation: [
          "잡음 공간에는 군집이 하나뿐이라 중심이 전체 평균입니다.",
          "어느 축이든 둘 중 한 공간에 들어가므로 축을 버려서 비용을 줄일 수 없습니다.",
        ],
      },
      {
        title: "축과 차원의 선택",
        tex: "\\Bigl(\\sum_k S_k-S_D\\Bigr)v_j=\\lambda_jv_j,\\qquad m=\\#\\{j:\\lambda_j<0\\}",
        symbols: "S_k: 군집 k의 산포, S_D: 전체 산포, v_j: 축, λ_j: 고윳값",
        meaning: "λ_j는 그 축을 군집 공간에 넣을 때 비용이 달라지는 양입니다.",
        derivation: [
          "J를 다시 쓰면 tr(S_D)와 군집 축에 대한 vᵀ(Σ S_k − S_D)v의 합이 됩니다.",
          "합을 가장 작게 하는 직교 축은 고윳값이 작은 고유벡터입니다.",
          "음수인 축만 넣어야 합이 가장 작습니다.",
          "Σ S_k − S_D는 군집 사이 산포의 음수라 음의 고윳값은 많아야 K−1개입니다.",
        ],
      },
    ],
    numerical: {
      title: "가로 4, 세로 6인 직사각형의 네 꼭짓점",
      steps: [
        "점 (0,0), (0,6), (4,0), (4,6)을 가로 축으로 나누면 {왼쪽 둘}, {오른쪽 둘}입니다.",
        "전체 산포는 diag(16, 36), 군집 안 산포의 합은 diag(0, 36)입니다.",
        "차이는 diag(−16, 0)이므로 고윳값이 음수인 가로 축 하나만 군집 축입니다.",
        "비용은 16 + 36 − 16 = 36입니다. 세로의 퍼짐이 잡음 공간에 그대로 남습니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "군집 축은 K−1개를 넘지 못합니다.",
        experiment: "2로 줄이면 군집 축이 하나만 남는지 보세요.",
      },
      {
        key: "runs",
        effect:
          "무작위 회전에서 시작하므로 한 번으로는 잡음 방향에 갇힐 수 있습니다.",
        experiment: "1로 두고 시드를 바꾸어 비용이 얼마나 달라지는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(T(nKd + nd² + d³))",
      implementation:
        "반복마다 산포 행렬을 새로 만들고 고유분해를 한 번 합니다.",
      space: "O(nd + d²)",
      cost: "차원이 크면 산포 행렬과 고유분해가 대부분입니다.",
    },
    implementation: [
      "고윳값이 전체 산포의 10억분의 1보다 더 작은 음수일 때만 음수로 봅니다.",
      "빈 군집은 앞 중심을 그대로 둡니다.",
      "ClustPy에 있는 설명 길이(MDL) 기준과 이상치 확장은 넣지 않았습니다.",
      "여러 시작점 가운데 비용이 가장 작은 계산을 재생합니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-평균은 모든 축의 거리를 똑같이 더해 잡음 축이 많으면 흐려집니다.",
      },
      {
        other: "ORCLUS",
        difference:
          "ORCLUS는 군집마다 다른 부분공간을 두고 차원을 사람이 정합니다. SubKmeans는 하나의 공간을 함께 쓰고 차원도 정합니다.",
      },
      {
        other: "LDA-K-Means",
        difference:
          "LDA-K-평균은 군집 안 산포로 나누어 축의 크기를 바꾸고, SubKmeans는 돌리기만 해 거리가 그대로입니다.",
      },
    ],
    references: [
      {
        title:
          "Mautz, Ye, Plant & Böhm (2017), Towards an Optimal Subspace for K-Means",
        url: "https://eprints.cs.univie.ac.at/5381",
        note: "KDD 2017, 365–373, 원 논문",
      },
      {
        title: "ClustPy",
        url: "https://github.com/collinleiber/ClustPy",
        note: "같은 회전과 중심에서 결과를 맞춰 본 Python 구현",
      },
    ],
    preset: "anisotropic",
    events: ["initialize", "assign", "move", "eigen", "finish"],
    advanced: [
      "배정, 평균, 회전이 모두 비용을 늘리지 않으므로 반드시 멈춥니다.",
      "잡음 공간에도 군집을 허용하면 여러 관점의 군집을 함께 찾는 Nr-Kmeans가 됩니다.",
      "K-평균도 회전에는 영향을 받지 않습니다. 이득은 잡음 축의 거리를 빼는 데서 나옵니다.",
    ],
    experimentParams: { k: 3 },
  },
  "LDA-K-Means": {
    purpose:
      "나눈 결과로 잘 갈리는 축을 찾고, 그 축에서 다시 나눕니다. 정답이 필요한 선형판별분석에 K-평균의 결과를 임시 정답으로 넣습니다.",
    analogy:
      "흐릿한 사진에서 대충 무리를 짓고, 그 무리가 잘 보이게 초점을 맞춘 뒤 다시 무리를 짓는 일과 같습니다.",
    operations: [
      {
        title: "주성분으로 줄이기",
        input: "d차원 점",
        calculation: "가장 넓게 퍼진 주성분 축 m개에 투영합니다.",
        output: "첫 m차원 공간",
      },
      {
        title: "줄인 공간에서 K-평균",
        input: "투영한 점",
        calculation:
          "여러 시작점의 K-평균 가운데 제곱오차가 가장 작은 것을 씁니다.",
        output: "임시 정답",
      },
      {
        title: "산포 행렬",
        input: "원래 점과 임시 정답",
        calculation: "군집 안 산포와 군집 사이 산포를 구합니다.",
        output: "S_w, S_b",
      },
      {
        title: "판별 축",
        input: "두 산포",
        calculation:
          "군집 사이가 군집 안보다 가장 크게 벌어지는 축 m개를 구합니다.",
        output: "새 m차원 공간",
      },
      {
        title: "되풀이",
        input: "새 공간",
        calculation: "K-평균을 다시 하고 소속이 그대로이면 멈춥니다.",
        output: "축과 군집",
      },
    ],
    equations: [
      {
        title: "함께 키우는 값",
        tex: "\\max_{U,\\,C_1,\\dots,C_K}\\;\\operatorname{tr}\\!\\left[(U^{\\top}S_wU)^{-1}U^{\\top}S_bU\\right]",
        symbols:
          "U: d×m 투영 행렬, S_w: 군집 안 산포, S_b: 군집 사이 산포, C_k: 군집",
        meaning: "축과 소속을 함께 바꾸어 산포의 비를 키웁니다.",
        derivation: [
          "소속을 고정하면 선형판별분석 문제입니다.",
          "축을 고정하면 줄인 공간에서 산포를 나누는 군집화 문제입니다.",
          "두 문제를 번갈아 풉니다.",
        ],
      },
      {
        title: "판별 축",
        tex: "S_b\\,u_j=\\lambda_j\\,S_w\\,u_j,\\qquad u_i^{\\top}S_wu_j=\\delta_{ij}",
        symbols: "u_j: 판별 축, λ_j: 그 축의 산포 비, δ_ij: 같으면 1, 다르면 0",
        meaning:
          "λ가 큰 순서로 m개를 고릅니다. 0이 아닌 값은 많아야 K−1개입니다.",
        derivation: [
          "S_w = LLᵀ로 나누고 v = Lᵀu로 바꿉니다.",
          "L⁻¹S_bL⁻ᵀv = λv라는 보통의 대칭 고유값 문제가 됩니다.",
          "크기를 S_w에 맞추므로 새 공간에서는 군집 안 산포가 단위 행렬이 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "납작한 마름모 두 개",
      steps: [
        "첫 군집은 (±2, 0), (0, ±1), 둘째 군집은 같은 모양을 (4, 3)만큼 옮긴 것입니다.",
        "군집 안 산포는 diag(16, 4), 군집 사이 산포는 2δδᵀ이고 δ = (4, 3)입니다.",
        "판별 축은 S_w⁻¹δ = (0.25, 0.75)입니다. 가로 간격이 더 넓어도 세로를 세 배 무겁게 봅니다.",
        "산포의 비는 2(16/16 + 9/4) = 6.5입니다.",
      ],
    },
    parameters: [
      {
        key: "subspaceDimensions",
        effect:
          "작으면 군집이 겹칠 수 있고 K−1보다 크면 의미 있는 축이 더 없습니다.",
        experiment: "1로 줄여 한 축만으로 세 무리가 갈리는지 보세요.",
      },
      {
        key: "k",
        effect: "임시 정답의 수가 틀리면 축도 틀린 쪽으로 돕니다.",
        experiment: "실제 무리보다 하나 많게 하고 산포 비를 견주세요.",
      },
    ],
    complexity: {
      theory: "O(T(nKm + nd² + d³))",
      implementation: "바깥 반복마다 K-평균 여러 번과 고유분해 한 번을 합니다.",
      space: "O(nd + d²)",
      cost: "차원이 낮으면 K-평균이, 높으면 고유분해가 오래 걸립니다.",
    },
    implementation: [
      "군집 안 산포에 전체 산포의 10억분의 1을 더해 나눌 수 있게 합니다.",
      "K-평균은 새로 고른 시작점뿐 아니라 앞 소속에서도 시작해 더 나은 쪽을 씁니다.",
      "원래 차원이 K−1 이하여도 축을 돌리고 크기를 맞추는 단계를 그대로 합니다. ClustPy는 이때 K-평균만 합니다.",
      "축의 부호는 임의라서 앞 그림과 같은 쪽을 보도록 맞춥니다.",
    ],
    comparison: [
      {
        other: "SubKmeans",
        difference:
          "SubKmeans는 비용이 줄기만 하고 차원을 스스로 정합니다. LDA-K-평균은 차원을 정해 주어야 하지만 길쭉한 군집을 둥글게 펴서 나눕니다.",
      },
      {
        other: "K-Means",
        difference:
          "K-평균은 축마다의 군집 안 퍼짐을 고려하지 않아 길쭉한 군집을 자릅니다.",
      },
    ],
    references: [
      {
        title:
          "Ding & Li (2007), Adaptive Dimension Reduction Using Discriminant Analysis and K-means Clustering",
        url: "https://icml.cc/imls/conferences/2007/proceedings/abstracts/521.htm",
        note: "ICML 2007, 원 논문의 초록",
      },
      {
        title: "ClustPy",
        url: "https://github.com/collinleiber/ClustPy",
        note: "소속과 부분공간을 맞춰 본 Python 구현",
      },
    ],
    preset: "anisotropic",
    events: ["initialize", "assign", "move", "eigen", "finish"],
    advanced: [
      "새 공간에서 하는 K-평균은 산포 비가 아니라 제곱오차를 줄이므로 비가 매번 커진다는 보장은 없습니다.",
      "모든 군집의 공분산이 같다고 보는 가우시안 혼합모델과 가정이 닮았습니다.",
      "점이 차원보다 많지 않으면 먼저 주성분으로 차원을 줄이는 편이 안전합니다.",
    ],
    experimentParams: { k: 3 },
  },
  "Genetic K-Means": {
    purpose:
      "여러 나누기 답안을 진화시켜 제곱오차가 작은 것을 찾습니다. 교차 대신 K-평균 한 걸음을 써서 답안을 빠르게 다듬습니다.",
    analogy:
      "답안지 스무 장을 두고 점수 좋은 답안을 더 많이 베끼고, 몇 문항을 바꿔 보고, 조금씩 고치기를 되풀이하는 일입니다.",
    operations: [
      {
        title: "첫 세대",
        input: "점 전체, K, 개체 수",
        calculation:
          "점마다 군집 번호를 무작위로 적은 답안을 만듭니다. 빈 군집은 없게 합니다.",
        output: "답안 N개",
      },
      {
        title: "선택",
        input: "답안마다의 제곱오차",
        calculation:
          "오차가 작을수록 큰 확률로, 겹치는 것을 허용해 N번 뽑습니다.",
        output: "살아남은 답안",
      },
      {
        title: "돌연변이",
        input: "답안의 군집 번호",
        calculation:
          "작은 확률로 번호를 다시 뽑습니다. 가까운 중심일수록 잘 뽑힙니다.",
        output: "조금 달라진 답안",
      },
      {
        title: "K-평균 한 걸음",
        input: "달라진 답안",
        calculation: "평균을 내고 모든 점을 가장 가까운 중심에 다시 넣습니다.",
        output: "다듬은 답안",
      },
      {
        title: "가장 좋은 답안 기억",
        input: "이번 세대",
        calculation: "지금까지의 최저 오차보다 작으면 따로 적어 둡니다.",
        output: "마지막에 내놓을 답안",
      },
    ],
    equations: [
      {
        title: "시그마 절단 적합도",
        tex: "F(s)=\\max\\bigl(0,\\;f(s)-(\\bar f-c\\,\\sigma)\\bigr),\\qquad f(s)=-\\mathrm{SE}(s)",
        symbols:
          "s: 답안, SE: 제곱오차, f̄, σ: 이번 세대 f의 평균과 표준편차, c: 상수 2",
        meaning: "평균보다 2σ 넘게 나쁜 답안은 뽑히지 않습니다.",
        derivation: [
          "룰렛 선택에는 음수가 아닌 값이 필요한데 f는 음수입니다.",
          "평균에서 cσ를 뺀 값을 기준점으로 삼아 옮기고 음수는 0으로 자릅니다.",
          "답안이 뽑힐 확률은 F(s)를 모든 F의 합으로 나눈 값입니다.",
        ],
      },
      {
        title: "거리에 따른 돌연변이",
        tex: "p_j=\\frac{c_m d_{\\max}-d_j}{\\sum_{l}(c_m d_{\\max}-d_l)}",
        symbols:
          "d_j: 점과 중심 j의 거리, d_max: 그 가운데 최댓값, c_m: 상수 1.5",
        meaning: "먼 군집으로도 갈 수 있지만 가까운 군집이 더 잘 뽑힙니다.",
        derivation: [
          "거리가 클수록 작아지도록 큰 값에서 거리를 뺍니다.",
          "c_m이 1보다 커서 가장 먼 군집의 확률도 0이 아닙니다.",
        ],
      },
    ],
    numerical: {
      title: "선택과 돌연변이의 확률",
      steps: [
        "제곱오차가 2, 4, 6이면 평균은 4, 표준편차는 1.633입니다.",
        "적합도는 4 + 3.266 − 오차, 곧 5.266, 3.266, 1.266입니다. 뽑힐 확률은 0.537, 0.333, 0.129입니다.",
        "한 점에서 중심까지 거리가 1, 3, 5이면 7.5에서 뺀 값은 6.5, 4.5, 2.5입니다.",
        "합 13.5로 나누면 새 군집이 될 확률은 0.481, 0.333, 0.185입니다.",
      ],
    },
    parameters: [
      {
        key: "sampleSize",
        effect:
          "많을수록 좋은 답안이 섞여 있을 가능성이 크고 계산은 비례해 늘어납니다.",
        experiment: "4와 40에서 최저 오차가 내려가는 속도를 견주세요.",
      },
      {
        key: "fraction",
        effect:
          "0이면 지역 최적에서 벗어나지 못하고, 너무 크면 다듬은 답안이 흐트러집니다.",
        experiment: "0, 0.05, 0.5를 견주어 보세요.",
      },
      {
        key: "iterations",
        effect: "늘릴수록 최저 오차는 같거나 작아집니다.",
        experiment:
          "마지막으로 기록이 바뀐 세대를 확인하고 그만큼만 돌려 보세요.",
      },
    ],
    complexity: {
      theory: "O(G·N·nKd)",
      implementation:
        "세대마다 모든 답안에 돌연변이와 K-평균 한 걸음을 하고 오차를 다시 잽니다.",
      space: "O(Nn)",
      cost: "K-평균을 N번 나란히 G걸음 돌리는 것과 비슷합니다.",
    },
    implementation: [
      "처음 답안은 점 K개를 서로 다른 군집에 먼저 넣고 나머지를 무작위로 채웁니다.",
      "군집에 하나뿐인 점은 돌연변이하지 않아 빈 군집이 생기지 않습니다.",
      "K-평균 한 걸음에서 빈 군집이 생기면 가장 흩어진 군집의 가장 먼 점을 옮겨 채웁니다.",
      "모든 세대를 계산하지만 처음 다섯 세대와 기록이 바뀐 세대, 2의 거듭제곱 세대만 재생합니다.",
      "연산자의 상수와 빈 군집 처리는 원문을 구하지 못해 알려진 설명에 따라 옮겼습니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-평균은 시작점 하나에서 내려가 멈추고, 여기서는 여러 답안이 돌연변이로 지역 최적을 벗어납니다.",
      },
      {
        other: "CLARANS",
        difference:
          "CLARANS는 답안 하나를 이웃 답안으로 무작위로 바꾸어 가고, 유전 K-평균은 답안 무리를 함께 움직입니다.",
      },
    ],
    references: [
      {
        title: "Krishna & Murty (1999), Genetic K-Means Algorithm",
        url: "https://eprints.iisc.ac.in/2937",
        note: "IEEE Trans. SMC-B 29(3), 433–439, 원 논문",
      },
      {
        title:
          "Lu, Lu, Fotouhi, Deng & Brown (2004), Incremental genetic K-means algorithm and its application in gene expression data analysis",
        url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC543472/",
        note: "빠르게 고친 후속 방법과 유전자 발현 자료 적용",
      },
    ],
    preset: "five",
    events: ["initialize", "visit", "extract", "swap", "move", "finish"],
    advanced: [
      "돌연변이 확률이 0보다 크면 어떤 답안에서 다른 어떤 답안으로도 갈 수 있습니다. 가장 좋은 답안을 따로 기억하면 세대가 끝없이 이어질 때 전역 최적에 이른다는 증명의 바탕입니다.",
      "보통의 교차는 군집 번호의 뜻이 답안마다 달라 좋은 답안을 망치기 쉽습니다. K-평균 한 걸음을 대신 쓰는 까닭입니다.",
      "돌연변이가 없고 개체가 하나면 K-평균과 같아집니다.",
    ],
    experimentParams: { k: 3 },
  },
} satisfies Record<string, Lesson>;
