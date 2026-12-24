import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { partitionLessons2 } from "./partition-2";
export const partitionLessons = {
  ...partitionLessons2,
  "Trimmed K-Means": {
    purpose:
      "가장 먼 점을 정한 비율만큼 잘라 내고 나머지를 K개로 나눕니다. 이상치 몇 개가 중심을 끌고 가는 K-평균의 약점을 막습니다.",
    analogy:
      "심사 점수에서 가장 튀는 점수를 빼고 평균을 내는 것과 같습니다. 어느 점수가 튀는지는 평균을 정하면서 함께 정합니다.",
    operations: [
      {
        title: "무작위 시작점",
        input: "점 전체, K",
        calculation:
          "서로 다른 점 K개를 골라 중심으로 둡니다. 여러 벌을 만듭니다.",
        output: "시작 중심 R벌",
      },
      {
        title: "배정하고 자르기",
        input: "중심 K개",
        calculation:
          "점마다 가장 가까운 중심까지의 거리를 재고, 먼 순서로 비율 α만큼 뺍니다.",
        output: "소속과 잘라 낸 점",
      },
      {
        title: "남은 점으로 평균",
        input: "잘리지 않은 점",
        calculation: "군집마다 남은 점의 평균을 새 중심으로 둡니다.",
        output: "옮겨진 중심",
      },
      {
        title: "좋은 후보만 이어 가기",
        input: "세 걸음씩 나아간 R벌",
        calculation:
          "평균 제곱거리가 작은 다섯 벌만 소속이 바뀌지 않을 때까지 계속합니다.",
        output: "가장 작은 값의 결과",
      },
    ],
    equations: [
      {
        title: "줄이려는 값",
        tex: "\\min_{H,\\,c_1,\\dots,c_K}\\;\\frac{1}{h}\\sum_{i\\in H}\\min_{k}\\lVert x_i-c_k\\rVert^2,\\qquad |H|=h=\\lfloor n(1-\\alpha)\\rfloor",
        symbols:
          "H: 남긴 점의 집합, h: 남긴 점의 수, α: 잘라 낼 비율, c_k: 중심",
        meaning: "어느 점을 남길지와 중심을 어디에 둘지를 함께 고릅니다.",
        derivation: [
          "중심이 정해지면 가까운 점부터 h개를 남기는 것이 가장 작습니다.",
          "남긴 점이 정해지면 군집의 평균이 제곱거리의 합을 가장 작게 합니다.",
          "두 단계가 모두 값을 늘리지 않으므로 번갈아 하면 멈춥니다.",
        ],
      },
      {
        title: "남는 영역",
        tex: "\\{x:\\min_k\\lVert x-c_k\\rVert\\le r_\\alpha\\}",
        symbols: "r_α: 남긴 점 가운데 가장 먼 점의 거리",
        meaning: "남는 점은 반지름이 모두 같은 공 K개 안에 있습니다.",
        derivation: [
          "거리 순서로 자르므로 경계는 하나의 거리 r_α입니다.",
          "군집마다 반지름을 따로 두지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 일곱 점, K=2, α=0.14",
      steps: [
        "점 0, 1, 2, 10, 11, 12, 40에서 남길 점은 ⌊7×0.86⌋ = 6개입니다.",
        "중심이 1과 11이면 40까지의 거리는 29로 가장 멀어 잘라 냅니다.",
        "남은 점의 평균은 다시 1과 11이고, 평균 제곱거리는 4/6 ≈ 0.667입니다.",
      ],
    },
    parameters: [
      {
        key: "fraction",
        effect:
          "실제 이상치 비율보다 작으면 이상치가 남고, 크면 멀쩡한 가장자리 점까지 빠집니다.",
        experiment:
          "0부터 0.02씩 늘리며 중심이 제자리로 돌아오는 비율을 찾아보세요.",
      },
      {
        key: "runs",
        effect:
          "시도가 적으면 이상치 무리를 군집 하나로 삼은 결과에 머물 수 있습니다.",
        experiment:
          "1로 두고 시드를 바꾸면 결과가 얼마나 흔들리는지 확인하세요.",
      },
    ],
    complexity: {
      theory: "O(R(nKd + n log n))",
      implementation:
        "시작점마다 세 번, 후보 다섯 벌은 멈출 때까지 전체 거리를 다시 잽니다.",
      space: "O(nd + Rn)",
      cost: "거리 계산이 대부분이고 자를 점을 고르는 정렬이 더해집니다.",
    },
    implementation: [
      "R 패키지 tclust의 tkmeans처럼 짧은 시도, 상위 다섯 벌, 끝까지 계산의 순서를 따릅니다.",
      "tclust의 기본 시도는 500번이지만 여기서는 20번입니다.",
      "빈 군집은 tclust처럼 원점으로 보내지 않고 앞 중심을 그대로 둡니다.",
      "소속이 같은 후보는 한 번만 이어서 계산합니다.",
    ],
    comparison: [
      {
        other: "K-Means--",
        difference:
          "K-Means--는 뺄 점의 개수를 정하고 한 번 계산합니다. 절사 K-평균은 비율로 정하고, 여러 시작점의 목적함수를 견주어 가장 나은 것을 고릅니다.",
      },
      {
        other: "K-Means",
        difference: "α가 0이면 K-평균과 같은 값을 줄입니다.",
      },
    ],
    references: [
      {
        title:
          "Cuesta-Albertos, Gordaliza & Matrán (1997), Trimmed k-means: an attempt to robustify quantizers",
        url: "https://projecteuclid.org/euclid.aos/1031833664",
        note: "절사 K-평균의 정의와 존재, 일치성",
      },
      {
        title:
          "Fritz, García-Escudero & Mayo-Iscar (2013), A fast algorithm for robust constrained clustering",
        url: "https://ideas.repec.org/a/eee/csdana/v61y2013icp124-136.html",
        note: "집중 단계를 쓰는 빠른 계산법",
      },
      {
        title: "tclust: tkmeans.R",
        url: "https://raw.githubusercontent.com/cran/tclust/master/R/tkmeans.R",
        note: "비교한 R 구현",
      },
    ],
    preset: "outliers",
    events: [
      "initialize",
      "assign",
      "rank",
      "move",
      "extract",
      "refine",
      "finish",
    ],
    advanced: [
      "집중 단계는 최소 공분산 행렬식(FAST-MCD) 계산에서 쓰는 단계와 같은 생각입니다.",
      "군집의 모양과 크기도 저마다 다르게 두려면 공분산에 제한을 거는 TCLUST로 넓힙니다.",
      "비율 α에 따른 목적함수의 곡선이 꺾이는 곳을 이상치 비율의 단서로 삼습니다.",
    ],
    experimentParams: { k: 3, fraction: 0.1 },
  },
  "K-Harmonic Means": {
    purpose:
      "거리의 조화평균을 줄여 시작점에 덜 흔들리게 나눕니다. 모든 점이 모든 중심을 당기고, 아직 돌봄을 받지 못한 점이 더 세게 당깁니다.",
    analogy:
      "가까운 가게가 하나도 없는 동네일수록 새 가게를 달라는 목소리가 커집니다. 가게는 그 목소리가 큰 쪽으로 자리를 옮깁니다.",
    operations: [
      {
        title: "시작 중심",
        input: "점 전체, K",
        calculation: "서로 다른 점 K개를 무작위로 고릅니다.",
        output: "중심 K개",
      },
      {
        title: "소속 정도",
        input: "점과 중심의 거리",
        calculation: "거리의 p+2제곱에 반비례하게 소속을 나눕니다.",
        output: "점마다 합이 1인 소속",
      },
      {
        title: "점의 가중치",
        input: "점마다의 모든 거리",
        calculation: "어느 중심과도 먼 점에 큰 값을 줍니다.",
        output: "점마다의 가중치",
      },
      {
        title: "중심 옮기기",
        input: "소속과 가중치",
        calculation: "둘을 곱한 값으로 모든 점의 가중평균을 냅니다.",
        output: "새 중심",
      },
      {
        title: "멈춤",
        input: "중심이 움직인 거리",
        calculation:
          "가장 크게 움직인 거리가 데이터 폭의 10만분의 1보다 작으면 끝냅니다.",
        output: "가장 가까운 중심에 따른 군집",
      },
    ],
    equations: [
      {
        title: "조화평균 목적함수",
        tex: "J=\\sum_{i=1}^{n}\\frac{K}{\\sum_{k=1}^{K}\\lVert x_i-c_k\\rVert^{-p}}",
        symbols: "xᵢ: 점, c_k: 중심, K: 중심의 수, p: 거리 지수",
        meaning: "중심 하나만 가까워도 그 점의 값은 작아집니다.",
        derivation: [
          "K-평균은 점마다 거리의 최솟값만 씁니다.",
          "조화평균은 최솟값과 비슷하게 움직이면서도 모든 중심에 대해 매끄럽습니다.",
        ],
      },
      {
        title: "중심의 갱신",
        tex: "c_k=\\frac{\\sum_i q_{ik}x_i}{\\sum_i q_{ik}},\\qquad q_{ik}=\\frac{d_{ik}^{-p-2}}{\\bigl(\\sum_{l}d_{il}^{-p}\\bigr)^2}",
        symbols: "d_ik: 점 i와 중심 k의 거리, q_ik: 점 i가 중심 k를 당기는 힘",
        meaning: "소속 정도와 점의 가중치를 곱한 것이 당기는 힘입니다.",
        derivation: [
          "J를 c_k로 미분하면 Σᵢ q_ik (c_k−xᵢ)에 비례합니다.",
          "미분이 0인 식을 c_k에 대해 풀면 가중평균이 됩니다.",
          "q도 중심에 따라 달라지므로 되풀이해 계산합니다.",
        ],
      },
    ],
    numerical: {
      title: "점 0과 4, 중심 1과 2, p=2",
      steps: [
        "점 0의 거리는 1과 2입니다. 분모는 (1 + 1/4)² = 1.5625이고 당기는 힘은 0.64와 0.04입니다.",
        "점 4의 거리는 3과 2입니다. 분모는 (1/9 + 1/4)² = 0.1304이고 당기는 힘은 0.095와 0.479입니다.",
        "새 중심은 4×0.095/0.735 ≈ 0.515, 4×0.479/0.519 ≈ 3.692입니다. 한 번에 두 점 곁으로 갈라섭니다.",
      ],
    },
    parameters: [
      {
        key: "weightExponent",
        effect:
          "커질수록 멀리 있는 점의 목소리가 커집니다. 3을 넘으면 중심이 두 자리를 오가며 멈추지 않는 자료가 있습니다.",
        experiment:
          "2, 3, 4로 바꾸며 목적함수 곡선이 매끄럽게 내려가는지 비교하세요.",
      },
      {
        key: "k",
        effect: "무리보다 많으면 한 무리를 중심 여럿이 나눠 갖습니다.",
        experiment:
          "시드를 바꿔도 같은 결과가 나오는지 K-평균과 견주어 보세요.",
      },
    ],
    complexity: {
      theory: "O(TnKd)",
      implementation: "반복마다 모든 점과 중심의 거리를 재고 거듭제곱합니다.",
      space: "O(nK)",
      cost: "거듭제곱 때문에 한 번의 반복이 K-평균보다 비쌉니다.",
    },
    implementation: [
      "점마다 가장 작은 거리로 나누어 계산해 중심이 점과 겹쳐도 무한대가 생기지 않습니다.",
      "시작점은 일부러 k-means++ 없이 무작위로 고릅니다.",
      "거리 지수의 기본값은 3입니다. 멈추지 않고 오가는 일이 시험한 자료에서 나타나지 않은 값입니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-평균은 가장 가까운 중심만 당기므로 빈 무리를 못 보지만, 여기서는 먼 점도 중심을 당깁니다.",
      },
      {
        other: "Fuzzy C-Means",
        difference:
          "퍼지 C-평균은 모든 점의 무게가 같고, K-조화평균은 중심에서 먼 점에 더 큰 무게를 줍니다.",
      },
    ],
    references: [
      {
        title:
          "Zhang, Hsu & Dayal (2000), K-Harmonic Means – A Spatial Clustering Algorithm with Boosting",
        url: "https://link.springer.com/chapter/10.1007/3-540-45244-3_4",
        note: "조화평균 목적함수를 제안한 논문",
      },
      {
        title:
          "Hamerly & Elkan (2002), Alternatives to the k-means algorithm that find better clusterings",
        url: "https://escholarship.org/uc/item/6082g6mf",
        note: "소속과 가중치로 나누어 여러 방법을 비교",
      },
    ],
    preset: "five",
    events: ["initialize", "assign", "expectation", "move", "finish"],
    advanced: [
      "중심이 하나면 거리의 p제곱 합을 줄이는 반복 재가중 평균과 같습니다. 이 반복은 p가 3 이상이면 수렴이 보장되지 않습니다.",
      "가중치가 어려운 점에 몰리는 방식이 부스팅과 닮았습니다.",
      "가중치가 큰 이상치는 중심을 끌어당기므로, 이상치가 많으면 먼저 덜어 내는 편이 좋습니다.",
    ],
    experimentParams: { k: 3 },
  },
  ISODATA: {
    purpose:
      "넓은 군집은 나누고 가까운 군집은 합치며 군집 수를 고칩니다. 바라는 군집 수와 몇 가지 기준을 정해 두면 K-평균 사이사이에 규칙을 적용합니다.",
    analogy:
      "반을 편성하는 학교와 같습니다. 학생이 너무 적은 반은 없애고, 너무 흩어진 반은 둘로 나누고, 비슷한 두 반은 합칩니다.",
    operations: [
      {
        title: "배정",
        input: "점과 현재 중심",
        calculation: "점을 가장 가까운 중심에 넣습니다.",
        output: "소속",
      },
      {
        title: "작은 군집 없애기",
        input: "군집별 점 수",
        calculation: "최소 점 수보다 작은 군집을 없애고 점을 이웃에 넘깁니다.",
        output: "남은 군집",
      },
      {
        title: "평균과 퍼짐",
        input: "군집의 점",
        calculation:
          "평균, 중심까지의 평균 거리, 축마다의 표준편차를 구합니다.",
        output: "군집 상태",
      },
      {
        title: "나누기",
        input: "표준편차, 점 수, 군집 수",
        calculation:
          "가장 넓은 축의 표준편차가 기준보다 큰 군집을 그 축을 따라 두 중심으로 나눕니다.",
        output: "늘어난 중심",
      },
      {
        title: "합치기",
        input: "중심 사이의 거리",
        calculation:
          "나눈 군집이 없는 회차에 기준보다 가까운 두 중심을 합칩니다.",
        output: "줄어든 중심",
      },
    ],
    equations: [
      {
        title: "나누는 조건",
        tex: "\\sigma_{k,\\max}>\\theta_S\\;\\wedge\\;\\Bigl[\\bigl(\\bar d_k>\\bar d\\,\\wedge\\,n_k>2(\\theta_N+1)\\bigr)\\vee K_c\\le \\tfrac{K}{2}\\Bigr]",
        symbols:
          "σ_k,max: 가장 넓은 축의 표준편차, d̄_k: 중심까지 평균 거리, d̄: 전체 평균 거리, K_c: 현재 군집 수, θ_N: 최소 점 수, θ_S: 분할 기준",
        meaning:
          "넓고, 남들보다 흩어졌고, 나눌 만큼 점이 많아야 합니다. 군집이 너무 적으면 넓기만 해도 나눕니다.",
        derivation: [
          "나눈 두 군집이 모두 최소 점 수를 넘으려면 원래 점이 그 두 배보다 많아야 합니다.",
          "새 중심은 평균에서 그 축으로 ±0.5σ만큼 떨어뜨립니다.",
          "짝수 회차이거나 군집이 2K개 이상이면 나누지 않고 합치기로 넘어갑니다.",
        ],
      },
      {
        title: "합친 중심",
        tex: "\\lVert c_a-c_b\\rVert<\\theta_C\\;\\Rightarrow\\;c=\\frac{n_ac_a+n_bc_b}{n_a+n_b}",
        symbols: "c_a, c_b: 두 중심, n_a, n_b: 두 군집의 점 수, θ_C: 병합 거리",
        meaning: "합친 중심은 두 군집 모든 점의 평균입니다.",
        derivation: [
          "군집의 점의 합은 점 수와 평균의 곱입니다.",
          "두 합을 더해 전체 점 수로 나누면 가중평균이 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "군집 하나로 묶인 여섯 점, 바라는 수 2",
      steps: [
        "점 0, 1, 2, 10, 11, 12의 평균은 6, 표준편차는 √(154/6) ≈ 5.066입니다.",
        "분할 기준이 3이면 나눕니다. 새 중심은 6 ± 2.533, 곧 3.467과 8.533입니다.",
        "다시 배정하면 {0, 1, 2}와 {10, 11, 12}이고 중심은 1과 11입니다.",
        "두 중심의 거리 10은 병합 거리 4보다 크므로 합치지 않습니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "목표가 아니라 출발점입니다. 나누기를 허용하는 상한도 2K로 정해집니다.",
        experiment:
          "3으로 줄이고 시드를 바꾸며 아홉 무리에 이르지 못하는 경우를 찾아보세요.",
      },
      {
        key: "threshold",
        effect: "작을수록 잘게 나눕니다.",
        experiment:
          "한 무리의 표준편차보다 조금 작게 하면 나누고 합치기를 되풀이합니다.",
      },
      {
        key: "epsilon",
        effect: "클수록 이웃한 무리를 많이 합칩니다.",
        experiment:
          "무리 사이의 간격보다 크게 해 합치고 나누기를 되풀이하는지 보세요.",
      },
      {
        key: "minSize",
        effect: "클수록 작은 무리와 이상치 군집이 사라집니다.",
        experiment: "한 무리의 점 수보다 크게 해 보세요.",
      },
    ],
    complexity: {
      theory: "O(T(nKd + K²d))",
      implementation: "배정에 nK번, 합칠 쌍을 찾는 데 K²번 거리를 잽니다.",
      space: "O(nd + Kd)",
      cost: "점이 많으면 배정이 대부분을 차지합니다.",
    },
    implementation: [
      "보고서 원문이 아니라 널리 쓰이는 교과서식 규칙(Tou와 Gonzalez, 1974)을 기억에 따라 옮겼습니다.",
      "없앤 군집의 점은 곧바로 가장 가까운 남은 군집에 넣습니다.",
      "한 회차에 합치는 쌍은 최대 둘이고, 한 군집은 한 번만 합칩니다.",
      "변화가 없는 회차가 두 번 이어지면 정한 횟수 전에 멈춥니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-평균은 K를 끝까지 지키고, ISODATA는 기준에 따라 K를 늘리거나 줄입니다.",
      },
      {
        other: "X-Means",
        difference:
          "X-평균은 나눌지를 정보 기준으로 정하고 합치지 않습니다. ISODATA는 사람이 정한 기준값으로 나누기도 하고 합치기도 합니다.",
      },
    ],
    references: [
      {
        title:
          "Ball & Hall (1965), ISODATA, a novel method of data analysis and pattern classification",
        url: "https://apps.dtic.mil/sti/pdfs/AD0699616.pdf",
        note: "처음 제안한 SRI 보고서",
      },
      {
        title:
          "Memarsadeghi, Mount, Netanyahu & Le Moigne (2007), A fast implementation of the ISODATA clustering algorithm",
        url: "https://www.cs.umd.edu/~mount/Papers/ijcga07-isodata.pdf",
        note: "위성영상용 변형 ISOCLUS와 kd-트리로 빠르게 하는 방법",
      },
    ],
    preset: "sparse",
    events: [
      "initialize",
      "assign",
      "move",
      "split",
      "merge",
      "prune",
      "finish",
    ],
    advanced: [
      "규칙으로 움직이므로 하나의 목적함수가 줄어든다고 말할 수 없습니다.",
      "기준이 맞물리지 않으면 나누기와 합치기를 끝없이 되풀이할 수 있어 회차 상한이 필요합니다.",
      "위성영상의 토지 피복 분류에서 오랫동안 기본 방법으로 쓰였습니다.",
    ],
    experimentParams: { k: 2, minSize: 2 },
  },
  "PG-Means": {
    purpose:
      "데이터를 무작위 직선에 비춰 보며 가우시안 군집 수를 정합니다. 모델이 틀린 방향이 하나라도 보이면 성분을 더합니다.",
    analogy:
      "조각상을 여러 방향에서 비춘 그림자로 원본과 견주는 일과 같습니다. 그림자 하나라도 다르면 조각을 덧붙입니다.",
    operations: [
      {
        title: "정규분포 하나로 시작",
        input: "점 전체",
        calculation: "평균과 공분산을 구합니다.",
        output: "성분 1개인 혼합모델",
      },
      {
        title: "직선에 투영",
        input: "데이터와 모델, 무작위 단위벡터",
        calculation: "점은 내적으로, 성분은 평균과 분산으로 한 줄에 옮깁니다.",
        output: "1차원 자료와 1차원 혼합분포",
      },
      {
        title: "KS 거리 검정",
        input: "두 누적분포",
        calculation:
          "가장 크게 벌어진 차이를, 모델에서 새로 뽑아 다시 맞춘 자료의 차이와 견줍니다.",
        output: "통과 또는 기각",
      },
      {
        title: "성분 더하기",
        input: "기각된 모델",
        calculation:
          "밀도가 낮은 점 다섯과 무작위 점 다섯에 새 성분을 놓아 보고 가능도가 가장 큰 것을 고릅니다.",
        output: "성분이 하나 늘어난 모델",
      },
      {
        title: "끝내기",
        input: "모든 투영의 검정 결과",
        calculation:
          "한 방향도 기각하지 않으면 멈추고 점을 확률이 가장 큰 성분에 넣습니다.",
        output: "성분 수와 군집",
      },
    ],
    equations: [
      {
        title: "투영한 혼합모델",
        tex: "F_w(t)=\\sum_{k}\\pi_k\\,\\Phi\\!\\left(\\frac{t-w^{\\top}\\mu_k}{\\sqrt{w^{\\top}\\Sigma_k w}}\\right)",
        symbols:
          "w: 단위벡터, π_k: 성분 비율, μ_k, Σ_k: 평균과 공분산, Φ: 표준정규 누적분포",
        meaning: "정규분포를 직선에 투영하면 다시 정규분포입니다.",
        derivation: [
          "x가 평균 μ, 공분산 Σ인 정규분포를 따르면 wᵀx는 평균 wᵀμ, 분산 wᵀΣw인 정규분포를 따릅니다.",
          "섞는 비율은 투영해도 그대로입니다.",
        ],
      },
      {
        title: "KS 거리",
        tex: "D_w=\\sup_t\\left|\\hat F_w(t)-F_w(t)\\right|",
        symbols: "F̂_w: 투영한 점의 경험 누적분포, F_w: 투영한 모델의 누적분포",
        meaning: "두 누적분포가 가장 크게 벌어진 곳의 차이입니다.",
        derivation: [
          "경험분포는 점마다 1/n씩 오르는 계단입니다.",
          "따라서 정렬한 점마다 계단의 위와 아래만 견주면 가장 큰 차이를 찾습니다.",
        ],
      },
    ],
    numerical: {
      title: "투영 하나와 KS 거리 하나",
      steps: [
        "평균 (1, 2), 공분산 [[2, 1], [1, 3]]을 w = (0.6, 0.8)에 투영합니다.",
        "평균은 0.6 + 1.6 = 2.2, 분산은 0.72 + 0.96 + 1.92 = 3.6입니다.",
        "점 −1, 0, 1을 표준정규분포와 견줍니다. 누적값은 0.159, 0.5, 0.841입니다.",
        "첫 점에서 1/3 − 0.159 ≈ 0.175로 가장 크게 벌어지므로 D ≈ 0.175입니다.",
      ],
    },
    parameters: [
      {
        key: "significance",
        effect: "크게 하면 우연한 차이에도 성분을 더합니다.",
        experiment: "0.001에서 0.05로 올려 타원이 더 쪼개지는지 보세요.",
      },
      {
        key: "runs",
        effect:
          "많이 비출수록 틀린 곳을 찾기 쉽지만 우연히 기각할 기회도 늘어납니다.",
        experiment: "1로 줄이면 겹친 두 타원을 놓치는 시드가 있는지 보세요.",
      },
      {
        key: "bootstrapSamples",
        effect: "많을수록 기준값이 덜 흔들리고 계산이 늘어납니다.",
        experiment: "20과 300에서 기준값이 얼마나 달라지는지 견주세요.",
      },
    ],
    complexity: {
      theory: "O(K·(P n log n + 10·TnKd²))",
      implementation:
        "성분을 더할 때마다 EM을 최대 열 번, 모의 자료마다 짧게 한 번 돌립니다.",
      space: "O(nK + Kd²)",
      cost: "검정보다 새 성분의 자리를 찾는 EM이 오래 걸립니다.",
    },
    implementation: [
      "기준값은 모델에서 뽑은 자료를 EM 열 번까지로 다시 맞추고 같은 직선에 비춰 얻은 차이의 분위수입니다.",
      "모의 자료는 200점까지만 만들고 기준값에 √(m/n)을 곱합니다.",
      "새 성분의 자리 열 곳에서 EM을 열다섯 번씩 해 보고, 가능도가 큰 세 곳만 끝까지 맞춥니다.",
      "기준값을 투영마다 따로 구하지 않고 모든 투영의 차이를 모아 하나로 정합니다.",
      "공분산의 가장 작은 고윳값에 하한을 두어 성분이 한 점으로 무너지지 않게 합니다.",
      "ClustPy는 모델에서 뽑은 표본과 두 표본 KS 검정을 하지만 여기서는 모델의 누적분포와 바로 견줍니다.",
    ],
    comparison: [
      {
        other: "G-Means",
        difference:
          "G-평균은 군집마다 따로 정규성을 검정해 겹치거나 교차한 군집에 약합니다. PG-평균은 모델 전체를 한꺼번에 검정합니다.",
      },
      {
        other: "GMM",
        difference:
          "GMM은 성분 수를 미리 정해야 하고, PG-평균은 그 수를 검정으로 정합니다.",
      },
    ],
    references: [
      {
        title:
          "Feng & Hamerly (2006), PG-means: learning the number of clusters in data",
        url: "https://papers.nips.cc/paper/3080-pg-means-learning-the-number-of-clusters-in-data",
        note: "투영과 KS 검정으로 성분 수를 정하는 원 논문",
      },
      {
        title: "ClustPy",
        url: "https://github.com/collinleiber/ClustPy",
        note: "견주어 본 Python 구현",
      },
    ],
    preset: "anisotropic",
    events: ["initialize", "test", "insert", "maximization", "finish"],
    advanced: [
      "모델을 같은 데이터로 맞췄기 때문에 교과서의 KS 기준표를 쓰면 차이를 너무 너그럽게 봅니다. 기준을 모의실험으로 구하는 까닭입니다.",
      "모든 1차원 투영이 같으면 원래 분포도 같습니다(크라메르–월드 정리). 무작위 직선 몇 개는 그 근사입니다.",
      "투영을 여러 번 검정하므로 한 모델을 잘못 기각할 확률은 유의수준보다 큽니다.",
    ],
    experimentParams: { bootstrapSamples: 40 },
  },
} satisfies Record<MoreId<"partition">, Lesson>;
