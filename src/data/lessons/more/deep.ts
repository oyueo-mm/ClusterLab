import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { deepTreeLessons } from "./deep-2";

const small =
  "논문은 이미지와 문서 수만 건에 큰 신경망을 씁니다. 여기서는 표 자료 수십~수백 행에 층 2~3개짜리 신경망을 써서 원리만 확인합니다. 이런 작은 자료에서는 표준화한 원본에 K-평균을 바로 써도 비슷한 답이 나올 때가 많습니다.";
const network =
  "신경망은 특성 수 → 은닉층 → 은닉층의 절반 → 잠재 차원이고 복원하는 쪽은 그 반대입니다. 활성 함수는 ReLU 대신 tanh, 최적화는 Adam, 묶음 크기는 32입니다.";
const pretraining = {
  key: "pretrainEpochs" as const,
  effect: "적으면 잠재 공간이 자료의 모양을 아직 담지 못합니다.",
  experiment: "0과 100을 비교해 첫 중심이 얼마나 다르게 놓이는지 보세요.",
};

export const deepLessons = {
  DEC: {
    purpose:
      "자료를 줄이는 신경망과 군집 중심을 함께 학습합니다. 지금 확실해 보이는 소속을 더 확실하게 만드는 쪽으로 점과 중심을 옮깁니다.",
    analogy:
      "반 편성을 임시로 해 두고, 잘 어울리는 학생부터 확신을 굳혀 가며 자리를 다시 잡는 일과 비슷합니다.",
    operations: [
      {
        title: "사전 학습",
        input: "표준화한 행",
        calculation:
          "값 일부를 0으로 가린 행을 두 수로 줄였다가 원래 행으로 되살리게 합니다.",
        output: "행마다 잠재 좌표 z",
      },
      {
        title: "첫 중심",
        input: "잠재 좌표",
        calculation: "K-평균을 스무 번 시작해 가장 좋은 결과를 고릅니다.",
        output: "중심 K개",
      },
      {
        title: "소속과 목표",
        input: "잠재 좌표, 중심",
        calculation:
          "가까울수록 큰 소속 확률 Q를 구하고, 제곱해서 더 뚜렷하게 만든 목표 P를 세웁니다.",
        output: "Q와 P",
      },
      {
        title: "신경망과 중심 갱신",
        input: "Q, P",
        calculation:
          "복원하는 절반은 버리고, Q가 P를 닮도록 줄이는 신경망과 중심을 함께 고칩니다.",
        output: "새 잠재 좌표와 새 중심",
      },
    ],
    equations: [
      {
        title: "소속 확률",
        tex: "q_{ij}=\\frac{(1+\\lVert z_i-\\mu_j\\rVert^2)^{-1}}{\\sum_{j'}(1+\\lVert z_i-\\mu_{j'}\\rVert^2)^{-1}}",
        symbols: "zᵢ: i번째 행의 잠재 좌표, μⱼ: j번째 중심",
        meaning: "중심에 가까울수록 큰 값을 갖는 부드러운 소속입니다.",
        derivation: [
          "거리 0에서 1, 멀어질수록 천천히 줄어드는 스튜던트 t 꼴로 가까움을 잽니다.",
          "중심 전체의 합으로 나누어 합을 1로 맞춥니다.",
        ],
      },
      {
        title: "목표 분포",
        tex: "p_{ij}=\\frac{q_{ij}^2/f_j}{\\sum_{j'}q_{ij'}^2/f_{j'}},\\qquad f_j=\\sum_i q_{ij}",
        symbols: "fⱼ: j번째 군집이 받은 소속의 합",
        meaning:
          "제곱은 큰 소속을 더 키우고, f로 나누면 큰 군집이 모두 가져가지 못합니다.",
        derivation: [
          "0.8과 0.2를 제곱하면 0.64와 0.04가 되어 비율이 4배에서 16배로 벌어집니다.",
          "군집 크기로 나눈 뒤 합이 1이 되게 맞춥니다.",
        ],
      },
      {
        title: "목적함수와 점이 받는 힘",
        tex: "L=\\mathrm{KL}(P\\Vert Q)=\\sum_{i,j}p_{ij}\\log\\frac{p_{ij}}{q_{ij}},\\quad \\frac{\\partial L}{\\partial z_i}=2\\sum_j\\frac{(p_{ij}-q_{ij})(z_i-\\mu_j)}{1+\\lVert z_i-\\mu_j\\rVert^2}",
        symbols: "KL: 두 분포의 차이, P는 고정한 값으로 둠",
        meaning:
          "목표가 지금보다 크면 그 중심으로 당겨지고, 작으면 밀려납니다.",
        derivation: [
          "P를 상수로 보면 L에서 움직이는 항은 −Σ p log q입니다.",
          "log q를 z로 미분하고 정리하면 p−q가 곱해진 힘만 남습니다.",
        ],
      },
    ],
    numerical: {
      title: "잠재 좌표 0과 2, 중심도 0과 2",
      steps: [
        "첫 점의 가까움은 1과 1/(1+4)=0.2입니다. 나누면 소속은 5/6과 1/6입니다.",
        "두 군집의 소속 합은 모두 1입니다. 제곱해서 맞추면 목표는 25/26과 1/26입니다.",
        "KL = 0.962·log(0.962/0.833) + 0.038·log(0.038/0.167) ≈ 0.081입니다. 소속을 0.833에서 0.962 쪽으로 올리도록 학습합니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "군집 수를 미리 정해야 하고, 틀린 K에도 확신은 높아집니다.",
        experiment: "K를 6으로 올려 한 집단이 억지로 갈라지는지 보세요.",
      },
      pretraining,
      {
        key: "epochs",
        effect: "길수록 점이 중심에 뭉쳐 원래의 모양을 잃습니다.",
        experiment:
          "40과 200을 비교해 군집 안의 퍼짐이 어떻게 줄어드는지 보세요.",
      },
      {
        key: "learningRate",
        effect: "크면 빨리 뭉치지만 틀린 첫 소속도 빨리 굳습니다.",
        experiment: "0.001과 0.03을 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(E·n·W + E·n·K)",
      implementation: "W는 가중치 수, E는 전체 학습 횟수입니다.",
      space: "O(W + nK)",
      cost: "시간의 대부분은 신경망의 순방향·역방향 계산입니다.",
    },
    implementation: [
      small,
      network,
      "논문은 층을 하나씩 쌓아 사전 학습하고 SGD를 씁니다. 여기서는 값의 20%를 가린 채 한꺼번에 학습하고 Adam을 씁니다.",
      "목표 P는 자료 전체를 훑을 때마다 새로 만듭니다. 소속 변화가 0.1% 아래면 멈추는 규칙은 쓰지 않습니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means는 좌표를 두고 중심만 옮기지만, DEC는 신경망을 고쳐 점의 좌표도 옮깁니다.",
      },
      {
        other: "IDEC",
        difference:
          "IDEC는 복원하는 절반을 남겨 점이 지나치게 뭉치지 않게 합니다.",
      },
    ],
    references: [
      {
        title:
          "Xie, Girshick & Farhadi (2016), Unsupervised Deep Embedding for Clustering Analysis",
        url: "https://proceedings.mlr.press/v48/xieb16.html",
        note: "원 논문",
      },
      {
        title: "저자 구현 (piiswrong/dec)",
        url: "https://github.com/piiswrong/dec",
        note: "원 저자 코드",
      },
    ],
    preset: "blobs",
    events: ["initialize", "prototype", "assign", "extract", "finish"],
    advanced: [
      "P가 Q에서 나오므로 스스로 만든 답을 따라 배웁니다. 첫 군집이 틀리면 고칠 근거가 없습니다.",
      "KL만 줄이면 모든 점을 중심 몇 개로 옮기는 신경망도 좋은 답이 됩니다. 확신이 높다고 군집이 맞는 것은 아닙니다.",
    ],
  },
  IDEC: {
    purpose:
      "군집을 뚜렷하게 만들면서 원본을 되살리는 능력도 지킵니다. DEC에 복원 손실을 남겨 잠재 공간이 망가지는 것을 막습니다.",
    analogy:
      "책을 주제별로 다시 꽂되, 어느 책이 어디서 왔는지 알 수 있게 목록도 계속 맞춰 두는 일과 같습니다.",
    operations: [
      {
        title: "사전 학습",
        input: "표준화한 행",
        calculation: "값 일부를 가린 행에서 원래 행을 되살리게 합니다.",
        output: "줄이는 신경망과 복원하는 신경망",
      },
      {
        title: "첫 중심",
        input: "잠재 좌표",
        calculation: "K-평균으로 중심을 정합니다.",
        output: "중심 K개",
      },
      {
        title: "두 손실 더하기",
        input: "복원 오차, 소속 Q와 목표 P",
        calculation: "복원 오차에 KL 차이를 γ배로 더합니다.",
        output: "하나의 손실",
      },
      {
        title: "함께 갱신",
        input: "손실의 기울기",
        calculation: "두 신경망과 중심을 한 번에 고칩니다.",
        output: "뚜렷하지만 되살릴 수 있는 잠재 공간",
      },
    ],
    equations: [
      {
        title: "목적함수",
        tex: "L=\\frac{1}{nd}\\sum_i\\lVert x_i-g(f(x_i))\\rVert^2+\\gamma\\,\\mathrm{KL}(P\\Vert Q)",
        symbols:
          "f: 줄이는 신경망, g: 복원하는 신경망, γ: 군집 손실 비중, d: 특성 수",
        meaning: "되살리기와 군집 만들기를 저울질합니다.",
        derivation: [
          "KL만 있으면 서로 다른 행을 같은 자리로 보내도 벌이 없습니다.",
          "복원 오차는 구별되던 행이 겹치면 커지므로 그런 이동을 막습니다.",
        ],
      },
      {
        title: "잠재 좌표가 받는 기울기",
        tex: "\\frac{\\partial L}{\\partial z_i}=\\frac{\\partial L_r}{\\partial z_i}+2\\gamma\\sum_j\\frac{(p_{ij}-q_{ij})(z_i-\\mu_j)}{1+\\lVert z_i-\\mu_j\\rVert^2}",
        symbols: "L_r: 복원 오차, μⱼ: j번째 중심, zᵢ: 잠재 좌표",
        meaning: "복원 쪽 힘과 군집 쪽 힘의 합이 신경망으로 전해집니다.",
        derivation: [
          "두 손실이 더해지므로 기울기도 더해집니다.",
          "복원 쪽 기울기는 복원 신경망을 거슬러 z까지 내려옵니다.",
        ],
      },
    ],
    numerical: {
      title: "값이 하나인 행 x=2, 복원값 1.5",
      steps: [
        "복원 오차는 (2−1.5)² = 0.25입니다.",
        "잠재 좌표 0과 2, 중심 0과 2에서 KL 차이는 0.081입니다.",
        "γ=0.1이면 손실은 0.25 + 0.1×0.081 ≈ 0.258입니다. 복원이 훨씬 크게 작용합니다.",
      ],
    },
    parameters: [
      {
        key: "gamma",
        effect: "0이면 군집을 배우지 않고, 크면 DEC처럼 점이 뭉칩니다.",
        experiment: "0, 0.1, 2에서 복원 오차와 평균 확신을 함께 비교하세요.",
      },
      {
        key: "k",
        effect: "잠재 공간에 놓을 중심의 수입니다.",
        experiment: "실제 집단보다 큰 K에서 어떤 집단이 갈라지는지 보세요.",
      },
      pretraining,
    ],
    complexity: {
      theory: "O(E·n·W + E·n·K)",
      implementation: "DEC보다 복원 신경망을 한 번 더 지납니다.",
      space: "O(W + nK)",
      cost: "같은 횟수라면 DEC의 약 두 배입니다.",
    },
    implementation: [
      small,
      network,
      "목표 P는 자료 전체를 훑을 때마다 새로 만들고, 정한 횟수를 모두 학습합니다.",
    ],
    comparison: [
      {
        other: "DEC",
        difference:
          "DEC는 사전 학습이 끝나면 복원을 그만두고, IDEC는 끝까지 함께 줄입니다.",
      },
      {
        other: "Deep K-Means (DKM)",
        difference:
          "둘 다 복원을 남기지만 DKM은 목표 분포 없이 중심까지의 거리를 직접 줄입니다.",
      },
    ],
    references: [
      {
        title:
          "Guo, Gao, Liu & Yin (2017), Improved Deep Embedded Clustering with Local Structure Preservation",
        url: "https://www.ijcai.org/proceedings/2017/243",
        note: "원 논문",
      },
      {
        title: "저자 구현 (XifengGuo/IDEC)",
        url: "https://github.com/XifengGuo/IDEC",
        note: "γ=0.1, Adam, 평균 제곱 오차",
      },
    ],
    preset: "blobs",
    events: ["initialize", "prototype", "assign", "refine", "finish"],
    advanced: [
      "복원 오차는 특성 수로 나눈 평균이므로, 같은 γ라도 자료의 척도와 특성 수에 따라 세기가 달라집니다.",
      "복원은 군집과 상관없는 특성도 지키려 합니다. 쓸모없는 특성이 많으면 오히려 방해가 됩니다.",
    ],
  },
  VaDE: {
    purpose:
      "자료가 정규분포 K개 중 하나에서 생겨났다고 보고 그 과정을 신경망으로 배웁니다. 군집을 고르고, 잠재 좌표를 뽑고, 원본을 그리는 순서입니다.",
    analogy:
      "화가 K명의 작품이 섞여 있을 때, 누가 어떤 화풍으로 그렸는지 거꾸로 알아내는 문제와 같습니다.",
    operations: [
      {
        title: "사전 학습",
        input: "표준화한 행",
        calculation: "행을 줄였다가 되살리는 신경망을 먼저 학습합니다.",
        output: "잠재 좌표",
      },
      {
        title: "혼합 분포 놓기",
        input: "잠재 좌표",
        calculation:
          "K-평균에서 시작해 소속 확률과 정규분포를 번갈아 고칩니다.",
        output: "비중 π, 평균 μ, 분산 σ²",
      },
      {
        title: "흔들어 뽑기",
        input: "점마다 평균 m과 퍼짐 s",
        calculation: "m에 s만큼 흔든 잡음을 더해 z를 뽑고 원본을 되살립니다.",
        output: "복원 오차와 소속 확률 γ",
      },
      {
        title: "하한 높이기",
        input: "복원 오차, 혼합 분포와의 차이",
        calculation: "신경망과 π, μ, σ²를 한 번에 고칩니다.",
        output: "소속 확률이 가장 큰 군집",
      },
    ],
    equations: [
      {
        title: "소속 확률",
        tex: "\\gamma_c=\\frac{\\pi_c\\,\\mathcal N(z;\\mu_c,\\sigma_c^2)}{\\sum_{c'}\\pi_{c'}\\,\\mathcal N(z;\\mu_{c'},\\sigma_{c'}^2)}",
        symbols:
          "π_c: 군집 비중, μ_c·σ_c²: 군집의 평균과 분산, z: 뽑은 잠재 좌표",
        meaning: "z가 어느 정규분포에서 나왔는지의 확률입니다.",
        derivation: [
          "군집을 고를 확률과 거기서 z가 나올 확률을 곱합니다.",
          "베이즈 정리에 따라 모든 군집의 합으로 나눕니다.",
        ],
      },
      {
        title: "줄이는 값 (음의 하한)",
        tex: "-\\mathcal L=\\frac{\\lVert x-\\hat x\\rVert^2}{2\\sigma_x^2}+\\sum_c\\gamma_c\\Big[\\tfrac12\\sum_j\\Big(\\log\\sigma_{cj}^2+\\tfrac{s_j^2+(m_j-\\mu_{cj})^2}{\\sigma_{cj}^2}\\Big)+\\log\\tfrac{\\gamma_c}{\\pi_c}\\Big]-\\tfrac12\\sum_j(1+\\log s_j^2)",
        symbols:
          "m, s²: 신경망이 낸 평균과 분산, σ_x²: 복원 분산 0.1, x̂: 복원값",
        meaning:
          "원본을 잘 되살리면서 점의 분포가 어느 군집 분포에 가깝도록 만듭니다.",
        derivation: [
          "log p(x)에 옌센 부등식을 쓰면 E[log p(x,z,c) − log q(z,c|x)]라는 하한이 나옵니다.",
          "정규분포끼리의 기댓값을 풀면 제곱 거리와 분산의 비가 남습니다.",
          "x와 상관없는 상수는 줄여 적었습니다.",
        ],
      },
    ],
    numerical: {
      title: "z=1, 비중이 같은 정규분포 N(0,1)과 N(3,1)",
      steps: [
        "지수는 −1²/2 = −0.5와 −2²/2 = −2입니다. 소속은 1/(1+e^{−1.5}) ≈ 0.818과 0.182입니다.",
        "m=1, s²=1이면 거리 항은 0.818×0.5 + 0.182×2 ≈ 0.774입니다.",
        "비중 항은 log 2 − 0.475 ≈ 0.218이고, 분산 항은 s²와 σ²가 같아 서로 지워집니다. 합은 약 0.992입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "정규분포의 수입니다. 남는 분포는 비중이 줄거나 한 집단을 나눠 갖습니다.",
        experiment: "K를 6으로 두고 비중 막대를 보세요.",
      },
      pretraining,
      {
        key: "epochs",
        effect: "길수록 점의 퍼짐과 군집의 퍼짐이 서로 맞춰집니다.",
        experiment: "20과 150에서 점의 평균 퍼짐을 비교하세요.",
      },
      {
        key: "hidden",
        effect: "작으면 되살리지 못하고, 크면 적은 자료를 외웁니다.",
        experiment: "4와 32를 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(E·n·W + E·n·K)",
      implementation: "행마다 표본 하나를 뽑아 기댓값을 어림합니다.",
      space: "O(W + nK)",
      cost: "IDEC와 비슷합니다.",
    },
    implementation: [
      small,
      network,
      "복원 분산을 0.1로 고정합니다. 이 값이 작을수록 군집보다 복원을 중요하게 봅니다.",
      "점의 첫 퍼짐은 가장 좁은 군집 분산의 10분의 1로 둡니다. 저자 코드와 달리 학습률은 줄이지 않습니다.",
      "소속 확률을 지나는 기울기까지 모두 계산합니다. 화면의 좌표는 흔들기 전 평균 m입니다.",
    ],
    comparison: [
      {
        other: "GMM",
        difference:
          "GMM은 원본 공간에, VaDE는 함께 배운 잠재 공간에 정규분포를 놓습니다.",
      },
      {
        other: "DEC",
        difference:
          "DEC는 소속만 정하고, VaDE는 자료가 생기는 과정을 배워 새 행도 만들 수 있습니다.",
      },
    ],
    references: [
      {
        title:
          "Jiang, Zheng, Tan, Tang & Zhou (2017), Variational Deep Embedding",
        url: "https://www.ijcai.org/proceedings/2017/273",
        note: "원 논문",
      },
      {
        title: "저자 구현 (slim1017/VaDE)",
        url: "https://github.com/slim1017/VaDE",
        note: "손실과 초기화",
      },
    ],
    preset: "anisotropic",
    events: [
      "initialize",
      "prototype",
      "assign",
      "expectation",
      "maximization",
      "finish",
    ],
    advanced: [
      "사전 학습 없이 시작하면 모든 점이 한 정규분포로 모이는 나쁜 해에 빠지기 쉽습니다.",
      "표본을 뽑아 어림하므로 손실은 매번 조금씩 흔들립니다.",
    ],
  },
  DeepCluster: {
    purpose:
      "군집 번호를 임시 정답으로 삼아 신경망을 학습하고 다시 묶기를 되풀이합니다. 정답 없이도 분류기처럼 특징을 배우려는 방법입니다.",
    analogy:
      "이름 모를 식물을 대충 나눠 놓고, 그 구분을 외우며 볼 줄 알게 된 눈으로 다시 나누는 일과 같습니다.",
    operations: [
      {
        title: "특징 뽑기",
        input: "표준화한 행",
        calculation:
          "신경망의 출력을 서로 상관없는 축으로 돌려 크기를 맞추고, 길이를 1로 만듭니다.",
        output: "행마다 특징",
      },
      {
        title: "묶기",
        input: "특징",
        calculation:
          "K-평균으로 나눕니다. 빈 군집은 다른 중심 옆으로 옮깁니다.",
        output: "임시 정답",
      },
      {
        title: "분류기 새로 놓기",
        input: "임시 정답",
        calculation:
          "번호의 뜻이 매번 바뀌므로 마지막 분류기를 처음부터 다시 만듭니다.",
        output: "초기화한 분류기",
      },
      {
        title: "정답 맞히기",
        input: "군집마다 같은 수로 뽑은 행",
        calculation: "작은 잡음을 더한 행으로 임시 정답을 맞히게 학습합니다.",
        output: "고친 신경망",
      },
    ],
    equations: [
      {
        title: "묶기",
        tex: "\\min_{C,\\,y}\\frac1n\\sum_{i=1}^n\\lVert \\phi(f_\\theta(x_i))-c_{y_i}\\rVert^2",
        symbols: "f_θ: 신경망, φ: 크기 맞추기, c: 중심, yᵢ: 임시 정답",
        meaning: "지금 특징에서 K-평균으로 정답을 만듭니다.",
        derivation: [
          "신경망은 고정하고 소속과 중심만 번갈아 구합니다.",
          "얻은 번호 y만 다음 단계로 넘기고 중심은 버립니다.",
        ],
      },
      {
        title: "분류 손실",
        tex: "\\min_{\\theta,W}-\\frac1n\\sum_{i=1}^n\\log\\frac{\\exp(W_{y_i}^{\\top}f_\\theta(x_i))}{\\sum_k\\exp(W_k^{\\top}f_\\theta(x_i))}",
        symbols: "W: 새로 만든 분류기의 가중치, θ: 신경망의 가중치",
        meaning: "임시 정답을 맞히도록 신경망과 분류기를 고칩니다.",
        derivation: [
          "점수에 소프트맥스를 씌워 군집마다 확률로 바꿉니다.",
          "정답 확률의 로그에 음수를 붙입니다. 기울기는 확률에서 정답 표시를 뺀 값입니다.",
        ],
      },
    ],
    numerical: {
      title: "군집 두 개, 점수 log 3과 0",
      steps: [
        "확률은 3/(3+1)=0.75와 0.25입니다.",
        "정답이 첫 군집이면 손실은 −log 0.75 ≈ 0.288입니다.",
        "점수의 기울기는 0.75−1=−0.25와 0.25입니다. 첫 점수를 올리고 둘째 점수를 내립니다.",
        "군집 크기가 3과 1이어도 40번 뽑으면 20번씩 나옵니다. 큰 군집만 맞히는 꼼수를 막습니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "논문은 실제 종류보다 훨씬 많은 군집이 특징 학습에 좋다고 보고합니다.",
        experiment: "4와 10에서 직전 군집과 일치하는 정도를 비교하세요.",
      },
      {
        key: "iterations",
        effect:
          "길면 지금의 임시 정답을 외워 다음 군집이 거의 바뀌지 않습니다.",
        experiment: "1과 20을 비교하세요.",
      },
      {
        key: "latent",
        effect: "특징이 많으면 정보가 늘지만 잡음 축도 같은 크기로 키웁니다.",
        experiment: "2, 4, 10을 비교하세요.",
      },
      {
        key: "epochs",
        effect: "다시 묶는 횟수입니다.",
        experiment: "5와 40에서 일치하는 정도가 얼마나 오르내리는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(E·n·W + R·n·K·m)",
      implementation: "R은 다시 묶는 횟수, m은 특징 수입니다.",
      space: "O(W + nm)",
      cost: "큰 자료에서는 전체 특징을 뽑아 묶는 단계가 학습 시간의 상당 부분을 차지합니다.",
    },
    implementation: [
      "원래는 이미지와 합성곱 신경망을 위한 방법입니다. 학습 전 합성곱 신경망도 이미지의 구조를 조금 담는다는 점이 출발점인데, 표 자료의 작은 신경망에는 그런 이점이 없습니다.",
      "자르기와 뒤집기 대신 표준편차의 0.1배 잡음을 더합니다. 바꿔도 뜻이 같다는 정보가 훨씬 약합니다.",
      "신경망은 특성 수 → 은닉층 → 특징 수이고, SGD 대신 Adam을 씁니다. 행이 적어 한 번 묶을 때마다 여러 번 훑습니다.",
      "그래서 시드에 따라 결과가 크게 달라지고, 원본에 K-평균을 바로 쓴 것보다 나쁠 때도 많습니다.",
      "색이 뒤바뀌지 않게 새 군집 번호를 직전 군집과 가장 많이 겹치는 번호로 바꿉니다. 계산에는 영향이 없습니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means는 특징을 고정하고, 딥클러스터는 묶을 때마다 특징을 다시 배웁니다.",
      },
      {
        other: "DEC",
        difference:
          "DEC는 부드러운 소속과 복원 사전 학습을 쓰고, 딥클러스터는 번호 하나와 분류 손실만 씁니다.",
      },
    ],
    references: [
      {
        title:
          "Caron, Bojanowski, Joulin & Douze (2018), Deep Clustering for Unsupervised Learning of Visual Features",
        url: "https://arxiv.org/abs/1807.05520",
        note: "원 논문",
      },
      {
        title: "저자 구현 (facebookresearch/deepcluster)",
        url: "https://github.com/facebookresearch/deepcluster",
        note: "특징 전처리와 K-평균",
      },
    ],
    preset: "blobs",
    events: ["initialize", "assign", "prototype", "finish"],
    advanced: [
      "모든 행을 한 군집에 넣으면 정답 맞히기가 너무 쉬워집니다. 빈 군집 채우기와 고른 표본 뽑기가 이를 막습니다.",
      "직전 군집과 비슷해지는 것은 안정됐다는 뜻일 뿐, 옳다는 뜻은 아닙니다.",
    ],
  },
  ...deepTreeLessons,
} satisfies Record<MoreId<"deep">, Lesson>;
