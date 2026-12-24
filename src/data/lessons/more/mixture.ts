import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { geometricMixtureLessons } from "./mixture-2";

const kParameter = {
  key: "k" as const,
  effect:
    "늘리면 로그우도는 대체로 오르지만, 한 집단이 여러 성분으로 쪼개질 수 있습니다.",
  experiment:
    "K를 하나씩 늘리며 로그우도의 증가 폭이 작아지는 곳을 찾아보세요.",
};
const runsParameter = {
  key: "runs" as const,
  effect:
    "EM은 시작 위치에 따라 다른 답에 멈춥니다. 여러 번 시작하면 나쁜 답에 머물 가능성이 줄어듭니다.",
  experiment: "1로 줄이고 시드를 바꾸며 결과가 얼마나 달라지는지 비교하세요.",
};
export const mixtureLessons: Record<MoreId<"mixture">, Lesson> = {
  ...geometricMixtureLessons,
  "Bayesian GMM / DP-GMM": {
    purpose:
      "성분을 넉넉히 두고 필요 없는 것은 비우며 군집 수를 정합니다. 군집 수를 미리 정하지 않는 디리클레 과정 혼합을 변분 추론으로 근사합니다. 중심이나 퍼짐도 값 하나가 아니라 분포로 다룹니다.",
    analogy:
      "길이 1인 막대를 꺾어 군집에 나눠 줍니다. 앞 군집이 길게 가져가면 뒤 군집에는 거의 남지 않습니다.",
    operations: [
      {
        title: "성분을 넉넉히 두기",
        input: "점, 최대 성분 수 T, 시드",
        calculation: "서로 떨어진 점 T개를 고르고 점마다 가까운 쪽에 붙입니다.",
        output: "첫 소속",
      },
      {
        title: "막대 꺾기",
        input: "성분별 점의 수",
        calculation:
          "자기 몫과 뒤 성분들의 몫을 비교해 막대를 꺾는 비율의 분포를 고칩니다.",
        output: "성분의 기대 비율",
      },
      {
        title: "중심과 퍼짐의 분포",
        input: "소속 확률, 사전분포",
        calculation:
          "가중 평균과 가중 공분산을 사전분포와 합칩니다. 점이 적은 성분은 사전분포로 돌아갑니다.",
        output: "가우시안–위샤트 분포",
      },
      {
        title: "소속 확률",
        input: "성분별 분포",
        calculation:
          "로그 비율과 로그 밀도의 기댓값을 더한 뒤 합이 1이 되게 나눕니다.",
        output: "점마다의 소속 확률",
      },
      {
        title: "반복",
        input: "변분 하한",
        calculation: "하한이 거의 늘지 않을 때까지 되풀이합니다.",
        output: "점을 가진 성분만 남은 군집",
      },
    ],
    equations: [
      {
        title: "막대 꺾기 비율",
        tex: "\\pi_k=v_k\\prod_{j<k}(1-v_j),\\quad v_k\\sim\\mathrm{Beta}(1,\\alpha)",
        symbols:
          "πₖ: k번째 성분의 비율, vₖ: 남은 막대에서 꺾는 비율, α: 집중도",
        meaning:
          "α가 작으면 처음 몇 번에 막대를 거의 다 쓰므로 적은 성분에 몰립니다.",
        derivation: [
          "첫 성분은 v₁을 가져가고 1−v₁이 남습니다.",
          "둘째 성분은 남은 길이에서 v₂만큼 가져가므로 (1−v₁)v₂입니다.",
          "마지막 성분 T에서 v_T=1로 두면 비율의 합이 1입니다.",
        ],
      },
      {
        title: "비율의 갱신",
        tex: "q(v_k)=\\mathrm{Beta}\\Big(1+N_k,\\ \\alpha+\\sum_{j>k}N_j\\Big),\\quad N_k=\\sum_i r_{ik}",
        symbols: "rᵢₖ: 점 i가 성분 k에 속할 확률, Nₖ: 성분 k가 가진 점의 양",
        meaning: "많은 점을 가진 성분은 막대를 길게 꺾습니다.",
        derivation: [
          "소속이 k인 점은 vₖ를, k보다 뒤인 점은 1−vₖ를 한 번씩 곱합니다.",
          "이 곱을 Beta(1, α)와 합치면 지수가 더해져 다시 베타 분포가 됩니다.",
        ],
      },
      {
        title: "변분 하한",
        tex: "\\mathcal L(q)=\\mathbb E_q[\\log p(X,Z,v,\\mu,\\Lambda)]-\\mathbb E_q[\\log q]\\le\\log p(X)",
        symbols: "Z: 점의 소속, μ, Λ: 성분의 중심과 정밀도, q: 근사 분포",
        meaning:
          "근사가 정확할수록 하한이 데이터의 로그 확률에 가까워집니다. 갱신할 때마다 줄지 않습니다.",
        derivation: [
          "log p(X)에서 하한을 빼면 KL(q‖p)이고, 이 값은 0보다 작지 않습니다.",
          "q를 소속과 모수로 나누고 하나를 고정한 채 다른 하나의 최적해를 구합니다.",
          "각 갱신이 최댓값을 고르므로 하한은 줄지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "점 아홉 개, 성분 셋, α=1",
      steps: [
        "성분이 점을 6개, 3개, 0개 가졌습니다.",
        "q(v₁)=Beta(1+6, 1+3)=Beta(7, 4)이므로 평균은 7/11입니다.",
        "q(v₂)=Beta(1+3, 1+0)=Beta(4, 1)이므로 평균은 0.8입니다.",
        "기대 비율은 0.636, 0.364×0.8=0.291, 0.364×0.2=0.073입니다. 점이 없는 셋째 성분에는 거의 남지 않습니다.",
      ],
    },
    parameters: [
      {
        key: "maxClusters",
        effect: "군집 수의 상한입니다. 결과보다 넉넉히 크게 둡니다.",
        experiment: "5와 15에서 끝까지 남는 성분 수를 비교하세요.",
      },
      {
        key: "alpha",
        effect: "크게 하면 새 성분에도 비율을 나눠 주어 더 많이 남습니다.",
        experiment: "0.01과 100에서 기대 비율 막대를 비교하세요.",
      },
      {
        key: "scaleCoefficient",
        effect:
          "예상하는 군집의 크기입니다. 점이 적을수록 결과가 이 값에 크게 좌우됩니다.",
        experiment: "0.05와 1에서 군집 수가 어떻게 달라지는지 보세요.",
      },
      runsParameter,
    ],
    complexity: {
      theory: "반복마다 O(TnKd² + Kd³), 여기서 K는 최대 성분 수",
      implementation:
        "성분마다 공분산을 분해하고 점마다 거리를 잽니다. 시작 횟수만큼 되풀이합니다.",
      space: "반복 기록을 포함해 O(TnK)",
      cost: "비워진 성분도 끝까지 계산하므로 최대 성분 수에 비례해 느려집니다.",
    },
    implementation: [
      "사전 중심은 데이터 평균, 사전 공분산은 데이터 공분산에 ‘사전 군집 크기’를 곱한 값입니다. 사전 중심의 무게는 점 하나와 같습니다.",
      "집중도 α는 고정합니다. 원 논문은 α에도 감마 사전분포를 둘 수 있게 합니다.",
      "성분을 합치거나 쪼개는 이동은 하지 않고, 여러 시작 가운데 하한이 가장 높은 것을 고릅니다.",
      "점을 하나도 갖지 못한 성분의 타원은 그리지 않습니다. 비율은 막대에 남습니다.",
    ],
    comparison: [
      {
        other: "GMM",
        difference:
          "GMM은 K를 정해야 하고 모든 성분을 씁니다. 이 방법은 사전분포가 남는 성분을 비웁니다.",
      },
      {
        other: "DP-Means",
        difference:
          "DP-Means는 디리클레 과정 혼합에서 분산을 0으로 보낸 극한이며, 소속이 확률이 아니라 하나로 정해집니다.",
      },
      {
        other: "X-Means",
        difference:
          "X-Means는 군집을 쪼개며 늘리고, 이 방법은 비우며 줄입니다.",
      },
    ],
    references: [
      {
        title:
          "Blei & Jordan (2006), Variational inference for Dirichlet process mixtures",
        url: "https://doi.org/10.1214/06-BA104",
        note: "막대 꺾기를 T개에서 자르는 변분 추론",
      },
      {
        title: "scikit-learn, Variational Bayesian Gaussian mixture",
        url: "https://scikit-learn.org/stable/modules/mixture.html",
        note: "검증에 쓴 구현과 사전분포의 뜻",
      },
    ],
    preset: "five",
    events: ["initialize", "assign", "maximization", "expectation", "finish"],
    advanced: [
      "q(v_T)=1로 자르는 것은 근사 분포뿐이며, 모형 자체는 성분이 무한히 많습니다.",
      "점이 많아질수록 디리클레 과정은 작은 군집을 더 만드는 경향이 있어, 남은 성분 수를 참값의 일관된 추정으로 볼 수는 없습니다.",
      "한 집단을 두 성분이 나눠 가지면 둘을 합치는 길이 매우 완만해 반복이 멈출 수 있습니다.",
    ],
  },
  "von Mises–Fisher Mixture": {
    experimentDataset: {
      kind: "numeric",
      values: [
        [1, 0.1],
        [3, 0.2],
        [0.5, -0.02],
        [2, 0.3],
        [0.1, 1],
        [0.3, 2.5],
        [-0.02, 0.6],
        [0.2, 3],
      ],
    },
    purpose:
      "길이는 버리고 방향이 비슷한 점끼리 묶습니다. 행마다 길이를 1로 맞춘 뒤, 구면 위의 정규분포라 할 수 있는 폰 미제스–피셔 분포를 섞습니다. 문서의 단어 빈도처럼 비율이 중요한 자료에 어울립니다.",
    analogy:
      "나침반 바늘을 모아 놓고 가리키는 쪽이 비슷한 것끼리 나누는 일입니다. 바늘이 길든 짧든 상관없습니다.",
    operations: [
      {
        title: "길이 맞추기",
        input: "수치 행",
        calculation: "행을 자기 길이로 나눕니다.",
        output: "구면 위의 점",
      },
      {
        title: "시작 방향",
        input: "구면 위의 점, K, 시드",
        calculation: "점 K개를 무작위로 골라 나머지를 가까운 쪽에 붙입니다.",
        output: "첫 소속",
      },
      {
        title: "방향과 집중도",
        input: "소속 확률",
        calculation:
          "소속 확률로 가중해 벡터를 더합니다. 합의 방향이 평균 방향, 합의 길이가 집중도를 정합니다.",
        output: "평균 방향 μ, 집중도 κ, 비율",
      },
      {
        title: "소속 확률",
        input: "μ, κ, 비율",
        calculation: "평균 방향과의 코사인에 κ를 곱해 성분끼리 비교합니다.",
        output: "점마다의 소속 확률",
      },
    ],
    equations: [
      {
        title: "폰 미제스–피셔 밀도",
        tex: "f(x\\mid\\mu,\\kappa)=C_d(\\kappa)\\,e^{\\kappa\\mu^\\top x},\\quad C_d(\\kappa)=\\frac{\\kappa^{d/2-1}}{(2\\pi)^{d/2}I_{d/2-1}(\\kappa)}",
        symbols:
          "x, μ: 길이 1인 벡터, κ≥0: 집중도, I: 제1종 변형 베셀 함수, d: 특성 수",
        meaning:
          "μ와 이루는 각이 작을수록 밀도가 높습니다. κ=0이면 모든 방향이 같습니다.",
        derivation: [
          "길이가 1이면 ‖x−μ‖²=2−2μᵀx입니다.",
          "정규분포의 지수에 넣으면 κμᵀx와 상수만 남습니다.",
          "구면 전체의 적분이 1이 되도록 C_d(κ)를 정합니다.",
        ],
      },
      {
        title: "집중도",
        tex: "A_d(\\kappa)=\\frac{I_{d/2}(\\kappa)}{I_{d/2-1}(\\kappa)}=\\bar r_k,\\qquad \\kappa_0=\\frac{\\bar r_k d-\\bar r_k^3}{1-\\bar r_k^2}",
        symbols:
          "r̄ₖ: 가중 평균 벡터의 길이, κ₀: 논문의 근사식이며 여기서는 시작값",
        meaning:
          "방향이 한데 모이면 평균 벡터가 길어지고 κ가 커집니다. 흩어지면 서로 지워져 짧아집니다.",
        derivation: [
          "로그우도에서 κ가 들어간 항은 N(log C_d(κ)+κr̄)입니다.",
          "미분하면 −C_d′(κ)/C_d(κ)=A_d(κ)이므로 A_d(κ)=r̄입니다.",
          "이 식은 κ로 풀어 쓸 수 없어 근사식에서 뉴턴법으로 찾습니다.",
        ],
      },
    ],
    numerical: {
      title: "길이가 다른 두 벡터",
      steps: [
        "(3, 4)와 (8, 6)의 길이는 5와 10입니다. 나누면 (0.6, 0.8)과 (0.8, 0.6)입니다.",
        "평균 벡터는 (0.7, 0.7), 길이 r̄은 0.990입니다. 평균 방향은 (0.707, 0.707)입니다.",
        "근사식은 κ₀=(2×0.990−0.990³)/(1−0.980)=50.5를 줍니다.",
        "A₂(κ)=0.990을 정확히 풀면 κ는 약 50.0입니다.",
      ],
    },
    parameters: [
      kParameter,
      runsParameter,
      {
        key: "iterations",
        effect: "겹친 방향이 많을수록 반복이 길어집니다.",
        experiment: "3회와 100회의 집중도를 비교하세요.",
      },
    ],
    complexity: {
      theory: "반복마다 O(nKd)",
      implementation:
        "내적은 행마다, 베셀 함수와 뉴턴법은 성분마다 한 번씩 계산합니다.",
      space: "O(nd + TnK)",
      cost: "κ가 크면 베셀 급수의 항이 많아집니다.",
    },
    implementation: [
      "논문은 근사식 κ₀에서 멈추지만, 여기서는 뉴턴법으로 식을 끝까지 풀어 로그우도가 줄지 않게 합니다.",
      "κ는 2000까지만 커집니다. 방향이 완전히 같은 점만 모이면 κ가 무한대가 되기 때문입니다.",
      "그림의 중심은 평균 방향에 그 군집의 평균 길이를 곱한 위치입니다. 점선은 평균에서 2/√κ만큼 벌어진 각이며 특성이 둘일 때만 그립니다.",
      "모든 값이 0인 행이 있으면 계산하지 않고 알립니다.",
    ],
    comparison: [
      {
        other: "GMM",
        difference:
          "GMM은 같은 방향이라도 먼 점과 가까운 점을 다른 군집으로 볼 수 있습니다.",
      },
      {
        other: "Spherical K-Means",
        difference:
          "모든 κ를 같게 두고 무한히 키우면 소속이 하나로 정해져 구면 K-평균이 됩니다.",
      },
    ],
    references: [
      {
        title:
          "Banerjee, Dhillon, Ghosh & Sra (2005), Clustering on the unit hypersphere using von Mises–Fisher distributions",
        url: "https://jmlr.org/papers/v6/banerjee05a.html",
        note: "EM 유도와 κ의 근사식",
      },
      {
        title:
          "Sra (2012), A short note on parameter approximation for von Mises–Fisher distributions",
        url: "https://doi.org/10.1007/s00180-011-0232-x",
        note: "κ를 뉴턴법으로 다듬는 방법",
      },
    ],
    preset: "blobs",
    events: ["initialize", "assign", "maximization", "expectation", "finish"],
    advanced: [
      "차원이 높으면 무작위 방향끼리 거의 직각이 되어 작은 코사인 차이도 중요해집니다.",
      "원점의 위치가 결과를 바꿉니다. 평균을 빼고 나면 전혀 다른 방향이 됩니다.",
    ],
    experimentParams: { k: 2 },
  },
  "Latent Class Analysis": {
    experimentDataset: {
      kind: "categorical",
      values: [
        ["예", "예", "높음"],
        ["예", "예", "높음"],
        ["예", "아니오", "높음"],
        ["예", "예", "보통"],
        ["아니오", "아니오", "낮음"],
        ["아니오", "아니오", "낮음"],
        ["아니오", "예", "낮음"],
        ["아니오", "아니오", "보통"],
      ],
      featureNames: ["문항 1", "문항 2", "문항 3"],
    },
    purpose:
      "범주형 응답 뒤에 숨은 유형을 확률로 찾습니다. 같은 유형 안에서는 문항끼리 서로 독립이라고 보고, 유형마다 문항별 응답 확률을 추정합니다. 설문, 진단, 구매 여부 자료에 씁니다.",
    analogy:
      "설문지 더미를 보고 ‘이런 답을 자주 하는 사람들’을 몇 부류로 나누는 일입니다. 한 사람의 답이 두 부류 모두와 어울리면 반씩 나눠 셉니다.",
    operations: [
      {
        title: "무작위 소속",
        input: "응답표, 유형 수 K, 시드",
        calculation: "응답자마다 유형 K개의 확률을 무작위로 줍니다.",
        output: "첫 소속 확률",
      },
      {
        title: "응답 확률 세기",
        input: "소속 확률",
        calculation:
          "유형마다 각 응답을 고른 사람을 소속 확률만큼 세어 비율로 바꿉니다.",
        output: "유형별 응답 확률과 유형의 크기",
      },
      {
        title: "소속 다시 계산",
        input: "응답 확률, 유형의 크기",
        calculation:
          "그 사람이 고른 응답의 확률을 문항마다 곱하고 유형끼리 비교합니다.",
        output: "새 소속 확률",
      },
      {
        title: "여러 번 시작",
        input: "시작 횟수",
        calculation: "다른 무작위 소속에서 되풀이하고 로그우도를 비교합니다.",
        output: "가장 높은 풀이",
      },
    ],
    equations: [
      {
        title: "잠재 계층 모형",
        tex: "P(x_i)=\\sum_{k=1}^{K}\\pi_k\\prod_{j=1}^{J}\\rho_{kj}(x_{ij})",
        symbols:
          "πₖ: 유형 k의 크기, ρₖⱼ(v): 유형 k가 문항 j에서 v를 고를 확률, J: 문항 수",
        meaning:
          "유형을 알면 문항끼리 더는 관련이 없다고 봅니다. 문항 사이의 관련은 모두 유형 때문입니다.",
        derivation: [
          "유형 k에서 문항이 독립이면 응답 전체의 확률은 문항별 확률의 곱입니다.",
          "유형을 모르므로 유형의 크기로 가중해 더합니다.",
        ],
      },
      {
        title: "소속과 응답 확률",
        tex: "r_{ik}=\\frac{\\pi_k\\prod_j\\rho_{kj}(x_{ij})}{\\sum_l\\pi_l\\prod_j\\rho_{lj}(x_{ij})},\\qquad \\rho_{kj}(v)=\\frac{\\sum_i r_{ik}[x_{ij}=v]}{\\sum_i r_{ik}}",
        symbols: "rᵢₖ: 응답자 i가 유형 k일 확률, [·]: 참이면 1, 거짓이면 0",
        meaning: "사람을 확률만큼 쪼개 유형마다 응답 비율을 다시 셉니다.",
        derivation: [
          "첫 식은 베이즈 정리입니다.",
          "기대 로그우도를 Σᵥρₖⱼ(v)=1 조건에서 최대화하면 둘째 식의 가중 비율이 됩니다.",
        ],
      },
      {
        title: "모수의 수",
        tex: "p=(K-1)+K\\sum_{j=1}^{J}(L_j-1),\\qquad \\mathrm{BIC}=p\\log n-2\\log L",
        symbols: "Lⱼ: 문항 j의 응답 가짓수, n: 응답자 수, L: 우도",
        meaning:
          "p가 서로 다른 응답 조합의 수에서 1을 뺀 값보다 크면 답이 하나로 정해지지 않습니다.",
        derivation: [
          "유형의 크기는 합이 1이라 K−1개만 자유롭습니다.",
          "문항마다 응답 확률의 합도 1이라 유형마다 Lⱼ−1개가 자유롭습니다.",
        ],
      },
    ],
    numerical: {
      title: "예·아니오 두 문항",
      steps: [
        "두 유형의 크기는 0.5씩입니다. ‘예’ 확률은 유형 1이 0.9와 0.8, 유형 2가 0.2와 0.3입니다.",
        "둘 다 ‘예’이면 0.9×0.8=0.72와 0.2×0.3=0.06을 비교합니다. 유형 1일 확률은 0.72/0.78=0.923입니다.",
        "‘예, 아니오’이면 0.9×0.2=0.18과 0.2×0.7=0.14입니다. 유형 1일 확률은 0.18/0.32=0.563입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "늘리면 로그우도는 오르지만 모수가 빠르게 많아집니다.",
        experiment: "K를 1부터 늘리며 BIC가 가장 작은 곳을 찾아보세요.",
      },
      runsParameter,
      {
        key: "iterations",
        effect: "유형이 비슷할수록 EM이 천천히 나아갑니다.",
        experiment: "5회와 200회의 응답 확률표를 비교하세요.",
      },
    ],
    complexity: {
      theory: "반복마다 O(nKJ)",
      implementation: "응답마다 확률 하나를 읽어 로그로 더합니다.",
      space: "O(nJ + TnK)",
      cost: "시작 횟수만큼 전체 계산을 되풀이합니다.",
    },
    implementation: [
      "응답 확률에 사전분포나 보정을 더하지 않습니다. 확률이 정확히 0이나 1이 될 수 있습니다.",
      "지도는 다중 대응 분석의 첫 두 축입니다. 응답이 비슷한 사람을 가까이 놓을 뿐, 소속 계산에는 쓰지 않습니다.",
      "빠진 응답은 따로 처리하지 않습니다. 빈 값도 응답 하나로 셉니다.",
    ],
    comparison: [
      {
        other: "Bernoulli Mixture",
        difference:
          "문항이 모두 예·아니오이면 같은 모형입니다. 잠재 계층 분석은 응답이 셋 이상인 문항도 다룹니다.",
      },
      {
        other: "K-Modes",
        difference:
          "K-Modes는 유형마다 대표 응답 하나를 두고, 이 방법은 응답마다의 확률을 둡니다.",
      },
    ],
    references: [
      {
        title:
          "Goodman (1974), Exploratory latent structure analysis using both identifiable and unidentifiable models",
        url: "https://doi.org/10.1093/biomet/61.2.215",
        note: "최대우도 반복 계산과 식별 조건",
      },
      {
        title:
          "Linzer & Lewis (2011), poLCA: An R package for polytomous variable latent class analysis",
        url: "https://www.jstatsoft.org/article/view/v042i10",
        note: "EM 식과 여러 번 시작하는 이유",
      },
    ],
    preset: "categorical",
    events: ["initialize", "maximization", "expectation", "finish"],
    advanced: [
      "예·아니오 문항 셋과 유형 둘이면 응답 조합 7개의 자유도와 모수 7개가 딱 맞습니다.",
      "유형 번호에는 뜻이 없습니다. 번호를 서로 바꿔도 같은 모형입니다.",
      "같은 유형 안에서도 두 문항이 관련되면, 모형은 그 관련을 설명하려고 유형을 더 필요로 합니다.",
    ],
    experimentParams: { k: 2 },
  },
  "Beta Mixture": {
    purpose:
      "0과 1 사이의 비율을 치우친 모양 그대로 나눕니다. 축마다 베타 분포를 써서 한쪽 끝에 몰린 군집도 범위를 넘지 않게 나타냅니다. 유전자 메틸화 비율처럼 끝이 막힌 자료에 씁니다.",
    analogy:
      "시험 정답률을 보면 잘하는 반은 100% 바로 아래에 몰립니다. 종 모양은 100%를 넘어가지만, 베타 분포는 벽 앞에서 눌린 모양이 됩니다.",
    operations: [
      {
        title: "시작점",
        input: "0과 1 사이의 점, K, 시드",
        calculation: "점 K개를 무작위로 골라 나머지를 가까운 쪽에 붙입니다.",
        output: "첫 소속",
      },
      {
        title: "로그 평균",
        input: "소속 확률",
        calculation: "축마다 log x와 log(1−x)의 가중 평균을 구합니다.",
        output: "충분통계 두 개",
      },
      {
        title: "모양 맞추기",
        input: "충분통계",
        calculation: "적률로 구한 a, b에서 시작해 뉴턴법으로 다듬습니다.",
        output: "축마다의 a와 b",
      },
      {
        title: "소속 확률",
        input: "모양, 비율",
        calculation: "축마다의 밀도를 곱해 성분끼리 비교합니다.",
        output: "점마다의 소속 확률",
      },
    ],
    equations: [
      {
        title: "축마다 독립인 베타 밀도",
        tex: "f_k(x)=\\prod_{j}\\frac{\\Gamma(a_{kj}+b_{kj})}{\\Gamma(a_{kj})\\Gamma(b_{kj})}x_j^{a_{kj}-1}(1-x_j)^{b_{kj}-1}",
        symbols: "aₖⱼ, bₖⱼ>0: 성분 k, 축 j의 모양 모수, Γ: 감마 함수",
        meaning:
          "a가 b보다 크면 1쪽으로, 작으면 0쪽으로 몰립니다. 둘 다 크면 좁아집니다.",
        derivation: [
          "축 하나의 밀도는 x^{a−1}(1−x)^{b−1}에 비례합니다.",
          "0에서 1까지 적분하면 Γ(a)Γ(b)/Γ(a+b)이므로 이 값으로 나눕니다.",
          "군집 안에서 축이 독립이면 축마다의 밀도를 곱합니다.",
        ],
      },
      {
        title: "모양을 정하는 두 식",
        tex: "\\psi(a)-\\psi(a+b)=\\overline{\\log x},\\qquad \\psi(b)-\\psi(a+b)=\\overline{\\log(1-x)}",
        symbols: "ψ: 디감마 함수, 윗줄: 소속 확률로 가중한 평균",
        meaning:
          "베타 분포가 기대하는 로그 평균과 데이터의 로그 평균을 맞춥니다.",
        derivation: [
          "기대 로그우도를 a와 b로 각각 미분해 0으로 둡니다.",
          "log Γ의 미분이 ψ이므로 위의 두 식이 됩니다.",
          "로그우도가 (a, b)에 대해 오목해 해가 하나뿐입니다.",
        ],
      },
    ],
    numerical: {
      title: "Beta(2, 8)",
      steps: [
        "평균은 2/(2+8)=0.2입니다.",
        "분산은 2×8/(10²×11)=0.01455입니다.",
        "거꾸로 a+b=0.2×0.8/0.01455−1=10이므로 a=2, b=8을 되찾습니다. 뉴턴법의 시작값이 이렇게 나옵니다.",
        "x=0.5에서 밀도는 72×0.5×0.5⁷=0.281입니다.",
      ],
    },
    parameters: [
      kParameter,
      runsParameter,
      {
        key: "iterations",
        effect: "모자라면 모양이 다 맞춰지기 전에 멈춥니다.",
        experiment: "3회와 100회의 등밀도선을 비교하세요.",
      },
    ],
    complexity: {
      theory: "반복마다 O(nKd)",
      implementation:
        "점마다 밀도를 구하고, 성분과 축마다 뉴턴법을 수십 번 이내로 돌립니다.",
      space: "O(nd + TnK)",
      cost: "감마와 디감마 계산은 점의 수와 무관합니다.",
    },
    implementation: [
      "정확히 0이나 1인 값은 로그를 구할 수 없어 0.001만큼 안으로 옮깁니다. 0과 1 밖의 값은 받지 않습니다.",
      "a+b는 2000까지만 커집니다. 한 값에 몰린 성분의 우도가 무한히 커지는 것을 막습니다.",
      "안쪽 선은 꼭대기 밀도의 e^−0.5배, 바깥쪽 선은 e^−2배인 자리입니다. 꼭대기가 벽에 붙은 성분은 평균과 분산으로 타원을 대신 그립니다.",
    ],
    comparison: [
      {
        other: "GMM",
        difference:
          "가우시안은 0 아래와 1 위에도 확률을 주고 좌우 대칭입니다. 베타는 범위 안에서 한쪽으로 치우칠 수 있습니다.",
      },
    ],
    references: [
      {
        title:
          "Ji, Wu, Liu, Wang & Coombes (2005), Applications of beta-mixture models in bioinformatics",
        url: "https://doi.org/10.1093/bioinformatics/bti318",
        note: "베타 혼합과 EM",
      },
      {
        title:
          "Ma & Leijon (2011), Bayesian estimation of beta mixture models with variational inference",
        url: "https://dblp.dagstuhl.de/rec/journals/pami/MaL11.html",
        note: "여러 축으로 넓힌 베타 혼합. 변분 추론은 여기서 쓰지 않습니다.",
      },
    ],
    preset: "blobs",
    events: ["initialize", "assign", "maximization", "expectation", "finish"],
    advanced: [
      "a와 b가 모두 1이면 균등 분포, 모두 1보다 작으면 양 끝에 몰린 U자 모양입니다.",
      "축이 함께 움직이는 비스듬한 군집은 한 성분으로 나타낼 수 없습니다.",
    ],
  },
};
