import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { modelsMapLessons } from "./models-2";

const series = (rows: number[][]) => ({
  kind: "timeseries" as const,
  series: rows.map((values, i) => ({
    id: `시계열 ${i + 1}`,
    times: values.map((_, t) => t),
    values,
  })),
});
const restarts = {
  key: "runs" as const,
  effect: "적으면 덜 좋은 풀이에서 멈춘 결과가 남을 수 있습니다.",
  experiment: "1로 낮추고 시드를 바꾸어 결과가 흔들리는지 보세요.",
};

export const modelsLessons = {
  "HMM Clustering": {
    purpose:
      "움직이는 방식이 같은 시계열끼리 묶습니다. 시계열은 보이지 않는 상태를 오가며 값을 내놓는다고 보고, 상태의 높이와 옮겨 가는 확률이 비슷한 것을 한 군집으로 봅니다.",
    analogy:
      "두 사람이 같은 두 방을 오가더라도 한 사람은 방마다 오래 머물고 다른 사람은 쉴 새 없이 오갑니다. 어느 시각에 어느 방에 있었는지가 아니라 이 버릇으로 사람을 나눕니다.",
    operations: [
      {
        title: "하나씩 배우기",
        input: "시계열 하나, 상태 수 M",
        calculation:
          "상태마다의 평균과 퍼짐, 상태 사이를 옮겨 가는 확률을 바움-웰치 방법으로 맞춥니다.",
        output: "시계열마다 모형 하나",
      },
      {
        title: "바꿔 끼워 비교하기",
        input: "시계열 n개, 모형 n개",
        calculation:
          "i번 시계열이 j번 모형에서 나올 로그확률과 그 반대를 평균 내고 부호를 바꿉니다.",
        output: "시계열 사이의 거리표",
      },
      {
        title: "K개 무리로 합치기",
        input: "거리표",
        calculation:
          "두 무리에서 가장 먼 짝의 거리가 가장 작은 무리끼리 합칩니다.",
        output: "첫 군집, 군집마다 모형 하나",
      },
      {
        title: "소속 확률 구하기",
        input: "모형 K개, 군집의 비율",
        calculation:
          "시계열 전체가 각 모형에서 나올 확률에 비율을 곱해 비교합니다.",
        output: "시계열마다 소속 확률",
      },
      {
        title: "모형 고치기",
        input: "소속 확률",
        calculation:
          "모든 시계열을 소속 확률만큼만 세어 바움-웰치 갱신을 한 번 합니다.",
        output: "새 모형과 새 비율",
      },
    ],
    equations: [
      {
        title: "앞에서부터 더하는 확률",
        tex: "\\alpha_1(s)=\\pi_s\\,b_s(x_1),\\qquad \\alpha_t(s)=b_s(x_t)\\sum_{q}\\alpha_{t-1}(q)\\,a_{qs}",
        symbols:
          "π_s: 상태 s에서 시작할 확률, a_qs: 상태 q에서 s로 갈 확률, b_s(x): 상태 s가 값 x를 낼 확률밀도",
        meaning:
          "상태의 모든 길을 하나씩 세지 않고도 시계열의 확률을 구합니다. 마지막 α를 모두 더하면 됩니다.",
        derivation: [
          "길의 수는 M의 T제곱이라 모두 더할 수 없습니다.",
          "시각 t에 상태 s로 들어오는 길은 바로 앞의 상태 q만 다르므로, 앞까지의 합을 재사용합니다.",
          "값이 매우 작아지므로 시각마다 합을 1로 맞추고 그 합의 로그를 따로 더합니다.",
        ],
      },
      {
        title: "시계열 사이의 거리",
        tex: "d_{ij}=-\\tfrac12\\left[\\frac{\\log p(x_i\\mid\\theta_j)}{T_i}+\\frac{\\log p(x_j\\mid\\theta_i)}{T_j}\\right]",
        symbols: "θ_j: j번 시계열만 보고 배운 모형, T_i: i번 시계열의 길이",
        meaning: "서로의 모형으로도 잘 설명되면 가깝습니다.",
        derivation: [
          "한쪽의 로그확률만 쓰면 i에서 j와 j에서 i의 값이 다르므로 평균을 냅니다.",
          "긴 시계열은 로그확률이 저절로 작아지므로 길이로 나눕니다.",
        ],
      },
      {
        title: "모형들의 혼합",
        tex: "r_{ik}=\\frac{w_k\\,p(x_i\\mid\\theta_k)}{\\sum_l w_l\\,p(x_i\\mid\\theta_l)}",
        symbols: "w_k: 군집 k의 비율, θ_k: 군집 k의 모형, r_ik: 소속 확률",
        meaning:
          "소속은 시각마다가 아니라 시계열 하나에 한 번 정해집니다. 긴 시계열일수록 소속 확률이 0이나 1에 가까워집니다.",
        derivation: [
          "베이즈 정리로 소속 확률을 구합니다.",
          "군집 k의 모형은 시계열 i에서 센 상태와 이동의 수에 r_ik를 곱해 더한 값으로 고칩니다. 이 갱신은 전체 로그우도를 낮추지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "값 두 개 (0, 2)는 어느 모형에서 나왔을까",
      steps: [
        "두 모형 모두 상태의 평균이 0과 2, 분산이 1이고 시작은 반반입니다. 첫 모형은 0.9의 확률로 머물고 둘째는 0.9의 확률로 옮겨 갑니다.",
        "평균과 2만큼 떨어진 값의 밀도는 평균에 있는 값의 e⁻² = 0.1353배입니다. 두 밀도에 공통인 1/2π = 0.1592는 마지막에 곱합니다.",
        "머무는 모형: (0.5×0.9 + 0.0677×0.1)×0.1353 + (0.5×0.1 + 0.0677×0.9) = 0.1727이고, 0.1592를 곱하면 0.0275입니다.",
        "옮겨 가는 모형: (0.5×0.1 + 0.0677×0.9)×0.1353 + (0.5×0.9 + 0.0677×0.1) = 0.4718이고, 0.1592를 곱하면 0.0751입니다.",
        "군집의 비율이 같다면 옮겨 가는 모형의 소속 확률은 0.4718 / (0.1727 + 0.4718) = 0.732입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "움직이는 방식을 몇 가지로 볼지 정합니다.",
        experiment: "2로 낮추어 어느 두 방식이 합쳐지는지 보세요.",
      },
      {
        key: "hidden",
        effect:
          "모자라면 방향이 있는 움직임을 담지 못하고, 많으면 짧은 시계열의 우연까지 외웁니다.",
        experiment:
          "오르는 톱니와 내리는 톱니에서 상태 수 2와 4를 비교하세요. 상태가 둘이면 두 방향을 가르지 못합니다.",
      },
      {
        key: "iterations",
        effect: "마지막 혼합 모형을 고치는 최대 횟수입니다.",
        experiment: "1로 낮추어 첫 군집에서 얼마나 달라지는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²TM² + E·nKTM²)",
      implementation:
        "T는 시계열의 길이, M은 상태 수, E는 반복 수입니다. 첫 항은 모든 시계열을 모든 모형에 넣어 보는 비용입니다.",
      space: "O(n² + TM)",
      cost: "시계열이 많으면 모형을 바꿔 끼우는 단계가 가장 오래 걸립니다.",
    },
    implementation: [
      "값이 하나인 시계열만 다루고, 상태마다 정규분포를 하나 씁니다. 분산은 전체 분산의 0.1%보다 작아지지 않습니다.",
      "상태의 첫 자리는 값에 K-평균을 써서 정하므로 무작위성이 없습니다. 이동 횟수에는 1씩 더해 처음부터 확률이 0이 되지 않게 합니다.",
      "거리를 길이로 나누는 것은 길이가 다른 시계열을 위한 이 구현의 선택입니다.",
      "논문은 교차 검증으로 군집 수도 고르지만 여기서는 K를 직접 정합니다.",
    ],
    comparison: [
      {
        other: "K-Shape",
        difference:
          "K-Shape은 파형을 밀어 맞춰 모양을 비교합니다. HMM 군집화는 모양이 겹치지 않아도 머무는 길이와 높이가 같으면 묶습니다.",
      },
      {
        other: "GMM",
        difference:
          "GMM은 점 하나에 정규분포 하나를 맞추지만, 여기서는 시계열 하나에 상태 사이의 이동까지 든 모형을 맞춥니다.",
      },
    ],
    references: [
      {
        title: "Smyth (1997), Clustering Sequences with Hidden Markov Models",
        url: "https://papers.nips.cc/paper/1217-clustering-sequences-with-hidden-markov-models",
        note: "원 논문",
      },
      {
        title: "hmmlearn",
        url: "https://github.com/hmmlearn/hmmlearn",
        note: "로그우도와 바움-웰치 갱신을 견준 라이브러리",
      },
    ],
    preset: "tiny",
    experimentDataset: series([
      [1.1, 0.9, 1, 1.2, 0.8, -0.9, -1.1, -1, -0.8, -1.2],
      [1, -1.1, 0.9, -0.9, 1.1, -1, 0.8, -1.2, 1, -0.8],
      [-1, -0.9, -1.2, -1.1, 0.9, 1, 1.1, 0.8, 1.2, 1],
      [-0.9, 1, -1.1, 1.2, -1, 0.9, -0.8, 1.1, -1.2, 1],
      [-1.1, -1, -0.8, 1, 1.2, 0.9, 1.1, -0.9, -1, -1.2],
      [0.8, -1, 1.1, -1.2, 1, 0.9, -1, 1.2, -0.9, 1.1],
    ]),
    events: [
      "initialize",
      "visit",
      "distance",
      "merge",
      "prototype",
      "expectation",
      "maximization",
      "finish",
    ],
    advanced: [
      "무리가 뚜렷하면 합치기만으로 답이 거의 정해지고, 뒤의 혼합 모형은 경계의 시계열 몇 개만 고칩니다.",
      "모형은 시각을 보지 않습니다. 같은 시각에 함께 오르내리는 시계열을 찾고 싶다면 상관이나 파형을 비교하는 방법이 맞습니다.",
      "값의 높낮이가 크게 다르면 그 차이가 로그확률을 거의 다 정합니다. 주기의 차이로 묶고 싶다면 시계열마다 표준화한 뒤 써야 합니다.",
      "상태의 번호에는 뜻이 없으므로 두 모형의 표를 칸끼리 빼서 비교하면 안 됩니다. 로그확률로 비교하는 까닭입니다.",
    ],
  },
  "Mixture of Regressions": {
    purpose:
      "x와 y의 관계가 같은 점끼리 묶습니다. 군집마다 직선을 하나씩 두고, 가까이 모인 점이 아니라 같은 직선을 따르는 점을 찾습니다.",
    analogy:
      "요금제가 두 가지인 가게의 영수증을 섞어 놓고, 쓴 양과 낸 돈만 보고 어느 요금제였는지 되찾는 일입니다.",
    operations: [
      {
        title: "직선 긋기",
        input: "무작위로 뽑은 점 두 개씩",
        calculation: "두 점을 지나는 직선 K개를 만듭니다.",
        output: "첫 직선",
      },
      {
        title: "가까운 직선에 넣기",
        input: "점, 첫 직선",
        calculation: "위아래로 잰 오차가 가장 작은 직선을 고릅니다.",
        output: "첫 소속",
      },
      {
        title: "직선 맞추기",
        input: "소속 확률",
        calculation:
          "확률을 무게로 하여 위아래 오차 제곱의 합이 가장 작은 직선을 구하고, 남은 오차로 퍼짐을 구합니다.",
        output: "절편, 기울기, 퍼짐, 비율",
      },
      {
        title: "소속 확률 구하기",
        input: "직선, 퍼짐, 비율",
        calculation:
          "각 직선이 그 x에서 그 y를 낼 확률밀도에 비율을 곱해 견줍니다.",
        output: "점마다 소속 확률",
      },
    ],
    equations: [
      {
        title: "모형",
        tex: "p(y\\mid x)=\\sum_{k=1}^{K} w_k\\,\\mathcal N\\!\\left(y;\\;a_k+b_k x,\\;\\sigma_k^2\\right)",
        symbols:
          "a_k: 절편, b_k: 기울기, σ_k: 직선 둘레의 위아래 퍼짐, w_k: 비율",
        meaning:
          "x가 어떻게 퍼져 있는지는 묻지 않고, x가 주어졌을 때 y가 어디에 놓이는지만 설명합니다.",
        derivation: [
          "점이 직선 k에서 나왔다면 y는 a_k + b_k x에 정규 잡음을 더한 값입니다.",
          "어느 직선인지 모르므로 비율을 곱해 모두 더합니다.",
        ],
      },
      {
        title: "무게를 준 최소제곱",
        tex: "b_k=\\frac{\\sum_i r_{ik}(x_i-\\bar x_k)(y_i-\\bar y_k)}{\\sum_i r_{ik}(x_i-\\bar x_k)^2},\\qquad a_k=\\bar y_k-b_k\\bar x_k",
        symbols:
          "r_ik: 점 i가 직선 k에 속할 확률, x̄_k와 ȳ_k: 그 무게로 낸 평균",
        meaning: "확률이 0에 가까운 점은 그 직선을 거의 당기지 못합니다.",
        derivation: [
          "기대 로그우도에서 직선 k에 관한 부분은 −Σ r_ik (y_i − a − b x_i)² / 2σ²입니다.",
          "a로 미분해 0으로 두면 직선이 무게 평균점을 지나고, 이를 넣어 b로 미분하면 위의 식이 나옵니다.",
        ],
      },
      {
        title: "소속 확률",
        tex: "r_{ik}=\\frac{w_k\\,\\mathcal N(y_i;a_k+b_kx_i,\\sigma_k^2)}{\\sum_l w_l\\,\\mathcal N(y_i;a_l+b_lx_i,\\sigma_l^2)}",
        symbols: "𝒩: 정규분포의 밀도, l: 모든 직선을 도는 번호",
        meaning:
          "두 직선이 엇갈리는 자리에서는 어느 쪽도 뚜렷하지 않아 확률이 나뉩니다.",
        derivation: [
          "베이즈 정리에 모형의 두 항을 넣습니다.",
          "두 직선의 비율과 퍼짐이 같으면 위아래 오차가 작은 쪽의 확률이 큽니다.",
        ],
      },
    ],
    numerical: {
      title: "점 (0,0), (1,1), (2,4)에 무게 1, 2, 1",
      steps: [
        "무게 평균은 x̄ = (0+2+2)/4 = 1, ȳ = (0+2+4)/4 = 1.5입니다.",
        "기울기는 (1×(−1)(−1.5) + 2×0 + 1×1×2.5) / (1+0+1) = 4/2 = 2이고, 절편은 1.5 − 2 = −0.5입니다.",
        "남은 오차는 0.5, −0.5, 0.5이므로 분산은 (0.25 + 2×0.25 + 0.25)/4 = 0.25, 퍼짐은 0.5입니다.",
        "비율과 퍼짐이 같은 두 직선에서 오차가 하나는 0, 하나는 퍼짐의 두 배라면 소속 확률은 1/(1+e⁻²) = 0.881입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "그을 직선의 수입니다. 많으면 한 줄을 둘이 나누어 갖습니다.",
        experiment: "엇갈리는 두 직선에서 3으로 올려 보세요.",
      },
      restarts,
      {
        key: "iterations",
        effect: "작으면 직선이 자리를 잡기 전에 멈춥니다.",
        experiment: "3으로 낮추고 로그우도를 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(R·E·nK)",
      implementation:
        "R은 시작 횟수, E는 반복 수입니다. 직선마다 합 여섯 개만 구하면 됩니다.",
      space: "O(nK)",
      cost: "한 번의 반복은 매우 싸고, 시작을 여러 번 바꾸는 비용이 대부분입니다.",
    },
    implementation: [
      "시작은 점 두 개로 그은 직선입니다. flexmix는 무작위 소속에서 시작합니다.",
      "분산은 최대우도 값을 쓰므로 로그우도가 낮아지지 않습니다. flexmix의 정규 회귀는 자유도로 나눈 값을 씁니다.",
      "퍼짐은 y 전체 표준편차의 1%보다 작아지지 않습니다. 점 두 개를 정확히 지나는 직선의 우도가 끝없이 커지는 일을 막습니다.",
      "flexmix처럼 작은 성분을 없애지 않습니다.",
    ],
    comparison: [
      {
        other: "LMCLUS",
        difference:
          "LMCLUS는 직선이나 평면까지의 수직 거리를 재고 하나씩 떼어 냅니다. 회귀 혼합은 y의 오차만 재고 모든 직선을 함께 고칩니다.",
      },
      {
        other: "GMM",
        difference:
          "GMM은 x와 y를 함께 타원으로 설명하므로 x의 분포도 군집에 영향을 줍니다. 여기서는 x를 주어진 것으로 봅니다.",
      },
      {
        other: "K-Means",
        difference:
          "K-평균은 엇갈린 두 직선을 좌우나 위아래 반으로 자릅니다. 두 직선이 한 중심 둘레에 놓여 있기 때문입니다.",
      },
    ],
    references: [
      {
        title: "De Veaux (1989), Mixtures of linear regressions",
        url: "https://ideas.repec.org/a/eee/csdana/v8y1989i3p227-245.html",
        note: "원 논문",
      },
      {
        title:
          "Leisch (2004), FlexMix: A General Framework for Finite Mixture Models and Latent Class Regression in R",
        url: "https://econpapers.repec.org/RePEc:jss:jstsof:v:011:i08",
        note: "널리 쓰이는 R 구현의 논문",
      },
    ],
    preset: "cross",
    events: ["initialize", "maximization", "expectation", "finish"],
    advanced: [
      "x와 y를 바꾸면 답이 달라집니다. y의 오차만 재기 때문이며, 세로로 선 띠는 기울기로 나타낼 수 없습니다.",
      "엇갈리는 자리의 점은 어느 방법으로도 확실히 가를 수 없습니다. 소속 확률이 반반에 가까운 점을 따로 살펴보는 편이 좋습니다.",
      "새로운 x만 알 때는 어느 직선을 쓸지 정할 수 없습니다. x에 따라 비율이 바뀌는 모형이 필요하면 전문가 혼합을 씁니다.",
    ],
  },
  HDDC: {
    purpose:
      "군집마다 필요한 축만 남겨 고차원 자료를 나눕니다. 군집마다 넓게 퍼진 축 몇 개는 그대로 두고, 나머지 방향은 모두 같은 크기의 잡음으로 묶습니다.",
    analogy:
      "연필, 접시, 공을 설명할 때 연필은 길이 하나, 접시는 가로와 세로, 공은 세 방향이 필요합니다. 물건마다 꼭 필요한 수치만 적는 셈입니다.",
    operations: [
      {
        title: "첫 소속",
        input: "모든 특성",
        calculation: "서로 떨어진 점 K개를 고르고 가까운 점을 넣습니다.",
        output: "첫 군집",
      },
      {
        title: "축별 퍼짐 구하기",
        input: "소속 확률",
        calculation:
          "군집마다 공분산의 고윳값과 고유벡터를 구해 큰 순서로 늘어놓습니다.",
        output: "축과 축별 퍼짐",
      },
      {
        title: "축 수 정하기",
        input: "축별 퍼짐, 꺾임 기준",
        calculation:
          "이웃한 퍼짐의 차이가 가장 큰 차이의 일정 비율을 넘는 마지막 자리에서 자릅니다.",
        output: "군집마다 다른 축 수 d",
      },
      {
        title: "나머지 묶기",
        input: "잘려 나간 퍼짐",
        calculation: "버린 축의 퍼짐을 평균 하나로 바꿉니다.",
        output: "축 밖 퍼짐 b",
      },
      {
        title: "소속 확률 구하기",
        input: "축 안 퍼짐, 축 밖 퍼짐",
        calculation:
          "축 안의 거리와 축 밖의 거리를 따로 나누어 재고 더해 비교합니다.",
        output: "점마다 소속 확률",
      },
    ],
    equations: [
      {
        title: "군집의 공분산",
        tex: "\\Sigma_k=Q_k\\,\\mathrm{diag}(a_{k1},\\dots,a_{kd_k})\\,Q_k^{\\top}+b_k\\left(I-Q_kQ_k^{\\top}\\right)",
        symbols:
          "Q_k: 남긴 축을 모은 행렬, a_kj: j번째 축의 퍼짐, b_k: 나머지 방향의 퍼짐, d_k: 축 수",
        meaning:
          "특성이 수십 개라도 군집마다 축 몇 개와 숫자 몇 개만 추정하면 됩니다.",
        derivation: [
          "고유벡터로 돌려 보면 공분산은 대각행렬입니다.",
          "작은 고윳값들은 점이 적을 때 믿기 어려우므로 평균 하나로 바꿉니다. 이 평균이 제약 아래의 최대우도 값입니다.",
        ],
      },
      {
        title: "축 안과 축 밖의 거리",
        tex: "D_k(x)=\\sum_{j=1}^{d_k}\\frac{\\left(q_{kj}^{\\top}(x-\\mu_k)\\right)^2}{a_{kj}}+\\frac{\\lVert x-P_k(x)\\rVert^2}{b_k}",
        symbols:
          "q_kj: j번째 축, μ_k: 평균, P_k(x): x를 군집의 부분공간에 내린 점",
        meaning:
          "넓은 축을 따라 멀리 있는 것은 봐주고, 축에서 벗어난 것은 크게 셉니다.",
        derivation: [
          "Σ_k의 역행렬은 축 안에서 1/a, 축 밖에서 1/b입니다.",
          "축 밖 거리의 제곱은 전체 거리의 제곱에서 축 안 거리의 제곱을 빼면 되므로 작은 고유벡터를 구할 필요가 없습니다.",
        ],
      },
      {
        title: "스크리 검정",
        tex: "d_k=\\max\\left\\{j:\\;\\lambda_{kj}-\\lambda_{k,j+1}>\\tau\\max_l(\\lambda_{kl}-\\lambda_{k,l+1})\\right\\}",
        symbols: "λ_kj: 군집 k의 j번째로 큰 고윳값, τ: 꺾임 기준",
        meaning: "퍼짐이 크게 떨어지는 마지막 자리까지를 군집의 축으로 봅니다.",
        derivation: [
          "잡음뿐인 축은 퍼짐이 서로 비슷해 차이가 작습니다.",
          "가장 큰 차이에 견주므로 자료의 단위를 바꾸어도 축 수가 같습니다.",
        ],
      },
    ],
    numerical: {
      title: "축별 퍼짐이 9, 4, 1, 0.8, 0.6인 군집",
      steps: [
        "이웃한 차이는 5, 3, 0.2, 0.2입니다. 꺾임 기준이 0.2이면 5×0.2 = 1보다 큰 차이만 셉니다.",
        "1을 넘는 마지막 차이는 둘째이므로 축은 2개입니다. 나머지 퍼짐은 (1+0.8+0.6)/3 = 0.8 하나로 바꿉니다.",
        "첫째 축으로 3, 축 밖으로 √2.4만큼 벗어난 점의 거리는 9/9 + 2.4/0.8 = 4입니다.",
        "축 밖으로 3만큼 벗어난 점의 거리는 9/0.8 = 11.25로, 같은 길이라도 훨씬 멉니다.",
      ],
    },
    parameters: [
      {
        key: "threshold",
        effect:
          "작으면 잡음 축까지 남아 보통의 가우시안 혼합에 가까워지고, 크면 축이 하나만 남습니다.",
        experiment: "0.05와 0.6에서 막대의 색칠된 수를 비교하세요.",
      },
      {
        key: "k",
        effect: "군집의 수입니다. 축 수는 군집마다 따로 정해집니다.",
        experiment: "2로 낮추어 합쳐진 군집의 축 수를 보세요.",
      },
      restarts,
    ],
    complexity: {
      theory: "O(R·E·K(np² + p³))",
      implementation:
        "p는 특성 수, R은 시작 횟수입니다. 공분산을 통째로 만들어 고윳값을 구합니다.",
      space: "O(nK + Kp²)",
      cost: "특성이 많으면 고윳값 분해가 비용을 정합니다. 점이 특성보다 적을 때 쓰는 저자들의 빠른 계산은 넣지 않았습니다.",
    },
    implementation: [
      "논문은 a, b, Q, d를 군집끼리 같게 두는 여러 모형을 다룹니다. 여기서는 모두 다르게 두는 모형 하나만 씁니다.",
      "축 수가 바뀌는 순간에는 로그우도가 잠시 낮아질 수 있습니다. 축 수를 최대우도가 아닌 스크리 검정으로 정하기 때문입니다.",
      "저자들의 HDclassif는 K-평균으로 시작하고 BIC로 모형과 K를 고르며, 점이 지나치게 적은 군집이 생기면 그 시도를 버립니다. 여기서는 세 가지 모두 하지 않습니다.",
    ],
    comparison: [
      {
        other: "GMM",
        difference:
          "공분산을 통째로 추정하는 GMM은 특성이 20개면 군집마다 210개의 값을 정해야 합니다. 이 자료에서는 그 때문에 세 집단을 되찾지 못합니다.",
      },
      {
        other: "Mixture of Factor Analyzers",
        difference:
          "인자 분석 혼합은 축 수를 미리 정하고 특성마다 다른 잡음을 둡니다. HDDC는 축 수를 군집마다 자료에서 정하고 축 밖의 잡음을 하나로 봅니다.",
      },
    ],
    references: [
      {
        title:
          "Bouveyron, Girard & Schmid (2007), High-dimensional data clustering",
        url: "https://hal.archives-ouvertes.fr/hal-00022183",
        note: "원 논문의 공개본",
      },
      {
        title: "R 패키지 HDclassif",
        url: "https://cran.r-project.org/web/packages/HDclassif/refman/HDclassif.html",
        note: "스크리 검정과 갱신 식을 확인한 저자들의 구현",
      },
    ],
    preset: "blobs",
    events: ["initialize", "maximization", "expectation", "finish"],
    advanced: [
      "집단마다 점이 특성 수보다 적으면 몇 점만 붙잡은 작은 군집이 높은 우도를 얻습니다. 결과에 점 두세 개짜리 군집이 보이면 믿지 않는 편이 좋습니다.",
      "특성이 두 개뿐이면 축은 언제나 하나이므로 이 방법을 쓸 까닭이 없습니다.",
      "퍼짐은 특성의 단위에 따라 달라집니다. 단위가 다른 특성은 먼저 표준화해야 합니다.",
    ],
  },
  ...modelsMapLessons,
} satisfies Record<MoreId<"models">, Lesson>;
