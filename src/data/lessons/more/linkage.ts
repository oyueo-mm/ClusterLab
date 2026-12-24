import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { linkageLessons2 } from "./linkage-2";
const treeLessons = {
  Genie: {
    purpose:
      "군집 크기가 한쪽으로 쏠리지 않게 가까운 것부터 합칩니다. 최단 연결법처럼 굽은 모양을 따라가면서도, 이상치가 군집 하나를 차지하는 일을 막습니다.",
    analogy:
      "모둠을 짤 때 가까운 친구끼리 묶다가, 한 모둠만 커지면 가장 작은 모둠부터 옆 모둠과 합치게 하는 것과 같습니다.",
    operations: [
      {
        title: "최소 신장 나무",
        input: "점 사이의 거리",
        calculation:
          "모든 점을 고리 없이 잇는 간선 가운데 길이의 합이 가장 작은 것을 구합니다.",
        output: "간선 n−1개",
      },
      {
        title: "크기의 쏠림 재기",
        input: "지금 군집들의 크기",
        calculation: "지니 계수를 구해 임계값과 비교합니다.",
        output: "쏠림 여부",
      },
      {
        title: "합칠 간선 고르기",
        input: "아직 쓰지 않은 간선",
        calculation:
          "쏠리지 않았으면 가장 짧은 간선을, 쏠렸으면 가장 작은 군집에 닿은 간선 중 가장 짧은 것을 고릅니다.",
        output: "간선 하나",
      },
      {
        title: "K개까지 합치기",
        input: "고른 간선",
        calculation: "양 끝의 군집을 합치고 크기를 다시 잽니다.",
        output: "군집 K개와 계층",
      },
    ],
    equations: [
      {
        title: "군집 크기의 지니 계수",
        tex: "G(c)=\\frac{\\sum_{i=1}^{m}(m-2i+1)\\,c_{(i)}}{(m-1)\\sum_{i=1}^{m}c_i}",
        symbols: "m: 군집 수, c₍ᵢ₎: i번째로 큰 군집의 크기",
        meaning: "크기가 모두 같으면 0, 하나가 거의 다 가지면 1에 가깝습니다.",
        derivation: [
          "모든 군집 쌍의 크기 차이를 더하면 Σ|cᵢ−cⱼ|입니다.",
          "큰 순서로 늘어놓으면 i번째 값은 m−i번 더해지고 i−1번 빠지므로 계수가 m−2i+1입니다.",
          "가장 쏠렸을 때의 값 (m−1)Σc로 나누면 0과 1 사이가 됩니다.",
        ],
      },
      {
        title: "합칠 쌍의 규칙",
        tex: "(A,B)=\\begin{cases}\\arg\\min d(A,B)&G\\le g\\\\ \\arg\\min\\limits_{\\min(|A|,|B|)=c_{\\min}}d(A,B)&G>g\\end{cases}",
        symbols:
          "d(A,B): 두 군집의 가장 가까운 점 사이 거리, g: 지니 임계값, c_min: 가장 작은 군집의 크기",
        meaning:
          "쏠림이 임계값을 넘은 동안에는 가장 작은 군집이 반드시 합쳐집니다.",
        derivation: [
          "군집에서 밖으로 나가는 가장 짧은 간선은 늘 최소 신장 나무 안에 있습니다.",
          "그래서 어느 규칙을 쓰든 나무의 간선만 살피면 됩니다.",
          "g=1이면 둘째 줄이 쓰이지 않아 최단 연결법과 같습니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 여섯 점, K=2, 임계값 0.3",
      steps: [
        "점 0, 1, 2.1, 10, 11.2, 30에서 가까운 순서대로 0–1, 1–2.1을 합칩니다.",
        "크기가 3, 1, 1, 1이 되어 G = (3·3+1−1−3) ÷ (3·6) ≈ 0.333입니다. 0.3을 넘었으므로 크기 1인 군집을 먼저 봅니다.",
        "가장 짧은 후보 10–11.2를 합치면 크기는 3, 2, 1이고 G = 4 ÷ 12 ≈ 0.333입니다.",
        "가장 작은 군집 {30}을 거리 18.8로 합칩니다. 더 짧은 간선 7.9는 남아 {0, 1, 2.1}과 {10, 11.2, 30}이 됩니다.",
        "임계값이 1이면 7.9를 써서 {30}이 홀로 남습니다.",
      ],
    },
    parameters: [
      {
        key: "threshold",
        effect:
          "낮추면 크기가 고른 군집이, 높이면 최단 연결법에 가까운 결과가 나옵니다.",
        experiment: "이상치가 있는 데이터에서 0.3과 1을 비교해 보세요.",
      },
      {
        key: "k",
        effect: "합치기를 멈출 군집 수입니다.",
        experiment: "K를 하나 늘려 어느 군집이 갈라지는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²d + n√n)",
      implementation:
        "신장 나무에 O(n²d)이 들고, 병합마다 남은 간선과 군집 크기를 훑습니다.",
      space: "O(n)",
      cost: "나무를 한 번 구하면 임계값이나 K를 바꾸어도 거리를 다시 재지 않아도 됩니다.",
    },
    implementation: [
      "길이가 같은 간선은 나무에 먼저 들어온 것을 먼저 씁니다.",
      "작은 군집을 먼저 합치면 병합 거리가 뒤집힐 수 있어, 덴드로그램의 높이는 자식보다 낮아지지 않게 올립니다.",
      "잡음점을 따로 가려내는 확장은 넣지 않았습니다.",
    ],
    comparison: [
      {
        other: "SLINK",
        difference:
          "SLINK의 최단 연결은 이상치를 끝까지 홀로 남깁니다. 지니 방식은 쏠림이 커지면 그 점부터 합칩니다.",
      },
      {
        other: "AGNES",
        difference:
          "AGNES의 Ward 연결도 크기를 고르게 하지만 둥근 군집을 선호합니다.",
      },
      {
        other: "HDBSCAN",
        difference:
          "HDBSCAN은 이상치를 잡음으로 빼고, 지니 방식은 모든 점을 군집에 넣습니다.",
      },
    ],
    references: [
      {
        title:
          "Gagolewski, Bartoszuk, Cena (2016), Genie: A new, fast, and outlier-resistant hierarchical clustering algorithm",
        url: "https://arxiv.org/pdf/2209.05757",
        note: "원 논문의 공개본, Information Sciences 363, 8–23",
      },
      {
        title: "genieclust",
        url: "https://github.com/gagolews/genieclust",
        note: "저자의 구현. 병합 규칙을 이 코드에서 확인했습니다.",
      },
    ],
    preset: "outliers",
    events: ["initialize", "mst", "merge", "extract"],
    advanced: [
      "실제 군집의 크기가 크게 다르면 큰 군집이 쪼개지거나 작은 군집이 옆과 합쳐질 수 있습니다. 이때는 임계값을 올립니다.",
      "지니 계수 대신 다른 불평등 지수를 써도 같은 틀이 성립합니다.",
    ],
    experimentParams: { k: 3, threshold: 0.3 },
  },
  "Zahn MST Clustering": {
    purpose:
      "점을 가장 짧게 이은 나무에서 주변보다 유난히 긴 간선을 끊습니다. 길이 자체가 아니라 양쪽 주변과의 비율을 보므로, 촘촘한 군집과 성긴 군집이 함께 있어도 찾습니다.",
    analogy:
      "징검다리를 건널 때 돌 간격이 늘 일정하면 넓어도 한 길로 느낍니다. 좁던 간격이 갑자기 벌어진 곳에서 길이 끊겼다고 봅니다.",
    operations: [
      {
        title: "최소 신장 나무",
        input: "점 사이의 거리",
        calculation: "모든 점을 고리 없이 가장 짧게 잇습니다.",
        output: "간선 n−1개",
      },
      {
        title: "양쪽 주변 모으기",
        input: "간선 하나, 살필 깊이 d",
        calculation:
          "간선의 한쪽 끝에서 d걸음 안에 있는 간선을 모읍니다. 반대쪽도 따로 모읍니다.",
        output: "양쪽 간선의 평균과 표준편차",
      },
      {
        title: "불일치 판정",
        input: "간선의 길이, 양쪽의 통계",
        calculation:
          "두 쪽 모두에서 평균의 f배와 평균+c·표준편차를 넘는지 봅니다.",
        output: "끊을 간선",
      },
      {
        title: "조각을 군집으로",
        input: "남은 간선",
        calculation: "끊고 남은 연결 조각에 번호를 매깁니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "불일치 간선",
        tex: "w>f\\,\\bar w_S\\quad\\text{and}\\quad w>\\bar w_S+c\\,\\sigma_S\\qquad(S=S_A,S_B)",
        symbols:
          "w: 간선의 길이, S_A와 S_B: 양 끝 쪽의 주변 간선, w̄_S와 σ_S: 그 평균과 표준편차, f와 c: 판정 배수",
        meaning: "양쪽 어디에 견주어도 길어야 군집 사이의 틈으로 봅니다.",
        derivation: [
          "간격이 고른 곳에서는 표준편차가 0에 가까워 조금만 길어도 걸리므로 평균의 배수를 함께 봅니다.",
          "간격이 들쭉날쭉한 곳에서는 표준편차가 커져 웬만한 길이는 통과합니다.",
          "한쪽만 넘는 간선은 촘촘한 곳에서 성긴 곳으로 들어가는 경계일 수 있어 남깁니다.",
        ],
      },
      {
        title: "나무만 보아도 되는 까닭",
        tex: "\\min_{a\\in A,\\,b\\in B}d(a,b)\\in \\mathrm{MST}\\qquad(B=V\\setminus A)",
        symbols: "A와 B: 점 전체를 둘로 나눈 무리, V: 점 전체",
        meaning:
          "점을 어떻게 둘로 나누든, 둘을 잇는 가장 짧은 간선은 최소 신장 나무에 들어 있습니다.",
        derivation: [
          "나무에는 두 무리를 잇는 간선이 적어도 하나 있습니다.",
          "그것이 가장 짧은 간선보다 길다면 바꾸어 더 짧은 나무를 만들 수 있으므로 모순입니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 열두 점, f=2, c=3, 깊이 2",
      steps: [
        "점 0, 1, 2, 3 | 6, 7, 8, 9 | 20, 24, 28, 32를 이으면 간선은 1, 1, 1, 3, 1, 1, 1, 11, 4, 4, 4입니다.",
        "길이 3의 양쪽 평균은 1과 1, 표준편차는 0입니다. 3 > 2이므로 끊습니다.",
        "길이 11의 양쪽 평균은 1과 4입니다. 11 > 8이므로 끊습니다.",
        "20–24의 길이 4는 왼쪽 평균이 (11+1)÷2 = 6이라 남습니다.",
        "3보다 긴 4는 남고 3은 끊겨 군집 세 개가 됩니다. 가장 긴 두 간선을 끊는 방식이라면 11과 4를 끊습니다.",
      ],
    },
    parameters: [
      {
        key: "scaleCoefficient",
        effect: "키우면 뚜렷한 틈만 끊어 군집이 줄어듭니다.",
        experiment: "1.5와 3에서 끊은 간선의 수를 비교해 보세요.",
      },
      {
        key: "alpha",
        effect: "키우면 간격이 들쭉날쭉한 곳에서 덜 끊습니다.",
        experiment: "0으로 두어 평균만 보았을 때와 비교해 보세요.",
      },
      {
        key: "level",
        effect:
          "깊게 보면 통계가 안정되지만 옆 군집의 간선까지 섞일 수 있습니다.",
        experiment: "1과 5에서 군집 경계의 평균이 어떻게 달라지는지 보세요.",
      },
      {
        key: "minSize",
        effect: "작은 조각을 군집에서 빼고 잡음으로 둡니다.",
        experiment: "정규분포 군집에서 1과 4를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²d + nm)",
      implementation:
        "나무는 모든 쌍의 거리로 구하고, 간선마다 주변 간선 m개를 모읍니다.",
      space: "O(nm)",
      cost: "점이 많을수록 나무를 구하는 시간이 대부분을 차지합니다.",
    },
    implementation: [
      "모든 간선을 원래 나무에서 판정합니다. 하나를 끊은 뒤 다시 재지 않습니다.",
      "한쪽에 주변 간선이 없으면 반대쪽만으로 판정합니다. 그래서 끝에 매달린 외딴 점도 떨어질 수 있습니다.",
      "f와 c를 함께 요구하는 것은 이 구현의 선택입니다. 논문 전문은 확인하지 못해 두 기준은 알려진 설명을 따랐습니다.",
      "작은 조각을 잡음으로 두는 설정은 논문에 없습니다. 기본값 1에서는 쓰이지 않습니다.",
    ],
    comparison: [
      {
        other: "SLINK",
        difference:
          "최단 연결을 K에서 자르면 가장 긴 K−1개를 끊습니다. 이 방법은 짧아도 주변보다 튀는 간선을 끊습니다.",
      },
      {
        other: "HDBSCAN",
        difference:
          "HDBSCAN도 신장 나무를 쓰지만 밀도로 거리를 바꾼 뒤 오래 유지되는 무리를 고릅니다.",
      },
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 반경 하나를 모든 곳에 씁니다. 이 방법은 자리마다 기준이 다릅니다.",
      },
    ],
    references: [
      {
        title:
          "Zahn (1971), Graph-Theoretical Methods for Detecting and Describing Gestalt Clusters",
        url: "https://dl.acm.org/doi/abs/10.1109/t-c.1971.223083",
        note: "원 논문의 서지, IEEE Transactions on Computers C-20(1), 68–86",
      },
      {
        title: "Grygorash, Zhou, Jorgensen, MST Based Clustering Algorithms",
        url: "https://static.aminer.org/pdf/PDF/000/219/731/computing_hierarchies_of_clusters_from_the_euclidean_minimum_spanning_tree.pdf",
        note: "주변 간선과 비교하는 방식의 요약과 비교",
      },
    ],
    preset: "sparse",
    events: ["initialize", "mst", "connect", "test", "split", "extract"],
    advanced: [
      "정규분포처럼 가장자리로 갈수록 성긴 군집에서는 바깥 점이 하나씩 떨어지기 쉽습니다.",
      "서로 닿은 군집은 긴 간선이 없어 이 규칙만으로는 나눌 수 없습니다. 논문은 이런 경우를 다른 절차로 다룹니다.",
    ],
    experimentParams: { scaleCoefficient: 2, alpha: 3, level: 2, minSize: 1 },
  },
  "Minimax Linkage": {
    purpose:
      "두 군집을 덮는 가장 작은 공의 반경으로 거리를 재어 합칩니다. 공의 중심은 늘 실제 점이라서, 계층의 어디를 잘라도 군집마다 대표점이 하나 생깁니다.",
    analogy:
      "여러 마을을 묶을 때 가장 먼 집까지의 거리가 가장 짧은 집을 회관으로 삼고, 그 거리가 가장 짧은 묶음부터 만듭니다.",
    operations: [
      {
        title: "점마다 군집 하나",
        input: "점 전체",
        calculation: "점마다 자신을 대표로 두고 반경을 0으로 둡니다.",
        output: "군집 n개",
      },
      {
        title: "덮는 반경 재기",
        input: "군집 두 개",
        calculation:
          "합친 점마다 가장 먼 점까지의 거리를 구하고 그중 가장 작은 값을 고릅니다.",
        output: "미니맥스 거리와 대표 후보",
      },
      {
        title: "가장 가까운 쌍 합치기",
        input: "모든 군집 쌍의 거리",
        calculation: "거리가 가장 짧은 쌍을 합치고 대표점을 새로 정합니다.",
        output: "새 군집과 대표점",
      },
      {
        title: "자르기",
        input: "덴드로그램, 군집 수나 허용 반경",
        calculation: "정한 높이 아래의 합치기만 남깁니다.",
        output: "군집과 대표점",
      },
    ],
    equations: [
      {
        title: "덮는 반경",
        tex: "r(C)=\\min_{x\\in C}\\max_{y\\in C}d(x,y)",
        symbols: "C: 점의 집합, d(x,y): 두 점의 거리",
        meaning:
          "C 안의 점을 중심으로 C 전체를 덮는 가장 작은 공의 반경입니다.",
        derivation: [
          "중심 x를 정하면 필요한 반경은 가장 먼 점까지의 거리입니다.",
          "그 값이 가장 작은 x가 대표점입니다.",
        ],
      },
      {
        title: "두 군집의 거리",
        tex: "d_{\\mathrm{mm}}(G,H)=r(G\\cup H)",
        symbols: "G와 H: 합칠지 재는 두 군집, r: 덮는 반경",
        meaning: "높이 h에서 자르면 모든 점이 자기 대표에서 h 안에 있습니다.",
        derivation: [
          "점 z가 더해지면 z를 중심으로 삼을 수도 있지만, 병합은 가장 작은 거리부터 일어납니다.",
          "이 거리는 합칠수록 줄지 않는 것이 증명되어 있어 덴드로그램이 뒤집히지 않습니다.",
          "따라서 높이 h 아래에서 만들어진 군집의 반경은 모두 h 이하입니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 네 점",
      steps: [
        "점 0, 2, 3, 7에서 2와 3을 높이 1로 합칩니다.",
        "{0}과 {2, 3}을 합치면 2에서 가장 먼 점까지가 max(2, 1) = 2입니다. {2, 3}과 {7}은 3을 중심으로 4입니다.",
        "높이 2로 {0, 2, 3}이 되고 대표점은 2입니다. 최장 연결법이라면 이 높이는 3입니다.",
        "마지막에는 3을 중심으로 max(3, 1, 4) = 4이므로 높이는 1, 2, 4입니다.",
      ],
    },
    parameters: [
      {
        key: "selection",
        effect:
          "군집 수를 정하면 반경이 따라 나오고, 반경을 정하면 군집 수가 따라 나옵니다.",
        experiment: "반경으로 자르기를 골라 허용 반경을 조금씩 키워 보세요.",
      },
      {
        key: "k",
        effect: "늘리면 가장 큰 반경은 줄거나 그대로입니다.",
        experiment: "K를 늘리며 반경이 크게 줄다 멈추는 곳을 찾아보세요.",
      },
      {
        key: "epsilon",
        effect: "대표점이 자기 군집을 얼마나 가까이 대신해야 하는지 정합니다.",
        experiment: "0.1과 0.3에서 대표점의 수를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²) 거리 계산, 최악 O(n³) 갱신",
      implementation:
        "점마다 각 군집의 가장 먼 점까지의 거리를 저장해 두 군집의 거리를 |G|+|H|번에 구합니다.",
      space: "O(n²)",
      cost: "최장 연결법보다 갱신이 느립니다. 두 군집의 거리만으로 새 거리를 만들 수 없기 때문입니다.",
    },
    implementation: [
      "반경이 같으면 번호가 작은 점을 대표로 삼습니다.",
      "저자의 코드는 최근접 이웃 사슬로 같은 병합을 찾습니다. 거리가 같은 쌍이 있으면 순서가 다를 수 있습니다.",
    ],
    comparison: [
      {
        other: "AGNES",
        difference:
          "AGNES의 최장 연결은 가장 먼 두 점을 재고, 미니맥스는 중심에서 가장 먼 점을 재어 대표점을 함께 얻습니다.",
      },
      {
        other: "HACAM",
        difference:
          "HACAM은 거리의 합이 작은 메도이드를, 미니맥스는 가장 먼 점까지의 거리가 작은 점을 대표로 씁니다.",
      },
      {
        other: "K-Center",
        difference:
          "K-센터는 정한 K에서 반경을 줄이고, 미니맥스는 모든 K의 결과를 계층 하나로 냅니다.",
      },
    ],
    references: [
      {
        title:
          "Bien, Tibshirani (2011), Hierarchical Clustering With Prototypes via Minimax Linkage",
        url: "https://www.tandfonline.com/doi/abs/10.1198/jasa.2011.tm10183",
        note: "JASA 106(495), 1075–1084. 뒤집힘이 없다는 증명",
      },
      {
        title: "protoclust",
        url: "https://github.com/cran/protoclust",
        note: "저자의 R·C 구현. 거리와 대표점의 정의를 여기서 확인했습니다.",
      },
    ],
    preset: "four",
    events: ["initialize", "merge", "extract"],
    advanced: [
      "Lance–Williams 갱신식으로 나타낼 수 없는 연결법입니다.",
      "이상치 하나가 공의 반경을 키우므로 최장 연결법처럼 이상치에 민감합니다.",
    ],
    experimentParams: { selection: "k", k: 4 },
  },
  "Bayesian Hierarchical Clustering": {
    purpose:
      "두 묶음이 한 군집일 확률을 구해 가장 높은 쌍부터 합칩니다. 확률이 절반보다 낮은 합치기를 되돌리면 군집 수까지 정해집니다.",
    analogy:
      "두 필적이 한 사람의 것인지 감정하는 일과 같습니다. 한 사람일 가능성과 두 사람일 가능성을 견주어 그럴듯할 때만 한 묶음으로 봅니다.",
    operations: [
      {
        title: "사전분포 정하기",
        input: "데이터의 평균과 퍼짐, 예상 군집 폭",
        calculation:
          "군집의 중심과 모양이 어떤 값을 가질 법한지 정규-역위샤트 분포로 적습니다.",
        output: "사전분포",
      },
      {
        title: "한 군집이라는 가정",
        input: "두 묶음의 점 전체",
        calculation: "가능한 모든 평균과 공분산에 걸쳐 가능도를 적분합니다.",
        output: "주변 가능도",
      },
      {
        title: "나뉘었다는 가정과 비교",
        input: "두 하위 나무의 증거",
        calculation: "베이즈 규칙으로 한 군집일 확률 r을 구합니다.",
        output: "쌍마다 r",
      },
      {
        title: "가장 높은 쌍 합치기",
        input: "모든 쌍의 r",
        calculation: "r이 가장 큰 쌍을 합치고 하나가 될 때까지 되풀이합니다.",
        output: "덴드로그램",
      },
      {
        title: "r < 0.5에서 자르기",
        input: "덴드로그램",
        calculation:
          "꼭대기에서 내려오며 r이 0.5 이상인 첫 묶음을 군집으로 삼습니다.",
        output: "군집과 군집 수",
      },
    ],
    equations: [
      {
        title: "한 군집일 확률",
        tex: "r_k=\\frac{\\pi_k\\,p(D_k\\mid H_1)}{\\pi_k\\,p(D_k\\mid H_1)+(1-\\pi_k)\\,p(D_i\\mid T_i)\\,p(D_j\\mid T_j)}",
        symbols:
          "D_k: 합친 점, H₁: 모두 한 군집이라는 가정, T_i와 T_j: 두 하위 나무, π_k: 한 군집일 사전확률",
        meaning: "0.5보다 크면 나누어 두는 것보다 합치는 편이 그럴듯합니다.",
        derivation: [
          "분모는 나무 T_k가 허용하는 모든 분할에 대한 증거 p(D_k|T_k)입니다.",
          "분할은 통째로 한 군집이거나, 두 하위 나무의 분할을 이어 붙인 것입니다.",
          "첫 경우가 차지하는 몫이 r입니다.",
        ],
      },
      {
        title: "사전확률",
        tex: "d_k=\\alpha\\,\\Gamma(n_k)+d_i d_j,\\qquad \\pi_k=\\frac{\\alpha\\,\\Gamma(n_k)}{d_k}",
        symbols:
          "α: 디리클레 과정의 집중도, n_k: 합친 점의 수, d: 하위 나무부터 쌓는 값, Γ(n)=(n−1)!",
        meaning:
          "디리클레 과정이 한 무리에 주는 무게를 나무의 분할끼리 견준 값입니다.",
        derivation: [
          "디리클레 과정에서 크기 n인 군집 하나의 무게는 αΓ(n)입니다.",
          "잎에서는 d=α입니다.",
          "나무의 모든 분할 무게를 더하면 d가 되고, 그중 통째로 한 군집인 몫이 π입니다.",
        ],
      },
      {
        title: "정규분포 군집의 주변 가능도",
        tex: "p(D\\mid H_1)=\\pi^{-\\frac{nd}{2}}\\left(\\frac{\\kappa_0}{\\kappa_n}\\right)^{\\frac d2}\\frac{|S_0|^{\\nu_0/2}}{|S_n|^{\\nu_n/2}}\\frac{\\Gamma_d(\\nu_n/2)}{\\Gamma_d(\\nu_0/2)}",
        symbols:
          "κ₀, ν₀, S₀: 사전분포의 값, κₙ=κ₀+n, νₙ=ν₀+n, Sₙ: 사전 척도에 흩어짐을 더한 행렬, Γ_d: 다변량 감마 함수",
        meaning: "평균과 공분산을 하나로 정하지 않고 모두 적분한 가능도입니다.",
        derivation: [
          "정규-역위샤트는 정규분포의 켤레 사전분포라서 사후분포도 같은 꼴입니다.",
          "적분은 사후분포와 사전분포의 정규화 상수의 비가 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "1차원 두 점, m₀=0, κ₀=1, ν₀=3, S₀=1, α=1",
      steps: [
        "점 하나 x=1의 주변 가능도는 0.4502 × (1+½)⁻² ≈ 0.2001입니다. x=−1도 같습니다.",
        "d = 1·Γ(2)+1·1 = 2이므로 π = 0.5입니다.",
        "두 점이 1과 1이면 S₂ = 1+2−4/3 = 1.667, 한 군집의 가능도는 0.0769입니다. r = 0.0769 ÷ (0.0769+0.0400) ≈ 0.658이라 합칩니다.",
        "두 점이 1과 −1이면 S₂ = 3, 가능도는 0.0177입니다. r ≈ 0.306이라 나누어 둡니다.",
      ],
    },
    parameters: [
      {
        key: "alpha",
        effect: "키우면 군집이 더 많다고 미리 기대해 합치기가 어려워집니다.",
        experiment: "0.1과 5에서 군집 수를 비교해 보세요.",
      },
      {
        key: "fraction",
        effect:
          "군집이 전체에 견주어 얼마나 좁을지 정합니다. 점이 적을수록 영향이 큽니다.",
        experiment: "0.1, 0.3, 1에서 r이 떨어지는 시점을 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²)개 쌍의 주변 가능도",
      implementation:
        "새로 생긴 묶음과의 쌍만 다시 재며, 쌍마다 d×d 행렬식을 구합니다.",
      space: "O(nd²)",
      cost: "묶음마다 점의 수, 합, 외적의 합만 저장하므로 점을 다시 읽지 않습니다.",
    },
    implementation: [
      "사전 평균은 데이터 평균, ν₀=d+2, 기대 공분산은 열별 분산×폭², κ₀=폭²입니다. 이러면 군집 중심이 데이터만큼 퍼집니다.",
      "r이 1에 붙으면 순서를 가릴 수 없어 로그 승산으로 비교합니다. 순서는 같습니다.",
      "덴드로그램의 높이는 −ln r이고, 자식보다 낮아지지 않게 올립니다.",
      "논문이 제안한 하이퍼파라미터 최적화는 하지 않습니다.",
    ],
    comparison: [
      {
        other: "Bayesian GMM / DP-GMM",
        difference:
          "DP-GMM은 분할 전체를 되풀이해 고치고, 이 방법은 한 번의 병합으로 그 증거의 하한을 얻습니다.",
      },
      {
        other: "AGNES",
        difference:
          "AGNES는 거리로 합치고 자를 곳을 사람이 정합니다. 여기서는 확률이 두 일을 모두 맡습니다.",
      },
      {
        other: "GMM",
        difference: "GMM은 K를 미리 정해야 하고 모수를 한 값으로 추정합니다.",
      },
    ],
    references: [
      {
        title: "Heller, Ghahramani (2005), Bayesian Hierarchical Clustering",
        url: "https://icml.cc/Conferences/2005/proceedings/papers/038_Bayesian_HellerGhahramani.pdf",
        note: "ICML 2005, 원 논문",
      },
      {
        title: "pyBHC",
        url: "https://github.com/stuartsale/pyBHC",
        note: "공개 구현. d와 π의 점화식을 여기서 확인했습니다.",
      },
    ],
    preset: "anisotropic",
    events: ["initialize", "merge", "test", "extract"],
    advanced: [
      "p(D|T)에 디리클레 과정의 정규화 상수를 곱하면 디리클레 과정 혼합 모형의 증거에 대한 하한이 됩니다.",
      "r은 병합 순서를 따라 늘 줄지는 않습니다. 그래서 병합 횟수가 아니라 나무의 가지마다 자릅니다.",
      "고리처럼 정규분포로 설명하기 어려운 모양은 여러 조각으로 나누거나 통째로 묶습니다.",
    ],
    experimentParams: { alpha: 0.3, fraction: 0.3 },
  },
} satisfies Partial<Record<MoreId<"linkage">, Lesson>>;
export const linkageLessons = {
  ...treeLessons,
  ...linkageLessons2,
} satisfies Record<MoreId<"linkage">, Lesson>;
