import type { Dataset } from "../../../engine/dataset";
import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";

/** Four corners, nearer up and down than left and right, linked left to right. */
const corners: Dataset = {
  kind: "constrained",
  data: {
    kind: "numeric",
    values: [
      [0.2, 0.32],
      [0.24, 0.28],
      [0.28, 0.33],
      [0.76, 0.3],
      [0.8, 0.34],
      [0.73, 0.27],
      [0.23, 0.7],
      [0.27, 0.66],
      [0.2, 0.73],
      [0.77, 0.7],
      [0.8, 0.66],
      [0.74, 0.74],
    ],
  },
  mustLink: [
    [0, 3],
    [2, 5],
    [6, 9],
    [7, 11],
  ],
  cannotLink: [
    [1, 7],
    [4, 10],
  ],
};
export const centroidLessons3 = {
  "Hartigan–Wong K-Means": {
    purpose:
      "점을 하나씩 옮겨 보며 K-Means의 제곱오차를 줄입니다. 점이 떠나고 들어올 때 두 중심이 움직이는 것까지 계산해서, 보통의 K-Means가 멈춘 곳에서도 더 나아가기도 합니다.",
    analogy:
      "두 팀의 평균 위치를 볼 때, 한 사람이 팀을 옮기면 두 팀의 평균이 모두 바뀝니다. 옮긴 뒤의 평균으로 이득을 따집니다.",
    operations: [
      {
        title: "첫 배정",
        input: "점, 시작 중심",
        calculation:
          "점마다 첫째와 둘째로 가까운 중심을 찾고, 군집의 평균을 구합니다.",
        output: "소속, 둘째 후보, 중심",
      },
      {
        title: "최적 이동",
        input: "점 하나, 중심 전체",
        calculation:
          "떠날 때 줄어드는 오차와 들어갈 때 늘어나는 오차를 비교해, 가장 이득인 군집으로 옮깁니다.",
        output: "바뀐 소속과 두 중심",
      },
      {
        title: "살아 있는 군집만 비교",
        input: "최근에 바뀐 군집",
        calculation:
          "지난 비교 뒤로 자기 군집과 상대 군집이 모두 그대로면 다시 비교하지 않습니다.",
        output: "줄어든 비교 횟수",
      },
      {
        title: "빠른 이동",
        input: "점마다 첫째와 둘째 군집",
        calculation:
          "두 군집만 비교하며 옮깁니다. 한 바퀴 동안 옮긴 점이 없으면 최적 이동으로 돌아갑니다.",
        output: "더 줄어든 오차",
      },
    ],
    equations: [
      {
        title: "옮기는 조건",
        tex: "\\frac{n_a}{n_a-1}\\lVert x-c_a\\rVert^2>\\frac{n_b}{n_b+1}\\lVert x-c_b\\rVert^2",
        symbols: "a: 지금 군집, b: 옮길 군집, n: 점 수, c: 평균",
        meaning:
          "왼쪽은 떠날 때 줄어드는 오차, 오른쪽은 들어갈 때 늘어나는 오차입니다.",
        derivation: [
          "점 x를 빼면 평균은 x의 반대쪽으로 (x−c_a)/(n_a−1)만큼 움직입니다.",
          "움직인 평균으로 오차를 다시 구하면 n_a/(n_a−1)·‖x−c_a‖²만큼 줄어듭니다.",
          "넣을 때도 같은 방법으로 n_b/(n_b+1)·‖x−c_b‖²만큼 늘어납니다.",
        ],
      },
      {
        title: "중심의 갱신",
        tex: "c_a'=\\frac{n_a c_a-x}{n_a-1},\\qquad c_b'=\\frac{n_b c_b+x}{n_b+1}",
        symbols: "c′: 옮긴 뒤의 평균, x: 옮기는 점",
        meaning: "점 하나를 옮긴 뒤의 평균을 전체 합 없이 바로 구합니다.",
        derivation: [
          "평균에 점 수를 곱하면 합이 됩니다.",
          "합에서 x를 빼거나 더하고, 새 점 수로 나눕니다.",
        ],
      },
    ],
    numerical: {
      title: "보통의 K-Means가 멈추는 세 점",
      steps: [
        "점 0, 3, 5가 {0, 3}과 {5}로 나뉘어 있습니다. 평균은 1.5와 5이고 제곱오차는 4.5입니다.",
        "점 3은 1.5까지 1.5, 5까지 2만큼 떨어져 있습니다. 가장 가까운 중심만 보면 옮기지 않습니다.",
        "떠나면 2/1×1.5² = 4.5가 줄고, 들어가면 1/2×2² = 2가 늘어납니다. 그래서 옮깁니다.",
        "{0}과 {3, 5}의 제곱오차는 4.5−4.5+2 = 2입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "점을 나눌 군집 수입니다.",
        experiment: "K를 키우며 빠른 이동에서 옮기는 점이 늘어나는지 보세요.",
      },
      {
        key: "iterations",
        effect: "최적 이동과 빠른 이동을 묶은 바퀴 수의 한도입니다.",
        experiment: "1로 두고 첫 바퀴만으로 줄어든 오차를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(TnKd)",
      implementation:
        "최적 이동은 점마다 중심 K개를, 빠른 이동은 두 개만 비교합니다.",
      space: "O(n+Kd)",
      cost: "뒤로 갈수록 살아 있는 군집이 줄어 비교할 쌍도 줄어듭니다.",
    },
    implementation: [
      "AS 136은 시작 중심을 정하지 않습니다. 여기서는 k-means++로 고릅니다.",
      "한 점만 남은 군집에서는 점을 빼지 않으므로 빈 군집이 생기지 않습니다.",
      "K가 1이거나 점 수와 같아도 받아들입니다. 이때는 옮길 점이 없습니다.",
      "빠른 이동은 점 수의 50배까지만 살핍니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means는 모든 점을 배정한 뒤 중심을 한꺼번에 옮깁니다. 이 방법은 점 하나를 옮길 때마다 두 중심을 고칩니다.",
      },
      {
        other: "Mini-Batch K-Means",
        difference:
          "미니배치는 점 일부로 중심을 어림해 빠르게 하고, 이 방법은 점마다 정확한 오차 변화를 따집니다.",
      },
    ],
    references: [
      {
        title:
          "Hartigan & Wong (1979), Algorithm AS 136: A K-Means Clustering Algorithm",
        url: "https://doi.org/10.2307/2346830",
        note: "최적 이동, 빠른 이동, 살아 있는 군집의 정의",
      },
      {
        title: "논문 사본 (카네기멜런 대학교)",
        url: "https://www.stat.cmu.edu/~rnugent/PCMI2016/papers/HartiganKMeans.pdf",
        note: "단계별 설명",
      },
    ],
    preset: "density",
    events: ["initialize", "assign", "move", "swap", "distance", "finish"],
    advanced: [
      "n/(n−1)은 1보다 크고 n/(n+1)은 1보다 작습니다. 그래서 옮길 점이 남지 않은 결과는 보통의 K-Means에서도 멈춘 상태이지만, 그 반대는 아닙니다.",
      "작은 군집일수록 두 비율이 1에서 멀어 보통의 K-Means와 차이가 큽니다.",
      "R의 kmeans 함수가 기본으로 쓰는 방법입니다.",
    ],
    experimentParams: { k: 3 },
  },
  PAMSIL: {
    purpose:
      "평균 실루엣이 가장 커지도록 대표점을 고릅니다. 거리의 합만 줄이는 PAM은 큰 군집을 쪼개고 작은 군집을 합치기 쉬운데, 이를 줄이려는 방법입니다.",
    analogy:
      "모임을 나눈 뒤 모두에게 옆 모임보다 지금 모임이 얼마나 편한지 묻고, 그 평균이 가장 높도록 모임장을 바꿉니다.",
    operations: [
      {
        title: "첫 대표점",
        input: "거리 행렬, K",
        calculation:
          "거리의 합을 가장 많이 줄이는 점을 하나씩 골라 K개를 채웁니다.",
        output: "대표점 K개",
      },
      {
        title: "가까운 대표점에 배정",
        input: "대표점, 거리 행렬",
        calculation: "점마다 가장 가까운 대표점의 군집에 넣습니다.",
        output: "소속",
      },
      {
        title: "평균 실루엣",
        input: "소속, 거리 행렬",
        calculation:
          "자기 군집까지의 평균 거리와 가장 가까운 다른 군집까지의 평균 거리를 비교합니다.",
        output: "점별 실루엣과 그 평균",
      },
      {
        title: "모든 교환 평가",
        input: "대표점 하나와 다른 점 하나",
        calculation: "바꾼 뒤의 소속으로 평균 실루엣을 다시 구합니다.",
        output: "가장 많이 오르는 교환",
      },
      {
        title: "교환",
        input: "가장 좋은 교환",
        calculation: "평균 실루엣이 오르면 바꾸고, 아니면 멈춥니다.",
        output: "새 대표점",
      },
    ],
    equations: [
      {
        title: "점 하나의 실루엣",
        tex: "s(i)=\\frac{b(i)-a(i)}{\\max\\{a(i),b(i)\\}}",
        symbols:
          "a(i): 자기 군집의 다른 점까지 평균 거리, b(i): 가장 가까운 다른 군집까지 평균 거리",
        meaning:
          "1에 가까우면 잘 들어맞고, 0보다 작으면 이웃 군집이 더 가깝습니다.",
        derivation: [
          "a가 b보다 작으면 1−a/b, 크면 b/a−1이 됩니다.",
          "그래서 값은 항상 −1과 1 사이입니다.",
          "혼자 있는 점은 a를 구할 수 없어 0으로 둡니다.",
        ],
      },
      {
        title: "키우려는 값",
        tex: "\\max_{M:\\,|M|=K}\\ \\frac{1}{n}\\sum_{i=1}^{n}s(i;M)",
        symbols: "M: 대표점 K개, s(i; M): M으로 배정했을 때 점 i의 실루엣",
        meaning: "평균 실루엣을 평가가 아니라 목표로 씁니다.",
        derivation: [
          "대표점이 정해지면 가까운 대표점에 배정하므로 소속도 정해집니다.",
          "소속이 정해지면 평균 실루엣이 하나의 수로 나옵니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 네 점, K=2",
      steps: [
        "점 0, 1, 5, 6에서 거리의 합이 가장 작은 1을 첫 대표점, 5를 둘째 대표점으로 고릅니다.",
        "점 0은 a=1, b=(5+6)/2=5.5라 실루엣이 1−1/5.5 ≈ 0.818입니다.",
        "점 1은 a=1, b=(4+5)/2=4.5라 1−1/4.5 ≈ 0.778입니다. 5와 6도 대칭으로 같습니다.",
        "평균은 약 0.798이고, 어떤 교환도 이 값을 올리지 못합니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "대표점의 수입니다. 실루엣에는 이웃 군집이 필요해 2부터입니다.",
        experiment:
          "K를 2부터 늘리며 평균 실루엣이 가장 큰 K를 찾아보세요. 여러 K를 비교할 때 쓰는 값이기도 합니다.",
      },
      {
        key: "iterations",
        effect: "교환 횟수의 한도입니다.",
        experiment: "1로 두고 첫 교환이 어느 대표점을 바꾸는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(TKn³)",
      implementation:
        "교환 후보 K(n−K)개마다 평균 실루엣을 구합니다. 소속이 바뀐 점의 거리만 고쳐 더하므로 실제로는 대개 이보다 적습니다.",
      space: "O(n²)",
      cost: "점이 수백 개를 넘으면 느려집니다.",
    },
    implementation: [
      "논문의 제안대로 PAM의 BUILD로 시작하지만, PAM의 교환 단계를 먼저 끝내지는 않습니다.",
      "모든 교환을 평가해 가장 많이 오르는 하나를 고릅니다. 기록에는 그때까지의 최고를 넘은 후보만 남깁니다.",
      "대표점과 좌표가 같은 점은 후보에서 뺍니다. 서로 다른 점이 K개보다 적으면 K를 낮춥니다.",
    ],
    comparison: [
      {
        other: "PAM",
        difference:
          "PAM은 대표점까지 거리의 합을 줄입니다. 점이 많은 큰 군집을 쪼개는 편이 합을 더 줄이면 작은 군집을 합쳐 버립니다.",
      },
      {
        other: "PAMMEDSIL",
        difference:
          "PAMMEDSIL은 군집 전체 대신 대표점까지의 거리만 써서 훨씬 빠릅니다.",
      },
    ],
    references: [
      {
        title:
          "Van der Laan, Pollard & Bryan (2003), A new partitioning around medoids algorithm",
        url: "https://doi.org/10.1080/0094965031000136012",
        note: "PAMSIL과 PAMMEDSIL을 제안한 논문",
      },
      {
        title: "ELKI PAMSIL",
        url: "https://elki-project.github.io/releases/current/doc/elki/clustering/silhouette/PAMSIL.html",
        note: "공개 구현",
      },
    ],
    preset: "satellite",
    events: ["initialize", "assign", "test", "swap", "move", "finish"],
    advanced: [
      "실루엣은 둥글고 떨어진 군집을 좋게 봅니다. 겹쳐 있거나 휘어진 군집에서는 평균이 커져도 원하는 답이 아닐 수 있습니다.",
      "대표점에 배정한 소속은 실루엣에 가장 좋은 소속이 아닐 수 있어, 음수 실루엣인 점이 남기도 합니다.",
      "거리 행렬만 있으면 되므로 좌표가 없는 자료에도 쓸 수 있습니다.",
    ],
    experimentParams: { k: 2 },
  },
  PAMMEDSIL: {
    purpose:
      "가까운 두 대표점까지의 거리만으로 구한 간이 실루엣을 최대로 합니다. 군집 전체를 살피는 PAMSIL의 계산을 크게 줄입니다.",
    analogy:
      "모임이 편한지 물을 때 모든 사람을 견주지 않고, 우리 모임장과 옆 모임장 가운데 누가 얼마나 더 가까운지만 봅니다.",
    operations: [
      {
        title: "첫 대표점",
        input: "거리 행렬, K",
        calculation:
          "거리의 합을 가장 많이 줄이는 점을 하나씩 골라 K개를 채웁니다.",
        output: "대표점 K개",
      },
      {
        title: "첫째와 둘째 대표점",
        input: "대표점, 거리 행렬",
        calculation: "점마다 가장 가까운 두 대표점까지의 거리를 찾습니다.",
        output: "소속, 두 거리",
      },
      {
        title: "메도이드 실루엣",
        input: "두 거리",
        calculation: "1에서 첫째 거리와 둘째 거리의 비율을 뺍니다.",
        output: "점별 값과 그 평균",
      },
      {
        title: "교환",
        input: "대표점 하나와 다른 점 하나",
        calculation:
          "모든 교환을 평가해 평균이 가장 많이 오르는 하나를 바꿉니다. 오르지 않으면 멈춥니다.",
        output: "새 대표점",
      },
    ],
    equations: [
      {
        title: "메도이드 실루엣",
        tex: "\\tilde s(i)=1-\\frac{d_1(i)}{d_2(i)}",
        symbols:
          "d₁(i): 가장 가까운 대표점까지 거리, d₂(i): 둘째로 가까운 거리",
        meaning: "두 대표점이 똑같이 멀면 0, 대표점 자신이면 1입니다.",
        derivation: [
          "실루엣의 a를 자기 대표점까지의 거리로, b를 둘째 대표점까지의 거리로 바꿉니다.",
          "d₁ ≤ d₂이므로 (d₂−d₁)/max(d₁, d₂) = 1−d₁/d₂입니다.",
          "같은 까닭으로 값은 음수가 되지 않습니다.",
        ],
      },
      {
        title: "키우려는 값",
        tex: "\\max_{M:\\,|M|=K}\\ \\frac{1}{n}\\sum_{i=1}^{n}\\left(1-\\frac{d_1(i)}{d_2(i)}\\right)",
        symbols: "M: 대표점 K개, n: 점 수, d₁과 d₂: M까지의 두 거리",
        meaning:
          "점마다 첫째 대표점이 둘째보다 상대적으로 훨씬 가깝기를 바랍니다.",
        derivation: [
          "점별 값을 평균합니다.",
          "교환 하나를 평가할 때 점마다 대표점 K개만 살피면 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 네 점, K=2",
      steps: [
        "점 0, 1, 5, 6에서 1과 5를 대표점으로 고릅니다.",
        "점 0은 첫째 거리 1, 둘째 거리 5라 1−1/5 = 0.8입니다. 점 1은 대표점이라 1입니다.",
        "5와 6은 대칭으로 1과 0.8입니다. 평균은 0.9입니다.",
        "대표점을 0과 5로 바꾸면 1, 1−1/4, 1, 1−1/6의 평균이 약 0.896이라 바꾸지 않습니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "대표점의 수입니다. 둘째 대표점이 필요해 2부터입니다.",
        experiment:
          "K를 바꾸며 평균이 어떻게 달라지는지 PAMSIL과 비교해 보세요.",
      },
      {
        key: "iterations",
        effect: "교환 횟수의 한도입니다.",
        experiment: "1로 두고 PAMSIL의 첫 교환과 같은지 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(TK²n²)",
      implementation: "교환 후보 K(n−K)개마다 점 n개와 대표점 K개를 봅니다.",
      space: "O(n²)",
      cost: "점마다 가까운 대표점 셋을 기억하면 K를 하나 이상 더 줄일 수 있습니다.",
    },
    implementation: [
      "PAM의 BUILD로 시작하고, 모든 교환을 평가해 가장 좋은 하나를 고릅니다.",
      "두 거리가 모두 0이면 1로 둡니다. Lenssen과 Schubert의 규칙입니다.",
      "가까운 대표점을 기억하는 빠른 방법은 쓰지 않아, 결과는 같고 계산은 더 많습니다.",
    ],
    comparison: [
      {
        other: "PAMSIL",
        difference:
          "PAMSIL은 군집의 모든 점까지 평균 거리를 씁니다. 원 논문은 PAMMEDSIL이 빠르지만 결과는 PAMSIL이 낫다고 봅니다.",
      },
      {
        other: "PAM",
        difference:
          "PAM은 거리 d₁의 합을 줄이고, PAMMEDSIL은 비율 d₁/d₂의 평균을 줄입니다. 비율이라 넓게 퍼진 군집의 점이 덜 불리합니다.",
      },
    ],
    references: [
      {
        title:
          "Van der Laan, Pollard & Bryan (2003), A new partitioning around medoids algorithm",
        url: "https://doi.org/10.1080/0094965031000136012",
        note: "PAMSIL과 PAMMEDSIL을 제안한 논문",
      },
      {
        title:
          "Lenssen & Schubert (2022), Clustering by Direct Optimization of the Medoid Silhouette",
        url: "https://arxiv.org/abs/2209.12553",
        note: "같은 목적함수를 훨씬 빠르게 푸는 방법",
      },
    ],
    preset: "satellite",
    events: ["initialize", "assign", "test", "swap", "move", "finish"],
    advanced: [
      "대표점 자신의 값이 항상 1이라, K가 점 수에 가까워지면 평균도 1에 가까워집니다. K를 고르는 데 그대로 쓰기 어렵습니다.",
      "대표점이 군집의 한쪽에 치우치면 실제 실루엣과 차이가 커집니다.",
    ],
    experimentParams: { k: 2 },
  },
  "Constrained Spectral Clustering": {
    purpose:
      "같은 편과 다른 편으로 정해 준 몇 쌍을 반영해 그래프를 나눕니다. 닮은 점을 되도록 덜 끊으면서 조건도 일정 수준 이상 지키는 답을 찾습니다.",
    analogy:
      "친한 정도만 보고 두 반을 나누면 답이 여럿입니다. 꼭 같은 반이거나 다른 반이어야 하는 몇 쌍을 알려 주면 하나로 좁혀집니다.",
    operations: [
      {
        title: "그래프와 제약",
        input: "점, 연결 제약, 분리 제약",
        calculation:
          "모든 쌍의 유사도를 구하고, 연결은 +1, 분리는 −1로 제약 행렬에 적습니다.",
        output: "유사도 행렬 W, 제약 행렬 Q",
      },
      {
        title: "정규화",
        input: "W, Q",
        calculation:
          "점마다 연결의 합인 차수로 나누어 라플라시안 L̄와 Q̄를 만듭니다.",
        output: "끊는 비용과 만족도를 재는 두 행렬",
      },
      {
        title: "일반화 고유값 문제",
        input: "L̄, Q̄, 만족도 기준",
        calculation: "기준을 넘는 해, 곧 고유값이 양수인 해만 남깁니다.",
        output: "가능한 해",
      },
      {
        title: "비용이 적은 해",
        input: "가능한 해",
        calculation:
          "끊는 비용이 가장 적은 K−1개를 골라 점마다 새 좌표를 만듭니다.",
        output: "새 좌표",
      },
      {
        title: "새 좌표 나누기",
        input: "새 좌표, K",
        calculation: "K-Means로 새 좌표를 K개로 나눕니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "제약이 있는 정규화 절단",
        tex: "\\min_{v}\\ v^{\\top}\\bar L v\\quad\\text{s.t. }v^{\\top}\\bar Q v\\ge\\tfrac{\\beta}{\\mathrm{vol}},\\ v^{\\top}v=1",
        symbols:
          "L̄: 정규화 라플라시안, Q̄: 정규화한 제약 행렬, β: 만족도 기준, vol: 차수의 합",
        meaning:
          "제약을 기준 이상 지키는 해 가운데 끊는 비용이 가장 적은 것을 찾습니다.",
        derivation: [
          "연결 제약의 두 점이 같은 부호이면 vᵀQ̄v가 커지고, 분리 제약의 두 점이 같은 부호이면 작아집니다.",
          "제약을 모두 지키라고 하지 않고, 합이 기준을 넘기만 하면 됩니다.",
        ],
      },
      {
        title: "일반화 고유값 문제",
        tex: "\\bar L v=\\lambda\\Bigl(\\bar Q-\\tfrac{\\beta}{\\mathrm{vol}}I\\Bigr)v,\\qquad\\lambda>0",
        symbols: "λ: 라그랑주 승수이자 고유값, I: 단위 행렬",
        meaning: "가능한 해를 유한한 개수로 줄여 줍니다.",
        derivation: [
          "라그랑주 함수를 v로 미분하면 위의 식이 됩니다.",
          "왼쪽에 vᵀ를 곱하면 비용 = λ(만족도−기준)입니다. 비용은 음수가 아닙니다.",
          "그래서 λ가 양수이면 만족도가 기준을 넘습니다.",
        ],
      },
      {
        title: "기준 정하기",
        tex: "\\tfrac{\\beta}{\\mathrm{vol}}=\\mu_{K-1}-(1-\\alpha)\\,\\mu_1",
        symbols: "μ: 큰 순서로 늘어놓은 Q̄의 고유값, α: 제약 세기",
        meaning:
          "α가 1에 가까울수록 이룰 수 있는 최대 만족도에 가까운 해만 남습니다.",
        derivation: [
          "기준이 μ_{K−1}보다 작아야 K−1개의 해를 기대할 수 있습니다.",
          "K=2이면 기준은 αμ₁로 간단해집니다.",
        ],
      },
    ],
    numerical: {
      title: "직사각형의 네 꼭짓점, γ=ln 2",
      steps: [
        "가로 √2, 세로 1인 직사각형입니다. 유사도는 가로 1/4, 세로 1/2, 대각선 1/8이고 차수는 모두 7/8입니다.",
        "제약이 없으면 좌우로 나누는 비용이 2×(1/4+1/8)÷(7/8) = 6/7로, 위아래로 나누는 2×(1/2+1/8)÷(7/8) = 10/7보다 적습니다.",
        "위의 두 점과 아래의 두 점을 각각 연결하면 만족도는 위아래로 나눌 때 8/7, 좌우로 나눌 때 −8/7입니다.",
        "α=0.2이면 기준은 0.2×8/7 = 8/35입니다. 가능한 해는 위아래로 나누는 것뿐이고 λ = (10/7)÷(8/7−8/35) = 1.5625입니다.",
      ],
    },
    parameters: [
      {
        key: "alpha",
        effect:
          "크면 제약을 더 잘 지키는 해만 남습니다. 너무 크면 제약이 달린 몇 점만 떨어져 나옵니다.",
        experiment:
          "0.2에서 0.8로 올리며 지킨 제약의 수와 군집 크기를 비교해 보세요.",
      },
      {
        key: "gamma",
        effect:
          "크면 바로 옆의 점만 이어져 그래프의 모양을 따라가고, 작으면 멀리 있는 점도 이어집니다.",
        experiment: "자료의 좌표 범위가 넓으면 γ를 줄여 보세요.",
      },
      {
        key: "k",
        effect: "해를 K−1개 써서 K개로 나눕니다.",
        experiment: "네 덩어리를 K=4로 나누면 제약이 어떻게 지켜지는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²d+n³)",
      implementation: "n×n 행렬의 고유값 분해를 두 번 합니다.",
      space: "O(n²)",
      cost: "비용이 적은 해 몇 개만 구하는 반복법을 쓰면 더 큰 자료도 다룰 수 있습니다.",
    },
    implementation: [
      "그래프는 가우시안 유사도로 모든 쌍을 잇고, 끊어진 곳이 없도록 모든 쌍에 0.000001을 더합니다.",
      "오른쪽 행렬은 양의 정부호가 아닙니다. 답이 뻔한 해를 떼어 낸 공간에서 같은 문제를 대칭 고유값 문제로 바꾸어 풉니다.",
      "제약 행렬의 대각선은 0으로 둡니다.",
      "가능한 해가 K−1개보다 적으면 기준을 낮추어 다시 풉니다.",
      "해마다 1−비용을 곱해 비용이 적은 해를 더 중요하게 봅니다.",
    ],
    comparison: [
      {
        other: "Spectral Clustering",
        difference:
          "스펙트럼 군집화는 끊는 비용만 줄입니다. 여기서는 제약의 만족도가 기준을 넘는 해 가운데에서 고릅니다.",
      },
      {
        other: "COP-KMeans",
        difference:
          "COP-KMeans는 제약을 하나도 어기지 않으며, 못 지키면 실패합니다. 이 방법은 일부를 어길 수 있지만 휘어진 군집에도 쓸 수 있습니다.",
      },
    ],
    references: [
      {
        title:
          "Wang & Davidson (2010), Flexible constrained spectral clustering",
        url: "https://doi.org/10.1145/1835804.1835877",
        note: "제약을 조건으로 둔 목적함수와 일반화 고유값 문제",
      },
      {
        title:
          "Wang, Qian & Davidson (2014), On constrained spectral clustering and its applications",
        url: "https://arxiv.org/abs/1201.5338",
        note: "여러 군집으로 넓힌 확장판",
      },
    ],
    preset: "four",
    events: [
      "initialize",
      "graph",
      "laplacian",
      "eigen",
      "embedding",
      "assign",
      "move",
      "finish",
    ],
    advanced: [
      "제약에 +1과 −1 대신 확신의 정도를 적을 수도 있습니다.",
      "좌표의 부호를 뒤집어도 같은 해라서, 군집 번호에는 뜻이 없습니다.",
      "점이 많은데 제약이 적으면, 그래프 전체를 나누기보다 제약이 달린 점 몇 개를 떼어 내는 해가 더 싸질 수 있습니다.",
    ],
    experimentDataset: corners,
    experimentParams: { k: 2, gamma: 12, alpha: 0.2 },
  },
} satisfies Partial<Record<MoreId<"centroid">, Lesson>>;
