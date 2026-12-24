import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
export const centroidLessons2 = {
  "Spherical K-Means": {
    purpose:
      "점까지의 거리는 무시하고 방향이 비슷한 점끼리 묶습니다. 긴 글과 짧은 글처럼 크기는 달라도 구성 비율이 같으면 같은 군집으로 보려는 방법입니다.",
    analogy:
      "밤하늘의 별은 떨어진 거리가 저마다 다르지만, 별자리는 보이는 방향만으로 묶습니다.",
    operations: [
      {
        title: "길이 맞추기",
        input: "원래 점",
        calculation: "점마다 원점까지의 거리로 나누어 길이를 1로 만듭니다.",
        output: "단위 벡터",
      },
      {
        title: "첫 방향 고르기",
        input: "단위 벡터, 시드",
        calculation:
          "점 하나의 방향으로 시작해, 이미 고른 방향과 각도가 클수록 높은 확률로 다음 방향을 고릅니다.",
        output: "대표 방향 K개",
      },
      {
        title: "방향에 배정",
        input: "단위 벡터, 대표 방향",
        calculation: "내적, 곧 코사인이 가장 큰 방향을 찾습니다.",
        output: "점의 소속",
      },
      {
        title: "방향 다시 구하기",
        input: "소속",
        calculation:
          "군집의 단위 벡터를 모두 더하고, 그 합의 길이를 다시 1로 맞춥니다.",
        output: "새 대표 방향",
      },
    ],
    equations: [
      {
        title: "키우려는 값",
        tex: "Q=\\sum_{j=1}^{K}\\sum_{x_i\\in\\pi_j}x_i^{\\top}c_j,\\quad\\lVert x_i\\rVert=\\lVert c_j\\rVert=1",
        symbols: "xᵢ: 길이를 1로 맞춘 점, πⱼ: j번째 군집, cⱼ: 대표 방향",
        meaning: "점과 자기 군집 방향 사이 코사인의 합입니다.",
        derivation: [
          "두 단위 벡터의 내적은 사잇각의 코사인입니다.",
          "단위 벡터에서는 제곱 거리가 2−2cosθ이므로, Q를 키우는 일은 단위구 위의 제곱 거리를 줄이는 일과 같습니다.",
        ],
      },
      {
        title: "가장 좋은 대표 방향",
        tex: "c_j=\\frac{\\sum_{x_i\\in\\pi_j}x_i}{\\bigl\\lVert\\sum_{x_i\\in\\pi_j}x_i\\bigr\\rVert}",
        symbols: "cⱼ: 군집 πⱼ의 대표 방향, 분모: 합 벡터의 길이",
        meaning: "소속이 정해졌을 때 코사인의 합을 가장 크게 하는 방향입니다.",
        derivation: [
          "군집의 합 벡터를 s라 하면 코사인의 합은 sᵀc입니다.",
          "코시–슈바르츠 부등식으로 sᵀc ≤ ‖s‖이고, c가 s와 나란할 때 등호가 됩니다.",
          "따라서 그 군집이 Q에 보태는 값은 ‖s‖입니다.",
        ],
      },
    ],
    numerical: {
      title: "방향이 다른 네 점, K=2",
      steps: [
        "점 A(3, 0), B(4, 3), C(0, 2), D(3, 4)의 길이를 맞추면 (1, 0), (0.8, 0.6), (0, 1), (0.6, 0.8)입니다.",
        "A와 C에서 시작하면 B의 코사인은 A와 0.8, C와 0.6이라 A로 갑니다. D는 0.6과 0.8이라 C로 갑니다.",
        "A와 B의 합은 (1.8, 0.6)이고 길이는 √3.6 ≈ 1.897입니다. C와 D도 같으므로 Q는 약 3.795입니다.",
        "좌표로는 B와 D가 가장 가깝지만 방향이 달라 서로 다른 군집에 들어갑니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "방향을 더 잘게 나눕니다. 최적의 코사인 합은 줄지 않습니다.",
        experiment:
          "실제 갈래보다 K를 하나 크게 하면 어느 갈래가 둘로 나뉘는지 보세요.",
      },
      {
        key: "iterations",
        effect: "배정과 방향 갱신을 되풀이하는 한도입니다.",
        experiment: "1로 두고 첫 갱신 뒤의 방향을 끝난 결과와 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(TnKd)",
      implementation: "반복마다 점 n개와 방향 K개의 내적을 구합니다.",
      space: "O(nd+Kd)",
      cost: "대부분이 0인 문서 벡터라면 0이 아닌 값만 곱하면 됩니다.",
    },
    implementation: [
      "논문은 전체 평균 방향을 조금씩 흔들어 시작하지만, 여기서는 1−코사인에 비례하는 확률로 시작점을 고릅니다.",
      "옮기는 점이 없거나 반복 한도에 이르면 멈춥니다.",
      "원점에 있는 점은 방향이 없으므로 군집에 넣지 않습니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means는 위치의 평균을, 구면 K-평균은 방향의 평균을 씁니다. 길이를 미리 1로 맞춘 자료에서도 K-Means의 중심은 구 안쪽에 놓입니다.",
      },
      {
        other: "Multinomial Mixture",
        difference:
          "다항 혼합은 단어 횟수를 확률로 설명하고, 구면 K-평균은 확률 없이 각도만 잽니다.",
      },
    ],
    references: [
      {
        title:
          "Dhillon & Modha (2001), Concept Decompositions for Large Sparse Text Data Using Clustering",
        url: "https://doi.org/10.1023/A:1007612920971",
        note: "대표 방향의 최적성과 목적함수가 줄지 않는다는 증명",
      },
      {
        title: "Schubert, Lang & Feher (2021), Accelerating Spherical k-Means",
        url: "https://arxiv.org/abs/2107.04074",
        note: "코사인 부등식으로 계산을 건너뛰는 방법",
      },
    ],
    preset: "blobs",
    events: ["initialize", "assign", "move", "finish"],
    advanced: [
      "퍼진 정도가 모두 같은 폰 미제스–피셔 혼합에서 소속을 하나로 정하면 이 방법이 됩니다.",
      "모든 값을 같은 배수로 키워도 결과가 같지만, 원점을 옮기면 방향이 바뀌어 결과도 달라집니다.",
      "군집 안의 방향이 서로 상쇄되어 합이 0이 되면 대표 방향이 정해지지 않습니다. 이때는 이전 방향을 그대로 둡니다.",
    ],
    experimentParams: { k: 3 },
  },
  "Kernel K-Means": {
    purpose:
      "점을 고차원으로 옮긴 셈 치고 그곳에서 K-Means를 합니다. 옮긴 좌표를 구하지 않고 점 사이의 커널 값만 쓰며, 원래 공간에서는 휘어진 경계가 됩니다.",
    analogy:
      "종이 위에서 곧은 선으로 가르지 못하는 두 무늬도, 종이를 구부리면 평평한 판 하나로 가를 수 있습니다.",
    operations: [
      {
        title: "커널 행렬",
        input: "점 전체, 커널 폭 γ",
        calculation: "모든 쌍의 닮은 정도 exp(−γ‖x−y‖²)를 구합니다.",
        output: "n×n 커널 행렬",
      },
      {
        title: "시작점 고르기",
        input: "커널 행렬, 시드",
        calculation:
          "특징 공간에서 서로 먼 점 K개를 골라, 나머지를 가장 닮은 시작점에 넣습니다.",
        output: "첫 소속",
      },
      {
        title: "평균까지의 거리",
        input: "커널 행렬, 소속",
        calculation:
          "군집 평균의 좌표를 만들지 않고 커널 값의 평균으로 거리를 구합니다.",
        output: "점마다 군집까지의 거리 K개",
      },
      {
        title: "다시 배정",
        input: "거리",
        calculation: "평균이 더 가까운 군집이 있으면 옮깁니다.",
        output: "새 소속",
      },
      {
        title: "여러 번 시도",
        input: "다른 시작점",
        calculation:
          "같은 계산을 되풀이하고 목적함수가 가장 작은 것을 고릅니다.",
        output: "최종 군집",
      },
    ],
    equations: [
      {
        title: "특징 공간의 거리",
        tex: "\\lVert\\phi(x_i)-m_c\\rVert^2=K_{ii}-\\frac{2}{|c|}\\sum_{j\\in c}K_{ij}+\\frac{1}{|c|^2}\\sum_{j,l\\in c}K_{jl}",
        symbols: "φ: 옮기는 함수, m_c: 군집 c의 평균, K: 커널 행렬",
        meaning: "옮긴 좌표를 몰라도 커널 값만으로 거리를 구할 수 있습니다.",
        derivation: [
          "평균은 m_c = (1/|c|) Σ φ(xⱼ)입니다.",
          "제곱을 펼치면 φ끼리의 내적만 남습니다.",
          "내적 φ(x)ᵀφ(y)를 커널 K(x, y)로 바꿉니다.",
        ],
      },
      {
        title: "가우시안 커널",
        tex: "K(x,y)=\\exp(-\\gamma\\lVert x-y\\rVert^2)",
        symbols: "γ: 커널 폭, ‖x−y‖: 원래 공간의 거리",
        meaning: "같은 점이면 1이고, 멀어지면 0에 가까워집니다.",
        derivation: [
          "K(x, x)=1이므로 옮긴 점은 모두 길이가 1입니다.",
          "두 점의 특징 공간 제곱 거리는 2−2K(x, y)입니다.",
        ],
      },
      {
        title: "줄이려는 값",
        tex: "J=\\sum_{c}\\sum_{i\\in c}\\lVert\\phi(x_i)-m_c\\rVert^2=\\sum_i K_{ii}-\\sum_c\\frac{1}{|c|}\\sum_{i,j\\in c}K_{ij}",
        symbols: "J: 특징 공간 제곱오차, |c|: 군집 c의 크기",
        meaning: "군집 안의 점끼리 커널 값이 클수록 작아집니다.",
        derivation: [
          "거리 식을 군집 안에서 모두 더하면 가운데 항과 끝 항이 합쳐집니다.",
          "커널 행렬이 양의 준정부호이면 배정과 평균 갱신이 모두 J를 늘리지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 세 점, γ=ln 2, K=2",
      steps: [
        "점 0, 1, 3에서 K=2^(−거리²)이므로 K(0,1)=1/2, K(1,3)=1/16, K(0,3)=1/512입니다.",
        "군집 {0, 1}의 평균까지 점 1의 거리는 1−(0.5+1)+(1+1+0.5+0.5)/4 = 0.25입니다.",
        "점 1에서 군집 {3}까지는 1−2/16+1 = 1.875로 더 멉니다.",
        "소속은 {0, 1}과 {3}이고 목적함수는 0.25+0.25+0 = 0.5입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "특징 공간에서 나눌 군집 수입니다.",
        experiment: "초승달 두 개를 K=4로 나누면 경계가 어디 생기는지 보세요.",
      },
      {
        key: "gamma",
        effect:
          "작으면 K-Means와 비슷한 곧은 경계가 되고, 너무 크면 모든 점이 서로 멀어집니다.",
        experiment: "1, 20, 400으로 바꾸며 경계의 굽은 정도를 비교해 보세요.",
      },
      {
        key: "runs",
        effect: "늘리면 나쁜 시작점에 걸릴 위험이 줄어듭니다.",
        experiment: "1로 두고 시드를 바꾸며 결과가 얼마나 달라지는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²d+RTn²)",
      implementation:
        "커널 행렬을 한 번 만들고, 시도 R번의 반복 T회마다 행렬 전체를 읽습니다.",
      space: "O(n²)",
      cost: "점이 두 배가 되면 시간과 메모리가 모두 네 배로 듭니다.",
    },
    implementation: [
      "가우시안 커널만 쓰고 점의 가중치는 모두 1입니다.",
      "시작점을 바꾼 모든 시도를 끝까지 계산하고, 그 가운데 목적함수가 가장 작은 하나의 과정을 기록합니다.",
      "거리가 같으면 점을 옮기지 않습니다.",
      "경계는 평면을 40×40 칸으로 나눠 두 거리가 같은 곳을 이은 선입니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means의 경계는 직선입니다. 커널을 내적 xᵀy로 두면 두 방법이 같아집니다.",
      },
      {
        other: "Spectral Clustering",
        difference:
          "가중치와 커널을 알맞게 정하면 정규화 절단과 같은 목적함수가 됩니다. 스펙트럼 방법은 고유벡터로, 커널 K-평균은 반복 배정으로 풉니다.",
      },
    ],
    references: [
      {
        title:
          "Dhillon, Guan & Kulis (2004), Kernel k-means: Spectral Clustering and Normalized Cuts",
        url: "https://doi.org/10.1145/1014052.1014118",
        note: "가중 커널 K-평균과 정규화 절단의 관계",
      },
      {
        title: "논문 원문 (저자 페이지)",
        url: "https://people.bu.edu/bkulis/pubs/spectral_kdd.pdf",
        note: "거리 식과 알고리즘",
      },
    ],
    preset: "moons",
    events: ["initialize", "distance", "assign", "move", "finish"],
    advanced: [
      "커널을 쓴다고 모든 모양을 가르는 것은 아닙니다. 동심원 자료에서 γ=20이면 두 원으로 나눈 목적함수가 반으로 자른 것보다 커서, 가장 좋은 답이 오히려 반으로 자르기입니다.",
      "특징 공간의 평균은 대개 원래 공간의 어떤 점과도 맞지 않아 중심을 그릴 수 없습니다.",
      "새 점의 소속을 정할 때도 학습에 쓴 점이 모두 필요합니다.",
    ],
    experimentParams: { k: 2, runs: 4 },
  },
  "Balanced K-Means": {
    purpose:
      "모든 군집의 크기가 같도록 K-Means를 합니다. 작업을 사람 수대로 똑같이 나누거나 학급을 짤 때처럼 크기가 정해진 문제에 씁니다.",
    analogy:
      "식탁마다 의자 수가 같습니다. 가까운 식탁이 꽉 찼으면, 모두가 움직인 거리의 합이 가장 작도록 누군가 옆 식탁으로 옮깁니다.",
    operations: [
      {
        title: "자리 만들기",
        input: "점 수 n, 군집 수 K",
        calculation:
          "자리 n개를 군집에 고르게 나눕니다. 나누어떨어지지 않으면 앞 군집이 하나씩 더 갖습니다.",
        output: "군집별 자리 수",
      },
      {
        title: "비용 구하기",
        input: "점, 중심",
        calculation: "점마다 각 자리의 중심까지 제곱 거리를 구합니다.",
        output: "n×n 비용표",
      },
      {
        title: "헝가리안 배정",
        input: "비용표",
        calculation:
          "점을 하나씩 앉히면서, 먼저 앉은 점을 옮기는 편이 싸면 옮깁니다. 언제나 지금까지의 비용 합이 가장 작습니다.",
        output: "점마다 자리 하나",
      },
      {
        title: "중심 갱신",
        input: "소속",
        calculation: "군집의 평균으로 중심을 옮깁니다.",
        output: "새 중심, 제곱오차",
      },
    ],
    equations: [
      {
        title: "크기를 맞춘 목적함수",
        tex: "\\min_{\\pi}\\sum_{j=1}^{K}\\sum_{x_i\\in\\pi_j}\\lVert x_i-c_j\\rVert^2\\quad\\text{s.t. }|\\pi_j|\\in\\{\\lfloor n/K\\rfloor,\\lceil n/K\\rceil\\}",
        symbols: "πⱼ: j번째 군집, cⱼ: 그 평균, |πⱼ|: 군집 크기",
        meaning: "크기 조건을 지키면서 K-Means와 같은 오차를 줄입니다.",
        derivation: [
          "K-Means의 목적함수에 크기 조건만 더했습니다.",
          "조건 때문에 점마다 따로 가장 가까운 중심을 고를 수 없어, 전체를 한꺼번에 배정합니다.",
        ],
      },
      {
        title: "배정 문제",
        tex: "\\min_{\\sigma}\\sum_{i=1}^{n}W_{i,\\sigma(i)},\\qquad W_{i,a}=\\lVert x_i-c_{(a\\bmod K)+1}\\rVert^2",
        symbols: "σ: 점과 자리의 일대일 대응, a: 자리 번호, W: 비용표",
        meaning: "점 n개를 자리 n개에 하나씩 짝짓는 가장 싼 방법을 찾습니다.",
        derivation: [
          "자리 번호를 K로 나눈 나머지로 군집을 정하면 군집 크기의 차이가 1을 넘지 않습니다.",
          "자리마다 점이 하나이므로 크기 조건은 저절로 지켜집니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 네 점, K=2",
      steps: [
        "점 0, 1, 2, 10을 두 자리씩 나눕니다. {0, 1}과 {2, 10}이면 평균은 0.5와 6입니다.",
        "점 2는 0.5에 더 가깝습니다. 그러나 1과 자리를 바꾸면 (1−6)²+(2−0.5)² = 27.25로, 지금의 0.25+16 = 16.25보다 비쌉니다.",
        "제곱오차는 0.5+32 = 32.5입니다.",
        "크기 조건이 없는 K-Means는 {0, 1, 2}와 {10}으로 나누며 제곱오차는 2입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "군집 크기가 n/K로 정해집니다.",
        experiment:
          "크기가 다른 세 무리에서 K=3이 큰 무리를 어떻게 나누는지 보세요.",
      },
      {
        key: "iterations",
        effect: "배정 문제를 푸는 횟수의 한도입니다.",
        experiment: "1로 두고 첫 배정만으로 정해진 제곱오차를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(Tn³)",
      implementation:
        "배정마다 점 n개를 넣고, 하나를 넣을 때 자리 n개를 최대 n번 살핍니다.",
      space: "O(nK)",
      cost: "같은 군집의 자리는 비용이 같으므로 비용표는 n×K만 저장합니다.",
    },
    implementation: [
      "헝가리안 알고리즘은 잠재값과 최단 증가 경로를 쓰는 방식입니다.",
      "시작 중심은 k-means++로 고릅니다.",
      "배정이 그대로이거나 제곱오차가 줄지 않으면 멈춥니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means는 점마다 가장 가까운 중심을 고르고, 균형 K-평균은 정해진 자리 안에서 전체 비용을 줄입니다.",
      },
      {
        other: "COP-KMeans",
        difference:
          "COP-KMeans는 특정한 두 점의 관계를, 균형 K-평균은 군집의 크기를 조건으로 둡니다.",
      },
    ],
    references: [
      {
        title: "Malinen & Fränti (2014), Balanced K-Means for Clustering",
        url: "https://doi.org/10.1007/978-3-662-44415-3_4",
        note: "자리를 미리 나누고 헝가리안 알고리즘으로 배정하는 원 논문",
      },
      {
        title: "Balanced clustering",
        url: "https://en.wikipedia.org/wiki/Balanced_clustering",
        note: "크기를 맞추는 여러 방법",
      },
    ],
    preset: "density",
    events: ["initialize", "assign", "move", "finish"],
    advanced: [
      "주어진 중심에 대한 배정은 정확한 최적이지만, 중심과 배정을 번갈아 바꾸므로 전체 결과는 국소 최적입니다.",
      "자리 수를 군집마다 다르게 주면 원하는 크기의 군집을 만들 수 있습니다.",
      "크기가 다른 무리에서는 가까운 점이 갈라지고 먼 점이 한 군집이 되는 일이 생깁니다.",
    ],
    experimentParams: { k: 3 },
  },
  "K-Means--": {
    purpose:
      "중심에서 가장 먼 점 l개를 빼면서 K-Means를 합니다. 평균은 멀리 있는 점 하나에도 끌려가므로, 군집과 이상치를 함께 찾습니다.",
    analogy:
      "심사 점수에서 가장 동떨어진 몇 개를 빼고 평균을 냅니다. 평균이 바뀌면 무엇이 동떨어졌는지도 다시 정합니다.",
    operations: [
      {
        title: "시작 중심",
        input: "점 전체, 시드",
        calculation: "서로 다른 점 K개를 무작위로 고릅니다.",
        output: "첫 중심 K개",
      },
      {
        title: "가장 가까운 중심",
        input: "점, 중심",
        calculation: "점마다 가장 가까운 중심과 그 거리를 구합니다.",
        output: "임시 소속, 거리",
      },
      {
        title: "먼 점 떼어 내기",
        input: "거리, 이상치 수 l",
        calculation: "거리가 큰 순서로 l개를 이상치로 둡니다.",
        output: "이상치 l개, 나머지의 소속",
      },
      {
        title: "나머지로 평균",
        input: "이상치를 뺀 소속",
        calculation: "남은 점만으로 군집의 평균을 구합니다.",
        output: "새 중심",
      },
    ],
    equations: [
      {
        title: "이상치를 뺀 목적함수",
        tex: "\\min_{C,\\,L:\\,|L|=l}\\ \\sum_{x\\in X\\setminus L}\\min_{c\\in C}\\lVert x-c\\rVert^2",
        symbols: "C: 중심 K개, L: 떼어 낸 점, l: 이상치 수",
        meaning: "중심과 이상치를 함께 골라, 남은 점의 제곱오차를 줄입니다.",
        derivation: [
          "중심이 정해지면 오차가 가장 큰 l개를 L에 넣는 것이 가장 좋습니다.",
          "L과 소속이 정해지면 남은 점의 평균이 가장 좋은 중심입니다.",
        ],
      },
      {
        title: "오차가 늘지 않는 이유",
        tex: "E(C_{t+1},L_{t+1})\\le E(C_{t+1},L_t)\\le E(C_t,L_t)",
        symbols: "E: 남은 점의 제곱오차, t: 반복 번호",
        meaning: "두 단계가 모두 오차를 줄이거나 그대로 둡니다.",
        derivation: [
          "평균으로 옮기면 같은 점들에 대한 오차가 늘지 않습니다.",
          "이상치와 소속을 다시 고르면 같은 중심에 대한 오차가 늘지 않습니다.",
          "나누는 방법은 유한하므로 결국 멈춥니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 일곱 점, K=2, l=1",
      steps: [
        "점 0, 1, 2, 10, 11, 12, 100에서 0과 10을 첫 중심으로 둡니다.",
        "가장 가까운 중심까지의 거리는 0, 1, 2, 0, 1, 2, 90입니다. 가장 먼 100을 떼어 냅니다.",
        "나머지의 평균은 1과 11입니다. 다시 배정해도 바뀌는 점이 없습니다.",
        "제곱오차는 (1+0+1)+(1+0+1) = 4입니다.",
      ],
    },
    parameters: [
      {
        key: "outliers",
        effect:
          "0이면 K-Means와 같습니다. 실제보다 크면 군집의 바깥쪽 점까지 빠집니다.",
        experiment:
          "0에서 하나씩 늘리며 제곱오차가 크게 줄다 멈추는 곳을 찾아보세요.",
      },
      {
        key: "k",
        effect: "이상치를 뺀 나머지를 나눌 군집 수입니다.",
        experiment:
          "K를 하나 늘리면 이상치 근처의 점이 새 군집을 만드는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(T(nKd+n log n))",
      implementation: "반복마다 거리 nK개를 구하고 점 n개를 정렬합니다.",
      space: "O(n+Kd)",
      cost: "먼 점 l개만 힙으로 고르면 정렬을 O(n log l)로 줄일 수 있습니다.",
    },
    implementation: [
      "거리가 같으면 먼저 나온 점을 이상치로 봅니다.",
      "l이 n−K보다 크면 n−K로 낮춥니다.",
      "한 군집의 점이 모두 이상치가 되면 그 중심은 제자리에 둡니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means는 모든 점을 평균에 넣고, 이 방법은 먼 점 l개를 뺍니다.",
      },
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 주변이 비어 있는 점을 노이즈로 보므로 개수를 정하지 않습니다. 이 방법은 개수를 정하고 중심에서 먼 점을 고릅니다.",
      },
    ],
    references: [
      {
        title:
          "Chawla & Gionis (2013), k-means−−: A unified approach to clustering and outlier detection",
        url: "https://doi.org/10.1137/1.9781611972832.21",
        note: "문제 정의와 수렴 증명",
      },
      {
        title: "ELKI KMeansMinusMinus",
        url: "https://elki-project.github.io/releases/current/doc/elki/clustering/kmeans/KMeansMinusMinus.Instance.html",
        note: "공개 구현",
      },
    ],
    preset: "outliers",
    events: ["initialize", "assign", "rank", "move", "finish"],
    advanced: [
      "제곱 거리 대신 다른 브레그만 발산을 써도 같은 증명이 성립합니다.",
      "이상치는 전체에서 고르므로, 넓게 퍼진 군집의 점이 촘촘한 군집 옆의 이상치보다 먼저 빠질 수 있습니다.",
      "이상치를 첫 중심으로 고르면 그 점의 거리는 0이라 이상치로 빠지지 않습니다. 시작점을 바꿔 여러 번 돌려 보는 편이 좋습니다.",
    ],
    experimentParams: { k: 3, outliers: 2 },
  },
} satisfies Partial<Record<MoreId<"centroid">, Lesson>>;
