import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { latentModelLessons } from "./latent-2";

const small =
  "논문은 이미지 수만 건에 큰 신경망을 씁니다. 여기서는 표 자료 수백 행에 층 2~3개짜리 신경망을 써서 원리만 확인합니다. 이 크기에서는 사전 학습한 잠재 공간에 K-평균을 쓰기만 해도 같은 답이 나올 때가 많아, 그 뒤의 학습이 군집을 더 맞히게 했다고 말하기 어렵습니다.";
const network =
  "신경망은 특성 수 → 은닉층 → 은닉층의 절반 → 잠재 차원이고 복원하는 쪽은 그 반대입니다. 활성 함수는 ReLU 대신 tanh, 최적화는 Adam입니다.";
const width = {
  key: "latent" as const,
  effect:
    "너무 작으면 군집과 무관한 변화가 자리를 차지해 군집을 가르는 정보가 밀려납니다.",
  experiment: "2와 4를 비교해 집단이 섞이는지 보세요.",
};
const pretraining = {
  key: "pretrainEpochs" as const,
  effect: "적으면 잠재 공간이 자료의 모양을 아직 담지 못합니다.",
  experiment: "0과 100을 비교해 첫 소속이 얼마나 다른지 보세요.",
};
const clustpy = {
  title: "ClustPy (Leiber 외)",
  url: "https://github.com/collinleiber/ClustPy",
  note: "세부 규칙과 기본값을 확인한 구현",
};

