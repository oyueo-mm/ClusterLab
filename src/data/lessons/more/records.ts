import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { recordsDatasets } from "../../more/records";
import { recordStreamLessons } from "./records-2";
const sample = (id: string, count: number) => {
  const found = recordsDatasets.find((d) => d.id === id)!;
  return found.generate(found.seed, count, found.dimensions);
};
export const recordsLessons = {
  Squeezer: {
    purpose:
      "범주형 기록을 한 번만 읽으며 닮은 군집에 넣습니다. 닮음이 기준에 못 미치면 새 군집을 만들므로 군집 수를 미리 정하지 않습니다.",
    analogy:
      "분실물을 받을 때마다 비슷한 물건이 든 상자에 넣고, 맞는 상자가 없으면 새 상자를 꺼내는 것과 같습니다.",
    operations: [
      {
        title: "첫 군집 만들기",
        input: "첫 기록",
        calculation:
          "기록 하나로 군집을 만들고, 속성마다 값의 개수를 적습니다.",
        output: "값의 개수표 하나",
      },
      {
        title: "닮음 구하기",
        input: "다음 기록, 군집마다의 개수표",
        calculation:
          "속성마다 군집에서 같은 값을 가진 기록의 비율을 구해 모두 더합니다.",
        output: "군집마다의 닮음",
      },
      {
        title: "넣거나 새로 만들기",
        input: "가장 큰 닮음, 유사도 기준",
        calculation:
          "가장 큰 닮음이 기준 이상이면 그 군집에 넣고, 아니면 새 군집을 만듭니다.",
        output: "기록의 군집",
      },
      {
        title: "개수표 고치기",
        input: "군집에 들어간 기록",
        calculation: "속성마다 해당하는 값의 개수를 하나 늘립니다.",
        output: "고친 개수표",
      },
    ],
    equations: [
      {
        title: "기록과 군집의 닮음",
        tex: "\\mathrm{Sim}(C,t)=\\sum_{i=1}^{m}\\frac{\\mathrm{Sup}_C(t_i)}{\\sum_{a}\\mathrm{Sup}_C(a)}",
        symbols:
          "C: 군집, t: 기록, tᵢ: i번째 속성의 값, Sup: 군집에서 그 값이 나온 횟수, m: 속성의 수",
        meaning:
          "군집에서 이 기록과 같은 값을 가진 비율을 속성마다 더한 값입니다. 0에서 m 사이입니다.",
        derivation: [
          "모든 기록이 속성마다 값을 하나씩 가지므로, 분모는 군집의 크기와 같습니다.",
          "한 속성의 비율은 군집에서 아무 기록이나 뽑았을 때 값이 일치할 확률입니다.",
          "따라서 합은 뽑은 기록과 일치하는 속성의 수의 기댓값입니다.",
        ],
      },
      {
        title: "넣을 군집 고르기",
        tex: "c^*=\\arg\\max_c\\mathrm{Sim}(C_c,t),\\qquad \\mathrm{Sim}(C_{c^*},t)\\ge s",
        symbols: "c*: 가장 닮은 군집, s: 유사도 기준",
        meaning: "가장 닮은 군집이라도 기준에 못 미치면 받아들이지 않습니다.",
        derivation: [
          "s가 0이면 모든 기록이 첫 군집에 들어갑니다.",
          "s가 m이면 군집의 모든 기록과 완전히 같아야 들어갈 수 있습니다.",
        ],
      },
    ],
    numerical: {
      title: "색과 모양을 적은 네 기록, 기준 1",
      steps: [
        "(빨강, 원)이 첫 군집을 만듭니다.",
        "(빨강, 네모)의 닮음은 1/1+0/1 = 1입니다. 기준 이상이므로 같은 군집에 넣습니다.",
        "(파랑, 세모)의 닮음은 0이라 둘째 군집을 만듭니다.",
        "(빨강, 원)은 첫 군집과의 닮음이 2/2+1/2 = 1.5, 둘째 군집과는 0입니다. 첫 군집에 넣습니다.",
      ],
    },
    parameters: [
      {
        key: "threshold",
        effect:
          "크면 값이 거의 같은 기록만 모여 군집이 늘고, 작으면 군집이 합쳐집니다.",
        experiment: "1과 4에서 군집 수를 비교하세요.",
      },
      {
        key: "selection",
        effect:
          "읽는 순서를 바꿉니다. 한 번 넣은 기록은 옮기지 않으므로 순서가 결과에 남습니다.",
        experiment: "섞은 순서에서 시드를 바꾸며 군집이 그대로인지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n·K·m). K는 만들어진 군집의 수, m은 속성의 수입니다.",
      implementation: "기록마다 모든 군집의 닮음을 구합니다.",
      space: "O(n+K·m·V). V는 속성마다 값의 수입니다.",
      cost: "기록은 한 번만 읽습니다. 기준이 커서 군집이 많아지면 그만큼 느려집니다.",
    },
    implementation: [
      "속성의 가중치는 모두 1입니다.",
      "닮음이 같으면 먼저 생긴 군집에 넣습니다.",
      "개수표를 디스크에 두는 변형과, 작은 군집을 이상치로 지우는 단계는 넣지 않았습니다.",
    ],
    comparison: [
      {
        other: "Leader",
        difference:
          "둘 다 한 번 읽으며 기준에 못 미치면 새 군집을 만듭니다. 리더는 첫 점 하나와의 거리를 보고, 스퀴저는 군집 전체의 값 비율을 봅니다.",
      },
      {
        other: "K-Modes",
        difference:
          "K-Modes는 군집 수를 정하고 여러 번 읽으며 기록을 옮깁니다. 스퀴저는 한 번만 읽고 옮기지 않습니다.",
      },
    ],
    references: [
      {
        title:
          "He, Xu & Deng (2002), Squeezer: An Efficient Algorithm for Clustering Categorical Data",
        url: "https://jcst.ict.ac.cn/article/id/859",
        note: "한 번 읽기와 유사도 기준",
      },
      {
        title: "Categorical data clustering: 25 years beyond K-modes",
        url: "https://arxiv.org/abs/2408.17244",
        note: "범주형 군집화 개관",
      },
    ],
    preset: "categorical",
    experimentDataset: sample("records-requests", 24),
    experimentParams: { threshold: 2.5 },
    events: ["distance", "assign", "expand", "finish"],
    advanced: [
      "군집이 커질수록 드문 값의 비율은 0에 가까워지지 않고 그 값의 실제 비율로 다가갑니다. 그래서 기준은 군집의 크기와 상관없이 같은 뜻을 갖습니다.",
      "속성이 하나씩 천천히 바뀌는 기록에서는 군집의 비율도 함께 바뀌어, 경계가 읽은 순서에 따라 정해집니다.",
    ],
  },
  CLOPE: {
    purpose:
      "장바구니처럼 품목을 담은 기록을 많이 겹치는 것끼리 묶습니다. 기록끼리 비교하지 않고, 군집의 품목 히스토그램이 좁고 높아지는 쪽을 고릅니다.",
    analogy:
      "여행 가방 여러 개에 짐을 나눌 때, 같은 물건을 챙긴 사람끼리 한 가방을 쓰면 종류는 적고 개수는 많아지는 것과 같습니다.",
    operations: [
      {
        title: "품목으로 바꾸기",
        input: "기록",
        calculation: "없는 품목을 빼고, 가진 품목만 남깁니다.",
        output: "품목의 집합",
      },
      {
        title: "늘어날 이익 구하기",
        input: "기록 하나, 군집마다의 히스토그램",
        calculation:
          "기록을 넣었을 때 품목의 총 개수, 종류의 수, 기록의 수로 이익이 얼마나 느는지 구합니다. 빈 군집도 함께 살핍니다.",
        output: "군집마다 늘어날 이익",
      },
      {
        title: "처음 넣기",
        input: "늘어날 이익",
        calculation: "이익이 가장 크게 느는 군집에 넣습니다.",
        output: "첫 군집",
      },
      {
        title: "다시 살피기",
        input: "모든 기록",
        calculation:
          "기록을 하나씩 빼서 이익이 더 큰 군집으로 옮깁니다. 한 바퀴 도는 동안 옮긴 기록이 없으면 멈춥니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "이익",
        tex: "\\mathrm{Profit}_r=\\frac{\\sum_{c}\\frac{S_c}{W_c^{\\,r}}\\,N_c}{\\sum_{c}N_c}",
        symbols:
          "S: 군집에 든 품목의 총 개수, W: 품목의 종류 수, N: 기록의 수, r: 반발 계수",
        meaning: "히스토그램이 좁고 높은 군집에 기록이 많을수록 큽니다.",
        derivation: [
          "히스토그램의 평균 높이는 H = S/W입니다.",
          "높이만 보면 종류가 늘어도 손해가 작으므로, 폭으로 한 번 더 나눈 H/W = S/W²을 씁니다.",
          "나누는 정도를 지수 r로 풀어 놓으면, r로 겹침을 얼마나 엄격히 볼지 정할 수 있습니다.",
        ],
      },
      {
        title: "기록 하나를 더한 이익",
        tex: "\\Delta=\\frac{(S+|t|)(N+1)}{W'^{\\,r}}-\\frac{S\\,N}{W^{\\,r}}",
        symbols:
          "|t|: 기록의 품목 수, W′: 기록을 넣은 뒤의 종류 수, S, W, N: 넣기 전의 값",
        meaning: "지난 기록을 다시 보지 않고 군집의 세 숫자만으로 구합니다.",
        derivation: [
          "이익의 분모는 전체 기록의 수라서 어느 군집에 넣어도 같습니다.",
          "분자에서는 기록이 들어간 군집의 항만 바뀌므로 그 차이만 비교하면 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "품목 여섯 가지, 장바구니 다섯 개, r=2",
      steps: [
        "{ab, abc, acd}와 {de, def}로 나눕니다. 첫 군집은 S=8, W=4, N=3이라 8/16×3 = 1.5입니다.",
        "둘째 군집은 S=5, W=3, N=2라 5/9×2 ≈ 1.111입니다. 이익은 (1.5+1.111)/5 ≈ 0.522입니다.",
        "{ab, abc}와 {acd, de, def}로 나누면 (1.111+8/25×3)/5 ≈ 0.414입니다.",
        "이익이 더 큰 첫 번째 나누기가 낫습니다.",
      ],
    },
    parameters: [
      {
        key: "beta",
        effect:
          "크면 종류가 느는 것을 더 꺼려 군집이 잘게 나뉘고, 작으면 조금 겹쳐도 합칩니다.",
        experiment: "1.2와 2.5에서 군집 수와 작은 군집을 비교하세요.",
      },
      {
        key: "iterations",
        effect: "모든 기록을 다시 살피는 횟수의 한도입니다.",
        experiment: "1로 줄여도 결과가 같은지 확인하세요.",
      },
    ],
    complexity: {
      theory: "한 바퀴에 O(n·K·A)입니다. A는 기록의 평균 품목 수입니다.",
      implementation:
        "기록마다 모든 군집에서 새로 생기는 종류의 수를 세어 이익을 구합니다.",
      space: "O(n·A+K·V). V는 품목의 종류 수입니다.",
      cost: "기록끼리 비교하지 않아 기록이 많아도 견딥니다. 군집이 많아지면 느려집니다.",
    },
    implementation: [
      "속성과 값의 짝을 품목 하나로 봅니다. '없음', '?'와 빈칸은 없는 품목입니다.",
      "기록은 주어진 순서로 읽고, 이익이 같으면 먼저 생긴 군집에 넣습니다.",
      "반복 횟수에 한도를 두었습니다. 한도에 먼저 닿으면 옮길 기록이 남아 있을 수 있습니다.",
    ],
    comparison: [
      {
        other: "ROCK",
        difference:
          "ROCK은 기록 쌍마다 공통 이웃을 세어 합칩니다. 클로프는 쌍을 비교하지 않고 군집의 히스토그램만 봅니다.",
      },
      {
        other: "K-Modes",
        difference:
          "K-Modes는 없는 품목끼리의 일치도 닮음으로 셉니다. 클로프는 가진 품목만 보며 군집 수도 정하지 않습니다.",
      },
    ],
    references: [
      {
        title:
          "Yang, Guan & You (2002), CLOPE: A Fast and Effective Clustering Algorithm for Transactional Data",
        url: "https://bibtex.github.io/KDD-2002-YangGY.html",
        note: "논문의 서지 정보",
      },
      {
        title: "Weka · CLOPE",
        url: "https://weka.sourceforge.io/packageMetaData/CLOPE/index.html",
        note: "공개 구현",
      },
    ],
    preset: "categorical",
    experimentDataset: sample("records-baskets", 24),
    experimentParams: { beta: 1.5 },
    events: ["assign", "expand", "move", "test", "finish"],
    advanced: [
      "기록을 옮길 때마다 이익이 늘고 나누는 방법의 수는 유한하므로 반드시 멈춥니다. 다만 하나씩 옮겨서는 더 나아지지 않는 곳일 뿐, 가장 큰 이익이라는 보장은 없습니다.",
      "품목이 하나도 없는 기록은 어디에 넣어도 종류가 늘지 않아 군집을 가르는 데 도움이 되지 않습니다.",
    ],
  },
  CACTUS: {
    purpose:
      "두 속성의 값이 함께 나온 횟수만 보고 군집을 찾습니다. 기록을 요약한 뒤에는 요약에서 후보를 만들고, 마지막에 한 번 더 읽어 확인합니다.",
    analogy:
      "사람을 한 명씩 비교하지 않고, 어떤 동네와 어떤 직업이 유난히 자주 함께 적혔는지 표를 만들어 모임을 짐작하는 것과 같습니다.",
    operations: [
      {
        title: "함께 나온 횟수 세기",
        input: "기록 전체, 배수 α",
        calculation:
          "두 속성의 값 쌍마다 횟수를 세어, 기대 횟수의 α배보다 많으면 강하게 잇습니다.",
        output: "강한 연결",
      },
      {
        title: "값 묶기",
        input: "한 속성의 값, 강한 연결",
        calculation:
          "다른 속성의 같은 값들과 이어진 값끼리 묶고, 모든 다른 속성에서 함께 묶이는 것만 남깁니다.",
        output: "속성마다의 값 묶음",
      },
      {
        title: "속성을 하나씩 붙이기",
        input: "값 묶음, 강한 연결",
        calculation:
          "묶음의 모든 값이 서로 강하게 이어질 때만 다음 속성의 묶음을 붙입니다.",
        output: "모든 속성에 걸친 후보 영역",
      },
      {
        title: "기록으로 확인하기",
        input: "후보 영역, 기록 전체",
        calculation:
          "영역 안의 기록이 고르게 흩어졌을 때 기대하는 수의 α배보다 많은지 봅니다.",
        output: "군집과 영역 밖의 기록",
      },
    ],
    equations: [
      {
        title: "강한 연결",
        tex: "\\sigma(a_i,a_j)>\\alpha\\,\\frac{|D|}{|D_i|\\,|D_j|}",
        symbols:
          "σ: 두 값이 함께 나온 기록의 수, |D|: 전체 기록의 수, |Dᵢ|: i번째 속성의 값의 수, α: 배수",
        meaning:
          "값이 고르고 속성이 서로 관계없을 때보다 α배 넘게 자주 만나는 쌍입니다.",
        derivation: [
          "값이 고르게 나오면 한 값의 확률은 1/|Dᵢ|입니다.",
          "두 속성이 독립이면 함께 나올 확률은 두 확률의 곱입니다.",
          "여기에 기록의 수를 곱하면 기대 횟수가 됩니다.",
        ],
      },
      {
        title: "영역의 확인",
        tex: "\\sigma(C_1\\times\\cdots\\times C_m)>\\alpha\\,|D|\\prod_{i=1}^{m}\\frac{|C_i|}{|D_i|}",
        symbols: "Cᵢ: i번째 속성에서 고른 값 묶음, |Cᵢ|: 그 묶음의 값의 수",
        meaning:
          "두 속성씩은 자주 만나도 모든 속성을 함께 보면 비어 있는 영역을 걸러 냅니다.",
        derivation: [
          "한 속성의 값이 묶음에 들 확률은 |Cᵢ|/|Dᵢ|입니다.",
          "모든 속성의 확률을 곱하고 기록의 수를 곱하면 영역의 기대 기록 수입니다.",
        ],
      },
    ],
    numerical: {
      title: "값이 네 개씩인 속성 둘, 기록 8개, α=1.5",
      steps: [
        "기록은 a₁b₁, a₁b₂, a₂b₁, a₂b₂와 a₃b₃, a₃b₄, a₄b₃, a₄b₄입니다. 한 쌍의 기대 횟수는 8/(4×4) = 0.5입니다.",
        "나온 쌍은 모두 한 번씩이고 기준 0.75보다 많으므로 강하게 이어집니다.",
        "a₁과 a₂는 똑같이 b₁, b₂와 이어져 한 묶음이 됩니다. a₃과 a₄도 마찬가지입니다.",
        "영역 {a₁, a₂}×{b₁, b₂}의 기대 기록은 8×½×½ = 2개, 기준은 3개입니다. 4개가 있으므로 군집입니다.",
      ],
    },
    parameters: [
      {
        key: "alpha",
        effect:
          "크면 아주 자주 만나는 값만 이어 영역이 줄고, 작으면 우연히 만난 값도 잇습니다.",
        experiment: "1.2와 3에서 영역 밖에 남는 기록의 수를 비교하세요.",
      },
    ],
    complexity: {
      theory:
        "기록은 요약할 때와 확인할 때 두 번 읽습니다. 요약은 O(n·m²)입니다.",
      implementation:
        "속성마다 모든 값 쌍의 공통 짝을 구합니다. 후보가 너무 많아지면 계산을 멈추고 알립니다.",
      space: "O(m²·V²). m은 속성의 수, V는 속성마다 값의 수입니다.",
      cost: "값의 종류가 적으면 기록이 많아도 요약이 커지지 않습니다. 종류가 많으면 요약이 커집니다.",
    },
    implementation: [
      "값 둘이면 묶음을 알아볼 수 있다고 봅니다. 군집 안의 한 쌍이라도 연결이 약하면 그 군집을 놓칠 수 있습니다.",
      "어느 쌍에도 들지 않은 값은 혼자서 묶음이 됩니다.",
      "모든 속성에 걸친 군집만 찾고, 일부 속성에만 있는 군집은 찾지 않습니다.",
      "기록이 여러 영역에 들면 기록이 더 많은 영역의 색을 칠합니다.",
    ],
    comparison: [
      {
        other: "K-Modes",
        difference:
          "K-Modes는 군집마다 대표 값 하나씩을 두고, 캑터스는 속성마다 값 여러 개를 둘 수 있습니다. 한 군집에 여러 값이 섞일 때 차이가 납니다.",
      },
      {
        other: "CLIQUE",
        difference:
          "CLIQUE은 수치 공간을 칸으로 나누어 붐비는 칸을 잇습니다. 캑터스는 범주형 값의 쌍에서 시작해 영역을 넓힙니다.",
      },
    ],
    references: [
      {
        title:
          "Ganti, Gehrke & Ramakrishnan (1999), CACTUS – Clustering Categorical Data Using Summaries",
        url: "https://www.cs.cornell.edu/johannes/papers/1999/kdd1999-cactus.pdf",
        note: "저자의 논문 사본",
      },
      {
        title: "Categorical data clustering: 25 years beyond K-modes",
        url: "https://arxiv.org/abs/2408.17244",
        note: "범주형 군집화 개관",
      },
    ],
    preset: "categorical",
    experimentDataset: sample("records-members", 180),
    experimentParams: { alpha: 1.6 },
    events: ["graph", "neighbors", "expand", "test", "finish"],
    advanced: [
      "기대 횟수는 값의 실제 빈도가 아니라 값의 종류 수로 구합니다. 그래서 아주 흔한 값은 아무 값과나 강하게 이어지기 쉽습니다.",
      "세 값이 둘씩은 모두 자주 만나도 셋이 함께 나온 적은 없을 수 있습니다. 마지막에 기록을 다시 읽어 확인하는 까닭입니다.",
    ],
  },
  LIMBO: {
    purpose:
      "범주형 기록을 합칠 때 잃는 정보가 가장 적은 쌍부터 묶습니다. 먼저 나무로 기록을 요약하고, 요약끼리 합쳐 군집 K개를 남깁니다.",
    analogy:
      "책을 줄거리로 줄일 때, 내용이 비슷한 장부터 합치면 줄거리만 보고도 원래 내용을 많이 떠올릴 수 있는 것과 같습니다.",
    operations: [
      {
        title: "분포로 바꾸기",
        input: "기록",
        calculation: "기록이 가진 값마다 1/m씩, 합이 1이 되도록 적습니다.",
        output: "기록마다의 값 분포와 무게 1/n",
      },
      {
        title: "나무에 넣기",
        input: "값 분포, 한도 φ·I/n",
        calculation:
          "잃는 정보가 가장 적은 가지를 따라 내려갑니다. 잎의 요약과 합쳐도 한도 안이면 합치고, 아니면 새 요약으로 둡니다.",
        output: "잎에 놓인 요약들",
      },
      {
        title: "요약 합치기",
        input: "잎의 요약, K",
        calculation:
          "모든 쌍 가운데 잃는 정보가 가장 적은 둘을 K개가 남을 때까지 합칩니다.",
        output: "대표 분포 K개",
      },
      {
        title: "다시 배정하기",
        input: "기록 전체, 대표 분포",
        calculation: "기록을 다시 읽어 잃는 정보가 가장 적은 대표에 넣습니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "합칠 때 잃는 정보",
        tex: "\\delta I(c_1,c_2)=\\bigl(p(c_1)+p(c_2)\\bigr)\\,\\mathrm{JS}_{\\pi}\\bigl[p(V\\mid c_1),\\,p(V\\mid c_2)\\bigr]",
        symbols:
          "p(c): 요약의 무게, p(V|c): 요약의 값 분포, JS: 무게 비율 π로 섞은 젠슨–섀넌 발산",
        meaning: "두 요약을 구별하지 못하게 되면서 잃는 비트 수입니다.",
        derivation: [
          "군집이 값에 대해 알려 주는 정보는 I(V;C) = Σ p(c)·KL[p(V|c) ‖ p(V)]입니다.",
          "합친 분포는 두 분포를 무게대로 평균한 것입니다.",
          "합치기 전후의 정보를 빼면 p(V)가 지워지고, 두 분포와 그 평균 사이의 차이만 남습니다.",
        ],
      },
      {
        title: "요약의 한도",
        tex: "\\delta I\\le\\varphi\\,\\frac{I(V;T)}{n}",
        symbols:
          "φ: 요약 정도, I(V;T): 기록이 값에 대해 알려 주는 정보, n: 기록의 수",
        meaning: "기록 하나가 평균적으로 지닌 정보의 φ배까지 잃어도 합칩니다.",
        derivation: [
          "전체 정보를 기록의 수로 나누면 기록 하나의 평균 몫입니다.",
          "φ가 0이면 값이 모두 같은 기록끼리만 합칩니다.",
        ],
      },
    ],
    numerical: {
      title: "감독과 장르를 적은 영화 세 편",
      steps: [
        "(김, 액션), (김, 범죄), (이, 멜로)의 무게는 1/3씩이고, 가진 값에 ½씩을 줍니다.",
        "앞의 두 편은 감독이 같아 발산이 0.5입니다. 합치면 2/3×0.5 ≈ 0.333비트를 잃습니다.",
        "첫 편과 셋째 편은 겹치는 값이 없어 발산이 1이고, 2/3 ≈ 0.667비트를 잃습니다.",
        "앞의 두 편을 합칩니다. 정보는 1.252비트에서 0.918비트로 줄어, 차이가 0.333비트와 맞습니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "합치기를 멈출 군집 수입니다. 나무의 요약에는 영향이 없습니다.",
        experiment: "2와 4에서 마지막 합치기가 잃는 정보를 비교하세요.",
      },
      {
        key: "threshold",
        effect:
          "크면 요약의 수가 줄어 빨라지지만 다른 기록이 일찍 섞입니다. 지나치게 크면 요약이 하나만 남습니다.",
        experiment: "0과 0.8에서 요약의 수와 마지막 군집을 비교하세요.",
      },
      {
        key: "branching",
        effect: "크면 나무가 낮아지고, 마디마다 비교할 요약이 늘어납니다.",
        experiment: "2와 8에서 마디가 갈라지는 횟수를 비교하세요.",
      },
    ],
    complexity: {
      theory:
        "나무에 넣기는 O(n·B·h·V), 합치기는 요약의 수 L에 대해 L²에 비례하는 거리표가 필요합니다.",
      implementation:
        "합칠 때마다 거리표 전체에서 가장 작은 값을 찾으므로 O(L³+L²·V)입니다.",
      space: "O(L·(V+L)). V는 모든 속성의 값의 수입니다.",
      cost: "φ를 키워 요약의 수를 줄이면 합치기가 크게 빨라집니다.",
    },
    implementation: [
      "요약은 잃는 정보로만 제한합니다. 메모리 크기에 맞추는 변형은 없습니다.",
      "한도에 쓸 전체 정보를 구하려고 기록을 먼저 한 번 읽습니다.",
      "K는 직접 정합니다. 잃는 정보의 변화를 보고 K를 고르는 단계는 없습니다.",
    ],
    comparison: [
      {
        other: "BIRCH",
        difference:
          "나무로 먼저 요약하는 틀이 같습니다. BIRCH는 수치의 합과 거리를, 림보는 값의 분포와 잃는 정보를 씁니다.",
      },
      {
        other: "COBWEB",
        difference:
          "코브웹은 범주 효용으로 나무를 키우고 되돌리기도 합니다. 림보의 나무는 요약일 뿐이며 군집은 그 뒤의 합치기로 정합니다.",
      },
    ],
    references: [
      {
        title:
          "Andritsos, Tsaparas, Miller & Sevcik (2004), LIMBO: Scalable Clustering of Categorical Data",
        url: "https://www.cs.uoi.gr/~tsap/publications/limbo.pdf",
        note: "저자의 논문 사본",
      },
      {
        title:
          "Andritsos, Scalable Clustering of Categorical Data and Applications",
        url: "https://ftp.cs.toronto.edu/csrg-technical-reports/503/AndritsosPhDThesis.pdf",
        note: "저자의 박사 논문",
      },
    ],
    preset: "categorical",
    experimentDataset: sample("records-films", 24),
    experimentParams: { k: 3, threshold: 0.5 },
    events: ["insert", "merge", "tree-split", "aggregate", "assign", "finish"],
    advanced: [
      "정보 병목은 기록을 군집으로 줄이면서 값에 대한 정보를 지키는 문제입니다. 림보의 합치기는 이 문제를 아래에서 위로 욕심껏 푸는 방법입니다.",
      "잃는 정보에는 무게가 곱해집니다. 그래서 분포가 같은 만큼 달라도 작은 군집이 먼저 합쳐집니다.",
    ],
  },
  ...recordStreamLessons,
} satisfies Record<MoreId<"records">, Lesson>;
