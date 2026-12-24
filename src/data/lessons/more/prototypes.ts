import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { prototypesLessons2 } from "./prototypes-2";
export const prototypesLessons = {
  "Global K-Means": {
    purpose:
      "모든 점을 새 중심의 자리로 시험하며 중심을 하나씩 더합니다. 무작위 시작점이 없어 언제 돌려도 같은 답이 나옵니다.",
    analogy:
      "가게를 한꺼번에 여러 곳 열지 않고, 하나를 열 때마다 모든 터를 후보로 놓고 계산해 손님의 이동 거리가 가장 많이 줄어드는 곳을 고르는 것과 같습니다.",
    operations: [
      {
        title: "군집 하나의 답",
        input: "점 전체",
        calculation: "전체 평균이 군집 하나일 때의 가장 좋은 중심입니다.",
        output: "중심 1개와 그 오차",
      },
      {
        title: "후보 시험",
        input: "군집 k−1개의 답, 점 n개",
        calculation:
          "이미 있는 중심 k−1개에 점 하나를 더해 K-평균을 끝까지 돌립니다. 이것을 모든 점에 대해 되풀이합니다.",
        output: "후보마다의 오차",
      },
      {
        title: "가장 좋은 후보 채택",
        input: "후보마다의 오차",
        calculation: "오차가 가장 작은 결과를 군집 k개의 답으로 삼습니다.",
        output: "중심 k개",
      },
      {
        title: "K까지 되풀이",
        input: "군집 k개의 답",
        calculation: "k가 K에 이를 때까지 중심을 하나씩 더합니다.",
        output: "1부터 K까지 모든 군집 수의 답",
      },
    ],
    equations: [
      {
        title: "새 중심의 자리",
        tex: "n^{*}=\\arg\\min_{n}\\ E\\bigl(m_1,\\dots,m_{k-1},x_n\\bigr),\\qquad E=\\sum_{i}\\min_{j}\\lVert x_i-m_j\\rVert^2",
        symbols:
          "m₁…m_{k−1}: 군집 k−1개의 답, xₙ: 후보 점, E(·): 그 시작점에서 K-평균이 끝났을 때의 오차",
        meaning:
          "시작점 가운데 하나만 바뀌므로 후보는 점의 수만큼이면 충분합니다.",
        derivation: [
          "군집 k−1개의 좋은 답이 있으면 k개의 좋은 답은 그 중심들 가까이에 하나를 더한 모양이라고 가정합니다.",
          "그러면 K개의 자리를 한꺼번에 찾는 문제가 자리 하나를 찾는 문제 K−1개로 나뉩니다.",
          "자리의 후보를 데이터의 점으로 제한하면 모두 시험해 볼 수 있습니다.",
        ],
      },
      {
        title: "빠른 방식의 판단",
        tex: "b_n=\\sum_{i=1}^{N}\\max\\bigl(d_{k-1}^{\\,i}-\\lVert x_n-x_i\\rVert^2,\\ 0\\bigr),\\qquad E_n\\le E_{k-1}-b_n",
        symbols:
          "d_{k−1}^i: 점 i에서 가장 가까운 중심까지의 제곱거리, bₙ: 오차 감소량의 하한, E_{k−1}: 지금의 오차",
        meaning:
          "K-평균을 돌리지 않고도 점 n이 오차를 적어도 얼마나 줄이는지 압니다.",
        derivation: [
          "xₙ에 중심을 놓으면 그쪽이 더 가까운 점은 거리가 ‖xₙ−xᵢ‖²로 줄어듭니다.",
          "줄어든 양만 더하면 bₙ입니다.",
          "그 뒤의 K-평균은 오차를 늘리지 않으므로 실제 감소량은 bₙ 이상입니다.",
        ],
      },
    ],
    numerical: {
      title: "점 0, 1, 5, 14를 둘로 나누기",
      steps: [
        "군집이 하나이면 중심은 평균 5이고 오차는 25 + 16 + 0 + 81 = 122입니다.",
        "0이나 1을 더하면 {0, 1}과 {5, 14}에서 멈춥니다. 오차는 0.5 + 40.5 = 41입니다.",
        "5는 이미 중심이 있는 자리라 시험하지 않습니다. 14를 더하면 {0, 1, 5}와 {14}가 되고 오차는 14입니다.",
        "가장 작은 14를 택합니다. 빠른 방식의 bₙ은 차례로 40, 40, 0, 81이라 같은 점 14를 고릅니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "마지막 군집 수입니다. 그보다 작은 모든 수의 답도 함께 나옵니다.",
        experiment: "9에서 12로 늘려 오차가 더디게 줄기 시작하는 곳을 보세요.",
      },
      {
        key: "selection",
        effect:
          "한 점만 시험하면 K-평균을 K−1번만 돌립니다. 답이 조금 나빠질 수 있습니다.",
        experiment: "두 방식의 마지막 오차와 실행 횟수를 비교하세요.",
      },
      {
        key: "iterations",
        effect: "작으면 후보의 K-평균이 다 끝나기 전에 비교합니다.",
        experiment: "1로 줄여 고른 후보가 달라지는지 보세요.",
      },
    ],
    complexity: {
      theory: "K-평균을 n(K−1)번 돌리므로 O(n²K²t)",
      implementation:
        "후보마다 K-평균을 처음부터 끝까지 돌립니다. 빠른 방식은 점 쌍의 거리를 군집 수마다 한 번씩 재고 K-평균은 한 번만 돌립니다.",
      space: "O(n + K)",
      cost: "점이 두 배가 되면 시간은 약 네 배가 됩니다.",
    },
    implementation: [
      "논문의 두 방식, 모든 점을 시험하는 방식과 bₙ이 가장 큰 점만 시험하는 방식을 모두 넣었습니다.",
      "이미 중심과 겹친 점은 시험하지 않습니다. 그 점을 더해도 오차가 그대로이기 때문입니다.",
      "오차가 같은 후보가 여럿이면 먼저 나온 점을 고릅니다. 오차가 0이 되면 더 나누지 않습니다.",
      "저자의 코드를 찾지 못해 논문의 식에 따라 만들고 scikit-learn의 K-평균으로 모든 후보를 돌린 결과와 맞춰 보았습니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-평균은 시작점을 무작위로 뽑아 한 번 돌립니다. 이 데이터의 아홉 섬에서는 K-평균++로 시작해도 네 번에 한 번꼴로 섬 둘을 하나로 묶습니다. 여러 번 돌려 가장 좋은 것을 고르면 K-평균도 같은 답에 이릅니다.",
      },
      {
        other: "X-Means",
        difference:
          "X-평균은 군집 하나를 둘로 갈라 보고 정보 기준으로 군집 수를 정합니다. 전역 K-평균은 전체 점에 대해 새 자리를 찾고 군집 수는 주어진 대로입니다.",
      },
    ],
    references: [
      {
        title:
          "Likas, Vlassis & Verbeek (2003), The global k-means clustering algorithm",
        url: "https://www.sciencedirect.com/science/article/abs/pii/S0031320302000602",
        note: "두 방식을 제안한 논문",
      },
      {
        title: "저자가 공개한 논문 PDF",
        url: "https://www.cs.uoi.gr/~arly/papers/PR2003.pdf",
        note: "같은 논문의 본문",
      },
    ],
    preset: "five",
    events: [
      "initialize",
      "test",
      "rank",
      "insert",
      "move",
      "assign",
      "finish",
    ],
    advanced: [
      "가장 작은 오차를 보장하지는 않습니다. 군집 k−1개의 답에서 멀리 떨어진 배치가 더 좋으면 놓칩니다.",
      "중간 답이 모두 남으므로 군집 수에 따른 오차 곡선을 따로 계산할 필요가 없습니다.",
      "시작점이 정해져 있을 뿐 군집의 모양에 대한 가정은 K-평균과 같습니다. 초승달처럼 휜 무리는 여전히 곧은 경계로 자릅니다.",
    ],
    experimentParams: { k: 5, selection: "all", iterations: 100 },
  },
  "Sparse K-Means": {
    purpose:
      "군집을 가르는 데 쓸모 있는 열만 골라 K-평균을 합니다. 열은 많고 그 대부분이 잡음인 데이터를 위한 방법입니다.",
    analogy:
      "학생을 세 부류로 나눌 때 삼백 가지 기록을 모두 더하지 않고, 부류마다 차이가 뚜렷한 몇 과목의 점수만 남겨 다시 나누는 것과 같습니다.",
    operations: [
      {
        title: "모든 열로 시작",
        input: "행 n개, 열 p개",
        calculation: "열마다 같은 가중치를 주고 K-평균으로 나눕니다.",
        output: "첫 군집",
      },
      {
        title: "열마다 벌어진 정도 재기",
        input: "현재 군집",
        calculation:
          "열 하나씩 전체 제곱합에서 군집 안의 제곱합을 뺍니다. 군집 사이가 벌어진 열일수록 큽니다.",
        output: "열마다의 값 aⱼ",
      },
      {
        title: "작은 값 잘라 내기",
        input: "aⱼ, 한도 s",
        calculation:
          "모든 값에서 같은 양 Δ를 빼고 음수는 0으로 둔 뒤 길이를 1로 맞춥니다. Δ는 가중치의 합이 s가 되도록 정합니다.",
        output: "대부분이 0인 가중치",
      },
      {
        title: "남은 열로 다시 나누기",
        input: "가중치, 현재 군집",
        calculation:
          "각 열에 √wⱼ를 곱하고 지금의 군집 평균에서 K-평균을 이어서 돌립니다. 가중치가 멈출 때까지 되풀이합니다.",
        output: "새 군집",
      },
    ],
    equations: [
      {
        title: "가중 목적함수",
        tex: "\\max_{C,\\,w}\\ \\sum_{j=1}^{p}w_j\\,a_j(C)\\quad\\text{s.t.}\\ \\lVert w\\rVert_2\\le1,\\ \\lVert w\\rVert_1\\le s,\\ w_j\\ge0",
        symbols:
          "wⱼ: 열 j의 가중치, aⱼ: 열 j에서 군집 사이의 제곱합, s: 가중치 합의 한도",
        meaning:
          "K-평균은 모든 열의 aⱼ를 똑같이 더합니다. 여기서는 큰 열에 무게를 싣고 합의 한도로 나머지를 0으로 만듭니다.",
        derivation: [
          "전체 제곱합은 군집에 상관없이 일정하므로 군집 안의 제곱합을 줄이는 것은 군집 사이의 제곱합을 키우는 것과 같습니다.",
          "열마다 따로 더할 수 있어 가중치를 붙일 수 있습니다.",
          "제곱합 조건만 있으면 가중치가 aⱼ에 비례할 뿐 0이 되지 않고, 합의 조건이 있어야 열이 떨어져 나갑니다.",
        ],
      },
      {
        title: "가중치의 답",
        tex: "w=\\frac{S(a,\\Delta)}{\\lVert S(a,\\Delta)\\rVert_2},\\qquad S(a,\\Delta)_j=\\max(a_j-\\Delta,0)",
        symbols:
          "S(a, Δ): 문턱 아래를 0으로 만드는 함수, Δ: ‖w‖₁ = s가 되게 하는 값 (이미 s 이하이면 0)",
        meaning: "군집을 고정하면 가장 좋은 가중치를 바로 구할 수 있습니다.",
        derivation: [
          "군집을 고정하면 목적함수는 w에 대해 일차식이고 조건은 볼록합니다.",
          "최적 조건에서 wⱼ는 aⱼ − Δ에 비례하고, 이 값이 음수인 열은 0이 됩니다.",
          "Δ를 키우면 가중치의 합이 줄기만 하므로 이분법으로 찾습니다.",
        ],
      },
    ],
    numerical: {
      title: "열 세 개의 가중치, s = 1.4",
      steps: [
        "열마다 군집 사이의 제곱합이 6, 5, 2라고 합시다.",
        "Δ = 0이면 가중치의 합이 13 / √65 ≈ 1.61로 한도를 넘습니다.",
        "Δ = 2를 빼면 (4, 3, 0)이고, 길이 5로 나누면 (0.8, 0.6, 0)입니다. 합이 꼭 1.4입니다.",
        "셋째 열은 버려집니다. 목적함수는 0.8 × 6 + 0.6 × 5 = 7.8입니다.",
      ],
    },
    parameters: [
      {
        key: "lambda",
        effect:
          "가중치가 같은 열만 남는다면 약 s²개가 남습니다. 열 수의 제곱근보다 크면 아무 열도 버리지 않습니다.",
        experiment:
          "2.3에서 6으로 올려 잡음 열의 가중치가 다시 살아나는지 보세요.",
      },
      {
        key: "k",
        effect: "군집 수가 달라지면 벌어져 보이는 열도 달라집니다.",
        experiment: "2로 줄여 어떤 열이 남는지 비교하세요.",
      },
      {
        key: "selection",
        effect:
          "단위가 큰 열은 제곱합도 커서 먼저 뽑힙니다. 단위가 제각각이면 표준편차로 나눕니다.",
        experiment: "두 방식에서 남는 열의 수를 비교하세요.",
      },
      {
        key: "runs",
        effect: "첫 군집이 나쁘면 엉뚱한 열이 뽑힐 수 있어 여러 번 시작합니다.",
        experiment: "1로 줄여 시드에 따라 결과가 흔들리는지 보세요.",
      },
    ],
    complexity: {
      theory: "한 번 고칠 때 K-평균 O(nKpt)와 가중치 O(np)",
      implementation:
        "가장 오래 걸리는 부분은 모든 열을 쓰는 첫 K-평균입니다. 그 뒤로는 남은 열만 계산합니다.",
      space: "O(np)",
      cost: "대개 두세 번이면 가중치가 멈춥니다.",
    },
    implementation: [
      "저자들의 R 패키지 sparcl의 절차를 따릅니다. 같은 가중치로 시작해 가중치의 변화가 1만분의 1보다 작아지면 멈춥니다.",
      "sparcl은 R의 하티건–웡 K-평균을 쓰지만 여기서는 로이드 반복과 K-평균++ 시작을 씁니다.",
      "문턱 Δ는 sparcl보다 정밀하게 구하고, 다시 나눈 결과가 목적함수를 낮추면 받아들이지 않습니다.",
      "한도 s를 순열 검정으로 고르는 절차는 넣지 않았습니다. s는 직접 정합니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "행 60개에 열 300개인 이 데이터에서 K-평균은 잡음 열에 끌려 무리를 섞습니다. 행이 120개로 늘면 K-평균만으로도 거의 다 맞힙니다.",
      },
      {
        other: "Entropy-Weighted K-Means",
        difference:
          "엔트로피 가중 K-평균은 군집마다 열의 가중치가 다르고 0이 되지는 않습니다. 희소 K-평균은 모든 군집이 같은 가중치를 쓰고 쓸모없는 열을 완전히 버립니다.",
      },
      {
        other: "PROCLUS",
        difference:
          "PROCLUS는 군집마다 쓰는 축의 개수를 미리 정하고, 희소 K-평균은 전체에 하나뿐인 한도로 열의 수를 조절합니다.",
      },
    ],
    references: [
      {
        title:
          "Witten & Tibshirani (2010), A Framework for Feature Selection in Clustering",
        url: "https://www.tandfonline.com/doi/abs/10.1198/jasa.2010.tm09415",
        note: "희소 K-평균과 희소 계층 군집화를 제안한 논문",
      },
      {
        title: "R 패키지 sparcl",
        url: "https://github.com/cran/sparcl",
        note: "저자들의 구현, 계산 절차와 멈춤 조건 확인",
      },
    ],
    preset: "blobs",
    events: ["initialize", "assign", "move", "dimension", "prune", "finish"],
    advanced: [
      "첫 군집이 진짜 무리와 거의 관계가 없으면 잡음 열이 뽑히고 거기서 벗어나지 못합니다. 두 열에만 약하게 드러난 무리에서 그런 일이 생깁니다.",
      "서로 거의 같은 열이 여럿이면 하나만 고르지 않고 비슷한 가중치를 나눠 줍니다.",
      "s를 고를 때는 열마다 값을 뒤섞은 데이터에서 얻은 목적함수와 비교하는 방법이 논문에 있습니다.",
    ],
    experimentParams: {
      k: 3,
      lambda: 2.3,
      selection: "raw",
      runs: 20,
      iterations: 15,
    },
  },
  "Deterministic Annealing": {
    purpose:
      "온도를 천천히 낮추면 하나이던 중심이 정해진 온도마다 갈라집니다. 무작위 시작점 없이 큰 무리부터 작은 무리까지 차례로 드러납니다.",
    analogy:
      "녹은 쇳물이 식으면서 큰 결정으로, 다시 작은 결정으로 갈라져 굳는 것과 같습니다. 갈라지는 온도는 덩어리가 얼마나 퍼져 있는지에 달려 있습니다.",
    operations: [
      {
        title: "뜨거운 상태",
        input: "점 전체",
        calculation:
          "온도가 높으면 모든 점이 모든 중심에 똑같이 속하므로 중심은 전체 평균 하나뿐입니다.",
        output: "중심 1개",
      },
      {
        title: "한 온도에서 자리 잡기",
        input: "온도 T, 현재 중심과 비중",
        calculation:
          "거리와 온도로 소속 확률을 구하고, 그 확률로 중심과 비중을 다시 계산합니다. 멈출 때까지 되풀이합니다.",
        output: "이 온도에서 안정된 중심",
      },
      {
        title: "임계 온도 확인",
        input: "중심마다 맡은 점의 공분산",
        calculation:
          "가장 퍼진 방향의 분산의 두 배가 임계 온도입니다. 지금 온도가 그보다 낮으면 중심을 그 방향으로 조금 벌려 둘로 나눕니다.",
        output: "늘어난 중심",
      },
      {
        title: "식히고 굳히기",
        input: "냉각 비율 α, 끝낼 온도",
        calculation:
          "온도에 α를 곱해 되풀이합니다. 끝낼 온도에 이르면 온도를 0으로 두고 가장 가까운 중심에 넣습니다.",
        output: "점마다 군집 하나",
      },
    ],
    equations: [
      {
        title: "온도가 있는 소속 확률",
        tex: "p(j\\mid x)=\\frac{p_j\\,e^{-\\lVert x-y_j\\rVert^2/T}}{\\sum_h p_h\\,e^{-\\lVert x-y_h\\rVert^2/T}},\\qquad p_j=\\frac1n\\sum_x p(j\\mid x),\\quad y_j=\\frac{\\sum_x p(j\\mid x)\\,x}{n\\,p_j}",
        symbols:
          "T: 온도, yⱼ: 중심, pⱼ: 중심 j의 비중, p(j|x): 점 x가 중심 j에 속할 확률",
        meaning:
          "T가 크면 거리 차이가 무뎌져 확률이 비중과 같아지고, 0에 가까우면 K-평균의 배정이 됩니다.",
        derivation: [
          "평균 왜곡 D를 줄이되 배정의 불확실함 H를 T만큼 값 쳐 주는 F = D − TH를 최소로 합니다.",
          "확률의 합이 1이라는 조건 아래 풀면 지수 꼴이 나옵니다.",
          "겹쳐 있는 중심을 하나로 세기 위해 중심마다 비중 pⱼ를 둡니다.",
        ],
      },
      {
        title: "임계 온도",
        tex: "T_c=2\\,\\lambda_{\\max}(C_j),\\qquad C_j=\\frac{\\sum_x p(j\\mid x)(x-y_j)(x-y_j)^{\\top}}{\\sum_x p(j\\mid x)}",
        symbols: "C_j: 중심 j가 맡은 점의 공분산, λmax: 가장 큰 고유값",
        meaning:
          "넓게 퍼진 무리를 맡은 중심일수록 높은 온도에서 먼저 갈라집니다.",
        derivation: [
          "같은 자리에 있는 두 중심을 ±δ만큼 벌리면 한 번의 갱신 뒤 간격은 (2/T)·C_j·δ가 됩니다.",
          "2λmax/T가 1보다 작으면 간격이 줄어 다시 합쳐집니다.",
          "1보다 크면 가장 퍼진 방향으로 간격이 자라 중심이 갈라집니다.",
        ],
      },
    ],
    numerical: {
      title: "점 0, 1, 9, 10이 갈라지는 온도",
      steps: [
        "평균은 5이고 분산은 (25 + 16 + 16 + 25) / 4 = 20.5입니다. 첫 임계 온도는 2 × 20.5 = 41입니다.",
        "온도가 41 아래로 내려가면 중심이 둘로 갈라져, 충분히 식으면 0.5와 9.5에 자리를 잡습니다.",
        "두 중심이 맡은 점의 분산은 각각 0.25이므로 다음 임계 온도는 0.5입니다.",
        "41과 0.5 사이에서는 온도를 어디서 멈춰도 군집이 둘입니다. 이 넓은 구간이 두 무리가 뚜렷하다는 뜻입니다.",
      ],
    },
    parameters: [
      {
        key: "threshold",
        effect:
          "첫 임계 온도의 몇 배에서 멈출지 정합니다. 낮출수록 작은 무리까지 갈라지고, 너무 낮으면 한 무리의 안쪽도 쪼갭니다.",
        experiment:
          "0.2에서는 두 대륙, 0.1에서는 셋, 0.04에서는 다섯 섬이 되는지 보세요.",
      },
      {
        key: "alpha",
        effect:
          "1에 가까우면 갈라지는 온도를 촘촘히 살피고, 작으면 여러 번의 분열이 한 단계에 몰립니다.",
        experiment: "0.6으로 줄여 다섯 섬을 여전히 찾는지 보세요.",
      },
      {
        key: "maxClusters",
        effect: "이 수에 이르면 더 식혀도 갈라지지 않습니다.",
        experiment: "3으로 두고 어느 섬들이 묶인 채 남는지 보세요.",
      },
      {
        key: "iterations",
        effect:
          "임계 온도 바로 아래에서는 중심이 천천히 벌어지므로 반복이 많이 필요합니다.",
        experiment: "10으로 줄여 갈라지는 시점이 늦어지는지 보세요.",
      },
    ],
    complexity: {
      theory: "온도 단계 L개마다 O(tnKd)",
      implementation:
        "단계마다 중심의 공분산에서 고유값을 구하는 O(Kd³)이 더해집니다.",
      space: "O(nK)",
      cost: "단계 수는 끝낼 온도의 로그를 냉각 비율의 로그로 나눈 값입니다.",
    },
    implementation: [
      "거리는 제곱 유클리드이고 중심마다 비중을 두는 방식입니다.",
      "겹친 중심을 흔들어 보는 대신 임계 온도를 직접 계산합니다. 겹친 쌍을 흔드는 별도의 계산으로 같은 온도에서 같은 중심이 나오는지 확인했습니다.",
      "임계 온도에 거의 닿은 곳에서는 두 중심이 수천 번을 돌아야 벌어지므로, 온도가 2% 넘게 낮아진 뒤에 가릅니다. 가르는 폭은 그 방향 표준편차의 5%이고, 한 번에 중심 하나씩 가장 늦은 것부터 가릅니다. 다시 한곳에 모인 중심은 합칩니다.",
      "끝낼 온도를 첫 임계 온도에 대한 비율로 받는 것은 이 구현에서 정했습니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "온도를 0으로 두면 K-평균과 같습니다. 군집 수를 알고 여러 번 시작한다면 K-평균도 이 데이터의 다섯 섬을 찾습니다. 담금질은 군집 수 대신 온도를 받고, 갈라진 순서도 알려 줍니다.",
      },
      {
        other: "Fuzzy C-Means",
        difference:
          "퍼지 C-평균은 퍼진 정도를 지수 m으로 고정하고 중심의 수도 처음부터 정합니다. 여기서는 온도가 내려가며 배정이 저절로 뚜렷해지고 중심이 늘어납니다.",
      },
      {
        other: "X-Means",
        difference:
          "X-평균은 군집을 둘로 나눈 모형을 점수로 비교하고, 담금질은 분산과 온도만으로 갈라질 때를 압니다.",
      },
    ],
    references: [
      {
        title:
          "Rose (1998), Deterministic annealing for clustering, compression, classification, regression, and related optimization problems",
        url: "https://scl.ece.ucsb.edu/sites/default/files/publications/b98_2_0.pdf",
        note: "비중을 둔 담금질과 임계 온도의 정리",
      },
      {
        title:
          "Rose, Gurewitz & Fox (1990), Statistical mechanics and phase transitions in clustering",
        url: "https://journals.aps.org/prl/abstract/10.1103/PhysRevLett.65.945",
        note: "군집이 갈라지는 상전이를 처음 다룬 논문",
      },
      {
        title: "SMILE의 DeterministicAnnealing",
        url: "https://haifengl.github.io/smile/api/java/smile/clustering/DeterministicAnnealing.html",
        note: "쌍둥이 중심으로 분열을 살피는 공개 구현",
      },
    ],
    preset: "blobs",
    events: ["initialize", "decay", "split", "move", "assign", "finish"],
    advanced: [
      "온도 T에서 자리를 잡는 반복은 분산이 T/2인 둥근 가우시안 혼합의 EM과 같습니다. 온도를 낮추는 것은 분산을 줄이며 EM을 이어 가는 것입니다.",
      "초반에 큰 구조를 따라가므로 나쁜 답에 잘 갇히지 않지만, 가장 작은 오차를 보장하지는 않습니다.",
      "밀도가 다른 무리에서는 넓은 무리가 먼저 쪼개집니다. 온도 하나로는 좁은 무리 둘을 떼면서 넓은 무리를 온전히 둘 수 없습니다.",
      "군집 수가 온도의 넓은 구간에서 그대로이면 그 수가 데이터의 구조에 맞는다고 볼 수 있습니다.",
    ],
    experimentParams: {
      maxClusters: 10,
      alpha: 0.9,
      threshold: 0.2,
      iterations: 300,
    },
  },
  ...prototypesLessons2,
} satisfies Record<MoreId<"prototypes">, Lesson>;