export const latentLessons = {
  DCN: {
    purpose:
      "신경망으로 K-평균이 잘 통하는 잠재 공간을 만듭니다. 신경망, 소속, 중심을 한꺼번에 풀지 않고 하나씩 번갈아 고칩니다.",
    analogy:
      "가게 위치를 고정하고 손님 길을 다듬은 뒤, 손님이 모인 쪽으로 가게를 조금씩 옮기는 일을 되풀이하는 것과 같습니다. 손님을 많이 받은 가게일수록 덜 움직입니다.",
    operations: [
      {
        title: "사전 학습과 첫 중심",
        input: "표준화한 행",
        calculation:
          "줄였다가 되살리는 연습을 한 뒤 잠재 좌표에 K-평균을 씁니다.",
        output: "잠재 좌표, 소속, 중심 K개",
      },
      {
        title: "신경망 갱신",
        input: "묶음, 멈춰 둔 소속과 중심",
        calculation:
          "복원 오차와 자기 중심까지의 거리를 함께 줄이도록 신경망을 고칩니다.",
        output: "새 잠재 좌표",
      },
      {
        title: "소속 갱신",
        input: "새 잠재 좌표",
        calculation: "가장 가까운 중심 하나만 고릅니다.",
        output: "묶음의 새 소속",
      },
      {
        title: "중심 갱신",
        input: "새로 온 점, 지금까지 받은 점의 수",
        calculation:
          "점이 올 때마다 받은 수를 하나 늘리고, 그 수의 역수만큼 점 쪽으로 옮깁니다.",
        output: "새 중심",
      },
    ],
    equations: [
      {
        title: "목적함수",
        tex: "\\min\\sum_i\\lVert x_i-g(f(x_i))\\rVert^2+\\frac{\\lambda}{2}\\lVert f(x_i)-M s_i\\rVert^2",
        symbols:
          "f: 줄이는 신경망, g: 복원하는 신경망, M: 중심을 모은 행렬, sᵢ: 한 자리만 1인 소속, λ: 군집 손실 비중",
        meaning: "되살릴 수 있으면서도 중심 가까이에 모이는 좌표를 찾습니다.",
        derivation: [
          "잠재 좌표에 K-평균 목적함수를 쓰면 둘째 항이 됩니다.",
          "둘째 항만 있으면 모든 점을 한곳에 보내는 신경망이 가장 좋으므로 복원 항으로 막습니다.",
        ],
      },
      {
        title: "신경망이 받는 힘",
        tex: "\\frac{\\partial}{\\partial h_i}\\frac{\\lambda}{2}\\lVert h_i-m_{s_i}\\rVert^2=\\lambda(h_i-m_{s_i})",
        symbols: "hᵢ = f(xᵢ): 잠재 좌표, m: 자기 군집의 중심",
        meaning: "중심에서 멀수록 세게 당깁니다.",
        derivation: [
          "소속은 정수라서 미분할 수 없으므로 이 단계에서는 상수로 둡니다.",
          "제곱 거리를 미분하면 2가 앞의 ½과 지워집니다.",
        ],
      },
      {
        title: "중심의 이동",
        tex: "c_k\\leftarrow c_k+1,\\qquad m_k\\leftarrow m_k-\\frac{1}{c_k}(m_k-h_i)",
        symbols: "c_k: k번째 중심이 지금까지 받은 점의 수, m_k: k번째 중심",
        meaning: "군집마다 다른 속도로 움직이고, 뒤로 갈수록 거의 멈춥니다.",
        derivation: [
          "c개의 평균에 새 값 하나를 더하면 평균은 차이의 1/(c+1)만큼 움직입니다.",
          "따라서 처음 수가 0이면 중심은 지금까지 받은 점의 평균과 정확히 같습니다.",
        ],
      },
    ],
    numerical: {
      title: "점 세 개를 받아 1에 있는 중심",
      steps: [
        "λ=0.5이고 점이 2, 중심이 0이면 군집 손실은 0.25×2² = 1입니다.",
        "1에 있는 중심에 점 3이 오면 받은 수가 4가 되어 1 + (3−1)/4 = 1.5로 갑니다.",
        "이어서 점 5가 오면 받은 수가 5가 되어 1.5 + (5−1.5)/5 = 2.2로 갑니다.",
      ],
    },
    parameters: [
      {
        key: "lambda",
        effect: "크면 점이 중심으로 빨리 뭉치고 복원은 나빠집니다.",
        experiment: "0, 0.5, 5에서 복원 오차를 비교하세요.",
      },
      {
        key: "k",
        effect: "중심의 수를 미리 정해야 합니다.",
        experiment: "K를 6으로 올려 어느 집단이 갈라지는지 보세요.",
      },
      width,
      pretraining,
    ],
    complexity: {
      theory: "O(E·n·W + E·n·K)",
      implementation: "W는 가중치 수, E는 전체 학습 횟수입니다.",
      space: "O(W + nK)",
      cost: "소속을 새 좌표로 다시 정하므로 묶음마다 신경망을 한 번 더 지납니다.",
    },
    implementation: [
      small,
      network,
      "받은 수는 저자 코드처럼 100에서 시작해 첫 이동이 1/101을 넘지 않습니다.",
      "논문은 층을 하나씩 쌓아 사전 학습하고 SGD를 씁니다. 여기서는 한꺼번에 학습하고 Adam을 씁니다.",
    ],
    comparison: [
      {
        other: "Deep K-Means (DKM)",
        difference:
          "Deep K-Means는 소속을 부드럽게 바꿔 중심까지 역전파로 고치지만, DCN은 딱 자른 소속을 두고 번갈아 고칩니다.",
      },
      {
        other: "DEC",
        difference:
          "DEC는 확률 소속을 더 뚜렷하게 만들고 복원을 버리지만, DCN은 K-평균 거리를 줄이며 복원을 끝까지 남깁니다.",
      },
    ],
    references: [
      {
        title:
          "Yang, Fu, Sidiropoulos & Hong (2017), Towards K-means-friendly Spaces: Simultaneous Deep Learning and Clustering",
        url: "https://proceedings.mlr.press/v70/yang17b.html",
        note: "원 논문",
      },
      {
        title: "저자 구현 (boyangumn/DCN)",
        url: "https://github.com/boyangumn/DCN",
        note: "받은 수의 첫 값과 갱신 순서를 확인한 코드",
      },
    ],
    preset: "blobs",
    events: ["initialize", "prototype", "assign", "move", "finish"],
    advanced: [
      "중심을 역전파로 고치지 않으므로 신경망이 크게 바뀌면 중심이 뒤처질 수 있습니다.",
      "사전 학습에서 섞인 집단은 뒤의 학습으로 잘 풀리지 않습니다. 가까운 중심으로만 당기기 때문입니다.",
    ],
  },
  DipEncoder: {
    purpose:
      "군집을 두 개씩 짝지어 그 사이에 골짜기를 만듭니다. 짝마다 축을 하나 두고, 축 위의 분포가 두 봉우리인지 재는 딥 값을 직접 키웁니다.",
    analogy:
      "두 무리를 가장 잘 갈라 보이는 방향에서 바라보며, 무리 사이의 빈터를 넓히고 각 무리는 한 덩어리로 모으는 일입니다.",
    operations: [
      {
        title: "축 놓기",
        input: "잠재 좌표와 첫 군집",
        calculation: "군집 짝마다 두 중심을 잇는 방향을 첫 축으로 삼습니다.",
        output: "축 K(K−1)/2개",
      },
      {
        title: "딥 재기",
        input: "축 위에 내린 좌표",
        calculation:
          "두 군집을 합친 딥과 군집 하나씩의 딥을 잽니다. 봉우리가 하나면 작고 둘이면 큽니다.",
        output: "짝마다 딥 값 세 개",
      },
      {
        title: "신경망과 축 갱신",
        input: "딥 값의 기울기, 복원 오차",
        calculation:
          "합친 딥은 키우고 하나씩의 딥은 줄이도록 신경망과 축을 함께 고칩니다.",
        output: "새 잠재 좌표와 새 축",
      },
      {
        title: "투표로 소속 정하기",
        input: "축마다 두 군집의 봉우리 구간",
        calculation:
          "마주 보는 구간 끝의 가운데를 경계로 삼아 축마다 한 표를 던집니다.",
        output: "표가 가장 많은 군집",
      },
    ],
    equations: [
      {
        title: "짝 하나의 손실",
        tex: "L_{ab}=\\tfrac12\\bigl(D(Z_a p)+D(Z_b p)\\bigr)-D(Z_{ab}\\,p)",
        symbols:
          "D: 딥 값, p: 두 군집의 축, Z_a: 군집 a의 잠재 좌표, Z_ab: 두 군집을 합친 좌표",
        meaning: "함께 보면 두 봉우리, 따로 보면 한 봉우리일 때 작아집니다.",
        derivation: [
          "딥은 분포와 가장 가까운 한 봉우리 분포 사이의 최대 거리로, 0보다 작지 않고 0.25를 넘지 않습니다.",
          "합친 쪽은 0.25로 올리고 따로 본 쪽은 0으로 내리면 됩니다.",
        ],
      },
      {
        title: "딥의 기울기",
        tex: "D=\\frac{1}{2n}\\left|(v-b)-(e-b)\\frac{t_v-t_b}{t_e-t_b}\\right|",
        symbols:
          "b, v, e: 딥을 정하는 세 점의 순번, t: 축 위의 좌표, n: 점의 수",
        meaning:
          "딥은 세 점의 좌표만으로 정해지므로 그 세 점으로만 기울기가 흐릅니다.",
        derivation: [
          "두 점 b와 e를 이은 직선과 v에서의 누적 개수 차이가 딥입니다.",
          "이 식을 t_b, t_v, t_e로 미분하고, t = z·p이므로 좌표에는 축을, 축에는 좌표를 곱해 넘깁니다.",
        ],
      },
      {
        title: "소속의 경계",
        tex: "T=\\tfrac12\\bigl(\\max I_{\\text{left}}+\\min I_{\\text{right}}\\bigr)",
        symbols:
          "I: 한 군집의 점이 가장 빽빽한 구간, left와 right: 축에서 왼쪽과 오른쪽 군집",
        meaning: "두 봉우리의 마주 보는 끝에서 같은 거리에 선을 긋습니다.",
        derivation: [
          "평균의 가운데를 쓰면 넓게 퍼진 군집이 손해를 봅니다.",
          "봉우리 구간은 딥을 잴 때 함께 나오므로 따로 계산하지 않아도 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "축 위의 두 군집 {0, 1}과 {10, 11}",
      steps: [
        "각 군집은 점이 두 개뿐이라 봉우리가 하나이고 딥은 0입니다.",
        "합치면 누적 개수가 1에서 10 사이에 멈춰 있어 딥이 0.225로, 최댓값 0.25에 가깝습니다.",
        "손실은 ½(0+0) − 0.225 = −0.225입니다. 두 군집을 더 떼어 놓으면 −0.25에 다가갑니다.",
        "군집이 {0, 1, 2}와 {10, 11, 12}라면 봉우리 구간을 가운데 값 1과 11로 보아 경계는 6입니다.",
      ],
    },
    parameters: [
      {
        key: "gamma",
        effect:
          "0이면 복원만 배우고, 크면 골짜기를 만드느라 복원이 나빠집니다.",
        experiment: "0과 1에서 짝의 평균 딥이 어떻게 달라지는지 보세요.",
      },
      {
        key: "k",
        effect: "축의 수가 K의 제곱에 비례해 늘어납니다.",
        experiment: "K를 6으로 올려 한 집단 안에도 골짜기가 생기는지 보세요.",
      },
      width,
      pretraining,
    ],
    complexity: {
      theory: "O(E·n·W + E·K·n log n)",
      implementation:
        "군집 하나가 축 K−1개에 나오므로 정렬할 좌표는 모두 (K−1)n개입니다.",
      space: "O(W + nK + K²m)",
      cost: "K가 크면 축과 정렬이 늘고, 작으면 신경망 계산이 대부분입니다.",
    },
    implementation: [
      small,
      network,
      "ClustPy 저자 구현을 따라 각 딥의 기울기에 아직 남은 거리(군집 하나는 2D, 합친 것은 1−4D)를 곱합니다. 위 식의 손실과 방향은 같고 다 된 짝은 덜 밉니다.",
      "작은 군집의 세 배가 넘는 군집은 그만큼만 뽑아 재고, 묶음 안에 10행보다 적은 군집은 건너뜁니다. 자료가 적으면 이 기준도 낮춥니다.",
      "봉우리 구간은 자료를 거울처럼 이어 붙여 찾습니다. 그대로 재면 한쪽 꼬리에서 구간이 너무 일찍 끝납니다.",
    ],
    comparison: [
      {
        other: "DipDECK",
        difference:
          "DipDECK은 딥을 군집을 합칠지 정하는 데 쓰고 K를 줄이지만, DipEncoder는 K를 정해 두고 딥 자체를 키우도록 신경망을 고칩니다.",
      },
      {
        other: "DEC",
        difference:
          "DEC는 중심으로 당겨 둥근 군집을 만들지만, 여기에는 중심이 없고 군집 사이가 비기만 하면 됩니다.",
      },
    ],
    references: [
      {
        title:
          "Leiber, Bauer, Neumayr, Plant & Böhm (2022), The DipEncoder: Enforcing Multimodality in Autoencoders",
        url: "https://doi.org/10.1145/3534678.3539407",
        note: "원 논문",
      },
      clustpy,
    ],
    preset: "blobs",
    events: ["initialize", "prototype", "test", "assign", "finish"],
    advanced: [
      "딥은 세 점으로만 기울기를 보내므로 한 번의 갱신은 거칩니다. 묶음을 바꿔 가며 여러 번 고쳐야 매끄러워집니다.",
      "딥이 큰 것은 학습이 그렇게 만들었기 때문이기도 합니다. 높은 딥을 군집이 정말 있다는 증거로 쓰면 안 됩니다.",
    ],
  },
  "ACe/DeC": {
    purpose:
      "잠재 공간을 군집을 가르는 축과 모두가 공유하는 축으로 나눕니다. 군집과 무관한 변화를 억지로 없애지 않고 따로 담아 둡니다.",
    analogy:
      "악보에서 곡마다 다른 가락과 어느 곡에나 있는 빠르기 변화를 다른 줄에 옮겨 적고, 가락 줄만 보고 곡을 나누는 것과 같습니다.",
    operations: [
      {
        title: "사전 학습",
        input: "표준화한 행",
        calculation: "잠재 차원으로 줄였다가 되살리게 합니다.",
        output: "잠재 좌표 z",
      },
      {
        title: "돌리기와 나누기",
        input: "잠재 좌표",
        calculation:
          "행렬 V로 공간을 돌리고, 축마다 중심 K개가 하나보다 얼마나 나은지로 비율 β를 정합니다.",
        output: "돌린 좌표와 축마다 β",
      },
      {
        title: "두 공간의 손실",
        input: "돌린 좌표, 군집 중심 K개, 공통 중심 하나",
        calculation:
          "군집 축에서는 자기 중심까지, 공통 축에서는 하나뿐인 중심까지의 거리를 잽니다.",
        output: "군집 손실",
      },
      {
        title: "함께 갱신",
        input: "군집 손실과 복원 오차",
        calculation: "신경망, V, β를 함께 고치고 중심은 평균 쪽으로 옮깁니다.",
        output: "새 좌표, 축의 역할, 중심",
      },
      {
        title: "소속",
        input: "군집 축의 좌표",
        calculation: "β로 무게를 준 거리에서 가장 가까운 중심을 고릅니다.",
        output: "군집 번호",
      },
    ],
    equations: [
      {
        title: "두 공간의 손실",
        tex: "L_c=\\frac{1}{2n}\\sum_i\\sum_j\\beta_{cj}^2(r_{ij}-\\mu_{s_i j})^2+\\beta_{sj}^2(r_{ij}-m_j)^2",
        symbols:
          "r = Vᵀz: 돌린 좌표, μ: 자기 군집의 중심, m: 공통 중심, β_c와 β_s: 축 j를 군집 쪽과 공통 쪽이 맡는 비율",
        meaning:
          "축마다 K개로 설명할지 하나로 설명할지 저울질하는 K-평균입니다.",
        derivation: [
          "두 비율은 소프트맥스로 합이 1이 됩니다.",
          "중심이 K개일 때 훨씬 잘 맞는 축은 β_c가 커지고, 차이가 없는 축은 반반에 머뭅니다.",
        ],
      },
      {
        title: "가장 좋은 비율",
        tex: "\\beta_{cj}=\\frac{S_j}{S_j+C_j}",
        symbols:
          "S_j: 축 j에서 공통 중심까지 거리 제곱의 합, C_j: 자기 군집 중심까지 거리 제곱의 합",
        meaning: "군집으로 나누면 많이 줄어드는 축일수록 1에 가깝습니다.",
        derivation: [
          "축 하나의 손실 β²C + (1−β)²S를 β로 미분하면 2βC − 2(1−β)S입니다.",
          "0으로 두고 풀면 위의 비율이 나옵니다.",
        ],
      },
      {
        title: "복원",
        tex: "L_r=\\frac{1}{nd}\\sum_i\\lVert x_i-g(VV^{\\top}f(x_i))\\rVert^2",
        symbols: "f: 줄이는 신경망, g: 복원하는 신경망, V: 돌리는 행렬",
        meaning:
          "V가 공간을 찌그러뜨리면 VVᵀ가 원래 좌표를 돌려주지 못해 손실이 커집니다.",
        derivation: [
          "V가 순수한 회전이면 VVᵀ는 아무것도 바꾸지 않습니다.",
          "회전 조건을 따로 걸지 않아도 복원 오차가 V를 회전 가까이에 붙잡습니다.",
        ],
      },
    ],
    numerical: {
      title: "축 두 개, 좌표 (1, 2), 중심은 모두 원점",
      steps: [
        "첫 축에서 공통 중심까지 제곱합이 9, 군집 중심까지가 1이면 β는 9/(9+1) = 0.9입니다.",
        "둘째 축은 두 값이 같아 β가 0.5입니다. 군집 정보가 없는 축입니다.",
        "손실은 ½(0.9²·1² + 0.1²·1² + 0.5²·2² + 0.5²·2²) = ½(0.81+0.01+1+1) = 1.41입니다.",
      ],
    },
    parameters: [
      {
        key: "lambda",
        effect: "크면 군집 축이 더 뭉치지만 자세한 정보가 사라집니다.",
        experiment: "0.1과 5에서 학습 손실과 군집 축의 퍼짐을 비교하세요.",
      },
      width,
      {
        key: "k",
        effect: "K가 크면 군집을 가르는 데 필요한 축도 늘어납니다.",
        experiment: "K를 2와 3으로 바꿔 군집 축의 수를 비교하세요.",
      },
      pretraining,
    ],
    complexity: {
      theory: "O(E·n·(W + m² + Km))",
      implementation: "m은 잠재 차원입니다. 회전에 m², 거리에 Km이 듭니다.",
      space: "O(W + nK + m²)",
      cost: "잠재 차원이 작으면 대부분 신경망 계산입니다.",
    },
    implementation: [
      small,
      network,
      "돌리기와 나누기는 잠재 좌표를 고정한 채 다섯 번 새로 시작해 손실이 가장 작은 것을 씁니다.",
      "중심은 ClustPy 구현처럼 최근에 받은 점의 수로 속도를 정해 옮깁니다. 한 바퀴 동안 점을 못 받은 중심은 가장 외딴 점으로 보냅니다.",
      "첫 비율은 위 식의 최솟값을 씁니다. ClustPy는 제곱합 대신 그 제곱의 비율을 써서 더 치우친 값에서 시작합니다.",
      "화면에는 군집 비율이 가장 큰 두 축만 그립니다.",
    ],
    comparison: [
      {
        other: "DCN",
        difference:
          "DCN은 모든 축을 중심으로 당겨 군집과 무관한 변화까지 줄이지만, ACe/DeC는 그런 변화를 공통 축에 남깁니다.",
      },
      {
        other: "IDEC",
        difference:
          "IDEC는 복원 손실로 정보가 사라지는 것을 늦출 뿐, 어느 축이 군집과 무관한지 알려 주지 않습니다.",
      },
    ],
    references: [
      {
        title:
          "Miklautz, Bauer, Mautz, Tschiatschek, Böhm & Plant (2021), Details (Don't) Matter: Isolating Cluster Information in Deep Embedded Spaces",
        url: "https://www.ijcai.org/proceedings/2021/389",
        note: "원 논문",
      },
      clustpy,
    ],
    preset: "anisotropic",
    events: ["initialize", "prototype", "dimension", "assign", "finish"],
    advanced: [
      "중심 K개는 하나보다 못할 수 없으므로 β_c는 대개 0.5 아래로 내려가지 않습니다. 0.5 근처면 공통 축으로 읽습니다.",
      "공통 축의 정보도 복원에 쓰이므로, 군집을 바꾸지 않고 공통 변화만 바꾼 행을 지어 볼 수 있습니다.",
    ],
  },
  SHADE: {
    purpose:
      "빽빽하게 이어진 점들이 끊기지 않도록 자료를 펼칩니다. 두 점 사이를 가장 촘촘히 건너는 길의 가장 긴 다리를 거리로 삼아 신경망에 가르칩니다.",
    analogy:
      "섬 사이의 거리를 직선이 아니라 징검다리의 가장 넓은 틈으로 재고, 그 틈이 넓은 섬만 멀리 떼어 새 지도를 그리는 것과 같습니다.",
    operations: [
      {
        title: "빽빽한 정도",
        input: "표준화한 행, 이웃 수",
        calculation: "자신을 포함해 정한 수의 이웃이 들어오는 거리를 잽니다.",
        output: "점마다 중심 거리",
      },
      {
        title: "밀도 연결 거리",
        input: "중심 거리와 점 사이 거리",
        calculation:
          "가장 짧은 다리부터 이어 나무를 만들고, 두 점이 처음 이어질 때의 다리 길이를 읽습니다.",
        output: "모든 점 짝의 거리",
      },
      {
        title: "신경망 학습",
        input: "밀도 연결 거리",
        calculation:
          "잠재 거리의 제곱이 이 거리와 같아지게 하면서 복원 오차도 줄입니다.",
        output: "잠재 좌표",
      },
      {
        title: "나무에서 군집 뽑기",
        input: "잠재 좌표로 다시 만든 나무",
        calculation:
          "작은 가지를 잘라 내고, 남은 가지 가운데 가장 안정된 것들을 고릅니다.",
        output: "군집과 잡음",
      },
    ],
    equations: [
      {
        title: "다리의 길이",
        tex: "d_m(x,y)=\\max\\{\\kappa(x),\\kappa(y),\\lVert x-y\\rVert\\}",
        symbols: "κ(x): 정한 수의 이웃이 들어오는 거리, d_m: 다리 길이",
        meaning: "가까이 있어도 주위가 성기면 다리가 길어집니다.",
        derivation: [
          "두 점이 같은 빽빽한 곳에 있으려면 둘 다 이웃이 충분하고 서로도 가까워야 합니다.",
          "세 조건을 모두 채우는 가장 작은 반지름이 최댓값입니다.",
        ],
      },
      {
        title: "밀도 연결 거리",
        tex: "d_{dc}(x,y)=\\min_{P:x\\to y}\\ \\max_{(u,v)\\in P} d_m(u,v)",
        symbols: "P: x에서 y로 가는 길, (u, v): 길 위의 다리 하나",
        meaning: "가장 좋은 길에서 건너야 하는 가장 긴 다리입니다.",
        derivation: [
          "모든 길을 볼 필요는 없습니다. 최소 신장 나무 위의 길이 항상 가장 좋은 길 가운데 하나입니다.",
          "그래서 두 점이 나무에서 처음 합쳐지는 높이만 읽으면 됩니다.",
        ],
      },
      {
        title: "손실",
        tex: "L=\\frac{1}{nd}\\sum_i\\lVert x_i-\\hat x_i\\rVert^2+\\frac{\\lambda}{n^2}\\sum_{i,j}\\bigl(\\lVert z_i-z_j\\rVert^2-d_{dc}(x_i,x_j)\\bigr)^2",
        symbols: "zᵢ: 잠재 좌표, x̂ᵢ: 되살린 행, λ: 밀도 손실 비중, d: 특성 수",
        meaning:
          "이어진 점은 잠재 공간에서도 가깝고, 빈 곳을 건너야 하는 점은 멀어집니다.",
        derivation: [
          "잠재 거리의 제곱을 목표에 맞추므로 거리 자체는 목표의 제곱근이 됩니다.",
          "초승달의 양 끝은 직선으로는 멀어도 다리는 짧으므로 가까이 옵니다.",
        ],
      },
      {
        title: "가지의 안정성",
        tex: "S(C)=|C|\\left(\\frac{1}{h_C}-\\frac{1}{h_{\\text{parent}}}\\right)",
        symbols:
          "h_C: 가지가 다시 갈라지거나 흩어지는 높이, h_parent: 가지가 생긴 높이, |C|: 점의 수",
        meaning: "많은 점이 넓은 범위에서 함께 버틴 가지일수록 큽니다.",
        derivation: [
          "높이의 역수는 밀도입니다. 가지가 살아 있는 밀도의 폭에 점의 수를 곱합니다.",
          "부모의 값이 자식들의 합보다 작으면 자식들을 군집으로 고릅니다.",
        ],
      },
    ],
    numerical: {
      title: "한 줄에 놓인 점 0, 1, 2, 6, 7과 이웃 수 2",
      steps: [
        "자신을 뺀 가장 가까운 이웃까지 모두 1이므로 중심 거리는 전부 1입니다.",
        "0과 2 사이는 1을 거쳐 가므로 가장 긴 다리가 1입니다. 직선거리 2보다 짧습니다.",
        "2와 6 사이는 피할 길이 없어 4이고, 0과 7 사이도 똑같이 4입니다.",
        "목표가 1인 두 점의 잠재 거리 제곱이 3이면 차이의 제곱은 4입니다. 네 짝 가운데 두 짝에 나타나므로 평균은 2입니다.",
      ],
    },
    parameters: [
      {
        key: "minPts",
        effect: "크면 성긴 곳의 다리가 길어지고 우연한 뭉침이 줄어듭니다.",
        experiment: "3과 15에서 군집 수를 비교하세요.",
      },
      {
        key: "minSize",
        effect: "작으면 우연히 생긴 틈마다 군집이 갈라집니다.",
        experiment: "5와 15에서 초승달이 몇 조각이 되는지 보세요.",
      },
      {
        key: "lambda",
        effect: "0이면 밀도 구조를 배우지 않고 복원만 합니다.",
        experiment: "0과 1에서 잠재 공간의 빈틈을 비교하세요.",
      },
      width,
    ],
    complexity: {
      theory: "O(n²d + E·n·(W + B))",
      implementation:
        "모든 짝의 거리를 한 번 저장합니다. B는 묶음 크기 60입니다.",
      space: "O(n² + W)",
      cost: "행이 많아지면 거리표가 메모리를 가장 많이 씁니다.",
    },
    implementation: [
      "논문은 이미지와 큰 표에 큰 신경망을 씁니다. 여기서는 수백 행에 작은 신경망을 씁니다. 이런 자료에서는 원본에 HDBSCAN을 바로 써도 비슷한 군집이 나올 때가 많습니다.",
      network,
      "저자 구현처럼 잠재 거리의 제곱을 목표와 비교하고, 사전 학습은 하지 않습니다.",
      "가지를 고르는 규칙은 HDBSCAN과 같습니다. 부모와 비교하는 값이 자식들이 이룰 수 있는 가장 큰 합입니다. ClustPy는 자식 자신의 값만 더하고, 다시 갈라지지 않는 가지를 버리기도 합니다.",
      "학습 중에 보이는 군집은 그때의 잠재 공간에서 미리 뽑아 본 것이며 학습에는 쓰이지 않습니다.",
    ],
    comparison: [
      {
        other: "HDBSCAN",
        difference:
          "같은 나무를 원본에서 바로 자르지만, SHADE는 그 나무의 거리를 신경망에 가르쳐 펼친 공간에서 다시 만듭니다.",
      },
      {
        other: "DCN",
        difference:
          "DCN은 중심 둘레의 둥근 군집을 만들고 K가 필요하지만, SHADE는 휘어진 군집도 이어진 채로 두고 K를 스스로 정합니다.",
      },
    ],
    references: [
      {
        title:
          "Beer, Weber, Miklautz, Leiber, Durani, Böhm & Plant (2024), SHADE: Deep Density-based Clustering",
        url: "https://arxiv.org/abs/2410.06265",
        note: "원 논문",
      },
      {
        title: "저자 저장소 (pasiweber/SHADE)",
        url: "https://github.com/pasiweber/SHADE",
        note: "저자가 공개한 코드 안내",
      },
      clustpy,
    ],
    preset: "moons",
    events: ["initialize", "mst", "embedding", "condense", "finish"],
    advanced: [
      "밀도 연결 거리는 두 군집 사이의 모든 짝에서 같은 값입니다. 그래서 군집은 점처럼 모이고 군집 사이만 벌어지려 합니다.",
      "세 점 사이에서 가장 큰 두 거리가 언제나 같습니다. 이런 거리는 나무로 정확히 나타낼 수 있어, 거리표와 나무가 같은 정보를 담습니다.",
    ],
  },
  ...latentModelLessons,
} satisfies Record<MoreId<"latent">, Lesson>;
