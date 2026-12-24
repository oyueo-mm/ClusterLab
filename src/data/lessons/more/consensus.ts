import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { consensusLessons2 } from "./consensus-2";

const ensemblePaper = (note: string) => ({
  title:
    "Strehl & Ghosh (2002), Cluster Ensembles – A Knowledge Reuse Framework for Combining Multiple Partitions",
  url: "https://www.jmlr.org/papers/v3/strehl02a.html",
  note,
});
const metisPaper = {
  title:
    "Karypis & Kumar (1998), A Fast and High Quality Multilevel Scheme for Partitioning Irregular Graphs",
  url: "https://doi.org/10.1137/S1064827595287997",
  note: "합치고 나누고 다시 푸는 다단계 분할 방법",
};
const baseStep = {
  title: "분할 모으기",
  input: "점, 분할마다 쓸 K, 분할 수 r",
  calculation:
    "무작위로 고른 시작점에서 K-Means를 r번 실행합니다. 시작이 달라 결과도 조금씩 다릅니다.",
  output: "서로 다른 분할 r개",
};
const runsParameter = {
  key: "runs" as const,
  effect: "늘리면 우연히 잘못 나뉜 분할의 영향이 줄어듭니다.",
  experiment: "1, 5, 30에서 결과가 어떻게 안정되는지 비교해 보세요.",
};
const viewParameter = {
  key: "selection" as const,
  effect:
    "방향 하나만 보게 하면 분할마다 다른 무리를 겹쳐 봅니다. 그래도 여러 방향을 모으면 무리가 드러납니다.",
  experiment: "무작위 방향으로 바꾸고 분할 수를 5와 40으로 비교해 보세요.",
};
const partitionerNote =
  "METIS 대신 다단계 분할기를 직접 구현했습니다. 강하게 이어진 꼭짓점을 둘씩 합쳐 줄이고, 작아진 문제에서 조각 K개를 함께 키운 뒤, 다시 풀면서 경계의 꼭짓점을 옮깁니다. 전체를 네 번 되풀이해 가장 적게 끊긴 결과를 씁니다.";

