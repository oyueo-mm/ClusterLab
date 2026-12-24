import type { Lesson } from "../types";

const small =
  "논문은 이미지와 문서 수만 건에 큰 신경망을 씁니다. 여기서는 표 자료 수십~수백 행에 층 2~3개짜리 신경망을 써서 원리만 확인합니다.";
const network =
  "신경망은 특성 수 → 은닉층 → 은닉층의 절반 → 잠재 차원이고 복원하는 쪽은 그 반대입니다. 활성 함수는 tanh, 최적화는 Adam, 묶음 크기는 32입니다.";

export const deepTreeLessons = {
  "Deep K-Means (DKM)": {
    purpose:
      "신경망과 K-평균 중심을 하나의 손실로 함께 학습합니다. 가장 가까운 중심 고르기를 부드러운 비율로 바꿔 끝까지 미분할 수 있게 합니다.",
    analogy:
      "처음에는 모든 동아리에 조금씩 발을 걸치다가, 시간이 갈수록 한 곳에만 나가게 되는 모습과 비슷합니다.",
    operations: [
      {
        title: "무작위 시작",
        input: "표준화한 행, 시드",
        calculation:
          "신경망과 대표점을 무작위로 놓습니다. 사전 학습을 켜면 K-평균 중심에서 시작합니다.",
        output: "잠재 좌표와 대표점 K개",
      },
      {
        title: "부드러운 소속",
        input: "대표점까지의 거리 제곱, 뚜렷함 α",
        calculation: "거리에 −α를 곱해 소프트맥스를 씌웁니다.",
        output: "합이 1인 소속 비율",
      },
      {
        title: "한꺼번에 갱신",
        input: "복원 오차, 비율로 평균 낸 거리",
        calculation: "두 손실을 더해 신경망과 대표점을 같은 단계에서 고칩니다.",
        output: "새 신경망과 새 대표점",
      },
      {
        title: "소속 굳히기",
        input: "α",
        calculation: "α를 0.1에서 40단계로 키우며 갱신을 되풀이합니다.",
        output: "거의 하나로 정해진 소속",
      },
    ],
    equations: [
      {
        title: "목적함수",
        tex: "L=\\frac1n\\sum_i\\Big(\\lVert x_i-\\hat x_i\\rVert^2+\\lambda\\sum_{k}\\lVert h_i-r_k\\rVert^2\\,G_{ik}\\Big)",
        symbols: "hᵢ: 잠재 좌표, r_k: 대표점, λ: 군집 손실 비중, x̂: 복원값",
        meaning: "되살리기와, 자기 대표점까지의 거리를 함께 줄입니다.",
        derivation: [
          "K-평균은 가장 가까운 대표점 하나까지의 거리만 셉니다.",
          "그 선택을 비율 G로 바꾸면 모든 항을 미분할 수 있습니다.",
        ],
      },
      {
        title: "부드러운 최소",
        tex: "G_{ik}=\\frac{e^{-\\alpha\\lVert h_i-r_k\\rVert^2}}{\\sum_{k'}e^{-\\alpha\\lVert h_i-r_{k'}\\rVert^2}},\\qquad \\alpha\\to\\infty:\\ G_{ik}\\to\\mathbb 1[k=k^*]",
        symbols: "α: 뚜렷함, k*: 가장 가까운 대표점",
        meaning: "α가 작으면 고루 나누고, 크면 가장 가까운 대표점만 남습니다.",
        derivation: [
          "분자와 분모를 가장 작은 거리의 항으로 나눕니다.",
          "나머지 항은 지수가 −α×(양수)라 α가 커지면 0이 됩니다.",
        ],
      },
      {
        title: "뚜렷함 올리기",
        tex: "\\alpha_1=0.1,\\qquad \\alpha_{i}=2^{1/(\\ln i)^2}\\,\\alpha_{i-1}",
        symbols: "αᵢ: i번째 단계의 뚜렷함",
        meaning: "처음에는 빠르게, 뒤로 갈수록 천천히 올립니다.",
        derivation: [
          "i=2이면 배율은 2^{1/0.48}, 약 4.2입니다.",
          "i=40이면 2^{1/13.6}, 약 1.05입니다.",
        ],
      },
    ],
    numerical: {
      title: "잠재 좌표 1, 대표점 0과 3",
      steps: [
        "거리 제곱은 1과 4입니다.",
        "e^{−3α}=1/2이 되는 α≈0.231에서 소속 비율은 2/3와 1/3입니다. 평균 거리 제곱은 2/3×1 + 1/3×4 = 2입니다.",
        "α=1000이면 비율이 1과 0이 되어 값은 1입니다. K-평균이 세는 거리와 같습니다.",
      ],
    },
    parameters: [
      {
        key: "lambda",
        effect:
          "0이면 군집을 배우지 않고, 너무 크면 모든 점이 한곳으로 오그라듭니다.",
        experiment: "0.1, 0.3, 3에서 복원 오차를 비교하세요.",
      },
      {
        key: "pretrainEpochs",
        effect:
          "0보다 크면 K-평균 중심에서 시작하고 α를 처음부터 1000으로 고정합니다.",
        experiment: "0과 100에서 소속이 언제 정해지는지 비교하세요.",
      },
      {
        key: "epochs",
        effect:
          "α 단계마다 학습하는 횟수입니다. 전체 횟수는 이 값의 40배입니다.",
        experiment: "2와 15에서 비어 가는 대표점이 있는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(E·n·W + E·n·K)",
      implementation: "번갈아 푸는 단계가 없어 갱신은 한 종류뿐입니다.",
      space: "O(W + nK)",
      cost: "사전 학습을 빼는 대신 군집 학습이 40단계로 길어집니다.",
    },
    implementation: [
      small,
      network,
      "대표점은 논문처럼 −1과 1 사이에서 고르게 뽑습니다.",
      "λ의 기본값 0.3은 이 작은 자료에 맞춘 값입니다.",
      "단계마다 학습이 짧으면 무작위 시작에서 대표점 하나가 점을 거의 얻지 못하는 일이 잦습니다. 횟수를 늘리거나 사전 학습을 켜면 줄어듭니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means는 소속과 중심을 번갈아 정하고, DKM은 부드러운 소속으로 한 번에 미분합니다.",
      },
      {
        other: "Fuzzy C-Means",
        difference:
          "퍼지 C-평균은 부드러운 소속이 결과이고, DKM에서는 하나로 굳히기 위한 중간 과정입니다.",
      },
    ],
    references: [
      {
        title:
          "Moradi Fard, Thonet & Gaussier (2020), Deep k-Means: Jointly clustering with k-Means and learning representations",
        url: "https://arxiv.org/abs/1806.10069",
        note: "원 논문",
      },
      {
        title: "저자 구현 (MaziarMF/deep-k-means)",
        url: "https://github.com/MaziarMF/deep-k-means",
        note: "손실과 소프트맥스 계산",
      },
    ],
    preset: "blobs",
    events: ["initialize", "representatives", "assign", "finish"],
    advanced: [
      "비율 G도 h와 r의 함수이므로 G를 지나는 기울기까지 더해야 합니다. 이를 빼면 다른 목적함수를 푸는 셈입니다.",
      "잠재 좌표를 통째로 줄이면 군집 손실은 언제든 작아집니다. 복원 오차가 그만큼 커지는 것이 유일한 제동입니다.",
    ],
  },
  N2D: {
    purpose:
      "신경망으로 줄인 자료의 이웃 관계를 평면에 펼친 뒤 정규분포로 묶습니다. 군집에 맞춰 신경망을 다시 학습하지 않습니다.",
    analogy:
      "구겨진 지도를 조심스럽게 편 다음, 평평해진 지도 위에서 동네를 나누는 일과 같습니다.",
    operations: [
      {
        title: "줄이기",
        input: "표준화한 행",
        calculation: "복원만 목표로 자기부호화기를 학습합니다.",
        output: "행마다 잠재 좌표",
      },
      {
        title: "이웃 연결",
        input: "잠재 좌표, 이웃 수",
        calculation: "가장 가까운 이웃일수록 큰 0~1 사이 세기로 잇습니다.",
        output: "이웃 그래프",
      },
      {
        title: "평면에 펼치기",
        input: "이웃 그래프",
        calculation: "이어진 점은 당기고 나머지는 밀어 평면 좌표를 고칩니다.",
        output: "평면 좌표",
      },
      {
        title: "정규분포 맞추기",
        input: "평면 좌표",
        calculation: "방향과 폭이 다른 정규분포 K개를 EM으로 맞춥니다.",
        output: "소속 확률이 가장 큰 군집",
      },
    ],
    equations: [
      {
        title: "이웃의 세기",
        tex: "p_{j|i}=\\exp\\Big(-\\frac{\\max(0,\\,d_{ij}-\\rho_i)}{\\sigma_i}\\Big),\\qquad p_{ij}=p_{j|i}+p_{i|j}-p_{j|i}p_{i|j}",
        symbols: "ρᵢ: 가장 가까운 이웃까지의 거리, σᵢ: 세기의 합을 맞추는 폭",
        meaning:
          "빽빽한 곳과 성긴 곳에서 저마다의 척도로 이웃을 정하고, 어느 한쪽이라도 이웃이면 잇습니다.",
        derivation: [
          "가장 가까운 이웃의 세기를 1로 두고 나머지를 거리로 줄입니다.",
          "세기의 합이 log₂(이웃 수+1)가 되도록 σ를 찾습니다.",
          "두 사건 중 하나라도 일어날 확률처럼 합칩니다.",
        ],
      },
      {
        title: "평면 배치의 손실",
        tex: "L=-\\sum_{i<j}\\Big[p_{ij}\\log w_{ij}+r_{ij}\\log(1-w_{ij})\\Big],\\quad w_{ij}=\\frac{1}{1+a\\lVert y_i-y_j\\rVert^{2b}}",
        symbols: "yᵢ: 평면 좌표, r: 밀어내는 세기, a=1.93, b=0.79",
        meaning: "이웃은 가까울수록, 이웃이 아닌 쌍은 멀수록 손실이 작습니다.",
        derivation: [
          "두 그래프의 세기를 확률로 보고 교차 엔트로피를 씁니다.",
          "UMAP은 이웃 하나마다 무작위 점 다섯 개를 밀어냅니다. r은 그 기댓값인 5(dᵢ+dⱼ)/2n입니다. d는 점의 세기 합입니다.",
        ],
      },
    ],
    numerical: {
      title: "이웃 세기와 평면 거리",
      steps: [
        "서로를 0.5 세기로 보는 두 점은 0.5+0.5−0.25 = 0.75로 이어집니다.",
        "평면에서 거리가 1이면 w = 1/(1+1.93) ≈ 0.341입니다.",
        "거리가 3이면 3^{1.58}≈5.68이라 w ≈ 0.083입니다. 세기 0.75인 쌍에는 너무 멀어 당겨집니다.",
      ],
    },
    parameters: [
      {
        key: "neighbors",
        effect:
          "작으면 한 군집이 여러 섬으로 끊기고, 크면 가까운 군집이 이어집니다.",
        experiment: "5, 15, 40에서 초승달이 몇 조각인지 보세요.",
      },
      {
        key: "latent",
        effect:
          "논문은 잠재 차원을 군집 수와 같게 둡니다. 너무 작으면 신경망이 군집을 겹쳐 놓습니다.",
        experiment: "초승달에서 2와 4를 비교하세요.",
      },
      {
        key: "k",
        effect: "평면에 맞출 정규분포의 수입니다.",
        experiment: "K를 늘려 이미 떨어진 섬이 다시 나뉘는지 보세요.",
      },
      {
        key: "epochs",
        effect: "짧으면 처음 배치의 모양이 남습니다.",
        experiment: "20과 200을 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(E·n·W + n² log n + T·n²)",
      implementation: "T번의 평면 배치마다 모든 쌍을 계산합니다.",
      space: "O(W + n²)",
      cost: "점이 많으면 모든 쌍의 밀어내기가 가장 오래 걸립니다.",
    },
    implementation: [
      small,
      network,
      "논문은 UMAP 라이브러리를 씁니다. 여기서는 UMAP과 같은 이웃 그래프와 거리 곡선으로 평면 배치를 직접 계산합니다.",
      "무작위로 뽑아 밀어내는 대신 그 기댓값을 모든 쌍에 적용합니다. 처음 배치는 스펙트럴 대신 주성분이고, SGD 대신 Adam을 씁니다.",
      "평면은 항상 2차원입니다.",
    ],
    comparison: [
      {
        other: "DEC",
        difference:
          "DEC는 신경망을 군집에 맞게 다시 학습하고, N2D는 그 자리에 다양체 학습을 넣습니다.",
      },
      {
        other: "Spectral Clustering",
        difference:
          "둘 다 이웃 그래프에서 새 좌표를 얻습니다. 스펙트럴은 고유벡터로, N2D는 당기고 미는 힘으로 구합니다.",
      },
      {
        other: "GMM",
        difference: "GMM을 원본에 바로 쓰면 맞물린 초승달을 타원으로 자릅니다.",
      },
    ],
    references: [
      {
        title:
          "McConville, Santos-Rodríguez, Piechocki & Craddock (2021), N2D: (Not Too) Deep Clustering via Clustering the Local Manifold of an Autoencoded Embedding",
        url: "https://arxiv.org/abs/1908.05968",
        note: "원 논문",
      },
      {
        title: "McInnes, Healy & Melville (2018), UMAP",
        url: "https://arxiv.org/abs/1802.03426",
        note: "이웃 그래프와 손실",
      },
      {
        title: "저자 구현 (rymc/n2d)",
        url: "https://github.com/rymc/n2d",
        note: "UMAP 설정과 정규분포 혼합",
      },
    ],
    preset: "moons",
    events: [
      "initialize",
      "prototype",
      "neighbors",
      "embedding",
      "expectation",
      "maximization",
      "finish",
    ],
    advanced: [
      "평면 배치는 고른 자료에서도 빈틈을 만들 수 있습니다. 섬이 보인다고 군집이 있다는 증거는 아닙니다.",
      "섬의 크기와 섬 사이의 거리에는 큰 뜻이 없습니다. 가까운 이웃 관계만 믿을 수 있습니다.",
    ],
  },
  DipDECK: {
    purpose:
      "군집을 일부러 많이 만든 뒤 봉우리가 하나로 보이는 쌍을 합칩니다. 신경망을 학습하는 동안 군집 수도 함께 찾습니다.",
    analogy:
      "지도에 작은 구역을 잔뜩 그어 두고, 사이에 골짜기가 없는 구역끼리 경계를 지우는 일과 같습니다.",
    operations: [
      {
        title: "넉넉하게 나누기",
        input: "사전 학습한 잠재 좌표",
        calculation:
          "예상보다 많은 군집으로 K-평균을 하고, 중심에 가장 가까운 실제 점을 대표로 삼습니다.",
        output: "작은 군집들과 대표점",
      },
      {
        title: "봉우리 검정",
        input: "두 군집의 점과 대표점",
        calculation:
          "두 대표점을 잇는 선에 점을 내려 봉우리가 하나인지 딥 검정을 합니다.",
        output: "쌍마다 p값",
      },
      {
        title: "신경망 학습",
        input: "복원 오차, p값",
        calculation:
          "점을 자기 대표 쪽으로, 또 p값이 큰 군집의 대표 쪽으로도 당깁니다.",
        output: "새 잠재 좌표와 소속",
      },
      {
        title: "합치기",
        input: "가장 큰 p값, 기준",
        calculation:
          "기준 이상이면 두 군집을 합치고 학습 횟수를 처음부터 다시 셉니다.",
        output: "하나 줄어든 군집",
      },
    ],
    equations: [
      {
        title: "딥 통계량",
        tex: "\\mathrm{dip}(F)=\\min_{U\\in\\mathcal U}\\ \\sup_t\\,|F(t)-U(t)|",
        symbols: "F: 내린 점의 누적 분포, 𝒰: 봉우리가 하나인 분포 전체",
        meaning: "봉우리 하나인 분포와 가장 가까울 때도 남는 차이입니다.",
        derivation: [
          "값이 크면 봉우리가 하나라고 보기 어렵습니다.",
          "같은 수의 고른 난수에서 이보다 큰 값이 나올 비율이 p값입니다.",
        ],
      },
      {
        title: "군집 손실",
        tex: "L_{clu}=\\frac{1+\\mathrm{std}(D)}{\\mathrm{mean}(D)}\\cdot\\frac1{|B|}\\sum_{i\\in B}\\sum_j \\tilde P_{l_i j}\\lVert z_i-z_{c_j}\\rVert^2",
        symbols:
          "P̃: p값 행렬에 단위행렬을 더해 행의 합을 1로 맞춘 값, D: 대표점끼리의 거리, lᵢ: 점의 군집, B: 묶음",
        meaning:
          "합칠 만한 군집끼리 가까워집니다. D로 나누므로 공간을 통째로 줄여서는 이득이 없습니다.",
        derivation: [
          "자기 군집에는 1, 다른 군집에는 p값을 준 뒤 합으로 나눕니다.",
          "대표점 사이 거리가 고르지 않으면 표준편차 항이 벌을 줍니다.",
        ],
      },
    ],
    numerical: {
      title: "대표점 0과 4, p값 0.5, 점 1",
      steps: [
        "p값 행렬에 1을 더한 행은 [1, 0.5]입니다. 합으로 나누면 [2/3, 1/3]입니다.",
        "거리 제곱은 1과 9이므로 2/3×1 + 1/3×9 = 11/3입니다.",
        "대표점 사이 평균 거리는 4, 표준편차는 0입니다. 손실은 11/3 ÷ 4 ≈ 0.917입니다.",
      ],
    },
    parameters: [
      {
        key: "maxClusters",
        effect:
          "진짜 군집 수보다 커야 합니다. 너무 크면 군집마다 점이 적어 검정이 약해집니다.",
        experiment: "3, 10, 20에서 남는 군집 수를 비교하세요.",
      },
      {
        key: "threshold",
        effect: "낮추면 서로 다른 집단까지 합치고, 높이면 조각이 남습니다.",
        experiment: "0.3, 0.7, 0.95를 비교하세요.",
      },
      {
        key: "epochs",
        effect: "합칠 쌍이 이만큼 나오지 않으면 끝납니다.",
        experiment: "5와 50에서 합친 횟수를 비교하세요.",
      },
      {
        key: "pretrainEpochs",
        effect: "적으면 집단이 덜 벌어져 처음부터 많이 합쳐집니다.",
        experiment: "20과 200을 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(E·n·W + E·K²·n log n)",
      implementation:
        "K는 줄어들기 전의 군집 수입니다. 매번 모든 쌍을 검정합니다.",
      space: "O(W + K² + n)",
      cost: "합칠 때마다 횟수를 다시 세므로 전체 학습 횟수는 자료에 따라 다릅니다.",
    },
    implementation: [
      small,
      network,
      "논문은 합치는 기준으로 0.9를 씁니다. 점이 적으면 한 집단을 반으로 나눠도 p값이 0.9에 잘 닿지 않아 기본값을 0.7로 낮췄습니다.",
      "p값은 크기별 고른 난수 400개로 구한 딥 값에 √n을 곱해 사이를 채웁니다. 점이 넷보다 적으면 봉우리 하나로 봅니다.",
      "두 군집의 크기가 두 배 넘게 차이 나면, 큰 쪽에서 가까운 점만 골라 한 번 더 검정하고 작은 p값을 씁니다.",
      "이미지 증강과 강제 합치기는 뺐습니다.",
    ],
    comparison: [
      {
        other: "Dip-Means",
        difference:
          "Dip-Means는 하나에서 나눠 가고, DipDECK은 많은 군집에서 합쳐 갑니다.",
      },
      {
        other: "DEC",
        difference:
          "DEC는 군집 수를 미리 정해야 하고, DipDECK은 학습하면서 찾습니다.",
      },
    ],
    references: [
      {
        title:
          "Leiber, Bauer, Schelling, Böhm & Plant (2021), Dip-based Deep Embedded Clustering with k-Estimation",
        url: "https://doi.org/10.1145/3447548.3467316",
        note: "원 논문",
      },
      {
        title: "저자 구현 (ClustPy)",
        url: "https://github.com/collinleiber/ClustPy",
        note: "손실, 표본 고르기, 합치는 순서",
      },
    ],
    preset: "blobs",
    events: [
      "initialize",
      "prototype",
      "assign",
      "representatives",
      "test",
      "merge",
      "finish",
    ],
    advanced: [
      "p값이 크다는 것은 봉우리가 하나라는 증명이 아니라, 둘이라고 볼 근거가 약하다는 뜻입니다.",
      "검정은 두 대표점을 잇는 한 방향만 봅니다. 휘어진 군집의 두 끝은 그 방향에서 떨어져 보여 합쳐지지 않을 수 있습니다.",
    ],
  },
  DeepECT: {
    purpose:
      "신경망을 학습하면서 군집 나무를 위에서 아래로 키웁니다. 군집 수를 미리 고르지 않고, 다 자란 나무에서 원하는 만큼 가지를 남깁니다.",
    analogy:
      "나무가 자라며 가장 무성한 가지부터 둘로 갈라지고, 잎이 없는 가지는 떨어지는 모습과 같습니다.",
    operations: [
      {
        title: "뿌리",
        input: "사전 학습한 잠재 좌표",
        calculation: "모든 점을 한 마디에 담습니다.",
        output: "마디 하나인 나무",
      },
      {
        title: "잎 나누기",
        input: "잎마다 거리 제곱합",
        calculation: "합이 가장 큰 잎을 2-평균으로 나눕니다.",
        output: "잎이 하나 늘어난 나무",
      },
      {
        title: "잎과 점 옮기기",
        input: "묶음의 점, 잎 중심",
        calculation:
          "잎 중심은 자기 점의 평균으로, 점은 형제 가지를 잇는 방향으로만 자기 중심에 다가갑니다.",
        output: "새 중심과 새 신경망",
      },
      {
        title: "안쪽 마디 갱신",
        input: "자식의 중심과 무게",
        calculation:
          "무게로 평균 내어 중심을 정하고, 점이 오지 않아 무게가 0.1 아래인 마디를 지웁니다.",
        output: "정리된 나무",
      },
      {
        title: "가지 남기기",
        input: "다 자란 나무, K",
        calculation: "가장 늦게 나눈 것부터 되돌려 K개를 남깁니다.",
        output: "평평한 군집 K개",
      },
    ],
    equations: [
      {
        title: "잎 중심 손실",
        tex: "L_{nc}=\\frac1{|A|}\\sum_{a\\in A}\\Big\\lVert \\mu_a-\\frac1{|B_a|}\\sum_{z\\in B_a}z\\Big\\rVert",
        symbols: "A: 잎 전체, B_a: 묶음에서 잎 a에 온 점",
        meaning: "잎 중심만 옮깁니다. 점의 평균은 상수로 봅니다.",
        derivation: [
          "점까지 함께 옮기면 공간 전체가 오그라들 수 있습니다.",
          "그래서 이 손실은 신경망에 기울기를 주지 않습니다.",
        ],
      },
      {
        title: "압축 손실",
        tex: "L_{dc}=\\frac{1}{2|S||B|}\\sum_{s\\in S}\\ \\sum_{a\\in\\{l_s,r_s\\}}\\sum_{z\\in B_a}\\Big|\\Big(\\frac{\\mu_{l_s}-\\mu_{r_s}}{\\lVert\\mu_{l_s}-\\mu_{r_s}\\rVert}\\Big)^{\\!\\top}(\\mu_a-z)\\Big|",
        symbols: "S: 둘로 갈라진 마디, l_s·r_s: 왼쪽·오른쪽 자식, B: 묶음",
        meaning: "두 가지를 잇는 방향으로만 점을 중심에 모읍니다.",
        derivation: [
          "점과 중심의 차이를 두 형제를 잇는 단위 방향에 내립니다.",
          "직각 방향의 차이는 사라지므로, 그 방향의 구조는 아래 마디가 나눌 수 있게 남습니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 0, 2, 8, 10과 잎 중심 2, 9",
      steps: [
        "잎마다 평균은 1과 9입니다. 중심과의 차이는 1과 0이므로 잎 중심 손실은 1/2입니다.",
        "점과 자기 중심의 차이는 2, 0, 1, 1로 합이 4입니다.",
        "갈라진 마디가 1개, 점이 4개이므로 압축 손실은 4 ÷ (2×1×4) = 0.5입니다.",
      ],
    },
    parameters: [
      {
        key: "maxClusters",
        effect: "크면 세밀한 나무가 되지만 잎마다 점이 적어집니다.",
        experiment: "4와 12에서 위쪽 가지가 그대로인지 비교하세요.",
      },
      {
        key: "k",
        effect: "학습에는 영향이 없고 마지막에 남길 가지 수만 정합니다.",
        experiment: "같은 시드에서 2, 4, 6을 비교하세요.",
      },
      {
        key: "epochs",
        effect: "앞 절반은 나무를 키우고, 나머지는 다듬습니다.",
        experiment: "10과 100을 비교하세요.",
      },
      {
        key: "pretrainEpochs",
        effect:
          "첫 분할이 나무 전체를 좌우하므로 출발하는 잠재 공간이 중요합니다.",
        experiment: "0과 100에서 첫 분할을 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(E·n·W + E·n·L²)",
      implementation:
        "L은 잎의 수입니다. 점마다 지나온 마디를 모두 계산합니다.",
      space: "O(W + n + L)",
      cost: "잎이 적으면 신경망 계산이 대부분입니다.",
    },
    implementation: [
      small,
      network,
      "손실을 나누는 방식은 ClustPy 구현을 따릅니다. 논문에 있는 이미지 증강 확장은 뺐습니다.",
      "나무의 높이는 마디 안 거리 제곱합의 제곱근입니다. 아래로 갈수록 작아집니다.",
      "점은 언제나 가장 가까운 잎에 속합니다. 안쪽 마디는 아래 잎의 점을 모두 가집니다.",
    ],
    comparison: [
      {
        other: "Bisecting K-Means",
        difference:
          "이분할 K-평균은 좌표를 두고 나누기만 하고, DeepECT는 나누는 동안 공간도 함께 배웁니다.",
      },
      {
        other: "DipDECK",
        difference:
          "DipDECK은 많은 군집을 합쳐 가고, DeepECT는 하나에서 나눠 갑니다.",
      },
    ],
    references: [
      {
        title:
          "Mautz, Plant & Böhm (2020), DeepECT: The Deep Embedded Cluster Tree",
        url: "https://doi.org/10.1007/s41019-020-00134-0",
        note: "학술지 논문",
      },
      {
        title: "ClustPy의 DeepECT",
        url: "https://github.com/collinleiber/ClustPy",
        note: "손실 배율과 나무 갱신",
      },
    ],
    preset: "unequal",
    events: ["initialize", "prototype", "split", "assign", "extract", "finish"],
    advanced: [
      "한 번 나뉜 마디는 다시 합쳐지지 않습니다. 다만 점은 학습 중에 다른 가지로 옮겨 갈 수 있습니다.",
      "거리 제곱합이 큰 잎부터 나누므로 점이 많은 집단이 작은 집단보다 먼저 갈라질 수 있습니다.",
    ],
  },
} satisfies Record<string, Lesson>;
