import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { syncLessons } from "./neural-2";

const survey = {
  title:
    "Brito da Silva, Elnabarawy & Wunsch (2019), A survey of adaptive resonance theory neural network models for engineering applications",
  url: "https://arxiv.org/abs/1905.11437",
  note: "ART 계열의 선택 함수, 일치 함수, 학습식 정리",
};
export const neuralLessons: Record<MoreId<"neural">, Lesson> = {
  ART1: {
    purpose:
      "켜고 꺼진 칸이 비슷한 이진 패턴을 묶습니다. 군집 수 대신 얼마나 비슷해야 하는지를 경계값으로 정하고, 맞는 범주가 없으면 새 범주를 만듭니다.",
    analogy:
      "도장 수집가가 새 도장을 받을 때마다 가장 닮은 견본과 겹쳐 봅니다. 충분히 겹치면 그 칸에 넣고, 아니면 다음 견본을 꺼내 봅니다. 맞는 견본이 없으면 새 칸을 만듭니다.",
    operations: [
      {
        title: "반응이 큰 범주 고르기",
        input: "입력 패턴, 범주 템플릿",
        calculation:
          "입력과 겹치는 칸 수를 템플릿 크기로 나누어 반응값을 구합니다.",
        output: "먼저 시험할 범주",
      },
      {
        title: "경계값 시험",
        input: "고른 범주의 템플릿",
        calculation:
          "입력의 켜진 칸 가운데 템플릿에도 켜진 비율을 경계값과 비교합니다.",
        output: "통과 또는 탈락",
      },
      {
        title: "제외하고 다시 찾기",
        input: "탈락한 범주",
        calculation:
          "이 입력을 보는 동안 그 범주를 제외하고 다음으로 반응이 큰 범주를 시험합니다.",
        output: "통과한 범주 또는 새 범주",
      },
      {
        title: "템플릿 학습",
        input: "입력, 통과한 템플릿",
        calculation: "두 패턴에 모두 켜진 칸만 남깁니다.",
        output: "같거나 더 작은 템플릿",
      },
      {
        title: "안정될 때까지 반복",
        input: "전체 입력",
        calculation: "소속과 템플릿이 한 회차 동안 그대로면 멈춥니다.",
        output: "범주와 소속",
      },
    ],
    equations: [
      {
        title: "선택값",
        tex: "T_j=\\frac{L\\,|I\\wedge z_j|}{L-1+|z_j|}",
        symbols:
          "I: 이진 입력, zⱼ: 범주 j의 템플릿, ∧: 둘 다 켜진 칸, |·|: 켜진 칸 수, L: 1보다 큰 상수",
        meaning: "많이 겹칠수록, 템플릿에 남는 칸이 적을수록 먼저 시험합니다.",
        derivation: [
          "입력에서 범주로 가는 가중치는 L zⱼ / (L − 1 + |zⱼ|)입니다.",
          "이 가중치를 켜진 입력 칸에 대해 더하면 분자가 L|I∧zⱼ|가 됩니다.",
          "빈 노드는 모든 칸이 켜진 템플릿으로 보고 같은 식을 씁니다.",
        ],
      },
      {
        title: "경계값 시험",
        tex: "\\frac{|I\\wedge z_j|}{|I|}\\ge\\rho",
        symbols: "ρ: 0과 1 사이의 경계값, 나머지 기호는 선택값과 같음",
        meaning: "입력의 켜진 칸 가운데 ρ 이상을 템플릿이 설명해야 통과합니다.",
        derivation: [
          "선택값은 템플릿 크기로 나누고, 일치도는 입력 크기로 나눕니다.",
          "기준이 다르므로 반응이 가장 큰 범주도 시험에서 떨어질 수 있습니다.",
        ],
      },
      {
        title: "빠른 학습",
        tex: "z_j\\leftarrow I\\wedge z_j",
        symbols: "zⱼ: 통과한 범주의 템플릿, I: 지금 본 이진 입력",
        meaning: "템플릿은 줄어들 뿐 다시 커지지 않습니다.",
        derivation: [
          "학습 방정식의 평형에서는 둘 다 켜진 칸의 가중치만 1로 남습니다.",
          "칸 수가 유한하고 줄기만 하므로 템플릿은 유한 번 바뀐 뒤 멈춥니다.",
        ],
      },
    ],
    numerical: {
      title: "네 칸짜리 패턴 세 개, ρ=0.6, L−1=0.5",
      steps: [
        "1100이 첫 범주가 됩니다. 템플릿은 1100입니다.",
        "1110은 두 칸이 겹쳐 2/(0.5+2)=0.8, 빈 노드는 3/(0.5+4)=0.67입니다. 공통 배수 L은 생략했습니다.",
        "일치도 2/3=0.67이 0.6을 넘어 같은 범주에 들어갑니다. 템플릿은 1100 그대로입니다.",
        "0011은 겹치는 칸이 없어 두 번째 범주가 됩니다. ρ를 0.7로 올리면 1110도 떨어져 범주가 세 개입니다.",
      ],
    },
    parameters: [
      {
        key: "vigilance",
        effect: "높이면 작은 차이도 구분해 범주가 늘어납니다.",
        experiment:
          "서로 포함되는 무늬에서 0.5와 0.6을 비교하면 범주가 2개에서 3개로 바뀝니다.",
      },
      {
        key: "alpha",
        effect:
          "작으면 입력에 거의 포함되는 템플릿을, 크면 겹치는 칸이 많은 템플릿을 먼저 시험합니다.",
        experiment: "0.01과 5에서 첫 후보로 뽑히는 범주를 비교해 보세요.",
      },
      {
        key: "maxClusters",
        effect: "범주 자리가 모두 차면 맞지 않는 입력은 소속이 없습니다.",
        experiment: "잡음이 많은 무늬에서 10을 40으로 늘려 보세요.",
      },
      {
        key: "epochs",
        effect: "다시 보면서 작아진 템플릿에 맞게 소속을 고칩니다.",
        experiment: "1회차와 8회차의 소속을 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(TnCd)",
      implementation: "입력마다 모든 범주와 겹치는 칸을 셉니다.",
      space: "O(Cd+n)",
      cost: "행끼리 비교하지 않아 거리 행렬이 필요 없습니다.",
    },
    implementation: [
      "연속 시간 미분방정식을 풀지 않고, 충분히 오래 보여 주었을 때의 평형값을 바로 씁니다.",
      "행 순서대로 보여 주며 회차마다 같은 순서를 씁니다.",
      "반응값이 같으면 먼저 생긴 범주를 고릅니다.",
      "켜진 칸이 없는 행은 어느 범주도 자극하지 못해 소속 없이 남습니다.",
    ],
    comparison: [
      {
        other: "K-Modes",
        difference:
          "K-Modes는 군집 수를 정하고 최빈값을 대표로 씁니다. ART 1은 경계값을 정하고 공통으로 켜진 칸을 대표로 씁니다.",
      },
      {
        other: "Fuzzy ART",
        difference: "퍼지 ART는 같은 절차를 0과 1 사이의 실수로 넓힙니다.",
      },
      {
        other: "BSAS",
        difference:
          "BSAS도 입력을 차례로 보며 군집을 늘리지만, 시험에 떨어진 뒤 다른 군집을 찾지 않습니다.",
      },
    ],
    references: [
      {
        title:
          "Carpenter & Grossberg (1987), A massively parallel architecture for a self-organizing neural pattern recognition machine",
        url: "https://doi.org/10.1016/S0734-189X(87)80014-2",
        note: "ART 1의 방정식과 안정성 증명",
      },
      survey,
    ],
    preset: "tiny",
    events: [
      "initialize",
      "distance",
      "test",
      "insert",
      "prototype",
      "stability",
      "finish",
    ],
    advanced: [
      "학습이 안정되면 각 입력은 다시 찾는 과정 없이 자기 범주를 바로 고릅니다. 이를 직접 접근이라고 합니다.",
      "잡음으로 칸이 자주 꺼지면 템플릿이 계속 깎여 작은 범주가 많이 생깁니다.",
      "새 입력을 배워도 템플릿이 크게 흔들리지 않게 하는 문제를 안정성과 가소성의 딜레마라고 부릅니다.",
    ],
    experimentDataset: {
      kind: "matrix",
      values: [
        [1, 1, 0, 0, 0, 0],
        [1, 1, 1, 0, 0, 0],
        [0, 0, 0, 1, 1, 0],
        [0, 0, 0, 1, 1, 1],
        [1, 1, 0, 0, 0, 1],
        [0, 0, 1, 1, 1, 0],
      ],
    },
  },
  "Fuzzy ART": {
    purpose:
      "점을 감싸는 상자를 넓혀 가며 군집을 만듭니다. 상자가 커질 수 있는 한도는 경계값이 정하고, 한도를 넘으면 새 상자가 생깁니다.",
    analogy:
      "물건을 하나씩 받아 상자에 담습니다. 상자는 늘어나지만 최대 크기가 있습니다. 어느 상자에도 들어가지 않으면 새 상자를 꺼냅니다.",
    operations: [
      {
        title: "보수 부호화",
        input: "0–1로 맞춘 점 a",
        calculation: "a 뒤에 1−a를 이어 붙입니다.",
        output: "길이가 두 배이고 합이 일정한 입력",
      },
      {
        title: "반응이 큰 상자 고르기",
        input: "입력, 범주 가중치",
        calculation:
          "칸마다 작은 값을 더해 겹침을 구하고 가중치 크기로 나눕니다.",
        output: "먼저 시험할 상자",
      },
      {
        title: "경계값 시험",
        input: "고른 상자, 점",
        calculation: "점을 넣은 뒤의 상자 크기가 허용 한도 안인지 확인합니다.",
        output: "통과, 또는 제외하고 다음 상자",
      },
      {
        title: "상자 넓히기",
        input: "통과한 상자, 점",
        calculation: "학습률 β만큼 점 쪽으로 모서리를 옮깁니다.",
        output: "넓어진 상자",
      },
      {
        title: "안정될 때까지 반복",
        input: "전체 점",
        calculation: "상자와 소속이 한 회차 동안 그대로면 멈춥니다.",
        output: "상자와 소속",
      },
    ],
    equations: [
      {
        title: "선택값",
        tex: "T_j=\\frac{|I\\wedge w_j|}{\\alpha+|w_j|},\\quad I=(a,1-a)",
        symbols:
          "a: 0–1로 맞춘 점, wⱼ: 범주 가중치, ∧: 칸별 최솟값, |·|: 칸의 합, α: 작은 양수",
        meaning: "점을 이미 품었거나 조금만 넓히면 되는 상자가 유리합니다.",
        derivation: [
          "ART 1의 교집합을 칸별 최솟값으로 바꿉니다.",
          "점이 상자 안에 있으면 I∧wⱼ=wⱼ라서 값이 1에 가깝습니다.",
          "그런 상자가 여럿이면 |wⱼ|가 큰, 곧 작은 상자가 앞섭니다.",
        ],
      },
      {
        title: "상자 크기의 한도",
        tex: "|R_j|=d-|w_j|\\le d(1-\\rho)",
        symbols:
          "|Rⱼ|: 상자 변 길이의 합, d: 특성 수, ρ: 경계값, wⱼ: 범주 가중치",
        meaning: "경계값을 높이면 상자가 작아지고 수가 늘어납니다.",
        derivation: [
          "보수 부호화 덕분에 모든 입력에서 |I|=d입니다.",
          "통과 조건 |I∧wⱼ|/|I| ≥ ρ는 |I∧wⱼ| ≥ dρ와 같습니다.",
          "빠르게 학습한 뒤에는 wⱼ=I∧wⱼ이고 변 길이의 합은 d−|wⱼ|이므로 한도가 나옵니다.",
        ],
      },
      {
        title: "학습",
        tex: "w_j\\leftarrow\\beta\\,(I\\wedge w_j)+(1-\\beta)\\,w_j",
        symbols: "β: 학습률, I: 보수 부호화한 입력, wⱼ: 통과한 범주 가중치",
        meaning: "β가 1이면 상자가 점을 바로 품습니다.",
        derivation: [
          "wⱼ의 앞 절반은 상자의 작은 쪽 모서리, 뒤 절반은 1에서 큰 쪽 모서리를 뺀 값입니다.",
          "두 절반 모두 최솟값을 취하므로 작은 쪽은 내려가고 큰 쪽은 올라갑니다.",
        ],
      },
    ],
    numerical: {
      title: "점 세 개, ρ=0.7, α=0.01, β=1",
      steps: [
        "(0, 0)을 부호화하면 (0, 0, 1, 1)이고 첫 상자가 됩니다.",
        "(0.2, 0.1)은 (0.2, 0.1, 0.8, 0.9)입니다. 최솟값의 합은 0+0+0.8+0.9=1.7입니다.",
        "일치도 1.7/2=0.85가 0.7을 넘어 첫 상자가 가로 0.2, 세로 0.1로 넓어집니다.",
        "변 길이의 합 0.3은 한도 2×(1−0.7)=0.6보다 작습니다.",
        "(1, 1)은 첫 상자와의 겹침이 0이라 새 상자가 됩니다.",
      ],
    },
    parameters: [
      {
        key: "vigilance",
        effect: "높이면 상자의 최대 크기가 줄고 범주가 늘어납니다.",
        experiment: "0.4, 0.6, 0.8에서 상자 크기와 개수를 비교해 보세요.",
      },
      {
        key: "alpha",
        effect:
          "작으면 점을 이미 품은 상자를, 크면 점을 넣은 뒤 가장 작은 상자를 먼저 고릅니다.",
        experiment: "0.001과 5에서 새 상자가 생기는 시점을 비교해 보세요.",
      },
      {
        key: "learningRate",
        effect: "낮추면 상자가 여러 번에 나누어 천천히 넓어집니다.",
        experiment:
          "0.3으로 낮추면 점이 자기 상자 밖에 남는 경우를 볼 수 있습니다.",
      },
      {
        key: "maxClusters",
        effect: "상자 수의 상한입니다.",
        experiment: "3으로 낮추고 경계값을 올리면 남는 점이 생깁니다.",
      },
      {
        key: "epochs",
        effect: "넓어진 상자에 맞춰 소속을 다시 정합니다.",
        experiment: "1회차와 안정된 뒤의 경계점을 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(TnCd)",
      implementation: "점마다 모든 상자의 겹침을 한 번 계산합니다.",
      space: "O(Cd+n)",
      cost: "점을 한 번씩만 보아도 쓸 수 있어 순서대로 들어오는 데이터에 어울립니다.",
    },
    implementation: [
      "특성마다 최솟값을 0, 최댓값을 1로 맞춘 뒤 계산하고, 상자는 원래 좌표로 되돌려 그립니다.",
      "새 범주의 첫 점은 β와 상관없이 그대로 외웁니다. 논문의 빠른 등록, 느린 수정 방식입니다.",
      "빈 노드도 모든 가중치가 1인 범주로 보고 함께 경쟁시킵니다. 그래서 ρ가 0이어도 상자가 둘 이상 생길 수 있습니다.",
      "점은 입력 순서대로 보여 줍니다.",
    ],
    comparison: [
      {
        other: "ART1",
        difference:
          "ART 1은 켜고 꺼진 칸만 다루고, 퍼지 ART는 실수를 다룹니다.",
      },
      {
        other: "DP-Means",
        difference:
          "DP-Means는 중심까지의 거리로 새 군집을 만들고, 퍼지 ART는 상자 크기로 만듭니다.",
      },
      {
        other: "K-Means",
        difference:
          "K-Means의 중심은 평균을 따라 움직이지만, 상자는 넓어지기만 합니다.",
      },
    ],
    references: [
      {
        title:
          "Carpenter, Grossberg & Rosen (1991), Fuzzy ART: Fast stable learning and categorization of analog patterns by an adaptive resonance system",
        url: "https://open.bu.edu/handle/2144/2070",
        note: "선택 함수, 보수 부호화, 상자 해석",
      },
      survey,
    ],
    preset: "sparse",
    events: [
      "initialize",
      "distance",
      "test",
      "insert",
      "prototype",
      "stability",
      "finish",
    ],
    advanced: [
      "보수 부호화가 없으면 가중치가 계속 작아져 원점 근처에 범주가 끝없이 생길 수 있습니다.",
      "먼저 온 점이 상자의 자리를 정하므로 점의 순서를 바꾸면 군집이 달라집니다.",
      "상자끼리 겹칠 수 있습니다. 겹친 곳의 점은 선택값이 큰 상자에 들어갑니다.",
    ],
  },
  "SOM-SC": {
    purpose:
      "줄로 이어진 뉴런 K개를 점 쪽으로 당겨 군집을 만듭니다. 학습이 끝나면 뉴런 하나가 맡은 점들이 군집 하나가 됩니다.",
    analogy:
      "고무줄로 이어진 자석 K개가 있습니다. 점을 하나 보여 줄 때마다 가장 가까운 자석이 다가가고, 옆 자석도 조금 끌려갑니다. 시간이 지나면 고무줄이 느슨해져 각자 자리를 잡습니다.",
    operations: [
      {
        title: "뉴런 줄 놓기",
        input: "데이터 범위, K",
        calculation: "가장 넓게 퍼진 축을 따라 K개를 같은 간격으로 놓습니다.",
        output: "뉴런의 처음 위치",
      },
      {
        title: "승자 찾기",
        input: "점 하나",
        calculation: "모든 뉴런과의 거리를 재어 가장 가까운 것을 고릅니다.",
        output: "승자 뉴런",
      },
      {
        title: "승자와 이웃 당기기",
        input: "점, 승자, 이웃 반경",
        calculation:
          "승자는 학습률만큼, 줄에서 가까운 이웃은 그보다 약하게 점 쪽으로 옮깁니다.",
        output: "새 뉴런 위치",
      },
      {
        title: "학습 줄이기",
        input: "회차",
        calculation: "회차마다 학습률과 이웃 반경을 줄이며 반복합니다.",
        output: "자리를 잡은 뉴런",
      },
      {
        title: "군집 읽기",
        input: "뉴런 위치",
        calculation: "점마다 가장 가까운 뉴런의 번호를 붙입니다.",
        output: "최대 K개의 군집",
      },
    ],
    equations: [
      {
        title: "승자 뉴런",
        tex: "b=\\arg\\min_j\\lVert x-w_j\\rVert",
        symbols: "x: 지금 본 점, wⱼ: 뉴런 j의 위치, b: 승자 번호",
        meaning: "점과 가장 가까운 뉴런이 학습을 이끕니다.",
        derivation: [
          "모든 뉴런까지의 유클리드 거리를 구합니다.",
          "가장 작은 거리의 번호를 고릅니다.",
        ],
      },
      {
        title: "뉴런 이동",
        tex: "w_j\\leftarrow w_j+\\eta_t\\,e^{-(j-b)^2/2\\sigma_t^2}\\,(x-w_j)",
        symbols: "ηₜ: 학습률, σₜ: 이웃 반경, j−b: 줄에서 승자와 떨어진 칸 수",
        meaning:
          "승자는 ηₜ만큼, 이웃은 멀수록 적게 움직입니다. σₜ 이상 떨어진 뉴런은 움직이지 않습니다.",
        derivation: [
          "x와 wⱼ의 제곱 거리를 wⱼ로 미분하면 점 쪽을 가리키는 방향이 나옵니다.",
          "그 방향에 학습률과 이웃 세기를 곱해 옮깁니다.",
          "σₜ가 1 이하가 되면 승자만 움직여 온라인 K-Means와 같아집니다.",
        ],
      },
      {
        title: "감소 일정",
        tex: "\\eta_t=\\eta_0e^{-t/T},\\qquad\\sigma_t=\\sigma_0e^{-t/T}",
        symbols: "t: 지금 회차, T: 최대 회차, η₀와 σ₀: 처음 값",
        meaning: "처음에는 크게 펼치고 나중에는 조금씩 고칩니다.",
        derivation: ["t가 0에서 T까지 가는 동안 두 값은 e배만큼 줄어듭니다."],
      },
    ],
    numerical: {
      title: "직선 위 네 점, K=2, 1회차",
      steps: [
        "점 0, 1, 9, 10의 양 끝에 뉴런을 놓습니다. 위치는 0과 10입니다.",
        "η₀=0.5, T=1이면 η=0.5e⁻¹=0.184입니다. σ₀=1이면 σ=0.37이라 이웃은 움직이지 않습니다.",
        "0을 보면 첫 뉴런은 제자리이고, 이어서 1을 보면 0+0.184×(1−0)=0.184로 옮깁니다.",
        "둘째 뉴런도 10, 9 순서로 보면 9.816이 됩니다. 군집은 {0, 1}과 {9, 10}입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "뉴런 수이자 군집 수의 상한입니다.",
        experiment: "섬 다섯 개에서 3과 5를 비교해 보세요.",
      },
      {
        key: "radius",
        effect: "크면 처음에 줄 전체가 함께 움직여 고르게 펴집니다.",
        experiment: "K를 5로 두고 0.5와 3에서 줄이 꼬이는지 비교해 보세요.",
      },
      {
        key: "learningRate",
        effect: "크면 빨리 움직이지만 마지막에 본 점 쪽으로 치우칩니다.",
        experiment: "0.05와 0.8에서 뉴런이 흔들리는 정도를 비교해 보세요.",
      },
      {
        key: "epochs",
        effect: "학습률과 반경이 줄어드는 속도도 함께 정합니다.",
        experiment: "3회차와 50회차의 평균 거리를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(TnKd)",
      implementation: "점마다 뉴런 K개와의 거리를 한 번 잽니다.",
      space: "O(Kd+n)",
      cost: "한 점씩 배우므로 전체 평균을 다시 계산하지 않습니다.",
    },
    implementation: [
      "PyClustering은 줄을 둘째 특성을 따라 놓지만, 여기서는 가장 넓게 퍼진 특성을 따라 놓습니다.",
      "점을 보는 순서는 회차마다 시드로 섞습니다.",
      "한 회차 동안 가장 크게 움직인 양이 데이터 폭의 0.001보다 작으면 멈춥니다.",
      "점을 하나도 얻지 못한 뉴런은 군집으로 세지 않습니다.",
    ],
    comparison: [
      {
        other: "SOM",
        difference:
          "SOM은 뉴런 격자로 데이터의 배치를 보여 줍니다. SOM-SC는 뉴런 수를 군집 수로 줄여 그대로 군집으로 씁니다.",
      },
      {
        other: "Mini-Batch K-Means",
        difference:
          "둘 다 조금씩 배우지만, SOM-SC는 줄로 이어진 이웃도 함께 옮깁니다.",
      },
    ],
    references: [
      {
        title:
          "Kohonen (1982), Self-organized formation of topologically correct feature maps",
        url: "https://doi.org/10.1007/BF00337288",
        note: "승자와 이웃을 함께 옮기는 학습",
      },
      {
        title: "Novikov (2019), PyClustering: Data Mining Library",
        url: "https://doi.org/10.21105/joss.01230",
        note: "SOM-SC를 제공하는 라이브러리",
      },
    ],
    preset: "blobs",
    events: ["initialize", "distance", "prototype", "assign", "finish"],
    advanced: [
      "SOM-SC만 다룬 논문은 없습니다. PyClustering은 이를 신경망으로 구현한 K-Means라고 설명합니다.",
      "이웃 반경이 1보다 큰 동안에는 K-Means의 목적함수를 줄이는 방향과 다르게 움직입니다.",
      "번호가 이웃한 군집은 데이터에서도 가까이 놓이는 경향이 있습니다.",
    ],
  },
  ...syncLessons,
};