export const consensusLessons = {
  ...consensusLessons2,
  CSPA: {
    purpose:
      "여러 분할에서 자주 함께 묶인 점끼리 비슷한 크기로 모읍니다. 원래 좌표나 군집을 만든 방법을 몰라도 군집 번호만 있으면 합칠 수 있습니다.",
    analogy:
      "여러 사람이 책을 저마다 분류했다면, 두 책을 같은 칸에 둔 사람의 비율이 두 책의 가까움입니다. 이 가까움만 보고 책장을 다시 나눕니다.",
    operations: [
      baseStep,
      {
        title: "유사도 만들기",
        input: "분할 r개",
        calculation: "두 점이 같은 군집에 든 분할의 비율을 셉니다.",
        output: "점 사이의 유사도 S",
      },
      {
        title: "그래프 줄이고 나누기",
        input: "S를 가중치로 가진 그래프",
        calculation:
          "강하게 이어진 점을 합쳐 그래프를 줄이고, 조각 K개를 가장 가벼운 것부터 키웁니다.",
        output: "거친 분할",
      },
      {
        title: "풀면서 다듬기",
        input: "거친 분할",
        calculation:
          "합친 점을 단계마다 풀고, 끊긴 유사도가 줄어드는 점을 옆 조각으로 옮깁니다. 조각 크기는 한도를 넘지 않습니다.",
        output: "크기가 비슷한 군집 K개",
      },
    ],
    equations: [
      {
        title: "함께 묶인 비율",
        tex: "S=\\frac{1}{r}HH^{\\top},\\qquad S_{ij}=\\frac{1}{r}\\sum_{q=1}^{r}\\mathbf 1[\\lambda^{(q)}_i=\\lambda^{(q)}_j]",
        symbols:
          "H: 점과 모은 군집의 소속 표(속하면 1), r: 분할 수, λ⁽q⁾ᵢ: q번째 분할에서 점 i의 번호",
        meaning: "모든 분할이 함께 묶으면 1, 한 번도 함께 묶지 않으면 0입니다.",
        derivation: [
          "H의 한 열은 모은 군집 하나이고, 점 i가 속하면 1입니다.",
          "두 행의 내적은 두 점이 함께 속한 군집의 수입니다.",
          "분할 하나에서 점은 한 군집에만 속하므로, 이 수는 함께 묶은 분할의 수와 같습니다.",
        ],
      },
      {
        title: "균형을 지키는 최소 절단",
        tex: "\\min_{C_1,\\dots,C_K}\\ \\sum_{a<b}\\ \\sum_{i\\in C_a,\\,j\\in C_b}S_{ij}\\quad\\text{단, } |C_a|\\le(1+\\varepsilon)\\frac{n}{K}",
        symbols: "Cₐ: a번째 군집, ε: 허용 불균형, n: 점의 수",
        meaning:
          "서로 다른 군집에 놓인 쌍의 유사도 합을 줄이되, 군집이 너무 커지지 않게 합니다.",
        derivation: [
          "크기 조건이 없으면 점 하나만 떼어 내는 것이 가장 싼 답이 되기 쉽습니다.",
          "그래서 군집 크기에 한도를 둡니다. n/K가 정수가 아니면 한도를 적어도 올림한 값으로 잡습니다.",
        ],
      },
    ],
    numerical: {
      title: "점 네 개와 분할 세 개, K=2",
      steps: [
        "분할은 {1,2}{3,4}, {1,2,3}{4}, {1,2}{3,4}입니다.",
        "유사도는 S₁₂ = 3/3 = 1, S₃₄ = 2/3, S₁₃ = S₂₃ = 1/3, S₁₄ = S₂₄ = 0입니다.",
        "{1,2}와 {3,4}로 자르면 끊긴 합은 1/3 + 1/3 = 2/3입니다.",
        "{1,3}과 {2,4}로 자르면 1 + 0 + 1/3 + 2/3 = 2이고, {1,4}와 {2,3}도 2입니다. 그래서 첫째가 답입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "점을 이 수의 비슷한 크기로 나눕니다.",
        experiment:
          "초승달에서 2와 4를 비교해 보세요. 4에서는 초승달이 반으로 잘립니다.",
      },
      runsParameter,
      {
        key: "maxClusters",
        effect:
          "크면 분할이 작은 토막이 되어 굽은 모양을 따라가고, 작으면 서로 다른 무리가 한 토막에 섞입니다.",
        experiment: "초승달에서 2, 6, 10을 비교해 보세요.",
      },
      viewParameter,
      {
        key: "fraction",
        effect: "늘리면 크기가 다른 군집도 허용합니다.",
        experiment: "크기가 다른 군집 데이터에서 0.05와 1을 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²Kr)",
      implementation:
        "유사도 표를 모두 채우고, 점을 하나 옮길 때마다 남은 점을 훑어 이득이 가장 큰 점을 고릅니다.",
      space: "유사도 표에 O(n²)",
      cost: "세 합의 방법 가운데 점의 수에 가장 민감합니다.",
    },
    implementation: [
      "모으는 분할은 이 엔진이 직접 만든 K-Means 결과입니다. 분할마다 최대 20번 갱신합니다.",
      partitionerNote,
      "끊긴 유사도 합은 r로 나눈 값으로 표시합니다.",
      "분할의 색은 앞 분할과 가장 많이 겹치는 군집에 맞추어 칠합니다. 계산에는 쓰지 않습니다.",
    ],
    comparison: [
      {
        other: "Evidence Accumulation Clustering",
        difference:
          "같은 비율 표를 쓰지만 단일 연결로 합치고 군집 크기를 제한하지 않습니다. CSPA는 크기를 맞추어 그래프를 자릅니다.",
      },
      {
        other: "HGPA",
        difference:
          "HGPA는 쌍을 세지 않고 모은 군집 자체를 되도록 자르지 않습니다. n²개의 쌍을 저장하지 않아도 됩니다.",
      },
      {
        other: "K-Means",
        difference:
          "K-Means 한 번은 시작점에 좌우되고 둥근 군집만 찾습니다. CSPA는 여러 번의 결과를 합쳐 굽은 모양도 찾을 수 있습니다.",
      },
    ],
    references: [ensemblePaper("CSPA, HGPA, MCLA를 제안한 논문"), metisPaper],
    preset: "moons",
    events: ["assign", "connect", "aggregate", "expand", "refine", "finish"],
    advanced: [
      "결과의 좋고 나쁨은 모은 분할과의 평균 정규화 상호 정보(NMI)로 잽니다. 정답 라벨이 없어도 계산할 수 있습니다.",
      "논문은 세 방법을 모두 돌린 뒤 평균 NMI가 가장 큰 결과를 고르는 방식도 제안합니다.",
      "크기를 맞추는 조건은 군집 크기가 비슷할 때 도움이 되지만, 크기가 크게 다르면 큰 군집을 쪼갭니다.",
    ],
  },
  HGPA: {
    purpose:
      "모은 군집을 끈으로 보고, 끈이 가장 적게 잘리도록 점을 나눕니다. 점의 쌍을 하나하나 비교하지 않아 메모리를 적게 씁니다.",
    analogy:
      "함께 묶인 물건을 끈으로 둘러 둔 채 상자 K개에 나누어 담습니다. 두 상자에 걸친 끈은 잘라야 하므로, 자를 끈이 가장 적은 담기를 찾습니다.",
    operations: [
      baseStep,
      {
        title: "군집을 끈으로 바꾸기",
        input: "분할 r개",
        calculation:
          "모든 분할의 군집 하나하나를 그 안의 점을 모두 묶는 끈으로 봅니다. 이런 끈을 초간선이라고 부릅니다.",
        output: "점과 끈으로 이루어진 하이퍼그래프",
      },
      {
        title: "줄이고 나누기",
        input: "하이퍼그래프",
        calculation:
          "끈을 많이 나눠 가진 점을 합쳐 줄이고, 조각 K개를 가장 가벼운 것부터 키웁니다.",
        output: "거친 분할",
      },
      {
        title: "잘린 끈 줄이기",
        input: "거친 분할",
        calculation:
          "점을 옮겼을 때 잘린 끈이 몇 개 줄어드는지 세어 가장 이로운 점부터 옮깁니다. 크기 한도는 지킵니다.",
        output: "크기가 비슷한 군집 K개",
      },
    ],
    equations: [
      {
        title: "잘린 끈의 수",
        tex: "\\operatorname{cut}(C)=\\sum_{e\\in E}\\mathbf 1\\bigl[\\,e\\not\\subseteq C_a\\ \\text{모든 } a\\bigr]\\quad\\text{단, } |C_a|\\le(1+\\varepsilon)\\frac{n}{K}",
        symbols:
          "E: 모은 군집에서 나온 끈의 모음, Cₐ: a번째 군집, ε: 허용 불균형",
        meaning: "둘 이상의 군집에 걸친 끈을 한 번씩 셉니다.",
        derivation: [
          "끈의 점이 모두 한 군집에 있으면 잘리지 않습니다.",
          "점 하나만 벗어나도, 절반이 벗어나도 똑같이 1로 셉니다.",
        ],
      },
      {
        title: "점을 옮길 때의 이득",
        tex: "g(v,a\\to b)=\\sum_{e\\ni v}\\Bigl(\\mathbf 1[\\,n_b(e)=|e|-1\\,]-\\mathbf 1[\\,n_a(e)=|e|\\,]\\Bigr)",
        symbols:
          "nₐ(e): 끈 e의 점 가운데 조각 a에 있는 수, |e|: 끈의 점 수(2 이상)",
        meaning: "새로 온전해지는 끈의 수에서 새로 잘리는 끈의 수를 뺍니다.",
        derivation: [
          "v만 빼고 모두 b에 있던 끈은 v가 오면 온전해집니다.",
          "모두 a에 있던 끈은 v가 떠나면 잘립니다.",
          "나머지 끈은 옮기기 전에도 뒤에도 잘려 있습니다.",
        ],
      },
    ],
    numerical: {
      title: "점 네 개와 끈 여섯 개, K=2",
      steps: [
        "분할 {1,2}{3,4}, {1,2,3}{4}, {1,2}{3,4}에서 끈 여섯 개가 나옵니다.",
        "{1,2}와 {3,4}로 나누면 {1,2,3}만 잘립니다. 잘린 끈은 1개입니다.",
        "{1,3}과 {2,4}로 나누면 {4}만 남고 5개가 잘립니다.",
        "크기를 둘씩 맞추는 나누기 가운데 첫째가 가장 적게 자릅니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "점을 이 수의 비슷한 크기로 나눕니다.",
        experiment: "네 모서리에서 2와 4의 잘린 끈 수를 비교해 보세요.",
      },
      runsParameter,
      {
        key: "maxClusters",
        effect:
          "크면 끈이 짧아져 온전히 남기 쉽고, 작으면 끈 하나가 여러 무리에 걸치기 쉽습니다.",
        experiment: "네 모서리에서 3, 6, 15를 비교해 보세요.",
      },
      viewParameter,
      {
        key: "fraction",
        effect:
          "늘리면 자르는 끈은 줄 수 있지만 한 군집이 커지고, 빈 군집이 생길 수도 있습니다.",
        experiment: "0.05와 0.5에서 군집 크기를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(nKr)",
      implementation:
        "옮길 점을 고를 때마다 남은 점의 이득을 다시 셉니다. 그래서 다듬기 한 번에 최대 O(n²Kr)입니다.",
      space: "끈과 점의 소속에 O(nr)",
      cost: "쌍별 표가 없어 CSPA보다 메모리를 적게 씁니다.",
    },
    implementation: [
      "모으는 분할은 이 엔진이 직접 만든 K-Means 결과입니다. 분할마다 최대 20번 갱신합니다.",
      partitionerNote,
      "이득이 같은 점이 많으므로, 끈이 이미 많이 모인 조각으로 가는 이동을 먼저 고릅니다. 잘린 끈의 수가 늘어나는 결과를 택하지는 않습니다.",
      "점이 하나뿐인 끈은 잘릴 수 없지만 끈의 수에는 넣습니다.",
    ],
    comparison: [
      {
        other: "CSPA",
        difference:
          "CSPA는 조금 어긋난 쌍과 많이 어긋난 쌍을 구별합니다. HGPA는 끈이 잘렸는지만 보므로 정보가 거칩니다.",
      },
      {
        other: "MCLA",
        difference: "MCLA는 점이 아니라 모은 군집을 먼저 나눕니다.",
      },
      {
        other: "K-Means",
        difference:
          "좌표를 쓰는 것은 분할을 모을 때뿐입니다. 합치는 단계는 군집 번호만 씁니다.",
      },
    ],
    references: [ensemblePaper("CSPA, HGPA, MCLA를 제안한 논문"), metisPaper],
    preset: "four",
    events: ["assign", "connect", "aggregate", "expand", "refine", "finish"],
    advanced: [
      "논문은 다른 분할기 hMETIS를 썼습니다. 이 구현은 같은 목적함수를 더 단순한 탐색으로 줄입니다.",
      "잘린 끈마다 걸친 조각 수에서 1을 뺀 값을 더하는 목적함수도 널리 쓰입니다. K=2이면 여기 쓴 값과 같습니다.",
      "모은 분할이 크게 엇갈리면 어떤 나누기도 끈을 거의 다 자르므로 좋은 답을 구별하기 어렵습니다.",
    ],
  },
  MCLA: {
    purpose:
      "여러 분할의 군집끼리 짝을 지은 뒤, 점마다 가장 자주 속한 묶음에 넣습니다. 분할마다 다른 군집 번호를 맞추는 효과가 있습니다.",
    analogy:
      "여러 신문이 같은 사건에 다른 제목을 붙였다면, 내용이 많이 겹치는 기사끼리 먼저 묶습니다. 그런 다음 문장마다 어느 묶음에 가장 자주 나오는지 봅니다.",
    operations: [
      baseStep,
      {
        title: "군집끼리 겹침 재기",
        input: "모은 군집 전체",
        calculation:
          "두 군집에 함께 든 점의 수를, 둘 중 하나에라도 든 점의 수로 나눕니다.",
        output: "군집을 꼭짓점으로 하는 그래프",
      },
      {
        title: "군집을 묶음 K개로 나누기",
        input: "군집 그래프",
        calculation:
          "묶음마다 군집 수를 비슷하게 맞추면서 끊긴 겹침의 합을 줄입니다.",
        output: "서로 짝이 되는 군집의 묶음",
      },
      {
        title: "소속 비율 구하기",
        input: "묶음과 그 안의 군집",
        calculation:
          "점마다 묶음의 군집 가운데 자기가 든 군집의 비율을 구합니다.",
        output: "점과 묶음의 소속 비율",
      },
      {
        title: "점 배정하기",
        input: "소속 비율",
        calculation:
          "비율이 가장 큰 묶음에 점을 넣습니다. 같으면 시드로 하나를 고릅니다.",
        output: "최대 K개의 군집",
      },
    ],
    equations: [
      {
        title: "군집 사이의 겹침",
        tex: "w_{ab}=\\frac{h_a^{\\top}h_b}{\\lVert h_a\\rVert^2+\\lVert h_b\\rVert^2-h_a^{\\top}h_b}",
        symbols: "hₐ: 모은 군집 a의 소속 벡터. 점이 속하면 1, 아니면 0",
        meaning:
          "자카드 계수입니다. 점이 완전히 같으면 1, 하나도 겹치지 않으면 0입니다.",
        derivation: [
          "두 벡터의 내적은 함께 든 점의 수입니다.",
          "‖hₐ‖²은 군집 a의 점 수입니다.",
          "분모는 두 크기의 합에서 두 번 센 점을 뺀 합집합의 크기입니다. 같은 분할의 두 군집은 겹치지 않아 0입니다.",
        ],
      },
      {
        title: "점의 소속 비율",
        tex: "A_{im}=\\frac{1}{|M_m|}\\sum_{a\\in M_m}h_a(i),\\qquad \\lambda_i=\\operatorname*{arg\\,max}_m A_{im}",
        symbols: "Mₘ: m번째 묶음의 군집들, hₐ(i): 점 i가 군집 a에 속하면 1",
        meaning: "묶음의 군집들이 점 i를 얼마나 자주 담았는지 나타냅니다.",
        derivation: [
          "한 묶음의 소속 벡터를 평균 내면 점마다 0에서 1 사이의 값이 됩니다.",
          "1에 가까우면 거의 모든 분할이 같은 뜻으로 묶은 점입니다.",
        ],
      },
    ],
    numerical: {
      title: "점 네 개와 군집 여섯 개, K=2",
      steps: [
        "분할 {1,2}{3,4}, {1,2,3}{4}, {1,2}{3,4}에서 군집 여섯 개를 얻습니다.",
        "{1,2}와 {1,2,3}의 겹침은 2/3, {3,4}와 {4}는 1/2, {3,4}와 {1,2,3}은 1/4입니다.",
        "{1,2}, {1,2}, {1,2,3}을 한 묶음, 나머지 셋을 다른 묶음으로 두면 끊긴 겹침은 1/4 + 1/4 = 0.5로 가장 작습니다.",
        "점 3의 소속 비율은 첫 묶음 1/3, 둘째 묶음 2/3입니다. 그래서 점 4와 같은 군집이 됩니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "모은 군집을 이 수의 묶음으로 나눕니다.",
        experiment: "크기가 다른 군집에서 2, 3, 5를 비교해 보세요.",
      },
      runsParameter,
      {
        key: "maxClusters",
        effect:
          "마지막 K와 비슷하면 분할 사이의 짝이 잘 맞습니다. 훨씬 크면 한 무리가 여러 토막이 되어 짝짓기가 어렵습니다.",
        experiment: "크기가 다른 군집에서 3과 8을 비교해 보세요.",
      },
      viewParameter,
    ],
    complexity: {
      theory: "O(nK²r²)",
      implementation:
        "모은 군집의 모든 쌍에서 겹침을 셉니다. 그래프의 꼭짓점은 점이 아니라 군집입니다.",
      space: "소속 비율 O(nK)와 겹침 표 O(K²r²)",
      cost: "점이 많고 분할이 적으면 세 합의 방법 가운데 가볍습니다.",
    },
    implementation: [
      "모으는 분할은 이 엔진이 직접 만든 K-Means 결과입니다. 분할마다 최대 20번 갱신합니다.",
      partitionerNote,
      "묶음의 군집 수는 평균보다 5% 넘게 많지 않게 하되, 나누어떨어지지 않으면 올림한 수까지 허용합니다.",
      "점을 하나도 얻지 못한 묶음은 결과에서 뺍니다.",
      "모은 군집의 위치는 화면에 그릴 때만 쓰며, 겹치는 것은 조금 벌려 그립니다.",
    ],
    comparison: [
      {
        other: "CSPA",
        difference:
          "CSPA는 점의 수를 맞추지만 MCLA는 묶음 안의 군집 수를 맞춥니다. 그래서 크기가 다른 무리도 남길 수 있습니다.",
      },
      {
        other: "HGPA",
        difference:
          "HGPA는 점을 바로 나누고, MCLA는 군집을 나눈 뒤 점을 배정합니다.",
      },
      {
        other: "Evidence Accumulation Clustering",
        difference:
          "쌍의 비율을 단일 연결로 잇기 때문에 굽은 모양에 강합니다. MCLA는 분할마다 군집이 서로 대응할 때 잘 맞습니다.",
      },
    ],
    references: [ensemblePaper("CSPA, HGPA, MCLA를 제안한 논문"), metisPaper],
    preset: "unequal",
    events: [
      "assign",
      "prototype",
      "connect",
      "aggregate",
      "expand",
      "refine",
      "finish",
    ],
    advanced: [
      "가장 큰 소속 비율은 점마다의 확신 정도로 읽을 수 있습니다. 경계에 있는 점은 낮습니다.",
      "같은 분할에서 나온 군집은 서로 겹치지 않으므로 그래프는 r개의 층으로 된 다분할 그래프입니다.",
    ],
  },
} satisfies Record<MoreId<"consensus">, Lesson>;
