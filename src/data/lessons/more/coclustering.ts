import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";

export const coclusteringLessons = {
  xMOTIFs: {
    purpose:
      "정해진 열들에서 값이 변하지 않는 행을 찾아 묶습니다. 행마다 값의 높이는 달라도 됩니다.",
    analogy:
      "여러 날의 일기에서 같은 날마다 늘 같은 일을 한 사람들을 찾는 일과 같습니다. 한 사람은 늘 걷고 다른 사람은 늘 수영해도, 그날들에 한결같았다면 함께 묶입니다.",
    operations: [
      {
        title: "상태 찾기",
        input: "행 하나의 값들",
        calculation:
          "고르게 흩어졌다면 나오기 어려울 만큼 값이 몰린 구간을 찾습니다.",
        output: "칸마다 상태 번호",
      },
      {
        title: "시작 열과 시험 열",
        input: "열 전체",
        calculation: "시작 열 하나와 무작위 시험 열 몇 개를 고릅니다.",
        output: "열 c와 집합 D",
      },
      {
        title: "행 모으기",
        input: "c, D",
        calculation: "c와 D의 모든 열에서 상태가 같은 행을 모읍니다.",
        output: "행 집합",
      },
      {
        title: "열 넓히기",
        input: "행 집합",
        calculation:
          "모은 행이 모두 c와 같은 상태인 열을 찾습니다. 열이 너무 적으면 버립니다.",
        output: "행과 열의 묶음",
      },
      {
        title: "가장 큰 묶음 떼기",
        input: "모든 후보",
        calculation:
          "행이 가장 많은 묶음을 확정하고 그 행을 뺀 뒤 되풀이합니다.",
        output: "묶음 목록",
      },
    ],
    equations: [
      {
        title: "묶음의 조건",
        tex: "s_{ij}=s_{ic}\\;\\;(i\\in G,\\;j\\in C),\\qquad |C|\\ge\\alpha m",
        symbols:
          "sᵢⱼ: 칸의 상태, G: 묶음의 행, C: 묶음의 열, c: 시작 열, m: 전체 열 수",
        meaning:
          "묶음의 행마다 모든 묶음 열에서 상태가 하나로 같아야 합니다. 이 조건에서 |G|가 가장 큰 묶음을 찾습니다.",
        derivation: [
          "시작 열이 묶음 안에 있다면 행의 상태는 그 열의 상태로 정해집니다.",
          "시험 열 D도 모두 묶음 안에 있다면 묶음의 행은 빠짐없이 모입니다.",
          "밖의 행은 D가 클수록 우연히 통과하기 어렵습니다.",
        ],
      },
      {
        title: "몰린 구간의 확률",
        tex: "p=\\sum_{x=c}^{m}\\binom{m}{x}\\ell^{x}(1-\\ell)^{m-x}",
        symbols: "c: 구간 안의 값 개수, ℓ: 구간 길이를 전체 범위로 나눈 값",
        meaning:
          "값이 고르게 흩어졌을 때 그 구간에 c개 이상 들어갈 확률입니다.",
        derivation: [
          "고른 분포에서 값 하나가 구간에 들 확률은 ℓ입니다.",
          "m개가 서로 관계없다면 들어간 개수는 이항분포를 따릅니다.",
        ],
      },
    ],
    numerical: {
      title: "6행 6열 표에서 한 번 시험하기",
      steps: [
        "1행은 [2, 2, 2, 7, 9, 5]입니다. 열 1~3에서 같은 값이 반복되므로 한 상태입니다. 2행 [6, 6, 6, 1, 3, 8]과 3행 [4, 4, 4, 9, 0, 7]도 그렇습니다.",
        "시작 열 1과 시험 열 {2, 3}을 고르면 세 열의 상태가 같은 행은 {1, 2, 3}입니다.",
        "이 행들이 모두 1열과 같은 상태인 열은 {1, 2, 3}입니다. 3행 3열 묶음이 됩니다.",
        "구간 확률의 예로, 값 10개 가운데 5개가 전체 범위의 5% 안에 몰릴 확률은 약 0.000064입니다.",
      ],
    },
    parameters: [
      {
        key: "biclusterCount",
        effect: "찾을 묶음의 최대 수입니다.",
        experiment: "1로 줄여 어떤 묶음이 먼저 나오는지 보세요.",
      },
      {
        key: "fraction",
        effect: "크면 열을 많이 차지하는 묶음만 남습니다.",
        experiment: "0.45로 올려 어떤 묶음이 사라지는지 보세요.",
      },
      {
        key: "sampleSize",
        effect:
          "적으면 우연히 맞은 행이 끼고, 많으면 시험 열이 모두 묶음 안에 들기 어렵습니다.",
        experiment: "1과 8에서 찾은 묶음을 비교해 보세요.",
      },
      {
        key: "maxNeighbors",
        effect: "많을수록 알맞은 시험 열을 뽑을 가능성이 커집니다.",
        experiment: "2로 줄이고 시드를 바꿔 보세요.",
      },
      {
        key: "significance",
        effect: "작을수록 상태로 인정하는 구간이 줄어듭니다.",
        experiment: "0.0001로 낮추면 열이 적은 묶음부터 사라집니다.",
      },
    ],
    complexity: {
      theory: "묶음마다 O(시작 열 수·시험 횟수·nm)",
      implementation: "모든 열을 한 번씩 시작 열로 씁니다.",
      space: "O(nm)",
      cost: "열이 아주 많으면 구간의 확률을 셈하는 준비가 무거워집니다.",
    },
    implementation: [
      "상태 구간은 확률이 작은 것부터 겹치지 않게 고릅니다. 고르는 순서는 여기서 정한 것입니다.",
      "시작 열을 몇 개만 뽑지 않고 모든 열을 씁니다.",
      "묶음을 찾으면 R 패키지 biclust처럼 그 행을 뺍니다. 원 논문은 열(표본)을 빼고 되풀이합니다.",
      "묶음 밖의 행이 충분히 변해야 한다는 β 조건은 확인하지 않습니다.",
    ],
    comparison: [
      {
        other: "Cheng–Church Biclustering",
        difference:
          "쳉–처치는 행과 열이 나란히 오르내리면 묶습니다. xMOTIFs는 행의 값이 그대로여야 합니다.",
      },
      {
        other: "Bimax",
        difference:
          "Bimax는 0과 1뿐인 표에서 1로만 채워진 묶음을 모두 찾습니다.",
      },
    ],
    references: [
      {
        title:
          "Murali & Kasif (2003), Extracting conserved gene expression motifs from gene expression data",
        url: "https://bioinformatics.cs.vt.edu/~murali/papers/xmotif.html",
        note: "저자의 논문 안내",
      },
      {
        title: "R 패키지 biclust의 xmotif.r",
        url: "https://raw.githubusercontent.com/cran/biclust/master/R/xmotif.r",
        note: "찾는 순서를 맞춰 본 구현",
      },
    ],
    preset: "checker",
    events: [
      "initialize",
      "dimension",
      "visit",
      "test",
      "expand",
      "extract",
      "finish",
    ],
    advanced: [
      "묶음이 열의 비율 α 이상을 차지하면 시작 열과 시험 열 s개가 모두 그 안에 들 확률은 약 α^(s+1)입니다. 시험 횟수를 이 값의 역수보다 크게 잡습니다.",
      "행의 수가 목표라서 열 여러 개를 포기하고 행 하나를 더 얻는 답이 이길 수 있습니다.",
    ],
    experimentParams: { fraction: 0.5, sampleSize: 2, biclusterCount: 2 },
    experimentDataset: {
      kind: "matrix",
      values: [
        [2, 2, 2, 7, 9, 5],
        [6, 6, 6, 1, 3, 8],
        [4, 4, 4, 9, 0, 7],
        [1, 5, 8, 3, 3, 3],
        [9, 2, 6, 4, 4, 4],
        [0, 3, 7, 5, 5, 5],
      ],
    },
  },
  ISA: {
    purpose:
      "행이 열을 고르고 그 열이 다시 행을 고르기를 되풀이합니다. 더 바뀌지 않는 행과 열의 짝이 하나의 묶음입니다.",
    analogy:
      "영화 몇 편을 좋아하는 사람을 찾고, 그 사람들이 좋아하는 영화를 다시 모읍니다. 되풀이하다 보면 취향이 같은 사람과 그들의 영화 목록만 남습니다.",
    operations: [
      {
        title: "두 가지로 고르기",
        input: "표",
        calculation:
          "행마다 평균 0, 표준편차 1로 맞춘 표와 열마다 맞춘 표를 만듭니다.",
        output: "정규화한 두 표",
      },
      {
        title: "무작위 시작",
        input: "행 전체",
        calculation: "행 몇 개를 무작위로 고릅니다.",
        output: "행 점수",
      },
      {
        title: "열 고르기",
        input: "행 점수",
        calculation:
          "고른 행의 값을 더해 열 점수를 내고, 평균보다 뚜렷이 높은 열만 남깁니다.",
        output: "열 점수",
      },
      {
        title: "행 고르기",
        input: "열 점수",
        calculation: "남은 열의 값을 더해 행도 같은 방법으로 고릅니다.",
        output: "새 행 점수",
      },
      {
        title: "묶음 모으기",
        input: "멈춘 행과 열",
        calculation:
          "여러 시작에서 나온 짝 가운데 거의 같은 것을 하나로 합칩니다.",
        output: "서로 다른 묶음",
      },
    ],
    equations: [
      {
        title: "서로를 고르는 식",
        tex: "c=f_{t_C}\\!\\left(E_C^{\\top}g\\right),\\qquad g=f_{t_G}\\!\\left(E_G\\,c\\right)",
        symbols:
          "g: 행 점수, c: 열 점수, E_C: 열마다 맞춘 표, E_G: 행마다 맞춘 표, f: 기준을 넘은 값만 남기는 함수",
        meaning: "두 식을 함께 만족하는 g와 c가 묶음입니다.",
        derivation: [
          "f가 없으면 특이벡터를 구하는 거듭제곱법과 거의 같습니다.",
          "f가 작은 점수를 지우므로 표 전체가 아니라 한 부분에 머뭅니다.",
        ],
      },
      {
        title: "기준",
        tex: "f_t(x)_i=\\begin{cases}x_i/\\max_h |x_h| & x_i>\\bar x+t\\,\\sigma_x\\\\0&\\text{그 밖}\\end{cases}",
        symbols: "x̄: 점수의 평균, σₓ: 점수의 표준편차, t: 기준",
        meaning: "평균보다 표준편차의 t배 넘게 높은 점수만 남깁니다.",
        derivation: [
          "점수의 크기는 고른 행의 수에 따라 달라집니다.",
          "평균과 표준편차로 재면 크기와 관계없이 같은 기준을 쓸 수 있습니다.",
        ],
      },
    ],
    numerical: {
      title: "대각선에 2×2 묶음 셋이 놓인 6×6 표, t = 1",
      steps: [
        "1행은 [3, 3, 0, 0, 0, 0]입니다. 평균 1, 표준편차 1.549이므로 [1.29, 1.29, −0.65, −0.65, −0.65, −0.65]가 됩니다. 열로 맞춰도 값이 같습니다.",
        "1행에서 시작하면 열 점수가 바로 이 값입니다. 평균 0, 표준편차 1이므로 1보다 큰 1열과 2열만 남습니다.",
        "두 열을 더한 행 점수는 1행과 2행이 2.58, 나머지가 −1.29입니다. 표준편차 2를 넘는 1행과 2행이 남습니다.",
        "다시 해도 그대로입니다. {1, 2}행과 {1, 2}열이 묶음입니다.",
      ],
    },
    parameters: [
      {
        key: "threshold",
        effect: "높이면 행이 적고 뚜렷한 묶음만 남습니다.",
        experiment: "0.5와 1.3에서 묶음의 행 수를 비교해 보세요.",
      },
      {
        key: "upperThreshold",
        effect: "높이면 열이 적어집니다.",
        experiment: "1.3으로 올려 사라지는 묶음이 있는지 보세요.",
      },
      {
        key: "runs",
        effect: "많을수록 드물게 이르는 묶음도 찾습니다.",
        experiment: "5로 줄여 빠지는 묶음을 확인해 보세요.",
      },
      {
        key: "biclusterCount",
        effect: "자주 나온 순서로 남길 묶음의 수입니다.",
        experiment: "2로 줄여 어느 묶음이 남는지 보세요.",
      },
      {
        key: "selection",
        effect: "평균보다 뚜렷이 낮은 점수도 고를지 정합니다.",
        experiment: "두 쪽을 모두 고르면 묶음이 어떻게 커지는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(RT·nm)",
      implementation: "시작마다 최대 100번 되풀이합니다.",
      space: "O(nm)",
      cost: "행렬 곱셈이 전부라 시작마다 따로 계산할 수 있습니다.",
    },
    implementation: [
      "기준값 한 쌍만 씁니다. R 패키지 isa2는 여러 기준값을 훑어 크고 작은 묶음을 함께 찾습니다.",
      "섞은 표와 견줘 우연히 생긴 묶음을 거르는 단계는 넣지 않았습니다.",
      "행 점수와 열 점수의 상관이 모두 0.9를 넘으면 같은 묶음으로 봅니다.",
      "행이나 열이 하나뿐인 답, 반복 한도 안에 멈추지 않은 답은 버립니다.",
      "겹치는 행은 점수가 가장 큰 묶음의 색으로 칠합니다.",
    ],
    comparison: [
      {
        other: "Plaid Model",
        difference:
          "플레이드 모형은 층을 하나씩 빼 가며 찾습니다. ISA는 빼지 않고 시작점을 바꿔 가며 찾습니다.",
      },
      {
        other: "Spectral Co-Clustering",
        difference:
          "스펙트럼 공동 군집화는 모든 행과 열을 나눕니다. ISA는 뚜렷한 부분만 고르고 겹쳐도 됩니다.",
      },
    ],
    references: [
      {
        title:
          "Bergmann, Ihmels & Barkai (2003), Iterative signature algorithm for the analysis of large-scale gene expression data",
        url: "https://doi.org/10.1103/PhysRevE.67.031902",
        note: "원 논문",
      },
      {
        title: "같은 논문의 공개본",
        url: "https://arxiv.org/abs/physics/0210038",
        note: "arXiv",
      },
      {
        title: "R 패키지 isa2",
        url: "https://raw.githubusercontent.com/cran/isa2/master/R/isa3.R",
        note: "정규화와 반복을 맞춰 본 구현",
      },
    ],
    preset: "checker",
    events: [
      "initialize",
      "laplacian",
      "representatives",
      "refine",
      "extract",
      "finish",
    ],
    advanced: [
      "기준을 0으로 낮추고 양쪽 점수를 모두 쓰면 가장 큰 특이벡터 쪽으로 끌려가 묶음 하나만 남습니다.",
      "한 묶음에 이르는 시작의 수는 그 묶음이 얼마나 끌어당기는지를 보여 줄 뿐, 우연이 아니라는 증거는 아닙니다.",
    ],
    experimentParams: { runs: 20 },
    experimentDataset: {
      kind: "matrix",
      values: [
        [3, 3, 0, 0, 0, 0],
        [3, 3, 0, 0, 0, 0],
        [0, 0, 3, 3, 0, 0],
        [0, 0, 3, 3, 0, 0],
        [0, 0, 0, 0, 3, 3],
        [0, 0, 0, 0, 3, 3],
      ],
    },
  },
  FLOC: {
    purpose:
      "무작위 묶음 여러 개를 놓고 행과 열을 넣고 빼며 함께 고칩니다. 값이 나란히 오르내리는 큰 묶음을 남깁니다.",
    analogy:
      "여러 합창단을 무작위로 꾸린 뒤, 한 사람씩 어느 합창단에 들어가거나 나오면 화음이 가장 좋아지는지 따져 옮기는 일과 같습니다.",
    operations: [
      {
        title: "무작위 시작",
        input: "표, 묶음 수, 시작 비율",
        calculation: "행과 열을 정한 확률로 뽑아 묶음마다 채웁니다.",
        output: "시작 묶음 K개",
      },
      {
        title: "가장 좋은 변경 찾기",
        input: "행이나 열 하나",
        calculation:
          "묶음마다 그 줄을 넣거나 뺐을 때의 이득을 재고, 가장 큰 묶음을 고릅니다.",
        output: "줄마다 변경 하나",
      },
      {
        title: "순서 섞기",
        input: "변경 n+m개와 이득",
        calculation: "이득이 큰 것이 앞에 오기 쉽도록 무작위로 섞습니다.",
        output: "실행 순서",
      },
      {
        title: "하나씩 실행",
        input: "실행 순서",
        calculation:
          "잔차가 한도보다 크면 잔차를 줄이는 변경을, 한도 안이면 한도를 지키며 묶음을 키우는 변경을 받아들입니다.",
        output: "고친 묶음",
      },
    ],
    equations: [
      {
        title: "평균 제곱 잔차",
        tex: "H=\\frac{1}{|I||J|}\\sum_{i\\in I}\\sum_{j\\in J}\\left(a_{ij}-a_{iJ}-a_{Ij}+a_{IJ}\\right)^2",
        symbols:
          "I, J: 묶음의 행과 열, a_iJ: 행 평균, a_Ij: 열 평균, a_IJ: 묶음 평균",
        meaning:
          "행의 높이와 열의 높이를 더한 값에서 벗어난 정도입니다. 나란히 오르내리면 0입니다.",
        derivation: [
          "나란한 묶음의 칸은 행 몫과 열 몫의 합입니다.",
          "그 합은 행 평균 + 열 평균 − 전체 평균으로 구할 수 있습니다.",
          "실제 값과의 차이를 제곱해 평균을 냅니다.",
        ],
      },
      {
        title: "변경의 이득",
        tex: "\\mathrm{Gain}=\\frac{(H-H')\\,H}{r^2}+\\frac{V'-V}{V}",
        symbols: "H, H′: 변경 앞뒤의 잔차, V, V′: 앞뒤의 칸 수, r: 잔차 한도",
        meaning:
          "잔차가 한도보다 크면 첫 항이, 한도보다 작아지면 크기를 재는 둘째 항이 이득을 정합니다.",
        derivation: [
          "잔차의 감소를 r²/H로 나눕니다. H가 클수록 줄이는 일이 급해집니다.",
          "H가 r보다 훨씬 작으면 첫 항이 작아져 묶음을 키우는 쪽이 이깁니다.",
        ],
      },
    ],
    numerical: {
      title: "2×2 묶음의 잔차와 이득",
      steps: [
        "[[1, 3], [2, 4]]는 두 행이 나란하므로 잔차가 0입니다.",
        "4를 6으로 바꾸면 행 평균 2, 4, 열 평균 1.5, 4.5, 전체 평균 3입니다. 네 칸이 모두 ±0.5만큼 벗어나 잔차는 0.25입니다.",
        "r = 2에서 잔차가 4에서 1로 줄고 칸이 12개에서 9개로 줄면 이득은 3·4/4 − 3/12 = 2.75입니다.",
        "잔차가 1에서 1.2로 늘고 칸이 12개에서 16개로 늘면 −0.2·1/4 + 4/12 ≈ 0.28입니다. 한도 안에서는 키우는 쪽이 이득입니다.",
      ],
    },
    parameters: [
      {
        key: "biclusterCount",
        effect: "많을수록 묶음을 놓치지 않지만 비슷한 묶음이 늘어납니다.",
        experiment: "2와 12에서 남는 묶음을 비교해 보세요.",
      },
      {
        key: "residueThreshold",
        effect: "크면 묶음이 커지고 어긋난 행과 열도 받아들입니다.",
        experiment: "0.3으로 올려 두 묶음에 걸친 답이 생기는지 보세요.",
      },
      {
        key: "fraction",
        effect: "시작 묶음의 크기를 정합니다.",
        experiment: "0.2와 0.8에서 순서마다 넣고 빼는 수를 비교해 보세요.",
      },
      {
        key: "minSize",
        effect: "너무 작으면 잔차가 저절로 0에 가까운 작은 묶음에 갇힙니다.",
        experiment: "2로 줄여 작은 묶음이 늘어나는지 보세요.",
      },
      {
        key: "iterations",
        effect: "행과 열 전체를 살피는 횟수의 한도입니다.",
        experiment: "2로 줄여 잔차가 덜 줄어든 상태를 보세요.",
      },
    ],
    complexity: {
      theory: "순서마다 O(K(n+m)nm)",
      implementation:
        "행 합과 열 합을 저장해 두고 변경마다 잔차를 다시 잽니다.",
      space: "O(nm+K(n+m))",
      cost: "줄마다 모든 묶음에서 잔차를 재 보는 일이 가장 무겁습니다.",
    },
    implementation: [
      "이득, 순서 섞기, 하나씩 실행하는 방법은 바이오컨덕터 패키지 BicARE의 코드에서 확인했습니다.",
      "BicARE는 한도 안에서도 잔차만 줄면 받아들여 넣고 빼기를 되풀이할 수 있습니다. 여기서는 한도 안에 들면 커지는 변경만 받아들여 반드시 멈춥니다.",
      "마지막에 한도를 넘은 묶음과, 칸의 60% 이상이 더 큰 묶음에 든 묶음을 뺍니다. 원래 방법에는 없는 정리입니다.",
      "비어 있는 칸은 다루지 않습니다.",
      "겹치는 행은 잔차가 가장 작은 묶음의 색으로 칠합니다.",
    ],
    comparison: [
      {
        other: "Cheng–Church Biclustering",
        difference:
          "쳉–처치는 묶음을 하나 찾을 때마다 그 자리를 무작위 값으로 덮습니다. FLOC는 표를 고치지 않고 여러 묶음을 함께 찾습니다.",
      },
      {
        other: "Plaid Model",
        difference:
          "플레이드 모형은 겹친 곳의 값을 층의 합으로 설명합니다. FLOC는 묶음마다 따로 잔차를 봅니다.",
      },
    ],
    references: [
      {
        title:
          "Yang, Wang, Wang & Yu (2003), Enhanced biclustering on expression data",
        url: "https://research.ibm.com/publications/enhanced-biclustering-on-expression-data",
        note: "원 논문 안내",
      },
      {
        title: "BicARE의 FLOC",
        url: "https://rdrr.io/bioc/BicARE/man/FLOC.html",
        note: "코드를 읽은 구현",
      },
    ],
    preset: "checker",
    events: ["initialize", "representatives", "refine", "finish"],
    advanced: [
      "한도를 넘은 묶음은 잔차가, 한도 안의 묶음은 칸 수가 한 방향으로만 변합니다. 가능한 묶음은 유한하므로 반드시 멈춥니다.",
      "두 묶음이 열을 함께 쓰면 그 열에서는 두 무리의 행이 모두 나란합니다. 그래서 행이 많고 열이 적은 걸친 답이 생깁니다.",
    ],
    experimentParams: { minSize: 3, residueThreshold: 0.05, biclusterCount: 3 },
    experimentDataset: {
      kind: "matrix",
      values: [
        [1, 3, 2, 6, 9, 0],
        [3, 5, 4, 8, 1, 7],
        [6, 8, 7, 11, 4, 2],
        [2, 4, 3, 7, 0, 9],
        [9, 0, 8, 1, 5, 3],
        [0, 7, 1, 9, 2, 8],
      ],
    },
  },
  "Information-Theoretic Co-Clustering": {
    purpose:
      "행과 열을 함께 묶되 둘 사이의 정보를 가장 덜 잃게 합니다. 문서와 단어의 빈도표처럼 0 이상의 표를 다룹니다.",
    analogy:
      "도서관 대출 기록을 학년과 분야로 줄여 적는 일과 같습니다. 줄인 표만 보고도 누가 무엇을 빌릴지 원래 표만큼 잘 맞히도록 학년과 분야를 나눕니다.",
    operations: [
      {
        title: "확률표 만들기",
        input: "0 이상의 표",
        calculation: "모든 칸을 전체 합으로 나눕니다.",
        output: "p(x, y)",
      },
      {
        title: "무작위로 나누기",
        input: "행 묶음 수, 열 묶음 수",
        calculation: "행과 열을 고르게 나눠 담습니다.",
        output: "첫 묶음",
      },
      {
        title: "행 옮기기",
        input: "지금의 묶음",
        calculation:
          "행의 열 분포가 어느 행 묶음의 분포와 가장 가까운지 재서 옮깁니다.",
        output: "새 행 묶음",
      },
      {
        title: "열 옮기기",
        input: "새 행 묶음",
        calculation: "같은 일을 열에도 합니다.",
        output: "새 열 묶음",
      },
      {
        title: "멈추기",
        input: "앞뒤의 묶음",
        calculation: "아무 행과 열도 옮기지 않으면 끝냅니다.",
        output: "행 묶음 × 열 묶음",
      },
    ],
    equations: [
      {
        title: "잃은 정보",
        tex: "I(X;Y)-I(\\hat X;\\hat Y)=D\\big(p(x,y)\\,\\|\\,q(x,y)\\big),\\qquad q(x,y)=p(\\hat x,\\hat y)\\,p(x|\\hat x)\\,p(y|\\hat y)",
        symbols:
          "I: 상호정보량, X̂, Ŷ: 행 묶음과 열 묶음, D: 두 분포의 차이(KL), q: 묶음만 보고 되살린 표",
        meaning: "묶으면서 잃은 정보는 원래 표와 되살린 표의 차이와 같습니다.",
        derivation: [
          "D(p‖q)의 로그 안에서 p(x)와 p(y)를 묶어 냅니다.",
          "p(x|x̂) = p(x)/p(x̂)이므로 남는 것은 두 상호정보량의 차입니다.",
        ],
      },
      {
        title: "행 옮기기",
        tex: "\\hat x=\\operatorname*{arg\\,min}_{\\hat x'}D\\big(p(y|x)\\,\\|\\,q(y|\\hat x')\\big),\\qquad q(y|\\hat x)=p(y|\\hat y)\\,p(\\hat y|\\hat x)",
        symbols: "p(y|x): 행 x의 열 분포, q(y|x̂): 행 묶음의 대표 분포",
        meaning: "행의 크기가 아니라 비율이 닮은 묶음을 고릅니다.",
        derivation: [
          "잃은 정보는 행마다 p(x)·D(p(y|x)‖q(y|x̂))를 더한 값으로 쪼개집니다.",
          "행마다 가장 작은 항을 고르면 합이 늘지 않습니다.",
          "묶음에 맞춰 q를 다시 구하면 합은 또 줄거나 그대로입니다.",
        ],
      },
    ],
    numerical: {
      title: "4×4 표, 행 묶음 {1, 2, 3}과 {4}",
      steps: [
        "1행과 2행은 [2, 2, 0, 0], 3행과 4행은 [0, 0, 2, 2]입니다. 상호정보량은 1비트입니다. 열 묶음은 {1, 2}와 {3, 4}입니다.",
        "행 묶음을 {1, 2, 3}과 {4}로 두면 줄인 표는 [[0.5, 0.25], [0, 0.25]]입니다. 상호정보량이 0.311이므로 0.689비트를 잃습니다.",
        "3행은 3, 4열에 절반씩 있습니다. 첫 묶음의 대표 분포는 그 두 열에 1/6씩이므로 차이는 log₂ 3 ≈ 1.585비트입니다. 둘째 묶음과의 차이는 0입니다.",
        "3행이 둘째 묶음으로 옮겨 가면 잃은 정보는 0입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "행을 나눌 묶음의 수입니다.",
        experiment: "2로 줄이면 어느 두 문서 묶음이 합쳐지는지 보세요.",
      },
      {
        key: "biclusterCount",
        effect: "열을 나눌 묶음의 수입니다. 행 묶음 수와 달라도 됩니다.",
        experiment: "2와 6에서 지킨 정보의 비율을 비교해 보세요.",
      },
      {
        key: "runs",
        effect: "시작에 따라 답이 달라서 여러 번 풉니다.",
        experiment: "1로 줄이고 시드를 바꿔 보세요.",
      },
      {
        key: "iterations",
        effect: "행과 열을 번갈아 옮기는 횟수입니다.",
        experiment: "1로 줄여 한 번에 얼마나 정리되는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(T·nm(K+L))",
      implementation: "시도 횟수만큼 되풀이합니다.",
      space: "O(nm)",
      cost: "0인 칸은 건너뛰므로 빈 칸이 많은 표에서는 더 가볍습니다.",
    },
    implementation: [
      "시작은 행과 열을 고른 수로 무작위로 나눈 것입니다. 여러 번 풀어 가장 덜 잃은 답을 씁니다.",
      "차이가 같으면 지금 묶음에 둡니다.",
      "합이 0인 행과 열은 분포가 없어 밖에 둡니다.",
      "고른 수로 시작하므로, 행 하나만 따로 떼는 것이 최적인 표에서는 여러 번 풀어도 그 답에 이르지 못할 수 있습니다.",
      "도중에 빈 묶음이 생기면 다시 채우지 않습니다.",
    ],
    comparison: [
      {
        other: "Spectral Co-Clustering",
        difference:
          "스펙트럼 공동 군집화는 행 묶음과 열 묶음이 하나씩 짝을 이룹니다. 정보이론 방법은 두 묶음 수가 달라도 됩니다.",
      },
      {
        other: "Multinomial Mixture",
        difference: "다항 혼합모형은 행만 나누고 열은 그대로 둡니다.",
      },
    ],
    references: [
      {
        title:
          "Dhillon, Mallela & Modha (2003), Information-theoretic co-clustering",
        url: "https://www.cs.utexas.edu/~inderjit/public_papers/kdd_cocluster.pdf",
        note: "저자가 공개한 논문 파일",
      },
      {
        title: "연구실의 논문 안내",
        url: "https://bigdata.oden.utexas.edu/publication/information-theoretic-co-clustering/",
        note: "초록과 서지",
      },
    ],
    preset: "checker",
    events: ["initialize", "assign", "finish"],
    advanced: [
      "열 묶음을 열의 수만큼 두면 행의 분포만 KL 차이로 묶는 방법이 됩니다.",
      "열이 아주 많고 빈 칸이 많을 때 열을 함께 묶으면 분포가 매끄러워져 행도 더 잘 나뉠 수 있습니다.",
    ],
    experimentParams: { k: 2, biclusterCount: 2 },
    experimentDataset: {
      kind: "matrix",
      values: [
        [2, 2, 0, 0],
        [2, 2, 0, 0],
        [0, 0, 2, 2],
        [0, 0, 2, 2],
      ],
    },
  },
} satisfies Record<MoreId<"coclustering">, Lesson>;
