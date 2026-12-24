import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { chainLessons } from "./hierarchy-2";
const graphLessons = {
  CHAMELEON: {
    purpose:
      "점을 작은 조각으로 나눈 뒤 닮은 조각끼리 다시 합칩니다. 두 조각을 잇는 간선이 조각 안쪽만큼 많고 가까울 때만 합치므로, 모양과 밀도가 다른 군집도 다룰 수 있습니다.",
    analogy:
      "찢어진 지도를 맞출 때 맞닿은 길의 수와 굵기를 각 조각 안의 길과 견주는 것과 같습니다. 안쪽만큼 촘촘히 이어지면 한 장이었다고 봅니다.",
    operations: [
      {
        title: "이웃 그래프 만들기",
        input: "점, 이웃 수",
        calculation:
          "점마다 가까운 점들과 잇고, 가까울수록 큰 무게를 간선에 줍니다.",
        output: "무게가 있는 그래프",
      },
      {
        title: "잘게 나누기",
        input: "가장 큰 조각",
        calculation:
          "끊기는 간선의 무게가 작도록 둘로 나눕니다. 모든 조각이 정한 크기 이하가 될 때까지 되풀이합니다.",
        output: "작은 조각들",
      },
      {
        title: "연결성과 근접성 재기",
        input: "조각 두 개와 그 사이 간선",
        calculation:
          "사이 간선의 총 무게와 평균 무게를 각 조각을 반으로 가르는 간선의 값과 비교합니다.",
        output: "RI, RC",
      },
      {
        title: "가장 닮은 두 조각 합치기",
        input: "모든 조각 쌍의 점수",
        calculation:
          "RI·RCᵅ가 가장 큰 쌍을 합칩니다. 군집이 K개가 되거나 이어진 쌍이 없으면 멈춥니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "상대 연결성",
        tex: "RI(C_i,C_j)=\\frac{|EC_{\\{C_i,C_j\\}}|}{\\tfrac12\\left(|EC_{C_i}|+|EC_{C_j}|\\right)}",
        symbols:
          "EC{Ci,Cj}: 두 조각을 잇는 간선, EC_C: C를 거의 반으로 가르는 최소 절단, |·|: 무게의 합",
        meaning:
          "두 조각이 각자의 안쪽에 견주어 얼마나 많이 이어졌는지 나타냅니다.",
        derivation: [
          "사이 간선의 무게만 쓰면 큰 조각끼리 늘 유리합니다.",
          "각 조각을 반으로 가르는 데 드는 무게는 그 조각의 안쪽 결속을 나타냅니다.",
          "두 결속의 평균으로 나누면 조각마다 다른 기준에 맞춘 비가 됩니다.",
        ],
      },
      {
        title: "상대 근접성",
        tex: "RC(C_i,C_j)=\\frac{\\bar S_{EC_{\\{C_i,C_j\\}}}}{\\frac{|C_i|}{|C_i|+|C_j|}\\bar S_{EC_{C_i}}+\\frac{|C_j|}{|C_i|+|C_j|}\\bar S_{EC_{C_j}}}",
        symbols: "S̄: 간선 무게의 평균, |C|: 조각에 든 점의 수",
        meaning:
          "두 조각 사이의 간선이 조각 안쪽의 간선만큼 가까운지 나타냅니다.",
        derivation: [
          "총합 대신 평균을 쓰므로 간선 수의 영향을 받지 않습니다.",
          "안쪽 평균은 조각의 크기로 가중합니다. 작은 조각의 우연한 값에 덜 흔들립니다.",
        ],
      },
      {
        title: "합칠 쌍의 점수",
        tex: "\\operatorname*{arg\\,max}_{i\\ne j}\\;RI(C_i,C_j)\\cdot RC(C_i,C_j)^{\\alpha}",
        symbols: "α: 근접성에 두는 비중, i와 j: 서로 다른 조각",
        meaning: "α가 1보다 크면 연결의 수보다 가까움을 더 중시합니다.",
        derivation: [
          "둘 가운데 하나라도 0에 가까우면 곱도 작아집니다.",
          "잘 이어지고 가깝기도 한 쌍만 높은 점수를 얻습니다.",
        ],
      },
    ],
    numerical: {
      title: "점 두 개씩인 조각 A와 B, α=2",
      steps: [
        "A를 반으로 가르는 간선의 무게는 0.9, B는 0.7이고, A와 B 사이에는 무게 0.4와 0.2인 간선이 있습니다.",
        "RI = (0.4+0.2) ÷ ((0.9+0.7)/2) = 0.6 ÷ 0.8 = 0.75입니다.",
        "RC = 0.3 ÷ (0.5×0.9+0.5×0.7) = 0.3 ÷ 0.8 = 0.375입니다.",
        "점수는 0.75 × 0.375² ≈ 0.105입니다.",
      ],
    },
    parameters: [
      {
        key: "neighbors",
        effect:
          "늘리면 그래프가 촘촘해지고, 줄이면 군집 안에서도 그래프가 끊길 수 있습니다.",
        experiment: "이웃 수를 3으로 줄여 군집이 K개보다 많이 남는지 보세요.",
      },
      {
        key: "minSize",
        effect:
          "작을수록 조각이 많아집니다. 너무 작으면 조각 안쪽의 값을 믿기 어렵습니다.",
        experiment: "5와 20에서 합치는 순서를 비교해 보세요.",
      },
      {
        key: "alpha",
        effect: "0이면 연결성만 봅니다. 키우면 밀도가 다른 조각을 덜 합칩니다.",
        experiment: "밀도가 다른 군집에서 0과 3을 비교해 보세요.",
      },
      {
        key: "k",
        effect: "합치기를 멈출 군집 수입니다. 나누는 단계에는 영향이 없습니다.",
        experiment: "1로 두고 마지막 병합의 점수가 얼마나 낮은지 보세요.",
      },
    ],
    complexity: {
      theory:
        "저차원에서 공간 색인을 쓰면 O(nm + n log n + m² log m)입니다. m은 조각의 수입니다.",
      implementation:
        "이웃을 모두 정렬해 O(n² log n)이고, 이분할은 조각의 크기 s에 대해 한 번 훑을 때마다 O(s²)입니다.",
      space: "이웃 수 k에 대해 O(nk)",
      cost: "합칠 때마다 새 군집을 다시 반으로 갈라 보는 계산이 큰 몫을 차지합니다.",
    },
    implementation: [
      "논문은 hMETIS로 그래프를 여러 단계로 줄였다 펴며 나눕니다. 여기서는 한 단계에서 영역을 키운 뒤 Fiduccia–Mattheyses 방법으로 다듬습니다.",
      "나눌 때는 양쪽에 점을 25% 이상, 안쪽 결속을 잴 때는 40% 이상 남깁니다.",
      "간선의 무게는 1/(1+거리/평균 간선 길이)입니다.",
      "점이 하나이거나 이미 끊긴 조각은 가를 간선이 없어 그래프의 평균 무게를 대신 씁니다.",
    ],
    comparison: [
      {
        other: "CURE",
        difference:
          "CURE는 대표점 사이의 거리만 보고, 카멜레온은 두 군집의 안쪽 상태까지 비교합니다.",
      },
      {
        other: "ROCK",
        difference:
          "ROCK은 공통 이웃의 수를 미리 정한 식으로 보정하고, 카멜레온은 실제 안쪽 절단으로 보정합니다.",
      },
    ],
    references: [
      {
        title:
          "Karypis, Han & Kumar (1999), Chameleon: Hierarchical clustering using dynamic modeling",
        url: "https://doi.org/10.1109/2.781637",
        note: "두 단계 구조, RI와 RC의 정의",
      },
      {
        title: "Chameleon 2: An Improved Graph-Based Clustering Algorithm",
        url: "https://dl.acm.org/doi/fullHtml/10.1145/3299876",
        note: "원래 방법의 정리와 개선",
      },
    ],
    preset: "moons",
    events: ["graph", "split", "distance", "merge", "finish"],
    advanced: [
      "RI와 RC에 각각 문턱값을 두고 둘 다 넘는 쌍만 합치는 방식도 논문에 있습니다. 여기서는 곱을 최대로 하는 방식을 씁니다.",
      "균형 잡힌 최소 절단은 NP-난해라서 어떤 이분할 방법이든 근사해를 씁니다.",
    ],
    experimentParams: { k: 2, minSize: 4, neighbors: 4 },
  },
  FINCH: {
    purpose:
      "점마다 가장 가까운 이웃 하나와 이어 묶고, 묶음끼리 되풀이합니다. 거리 기준이나 군집 수를 정하지 않아도 몇 단계의 분할이 저절로 나옵니다.",
    analogy:
      "모두가 가장 친한 친구 한 명과 손을 잡습니다. 손으로 이어진 무리가 하나의 모둠이 되고, 다음에는 모둠이 가장 가까운 모둠과 손을 잡습니다.",
    operations: [
      {
        title: "첫 이웃 찾기",
        input: "점 또는 군집 평균",
        calculation: "저마다 가장 가까운 상대 하나를 찾습니다.",
        output: "첫 이웃 목록",
      },
      {
        title: "잇기",
        input: "첫 이웃 목록",
        calculation:
          "한쪽이 다른 쪽의 첫 이웃이거나, 둘의 첫 이웃이 같으면 잇습니다.",
        output: "이웃 그래프",
      },
      {
        title: "한 단계 묶기",
        input: "이웃 그래프",
        calculation: "이어진 것끼리 모두 한 군집으로 묶습니다.",
        output: "이 단계의 분할",
      },
      {
        title: "평균으로 되풀이",
        input: "이 단계의 군집",
        calculation:
          "군집마다 평균을 구해 새 점으로 삼고 처음부터 반복합니다. 하나만 남으면 끝납니다.",
        output: "점점 거칠어지는 분할들",
      },
    ],
    equations: [
      {
        title: "첫 이웃 연결",
        tex: "A(i,j)=\\begin{cases}1,&j=\\kappa_i\\ \\text{또는}\\ i=\\kappa_j\\ \\text{또는}\\ \\kappa_i=\\kappa_j\\\\0,&\\text{그 밖}\\end{cases}",
        symbols: "κᵢ: i의 첫 이웃, A: 연결 여부를 적은 행렬",
        meaning: "거리의 크기가 아니라 누가 가장 가까운지만 씁니다.",
        derivation: [
          "첫 이웃 관계는 한쪽 방향일 수 있으므로 어느 쪽이든 성립하면 잇습니다.",
          "같은 이웃을 가리키는 둘은 그 이웃을 거쳐 이미 이어지므로, 세 번째 조건은 연결 성분을 바꾸지 않습니다.",
        ],
      },
      {
        title: "단계마다 줄어드는 수",
        tex: "|\\Gamma_{t+1}|\\le\\left\\lfloor\\tfrac{|\\Gamma_t|}{2}\\right\\rfloor",
        symbols: "Γₜ: t번째 단계의 분할, |Γₜ|: 그 군집 수",
        meaning: "단계마다 군집 수가 절반 이하로 줄어 금방 끝납니다.",
        derivation: [
          "모든 군집이 적어도 하나와 이어지므로 새 군집은 이전 군집을 둘 이상 담습니다.",
          "따라서 단계의 수는 log₂n을 넘지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 다섯 점 0, 1, 3, 10, 11",
      steps: [
        "첫 이웃은 0→1, 1→0, 3→1, 10→11, 11→10입니다.",
        "이어진 것끼리 묶으면 1단계는 {0, 1, 3}과 {10, 11}입니다.",
        "두 평균은 약 1.33과 10.5입니다. 둘뿐이라 서로가 첫 이웃이므로 2단계에서 하나가 됩니다.",
      ],
    },
    parameters: [
      {
        key: "level",
        effect:
          "분할 가운데 어느 것을 볼지 고릅니다. 계산되는 분할은 바뀌지 않습니다.",
        experiment: "1부터 하나씩 올리며 군집 수가 줄어드는 폭을 보세요.",
      },
      {
        key: "selection",
        effect:
          "군집 수로 고르면 K보다 군집이 많은 단계에서 한 쌍씩 합쳐 정확히 K개를 만듭니다.",
        experiment: "섬 다섯 개에서 군집 수를 5로 정해 보세요.",
      },
      {
        key: "k",
        effect: "군집 수로 고를 때만 쓰입니다.",
        experiment: "단계 사이에 없는 군집 수를 넣어 보세요.",
      },
    ],
    complexity: {
      theory: "근사 최근접 탐색을 쓰면 O(n log n)입니다.",
      implementation: "모든 쌍의 거리를 재므로 O(n²d)입니다.",
      space: "O(n). 거리는 저장하지 않습니다.",
      cost: "첫 단계의 이웃 찾기가 대부분입니다. 다음 단계부터는 점의 수가 절반 이하입니다.",
    },
    implementation: [
      "거리는 유클리드 거리입니다. 공개 코드의 기본값은 코사인 거리입니다.",
      "거리가 같으면 먼저 나온 점을 첫 이웃으로 삼습니다.",
      "공개 코드에는 첫 단계의 최대 연결 거리보다 먼 연결을 버리는 조기 종료 규칙이 있지만, 여기서는 논문의 기본 절차만 따릅니다.",
    ],
    comparison: [
      {
        other: "AGNES",
        difference:
          "AGNES는 한 번에 한 쌍만 합치고, FINCH는 한 단계에서 모든 첫 이웃을 함께 합칩니다.",
      },
      {
        other: "Affinity Propagation",
        difference:
          "친화도 전파는 선호도에 따라 군집 수가 달라지지만, FINCH에는 조절할 값이 없습니다.",
      },
    ],
    references: [
      {
        title:
          "Sarfraz, Sharma & Stiefelhagen (2019), Efficient Parameter-free Clustering Using First Neighbor Relations",
        url: "https://arxiv.org/abs/1902.11266",
        note: "연결식과 두 알고리즘",
      },
      {
        title: "FINCH-Clustering",
        url: "https://github.com/ssarfraz/FINCH-Clustering",
        note: "저자가 공개한 코드",
      },
    ],
    preset: "moons",
    events: ["neighbors", "merge", "extract"],
    advanced: [
      "첫 이웃만 이은 그래프의 한 연결 성분에는 서로를 첫 이웃으로 삼는 쌍이 꼭 하나 있습니다. 거리가 같은 쌍이 없을 때의 성질입니다.",
      "둘째 단계부터는 평균만 비교하므로, 고리처럼 평균이 겹치는 군집은 나누지 못합니다.",
    ],
    experimentParams: { level: 2 },
  },
  HACAM: {
    purpose:
      "합친 군집을 가장 잘 대표하는 점을 골라 가며 계층을 만듭니다. 대표점은 평균이 아니라 실제 데이터이므로, 어떤 거리에도 쓸 수 있습니다.",
    analogy:
      "두 마을을 합칠 때마다 모두가 걷는 거리의 합이 가장 작은 집을 새 회관으로 정합니다. 회관까지 걷는 거리가 가장 적게 늘어나는 두 마을부터 합칩니다.",
    operations: [
      {
        title: "점마다 대표점",
        input: "점과 거리",
        calculation: "모든 점을 크기 1인 군집이자 자신의 대표점으로 둡니다.",
        output: "n개의 군집",
      },
      {
        title: "합친 비용 재기",
        input: "모든 군집 쌍",
        calculation:
          "두 군집을 합쳤을 때 거리 합이 가장 작아지는 점과 그 합을 구합니다.",
        output: "쌍마다 비용과 대표점 후보",
      },
      {
        title: "가장 싼 쌍 합치기",
        input: "쌍별 비용",
        calculation:
          "비용이 가장 작은 쌍을 합치고 후보를 새 대표점으로 삼습니다.",
        output: "새 군집과 대표점",
      },
      {
        title: "K개에서 자르기",
        input: "합친 순서",
        calculation: "군집이 K개였던 때의 소속과 대표점을 꺼냅니다.",
        output: "군집과 대표점 K개",
      },
    ],
    equations: [
      {
        title: "거리 합",
        tex: "TD(C)=\\min_{m\\in C}\\sum_{x\\in C}d(x,m)",
        symbols: "C: 군집, m: 대표점 후보, d: 두 점의 거리",
        meaning: "군집을 실제 점 하나로 대표할 때 드는 가장 작은 비용입니다.",
        derivation: [
          "후보마다 군집의 모든 점까지의 거리를 더합니다.",
          "합이 가장 작은 후보가 대표점, 곧 메도이드입니다.",
        ],
      },
      {
        title: "거리 합 증가량",
        tex: "\\Delta(A,B)=TD(A\\cup B)-TD(A)-TD(B)",
        symbols: "A, B: 합칠 두 군집, TD: 대표점까지의 거리 합",
        meaning: "합치면서 비용이 얼마나 늘어나는지 나타냅니다.",
        derivation: [
          "전체 비용은 군집마다 구한 TD의 합입니다.",
          "A와 B를 합치면 두 항이 사라지고 TD(A∪B)가 들어옵니다.",
          "나머지 군집은 그대로이므로 차이가 곧 전체 비용의 변화입니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 세 점 0, 1, 5",
      steps: [
        "0과 1을 합치는 비용이 1로 가장 작습니다. TD({0, 1}) = 1입니다.",
        "세 점의 거리 합은 0에서 6, 1에서 5, 5에서 9이므로 대표점은 1입니다.",
        "증가량은 5 − 1 − 0 = 4입니다. 병합 높이는 1, 4입니다.",
        "합친 뒤의 거리 합을 기준으로 하면 높이는 1, 5입니다.",
      ],
    },
    parameters: [
      {
        key: "linkage",
        effect:
          "증가량은 전체 비용을 적게 늘리고, 거리 합은 작은 군집끼리 먼저 합치며, 대표점 거리는 두 대표점만 비교합니다.",
        experiment: "크기가 다른 군집에서 세 기준을 비교해 보세요.",
      },
      {
        key: "k",
        effect: "계층을 자를 위치만 바꿉니다. 합치는 순서는 같습니다.",
        experiment: "2부터 5까지 바꾸며 대표점이 어떻게 달라지는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n³)",
      implementation:
        "군집마다 모든 점까지의 거리 합을 저장해, 한 쌍의 비용을 두 군집의 크기만큼만 계산합니다.",
      space: "O(n²)",
      cost: "합칠 때마다 새 군집과 나머지 군집의 비용을 모두 다시 구합니다.",
    },
    implementation: [
      "가장 싼 쌍은 전체를 훑어 찾습니다. 논문과 ELKI는 군집마다 가장 가까운 상대를 기억해 이 과정을 줄입니다.",
      "대표점 후보가 비기면 먼저 나온 점을 고릅니다. 점이 둘인 군집은 늘 비깁니다.",
      "대표점 사이 거리는 이 논문보다 앞선 메도이드 연결입니다. 비교할 수 있게 함께 넣었습니다.",
    ],
    comparison: [
      {
        other: "PAM",
        difference:
          "PAM은 정해진 K에서 대표점을 바꿔 가며 비용을 줄입니다. K 하나만 필요하면 PAM의 비용이 대체로 더 작습니다.",
      },
      {
        other: "AGNES",
        difference:
          "AGNES의 Ward 연결은 평균까지의 제곱 거리를, 이 방법은 대표점까지의 거리를 씁니다.",
      },
    ],
    references: [
      {
        title:
          "Schubert (2021), HACAM: Hierarchical Agglomerative Clustering Around Medoids – and its Limitations",
        url: "https://ceur-ws.org/Vol-2993/paper-19.pdf",
        note: "제안과 한계 분석",
      },
      {
        title: "ELKI · HACAM",
        url: "https://elki-project.github.io/releases/current/doc/elki/clustering/hierarchical/HACAM.html",
        note: "저자의 구현 문서",
      },
    ],
    preset: "blobs",
    events: ["distance", "merge", "extract"],
    advanced: [
      "K개일 때의 최적 대표점 군집은 K+1개일 때의 최적 군집을 합쳐 얻는다는 보장이 없습니다. 계층을 지키는 만큼 비용에서 손해를 봅니다.",
      "증가량과 대표점 거리에서는 병합 높이가 앞선 병합보다 낮아질 수 있어, 덴드로그램의 가지가 뒤집혀 보이기도 합니다. 거리 합에서는 그런 일이 없습니다.",
    ],
    experimentParams: { k: 3 },
  },
} satisfies Partial<Record<MoreId<"hierarchy">, Lesson>>;
export const hierarchyLessons: Record<MoreId<"hierarchy">, Lesson> = {
  ...graphLessons,
  ...chainLessons,
};
