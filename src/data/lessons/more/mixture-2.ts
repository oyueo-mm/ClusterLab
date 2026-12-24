import type { Lesson } from "../types";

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
const rows = [
  [0, 0.1, 0.4],
  [1, 0.9, 0.5],
  [2, 2.1, 0.6],
  [3, 2.9, 0.4],
  [4, 4.1, 0.5],
  [6, 0, 3],
  [7, 0.2, 2.1],
  [8, -0.1, 0.9],
  [9, 0.1, 0],
  [10, -0.2, -1.1],
];
/** Lessons of the four mixtures built on Gaussian-like ellipses. */
export const geometricMixtureLessons: Record<
  | "Student-t Mixture"
  | "Mixture of Factor Analyzers"
  | "Gaussian–Uniform Mixture"
  | "Mixture of Probabilistic PCA",
  Lesson
> = {
  "Student-t Mixture": {
    purpose:
      "이상치가 섞여도 중심이 끌려가지 않는 혼합 모형입니다. 가우시안 대신 꼬리가 두꺼운 t 분포를 섞어, 먼 점의 영향력을 저절로 줄입니다. 꼬리의 두께도 데이터로 추정합니다.",
    analogy:
      "모임의 평균 위치를 구할 때, 아주 멀리 있는 사람의 말은 작게 듣는 것과 같습니다. 멀수록 목소리가 작아집니다.",
    operations: [
      {
        title: "시작 중심",
        input: "점, K, 시드",
        calculation: "서로 떨어진 점 K개를 고르고 가까운 쪽에 붙입니다.",
        output: "첫 소속과 첫 타원",
      },
      {
        title: "소속 확률",
        input: "비율, 중심, 척도 행렬, 자유도",
        calculation: "점마다 t 밀도를 구해 성분끼리 비교합니다.",
        output: "소속 확률",
      },
      {
        title: "영향력",
        input: "점과 중심의 마할라노비스 거리",
        calculation: "거리가 멀수록 작은 값 u를 줍니다.",
        output: "점마다의 영향력",
      },
      {
        title: "중심과 척도",
        input: "소속 확률 × 영향력",
        calculation: "두 값을 곱한 무게로 중심과 척도 행렬을 다시 구합니다.",
        output: "새 타원",
      },
      {
        title: "자유도",
        input: "영향력과 그 로그의 평균",
        calculation: "꼬리의 두께를 정하는 식을 이분법으로 풉니다.",
        output: "성분마다의 ν",
      },
    ],
    equations: [
      {
        title: "다변량 t 밀도",
        tex: "t(x\\mid\\mu,\\Sigma,\\nu)=\\frac{\\Gamma(\\frac{\\nu+d}{2})}{\\Gamma(\\frac\\nu2)(\\nu\\pi)^{d/2}|\\Sigma|^{1/2}}\\Big(1+\\frac{\\delta}{\\nu}\\Big)^{-\\frac{\\nu+d}{2}}",
        symbols:
          "δ=(x−μ)ᵀΣ⁻¹(x−μ), ν: 자유도, d: 특성 수, Σ: 척도 행렬이며 공분산은 아님",
        meaning:
          "거리가 늘 때 밀도가 가우시안보다 훨씬 천천히 줄어듭니다. ν가 커지면 가우시안에 가까워집니다.",
        derivation: [
          "정밀도에 감마 분포를 따르는 u를 곱한 가우시안을 생각합니다.",
          "u가 작은 점은 넓게 퍼진 가우시안에서 나온 셈입니다.",
          "모든 u에 대해 적분하면 t 분포가 됩니다.",
        ],
      },
      {
        title: "영향력",
        tex: "u_{ik}=\\frac{\\nu_k+d}{\\nu_k+\\delta_{ik}},\\qquad \\mu_k=\\frac{\\sum_i r_{ik}u_{ik}x_i}{\\sum_i r_{ik}u_{ik}}",
        symbols: "rᵢₖ: 소속 확률, δᵢₖ: 점 i와 성분 k의 제곱 거리",
        meaning: "δ가 d보다 큰 점은 1보다 작은 무게로 들어갑니다.",
        derivation: [
          "x를 알 때 u의 분포는 모양 (ν+d)/2, 비율 (ν+δ)/2인 감마입니다.",
          "평균은 둘의 비 (ν+d)/(ν+δ)입니다.",
          "u를 이 평균으로 바꾸면 M-step은 무게가 붙은 가우시안과 같습니다.",
        ],
      },
      {
        title: "자유도의 식",
        tex: "-\\psi\\!\\big(\\tfrac\\nu2\\big)+\\log\\tfrac\\nu2+1+\\frac{1}{N_k}\\sum_i r_{ik}(\\log u_{ik}-u_{ik})+\\psi\\!\\big(\\tfrac{\\nu'+d}{2}\\big)-\\log\\tfrac{\\nu'+d}{2}=0",
        symbols: "ψ: 디감마 함수, ν′: 직전 자유도, Nₖ: 소속 확률의 합",
        meaning:
          "영향력이 고르면 ν가 커지고, 몇 점만 유난히 작으면 작아집니다.",
        derivation: [
          "u의 감마 로그밀도를 ν로 미분해 0으로 둡니다.",
          "log u의 기댓값은 log uᵢₖ+ψ((ν′+d)/2)−log((ν′+d)/2)입니다.",
          "왼쪽은 ν가 커질수록 줄기만 하므로 근이 하나입니다.",
        ],
      },
    ],
    numerical: {
      title: "2차원, ν=4, 한 성분",
      steps: [
        "중심은 0, 가로 척도는 0.5입니다. 가로 위치 0, 1, 10인 점의 δ는 0, 2, 200입니다.",
        "영향력은 6/4=1.5, 6/6=1, 6/204=0.029입니다.",
        "새 중심은 (0×1.5+1×1+10×0.029)/(1.5+1+0.029)=0.51입니다.",
        "그냥 평균을 내면 11/3=3.67로, 먼 점 하나에 끌려갑니다.",
      ],
    },
    parameters: [
      kParameter,
      {
        key: "dof",
        effect:
          "작으면 먼 점을 거의 무시하고, 크면 가우시안 혼합처럼 움직입니다.",
        experiment: "자유도를 고정으로 바꾸고 1과 100에서 타원을 비교하세요.",
      },
      {
        key: "selection",
        effect: "추정하면 군집마다 다른 꼬리 두께를 갖습니다.",
        experiment:
          "이상치가 없는 데이터에서 추정한 자유도가 얼마나 커지는지 보세요.",
      },
      runsParameter,
    ],
    complexity: {
      theory: "반복마다 O(nKd² + Kd³)",
      implementation:
        "소속과 영향력을 위해 거리를 두 번 잽니다. 자유도는 성분마다 이분법 60번입니다.",
      space: "O(TnK)",
      cost: "자유도가 큰 데이터에서는 ν가 천천히 올라 반복이 길어집니다.",
    },
    implementation: [
      "자유도는 1에서 100 사이로 제한합니다. 100이면 가우시안과 거의 구별되지 않습니다.",
      "척도 행렬의 고윳값은 전체 평균 분산의 1만 분의 1보다 작아지지 않습니다. 한 점에 붙은 성분의 우도가 무한히 커지는 것을 막습니다.",
      "타원은 척도 행렬로 그립니다. 공분산은 ν>2일 때 이보다 ν/(ν−2)배 큽니다.",
    ],
    comparison: [
      {
        other: "GMM",
        difference:
          "GMM은 이상치도 온전한 한 점으로 세어 타원이 부풀고 중심이 끌려갑니다.",
      },
      {
        other: "Gaussian–Uniform Mixture",
        difference:
          "균등 성분은 이상치를 잡음으로 떼어 내고, t 혼합은 군집에 두되 무게를 줄입니다.",
      },
    ],
    references: [
      {
        title:
          "Peel & McLachlan (2000), Robust mixture modelling using the t distribution",
        url: "https://doi.org/10.1023/A:1008981510081",
        note: "EM과 자유도 식",
      },
      {
        title: "SciPy, scipy.stats.multivariate_t",
        url: "https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.multivariate_t.html",
        note: "밀도 검증에 쓴 구현",
      },
    ],
    preset: "outliers",
    events: ["initialize", "assign", "maximization", "expectation", "finish"],
    advanced: [
      "이상치에 강해도 완전히 면역은 아닙니다. 이상치끼리 모이면 성분 하나를 차지할 수 있습니다.",
      "영향력을 곱한 척도 행렬을 Nₖ로 나누는 대신 영향력의 합으로 나누면 더 빨리 수렴한다는 결과가 있습니다. 여기서는 원 논문의 식을 씁니다.",
    ],
  },
  "Mixture of Factor Analyzers": {
    experimentDataset: { kind: "numeric", values: rows },
    purpose:
      "군집마다 특성을 함께 움직이는 숨은 요인을 찾습니다. 공분산을 통째로 추정하지 않고 요인 몇 개와 특성별 잡음으로 나눠, 특성이 많아도 모수가 적습니다. 군집을 나누면서 차원도 함께 줄입니다.",
    analogy:
      "국어와 영어 점수가 함께 오르내리면 뒤에 ‘언어 능력’이 있다고 봅니다. 반마다 점수를 함께 움직이는 능력이 다를 수 있습니다.",
    operations: [
      {
        title: "시작",
        input: "수치 행, K, 요인 수 q, 시드",
        calculation:
          "떨어진 점 K개로 나눈 뒤, 묶음마다 가장 길게 퍼진 방향을 첫 요인으로 둡니다.",
        output: "중심, 적재행렬, 잡음",
      },
      {
        title: "소속 확률",
        input: "ΛΛᵀ+Ψ",
        calculation: "이 공분산을 가진 가우시안으로 성분끼리 비교합니다.",
        output: "점마다의 소속 확률",
      },
      {
        title: "요인 추정",
        input: "점과 중심의 차이",
        calculation: "그 점을 만들었을 요인 값의 평균과 퍼짐을 구합니다.",
        output: "요인의 1차·2차 모멘트",
      },
      {
        title: "적재행렬과 중심",
        input: "소속 확률, 요인의 모멘트",
        calculation: "특성을 요인과 상수로 설명하는 가중 회귀를 풉니다.",
        output: "새 Λ와 μ",
      },
      {
        title: "특성별 잡음",
        input: "회귀의 나머지",
        calculation: "요인이 설명하지 못한 분산을 모든 군집에서 모읍니다.",
        output: "공통 잡음 Ψ",
      },
    ],
    equations: [
      {
        title: "인자분석 모형",
        tex: "x=\\mu_k+\\Lambda_k z+\\varepsilon,\\quad z\\sim\\mathcal N(0,I_q),\\ \\varepsilon\\sim\\mathcal N(0,\\Psi)\\ \\Rightarrow\\ x\\sim\\mathcal N(\\mu_k,\\Lambda_k\\Lambda_k^\\top+\\Psi)",
        symbols:
          "Λₖ: d×q 적재행렬, z: 숨은 요인 q개, Ψ: 대각 잡음 행렬, d: 특성 수",
        meaning:
          "특성끼리의 관련은 모두 요인에서 나오고, 잡음은 특성마다 따로 붙습니다.",
        derivation: [
          "z와 ε이 독립이므로 공분산은 각 항의 공분산을 더한 값입니다.",
          "Λz의 공분산은 ΛIΛᵀ=ΛΛᵀ입니다.",
          "모수는 dq+d개로, 공분산 전체의 d(d+1)/2개보다 적을 수 있습니다.",
        ],
      },
      {
        title: "요인의 추정",
        tex: "\\mathbb E[z\\mid x]=\\beta_k(x-\\mu_k),\\quad \\beta_k=\\Lambda_k^\\top(\\Lambda_k\\Lambda_k^\\top+\\Psi)^{-1}",
        symbols: "βₖ: 관측을 요인으로 되돌리는 q×d 행렬, E: 기댓값",
        meaning: "잡음이 큰 특성은 요인을 추정할 때 덜 믿습니다.",
        derivation: [
          "(x, z)는 함께 가우시안이고 둘의 공분산은 Λ입니다.",
          "가우시안의 조건부 평균 공식을 쓰면 위 식이 됩니다.",
          "E[zzᵀ|x]=I−βΛ+E[z|x]E[z|x]ᵀ도 같은 공식에서 나옵니다.",
        ],
      },
    ],
    numerical: {
      title: "특성 둘, 요인 하나",
      steps: [
        "Λ=(2, 1)ᵀ, Ψ=I이면 공분산은 [[5, 2], [2, 2]]이고 행렬식은 6입니다.",
        "β=Λᵀ·공분산⁻¹=(2, 1)·[[2, −2], [−2, 5]]/6=(1/3, 1/6)입니다.",
        "중심에서 (3, 0)만큼 떨어진 점의 요인은 3×1/3=1로 추정합니다.",
        "요인이 설명하는 부분은 Λ×1=(2, 1), 나머지 (1, −1)은 잡음입니다.",
      ],
    },
    parameters: [
      kParameter,
      {
        key: "latent",
        effect:
          "늘리면 더 복잡한 관련을 담지만 모수가 특성 수만큼씩 늘어납니다.",
        experiment: "1과 3에서 로그우도와 특성별 잡음을 비교하세요.",
      },
      runsParameter,
    ],
    complexity: {
      theory: "반복마다 O(nKd² + Kd³)",
      implementation:
        "점마다의 요인을 따로 저장하지 않고 가중 공분산에서 모멘트를 바로 구합니다.",
      space: "O(Kd² + TnK)",
      cost: "EM이 느리게 수렴하는 편이라 반복이 길어집니다.",
    },
    implementation: [
      "잡음 Ψ는 원 보고서처럼 모든 군집이 함께 씁니다. 군집마다 따로 두는 변형도 있습니다.",
      "적재행렬은 주성분으로 시작합니다. 0에서 시작하면 EM이 움직이지 않습니다.",
      "잡음은 전체 평균 분산의 1만 분의 1보다 작아지지 않습니다.",
      "요인의 축은 돌려도 같은 모형이라, 그림에는 ΛΛᵀ의 주축을 그립니다.",
    ],
    comparison: [
      {
        other: "Mixture of Probabilistic PCA",
        difference:
          "확률적 주성분 분석은 모든 특성의 잡음이 같다고 봅니다. 인자분석은 특성마다 다르게 둡니다.",
      },
      {
        other: "GMM",
        difference:
          "GMM의 공분산은 특성 수의 제곱으로 모수가 늘고, 이 방법은 특성 수에 비례합니다.",
      },
    ],
    references: [
      {
        title:
          "Ghahramani & Hinton (1996), The EM algorithm for mixtures of factor analyzers",
        url: "https://mlg.eng.cam.ac.uk/zoubin/papers/tr-96-1.pdf",
        note: "모형과 정확한 EM",
      },
      {
        title:
          "McLachlan, Peel & Bean (2003), Modelling high-dimensional data by mixtures of factor analyzers",
        url: "https://doi.org/10.1016/S0167-9473(02)00183-4",
        note: "특성이 많은 자료의 군집화",
      },
    ],
    preset: "anisotropic",
    events: ["initialize", "assign", "maximization", "expectation", "finish"],
    advanced: [
      "Λ에 직교행렬을 곱해도 ΛΛᵀ가 같으므로 요인의 부호와 방향은 하나로 정해지지 않습니다.",
      "특성의 단위를 바꾸면 Λ와 Ψ가 함께 바뀔 뿐 소속은 그대로입니다. 주성분 분석에는 이 성질이 없습니다.",
    ],
    experimentParams: { k: 2, latent: 1 },
  },
  "Gaussian–Uniform Mixture": {
    purpose:
      "흩어진 점을 잡음으로 떼어 내며 군집을 찾습니다. 가우시안 성분들 옆에 어디서나 밀도가 같은 균등 성분을 하나 더 둡니다. 어느 군집에도 어울리지 않는 점은 이 성분이 가져갑니다.",
    analogy:
      "밤하늘에서 별 무리를 찾을 때, 하늘 전체에 고르게 흩어진 별은 배경으로 두는 것과 같습니다.",
    operations: [
      {
        title: "잡음 후보",
        input: "점, 처음 잡음 비율",
        calculation: "다섯 번째 이웃이 가장 먼 점부터 비율만큼 고릅니다.",
        output: "잡음 후보와 나머지 점",
      },
      {
        title: "시작 중심",
        input: "나머지 점, K, 시드",
        calculation: "떨어진 점 K개를 고르고 가까운 쪽에 붙입니다.",
        output: "첫 군집",
      },
      {
        title: "소속 확률",
        input: "가우시안 K개, 균등 밀도 1/V",
        calculation:
          "점마다 군집의 밀도와 균등 밀도를 비율로 가중해 비교합니다.",
        output: "군집과 잡음의 확률",
      },
      {
        title: "타원과 비율",
        input: "소속 확률",
        calculation:
          "중심과 공분산은 군집의 몫으로만 구하고, 잡음은 비율만 고칩니다.",
        output: "새 타원과 잡음 비율",
      },
    ],
    equations: [
      {
        title: "잡음이 있는 혼합",
        tex: "f(x)=\\frac{\\pi_0}{V}+\\sum_{k=1}^{K}\\pi_k\\,\\mathcal N(x\\mid\\mu_k,\\Sigma_k)",
        symbols:
          "π₀: 잡음의 비율, V: 데이터가 차지한 영역의 넓이, πₖ: 군집의 비율",
        meaning:
          "잡음의 밀도는 어디서나 같습니다. 군집의 밀도가 이보다 낮아지는 곳부터 잡음이 됩니다.",
        derivation: [
          "잡음이 영역 안에 고르게 떨어지는 포아송 과정이면 한 점의 밀도는 1/V입니다.",
          "여기에 비율 π₀를 곱해 가우시안들과 더합니다.",
        ],
      },
      {
        title: "잡음 확률과 비율",
        tex: "r_{i0}=\\frac{\\pi_0/V}{\\pi_0/V+\\sum_k\\pi_k\\mathcal N_{ik}},\\qquad \\pi_0=\\frac1n\\sum_i r_{i0}",
        symbols: "rᵢ₀: 점 i가 잡음일 확률, 𝒩ᵢₖ: 점 i에서 군집 k의 밀도",
        meaning: "V는 고정이므로 잡음 쪽에서 학습하는 값은 비율 하나입니다.",
        derivation: [
          "첫 식은 베이즈 정리입니다.",
          "비율의 합이 1이라는 조건에서 기대 로그우도를 최대화하면 확률의 평균이 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "넓이 1인 정사각형 속 군집 하나",
      steps: [
        "군집은 비율 0.9, 표준편차 0.1이고 잡음은 비율 0.1입니다. 잡음 쪽 값은 0.1/1=0.1입니다.",
        "중심의 군집 쪽 값은 0.9/(2π×0.01)=14.3이라 잡음 확률은 0.007입니다.",
        "거리 0.3에서는 14.3×e^−4.5=0.159, 잡음 확률은 0.1/0.259=0.386입니다.",
        "거리 0.4에서는 14.3×e^−8=0.0048, 잡음 확률은 0.954입니다. 이 점은 잡음이 됩니다.",
      ],
    },
    parameters: [
      kParameter,
      {
        key: "fraction",
        effect:
          "처음 후보의 수만 정합니다. 너무 크면 성긴 군집이 통째로 잡음에 묻힐 수 있습니다.",
        experiment: "0.02와 0.5에서 시작해 마지막 잡음 비율을 비교하세요.",
      },
      runsParameter,
    ],
    complexity: {
      theory: "이웃 거리 O(n² log n), 반복마다 O(nKd² + Kd³)",
      implementation:
        "이웃 거리는 처음 한 번만 정렬합니다. 잡음 성분은 반복마다 상수 하나만 더합니다.",
      space: "O(TnK)",
      cost: "점이 많으면 처음의 이웃 거리 계산이 가장 오래 걸립니다.",
    },
    implementation: [
      "V는 축에 나란한 상자와 주축에 맞춘 상자 가운데 작은 쪽의 넓이입니다.",
      "원 논문의 최근접 이웃 잡음 제거법 대신 다섯 번째 이웃까지의 거리로 후보를 고릅니다.",
      "공분산은 군집마다 자유로운 모양 하나만 씁니다. 원 논문은 크기·모양·방향을 군집끼리 맞추는 여러 모형을 비교합니다.",
      "공분산의 고윳값은 전체 평균 분산의 1만 분의 1보다 작아지지 않습니다.",
    ],
    comparison: [
      {
        other: "GMM",
        difference: "GMM은 모든 점을 어느 군집에든 넣어야 합니다.",
      },
      {
        other: "DBSCAN",
        difference:
          "둘 다 잡음을 남깁니다. DBSCAN은 반경과 이웃 수로, 이 방법은 확률 비교로 정합니다.",
      },
      {
        other: "Student-t Mixture",
        difference: "t 혼합은 이상치를 떼지 않고 영향력만 줄입니다.",
      },
    ],
    references: [
      {
        title:
          "Banfield & Raftery (1993), Model-based Gaussian and non-Gaussian clustering",
        url: "https://doi.org/10.2307/2532201",
        note: "포아송 잡음 성분",
      },
      {
        title:
          "Fraley & Raftery (2002), Model-based clustering, discriminant analysis, and density estimation",
        url: "https://sites.stat.washington.edu/raftery/Research/PDF/fraley2002.pdf",
        note: "잡음이 있을 때의 EM과 시작 방법",
      },
    ],
    preset: "outliers",
    events: ["initialize", "assign", "maximization", "expectation", "finish"],
    advanced: [
      "V는 가장 바깥 점이 정합니다. 아주 먼 점 하나가 V를 키우면 잡음 밀도가 낮아져 가까운 이상치를 놓칩니다.",
      "군집 속에 떨어진 잡음은 구별할 수 없습니다. 그 자리에서는 군집의 밀도가 훨씬 높기 때문입니다.",
      "구조가 없는 자료에서도 성분 수를 정해 주었으므로 작은 군집을 만들어 냅니다.",
    ],
  },
  "Mixture of Probabilistic PCA": {
    experimentDataset: { kind: "numeric", values: rows },
    purpose:
      "군집마다 따로 주성분 분석을 하며 나눕니다. 군집이 길게 퍼진 방향 몇 개만 남기고 나머지는 고른 잡음으로 봅니다. 굽은 구조를 여러 개의 평평한 조각으로 근사할 때도 씁니다.",
    analogy:
      "굽은 길을 짧은 직선 여러 개로 그리는 일과 같습니다. 직선마다 놓인 자리와 방향이 다릅니다.",
    operations: [
      {
        title: "시작 중심",
        input: "수치 행, K, 시드",
        calculation: "서로 떨어진 점 K개를 고르고 가까운 쪽에 붙입니다.",
        output: "첫 소속",
      },
      {
        title: "가중 공분산",
        input: "소속 확률",
        calculation: "군집마다 가중 평균과 가중 공분산을 구합니다.",
        output: "중심과 공분산 S",
      },
      {
        title: "주축 고르기",
        input: "S, 주축 수 q",
        calculation:
          "고윳값이 큰 q개의 방향을 남기고 나머지 고윳값은 평균 하나로 바꿉니다.",
        output: "주축, 나머지 분산 σ²",
      },
      {
        title: "소속 확률",
        input: "군집별 공분산",
        calculation:
          "주축 방향으로는 너그럽고 나머지 방향으로는 엄격한 밀도로 비교합니다.",
        output: "점마다의 소속 확률",
      },
    ],
    equations: [
      {
        title: "확률적 주성분 분석",
        tex: "x\\sim\\mathcal N(\\mu_k,\\,C_k),\\qquad C_k=W_kW_k^\\top+\\sigma_k^2 I",
        symbols: "Wₖ: d×q 행렬, σₖ²: 남은 방향의 분산, d: 특성 수, q: 주축 수",
        meaning:
          "주축 q개로는 넓게, 나머지 방향으로는 모두 같은 만큼 퍼진 가우시안입니다.",
        derivation: [
          "x=Wz+μ+ε에서 z는 표준 가우시안, ε은 분산이 σ²인 잡음입니다.",
          "독립인 두 항의 공분산을 더하면 WWᵀ+σ²I입니다.",
        ],
      },
      {
        title: "닫힌 해",
        tex: "\\sigma_k^2=\\frac{1}{d-q}\\sum_{j=q+1}^{d}\\lambda_{kj},\\qquad W_k=U_{kq}(\\Lambda_{kq}-\\sigma_k^2I)^{1/2}",
        symbols:
          "λₖⱼ: 가중 공분산 Sₖ의 j번째로 큰 고윳값, Uₖq, Λₖq: 앞의 고유벡터와 고윳값",
        meaning: "버린 방향의 분산을 평균 내어 잡음으로 삼습니다.",
        derivation: [
          "로그우도에서 Cₖ가 들어간 항은 −½Nₖ(log|Cₖ|+tr(Cₖ⁻¹Sₖ))입니다.",
          "Cₖ의 고유벡터를 Sₖ와 맞추면 고윳값마다 따로 최대화할 수 있습니다.",
          "앞의 q개는 Sₖ의 고윳값 그대로, 나머지는 하나의 값이어야 하므로 평균이 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "특성 셋, 주축 하나",
      steps: [
        "가중 공분산이 [[5, 4, 0], [4, 5, 0], [0, 0, 3]]이면 고윳값은 9, 3, 1입니다.",
        "주축은 (1, 1, 0)/√2이고 분산은 9입니다.",
        "나머지 분산은 σ²=(3+1)/2=2입니다.",
        "모형의 공분산은 [[5.5, 3.5, 0], [3.5, 5.5, 0], [0, 0, 2]]입니다. 대각합은 13으로 그대로입니다.",
      ],
    },
    parameters: [
      kParameter,
      {
        key: "latent",
        effect:
          "늘리면 군집의 모양을 자세히 담습니다. 특성 수보다 하나 적으면 일반 가우시안과 같습니다.",
        experiment: "1에서 하나씩 늘리며 나머지 분산이 어떻게 주는지 보세요.",
      },
      runsParameter,
    ],
    complexity: {
      theory: "반복마다 O(nKd² + Kd³)",
      implementation:
        "성분마다 d×d 공분산을 고유분해하고, 같은 공분산으로 점마다 거리를 잽니다.",
      space: "O(Kd² + TnK)",
      cost: "M-step이 닫힌 해라서 인자분석 혼합보다 반복이 적은 편입니다.",
    },
    implementation: [
      "숨은 좌표 z를 따로 추정하지 않고, 논문이 준 고유분해로 한 번에 풉니다.",
      "나머지 분산 σ²는 전체 평균 분산의 1만 분의 1보다 작아지지 않습니다.",
      "그림의 실선은 첫 주축, 점선은 나머지 주축을 표준편차의 두 배까지 그린 것입니다. 특성이 셋 이상이면 화면의 두 축에 비친 모습입니다.",
    ],
    comparison: [
      {
        other: "Mixture of Factor Analyzers",
        difference:
          "인자분석은 특성마다 잡음을 달리 두고, 이 방법은 모든 방향의 잡음을 하나로 둡니다.",
      },
      {
        other: "GMM",
        difference:
          "2차원에서 주축이 하나면 GMM과 같은 모형입니다. 특성이 많아야 차이가 납니다.",
      },
      {
        other: "ORCLUS",
        difference:
          "ORCLUS는 가장 좁은 방향의 거리로 점을 하나의 군집에 넣고, 이 방법은 밀도로 소속 확률을 줍니다.",
      },
    ],
    references: [
      {
        title:
          "Tipping & Bishop (1999), Mixtures of probabilistic principal component analysers",
        url: "https://publications.aston.ac.uk/id/eprint/38367/1/NCRG_97_010.pdf",
        note: "혼합 모형과 EM. 저자들의 기술 보고서",
      },
      {
        title:
          "Tipping & Bishop (1999), Probabilistic principal component analysis",
        url: "https://www.cs.columbia.edu/~blei/seminar/2020-representation/readings/TippingBishop1999.pdf",
        note: "성분 하나의 닫힌 해",
      },
    ],
    preset: "anisotropic",
    events: ["initialize", "assign", "maximization", "expectation", "finish"],
    advanced: [
      "주성분 분석은 버린 방향을 0으로 보지만, 여기서는 분산 σ²를 남겨 확률 밀도가 됩니다.",
      "특성의 단위가 서로 다르면 큰 단위의 특성이 주축을 차지합니다. 잡음이 특성마다 다르면 인자분석 혼합이 맞습니다.",
    ],
    experimentParams: { k: 2, latent: 1 },
  },
};
