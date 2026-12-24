import type { Lesson } from "../types";
import { gridDatasets } from "../../more/grid";
const small = (id: string) =>
  gridDatasets.find((d) => d.id === id)!.generate(42, 48, 0);

/** Projected and subspace methods of the grid group. */
export const gridProjectedLessons = {
  ORCLUS: {
    purpose:
      "군집마다 점이 가장 덜 퍼진 방향을 찾아 그 방향의 거리로 묶습니다. 축과 나란하지 않게 뻗은 군집도 구분하며, 씨앗을 넉넉히 뽑아 합치면서 방향의 수를 함께 줄입니다.",
    analogy:
      "바닥에 흩어진 젓가락을 짝지을 때 길이 방향으로 얼마나 떨어졌는지는 보지 않고, 옆으로 벗어난 거리만 보는 것과 같습니다.",
    operations: [
      {
        title: "씨앗 뽑기",
        input: "점 전체, K, 초기 씨앗 배수",
        calculation: "K보다 많은 점을 무작위로 골라 씨앗으로 삼습니다.",
        output: "씨앗, 모든 방향을 쓰는 처음 부분공간",
      },
      {
        title: "투영 거리로 배정",
        input: "씨앗과 부분공간",
        calculation:
          "점과 중심의 차이를 군집의 방향에 투영해 거리를 재고, 가장 가까운 군집에 넣습니다.",
        output: "소속, 새 중심",
      },
      {
        title: "덜 퍼진 방향 찾기",
        input: "군집의 공분산",
        calculation: "고유값이 작은 순서로 고유벡터를 고릅니다.",
        output: "군집마다 다른 부분공간",
      },
      {
        title: "군집 합치기",
        input: "모든 군집 쌍",
        calculation:
          "합친 군집을 그 군집의 좁은 방향에 투영했을 때 퍼짐이 가장 작은 쌍부터 합칩니다.",
        output: "절반으로 줄어든 군집, 더 낮은 차원",
      },
    ],
    equations: [
      {
        title: "투영 거리",
        tex: "d(x,s_i)=\\left\\lVert E_i^{\\top}(x-s_i)\\right\\rVert",
        symbols: "sᵢ: 군집 i의 중심, Eᵢ: 가장 덜 퍼진 방향을 열로 모은 행렬",
        meaning: "길게 뻗은 방향의 차이는 세지 않습니다.",
        derivation: [
          "x−sᵢ를 각 방향 벡터와 내적하면 그 방향의 좌표입니다.",
          "좁은 방향의 좌표만 남겨 길이를 잽니다.",
        ],
      },
      {
        title: "투영 에너지",
        tex: "R(C,E)=\\frac1{|C|}\\sum_{x\\in C}\\lVert E^{\\top}(x-\\bar x)\\rVert^2=\\sum_{j=1}^{l}\\lambda_j",
        symbols: "λ₁≤λ₂≤…: 군집 공분산의 고유값, l: 부분공간 차원",
        meaning:
          "좁은 방향의 분산을 모두 더한 값입니다. 작을수록 잘 모였습니다.",
        derivation: [
          "방향 e로 투영한 분산은 eᵀΣe입니다.",
          "e가 고유벡터이면 이 값은 고유값 λ입니다.",
          "작은 고유값 l개를 고르면 합이 가장 작습니다.",
        ],
      },
      {
        title: "차원 줄이는 속도",
        tex: "\\beta=\\exp\\left(-\\frac{\\ln(d/l)\\,\\ln(1/\\alpha)}{\\ln(k_0/K)}\\right)",
        symbols: "α: 매번 남기는 군집 비율 0.5, k₀: 처음 씨앗 수, d: 원래 차원",
        meaning: "군집 수가 K가 될 때 차원도 l이 되도록 속도를 맞춥니다.",
        derivation: [
          "반복 횟수를 T라 하면 k₀αᵀ=K이고 dβᵀ=l입니다.",
          "두 식에서 T를 없애면 β를 α로 나타낼 수 있습니다.",
        ],
      },
    ],
    numerical: {
      title: "합칠 때의 투영 에너지, l=1",
      steps: [
        "군집 {(0, 0), (2, 2)}에 {(1, 1), (3, 3)}을 합치면 네 점이 모두 직선 y=x 위에 있습니다.",
        "이 군집의 공분산은 모든 성분이 1.25이고 고유값은 0과 2.5입니다. 투영 에너지는 0입니다.",
        "대신 {(0, 2), (2, 0)}을 합치면 공분산이 단위행렬이라 고유값이 1과 1이고, 투영 에너지는 1입니다.",
        "0이 더 작으므로 첫 번째 쌍을 합칩니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "남길 군집 수입니다. 스스로 정하지 않습니다.",
        experiment: "K를 2로 낮추면 어느 두 막대가 합쳐지는지 보세요.",
      },
      {
        key: "subspaceDimensions",
        effect:
          "막대는 원래 차원보다 1 작게, 판은 2 작게 두면 뻗은 방향이 빠집니다.",
        experiment:
          "3차원 막대에서 l을 3으로 두면 일반 거리와 같아집니다. 결과를 비교해 보세요.",
      },
      {
        key: "samplingFactor",
        effect: "씨앗이 많으면 계산이 늘고 합치는 단계가 길어집니다.",
        experiment:
          "1로 두면 합치기 없이 씨앗에 바로 배정합니다. 시드를 바꿔 보세요.",
      },
    ],
    complexity: {
      theory: "O(k₀³ + k₀nd + k₀²d³)",
      implementation:
        "군집 쌍마다 고유값 분해를 하고, 합친 뒤에는 관련된 쌍만 다시 계산합니다.",
      space: "O(k₀d² + k₀² + nd)",
      cost: "군집의 개수·합·곱의 합만 저장하므로 합칠 때 점을 다시 읽지 않습니다.",
    },
    implementation: [
      "α는 논문이 권한 0.5로 고정합니다.",
      "한 번 줄일 때마다 합치지 않은 군집의 방향도 새 차원으로 다시 구합니다.",
      "점을 하나도 얻지 못한 씨앗은 버립니다.",
      "선택 사항인 이상치 제거와 여러 번 실행해 고르는 과정은 없습니다.",
    ],
    comparison: [
      {
        other: "PROCLUS",
        difference:
          "PROCLUS는 원래 축 가운데서 고르고, ORCLUS는 임의의 방향을 씁니다.",
      },
      {
        other: "K-Means",
        difference:
          "K-Means는 모든 방향을 똑같이 재므로 길게 교차하는 막대를 토막 냅니다.",
      },
    ],
    references: [
      {
        title:
          "Aggarwal & Yu (2000), Finding Generalized Projected Clusters in High Dimensional Spaces",
        url: "https://doi.org/10.1145/342009.335383",
        note: "알고리즘을 제안한 논문",
      },
      {
        title: "ELKI: ORCLUS",
        url: "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/correlation/ORCLUS.java",
        note: "반복 순서를 대조한 공개 구현",
      },
    ],
    preset: "diagonal",
    events: ["initialize", "assign", "eigen", "merge", "finish"],
    advanced: [
      "주성분 분석은 가장 많이 퍼진 방향을 남기지만, 여기서는 반대로 가장 덜 퍼진 방향을 남깁니다.",
      "점이 l개보다 적은 군집은 어떤 부분공간에서 에너지가 0이 되어 합치는 순서가 우연에 좌우됩니다. 씨앗을 늘린다고 늘 좋아지지는 않습니다.",
    ],
    experimentDataset: small("grid-oriented"),
    experimentParams: { k: 3, subspaceDimensions: 2, samplingFactor: 5 },
  },
  SUBCLU: {
    purpose:
      "축을 하나씩 늘려 가며 밀도로 이어진 군집이 있는 부분공간을 모두 찾습니다. 낮은 차원에서 군집이 없으면 그 축들을 품는 높은 차원에도 없다는 성질로 검사할 공간을 줄입니다.",
    analogy:
      "키만 보아도, 몸무게만 보아도 무리가 없다면 둘을 함께 보아도 무리가 없습니다. 그래서 무리가 있던 항목끼리만 묶어 봅니다.",
    operations: [
      {
        title: "축 하나씩 검사",
        input: "축별 값, ε, 최소 이웃 수",
        calculation: "축마다 DBSCAN을 돌립니다.",
        output: "1차원 군집",
      },
      {
        title: "후보 만들기",
        input: "군집이 있던 k차원 부분공간",
        calculation:
          "축 하나만 다른 두 공간을 합치고, 하위 공간 가운데 하나라도 군집이 없으면 버립니다.",
        output: "k+1차원 후보",
      },
      {
        title: "좁은 범위에서 DBSCAN",
        input: "후보, 하위 공간의 군집",
        calculation:
          "하위 공간 가운데 군집에 든 점이 가장 적은 것을 골라 그 군집 안에서만 DBSCAN을 돌립니다.",
        output: "k+1차원 군집",
      },
      {
        title: "후보가 없을 때까지 반복",
        input: "새로 찾은 부분공간",
        calculation: "차원을 하나 올려 되풀이합니다.",
        output: "겹칠 수 있는 부분공간 군집 전체",
      },
    ],
    equations: [
      {
        title: "부분공간의 이웃",
        tex: "N_\\varepsilon^{S}(o)=\\{p:\\lVert\\pi_S(p)-\\pi_S(o)\\rVert\\le\\varepsilon\\}",
        symbols: "S: 축의 집합, π_S: S의 축만 남기는 투영",
        meaning: "고른 축만으로 잰 거리가 ε 이하인 점입니다.",
        derivation: [
          "선택한 축의 차이만 제곱해 더합니다.",
          "이웃이 최소 이웃 수 이상이면 S에서 핵심점입니다.",
        ],
      },
      {
        title: "단조성",
        tex: "T\\subseteq S\\ \\Rightarrow\\ N_\\varepsilon^{S}(o)\\subseteq N_\\varepsilon^{T}(o)",
        symbols: "T: S에서 축을 뺀 부분공간",
        meaning:
          "축을 빼면 이웃은 줄지 않습니다. 그래서 S의 군집은 T의 군집 안에 들어갑니다.",
        derivation: [
          "축을 빼면 거리에서 0 이상인 항이 사라지므로 거리가 커지지 않습니다.",
          "S의 핵심점은 이웃이 줄지 않으므로 T에서도 핵심점입니다.",
          "S에서 이어진 점들은 T에서도 이어집니다.",
        ],
      },
    ],
    numerical: {
      title: "점 다섯 개, ε=0.15, 최소 이웃 3",
      steps: [
        "점은 a(0, 0), b(0.1, 0.1), c(0.2, 0), d(0.1, 0.9), e(0.9, 0.1)입니다.",
        "축 1만 보면 {a, b, c, d}가, 축 2만 보면 {a, b, c, e}가 이어집니다. 두 축 모두 군집이 있으니 축 1·2가 후보입니다.",
        "두 축을 함께 보면 a–b와 b–c의 거리가 √0.02≈0.141로 ε보다 작아 b가 핵심점입니다.",
        "축 1·2의 군집은 {a, b, c}입니다. d와 e는 한 축에서만 가까웠으므로 빠집니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect:
          "모든 차원에 같은 값을 쓰므로, 높은 차원에 맞추면 낮은 차원에서는 거의 모든 점이 이어집니다.",
        experiment:
          "0.06과 0.2에서 노이즈를 얼마나 끌어들이는지 비교해 보세요.",
      },
      {
        key: "minPts",
        effect: "올리면 성긴 군집과 우연히 모인 조각이 사라집니다.",
        experiment: "5와 12에서 찾은 군집 수를 비교해 보세요.",
      },
      {
        key: "subspaceDimensions",
        effect: "묶어 볼 축의 최대 개수입니다.",
        experiment:
          "4로 올리면 고르게 퍼진 축까지 묶은 토막 군집이 왜 나오는지 살펴보세요.",
      },
    ],
    complexity: {
      theory: "최악 O(2^d n²)",
      implementation:
        "부분공간마다 하위 군집 안의 모든 점 쌍을 비교합니다. 색인은 쓰지 않습니다.",
      space: "O(n² + 군집 크기의 합)",
      cost: "군집이 높은 차원까지 이어지면 검사할 축 조합이 지수로 늘어납니다.",
    },
    implementation: [
      "ε는 원래 데이터의 단위로 씁니다. 축마다 단위가 다르면 먼저 맞춰야 합니다.",
      "점의 색은 가장 높은 차원의 군집부터 칠합니다. 이미 절반 넘게 칠해진 군집은 투영으로 보고 색을 주지 않지만 표에는 남깁니다.",
      "두 군집의 핵심점에 모두 닿는 경계점은 두 군집에 다 넣습니다. 한쪽에만 넣으면 높은 차원의 군집에서 그 점을 놓칠 수 있습니다.",
    ],
    comparison: [
      {
        other: "CLIQUE",
        difference:
          "CLIQUE는 고정된 칸을 세어 칸의 위치에 영향을 받고, SUBCLU는 점마다 이웃을 세어 임의의 모양을 찾습니다.",
      },
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 모든 축을 한꺼번에 쓰고, SUBCLU는 군집이 있는 축 조합을 모두 찾습니다.",
      },
    ],
    references: [
      {
        title:
          "Kailing, Kriegel & Kröger (2004), Density-Connected Subspace Clustering for High-Dimensional Data",
        url: "https://doi.org/10.1137/1.9781611972740.23",
        note: "단조성 증명과 알고리즘",
      },
      {
        title: "ELKI: SUBCLU",
        url: "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/subspace/SUBCLU.java",
        note: "후보 생성 순서를 대조한 공개 구현",
      },
    ],
    preset: "blobs",
    events: ["initialize", "dimension", "prune", "finish"],
    advanced: [
      "같은 ε와 최소 이웃 수로 모든 차원을 비교하므로 낮은 차원의 군집이 과하게 나옵니다. 차원마다 밀도를 보정하는 방법이 뒤이어 나왔습니다.",
      "같은 점이 여러 부분공간의 군집에 동시에 들어갈 수 있습니다.",
    ],
    experimentDataset: small("grid-subspace"),
    experimentParams: { epsilon: 0.12, minPts: 8, subspaceDimensions: 3 },
  },
  PreDeCon: {
    purpose:
      "점마다 이웃이 모여 있는 축을 찾고, 그 축의 차이를 크게 세어 군집을 잇습니다. 전체 거리로는 가까운 점도 모인 축에서 벗어나 있으면 남이 됩니다.",
    analogy:
      "나란한 두 줄로 선 사람들을 생각하면, 줄을 따라 한 걸음은 같은 줄이지만 옆으로 한 걸음은 다른 줄입니다.",
    operations: [
      {
        title: "축별 분산",
        input: "점 p의 ε 이웃",
        calculation: "이웃이 p에서 벗어난 정도를 축마다 제곱해 평균합니다.",
        output: "축별 이웃 분산",
      },
      {
        title: "축 선호",
        input: "축별 분산, δ",
        calculation:
          "분산이 δ 이하인 축에 가중치 κ를 주고 나머지 축에는 1을 줍니다.",
        output: "p의 가중치 벡터",
      },
      {
        title: "핵심점 찾기",
        input: "두 점의 가중치",
        calculation:
          "두 점의 가중 거리 가운데 큰 값을 쓰고, ε 안에 μ개 이상이 있으며 모인 축이 λ개 이하인 점을 고릅니다.",
        output: "핵심점",
      },
      {
        title: "군집 넓히기",
        input: "핵심점",
        calculation: "핵심점에서 닿는 점을 모으고, 새 핵심점에서 되풀이합니다.",
        output: "군집과 노이즈",
      },
    ],
    equations: [
      {
        title: "이웃의 축별 분산",
        tex: "\\mathrm{Var}_j(p)=\\frac{1}{|N_\\varepsilon(p)|}\\sum_{q\\in N_\\varepsilon(p)}(p_j-q_j)^2",
        symbols: "N_ε(p): p에서 거리 ε 이내인 점, 자신을 포함",
        meaning: "평균이 아니라 p 자신을 기준으로 잰 퍼짐입니다.",
        derivation: [
          "모든 축을 똑같이 쓴 거리로 이웃을 고릅니다.",
          "j번째 축의 차이만 제곱해 평균합니다.",
        ],
      },
      {
        title: "가중 거리",
        tex: "\\mathrm{dist}(p,q)=\\max\\Bigl\\{\\sqrt{\\textstyle\\sum_j w_j(p)(p_j-q_j)^2},\\ \\sqrt{\\textstyle\\sum_j w_j(q)(p_j-q_j)^2}\\Bigr\\}",
        symbols: "w_j(p): p의 j번째 축 분산이 δ 이하이면 κ=100, 아니면 1",
        meaning: "두 점의 선호를 모두 만족해야 가깝다고 봅니다.",
        derivation: [
          "p의 가중치로 잰 거리와 q의 가중치로 잰 거리는 다를 수 있습니다.",
          "큰 쪽을 쓰면 p와 q를 바꾸어도 값이 같습니다.",
          "κ=100이면 모인 축에서는 사실상 ε/10까지만 이웃입니다.",
        ],
      },
    ],
    numerical: {
      title: "점 네 개, ε=1, δ=0.3, μ=3, λ=1",
      steps: [
        "점은 a(0, 0), b(1, 0), c(2, 0), d(1, 1)입니다. b의 ε 이웃은 네 점 모두입니다.",
        "b에서 축 1의 분산은 (1+0+1+0)/4=0.5, 축 2의 분산은 1/4=0.25입니다. 축 2만 δ 이하입니다.",
        "b와 d의 가중 거리는 √(100×1)=10이라 멀고, b와 a, b와 c는 그대로 1입니다.",
        "b는 이웃이 a, b, c로 셋이라 핵심점입니다. 군집은 {a, b, c}이고 d는 노이즈입니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect:
          "처음 이웃과 가중 이웃에 모두 쓰입니다. 작으면 분산을 믿기 어렵습니다.",
        experiment: "0.12로 줄이면 막대가 토막 나는지 보세요.",
      },
      {
        key: "minPts",
        effect: "올리면 막대 끝처럼 드문 곳이 먼저 빠집니다.",
        experiment: "5에서 12로 올려 노이즈를 비교해 보세요.",
      },
      {
        key: "delta",
        effect:
          "크면 어느 축이든 모인 축이 됩니다. 0이면 선호가 사라져 DBSCAN과 거의 같아집니다.",
        experiment:
          "0으로 두고 막대 둘레의 노이즈와 이웃 막대가 어디까지 이어지는지 보세요.",
      },
      {
        key: "lambda",
        effect: "모인 축이 이보다 많은 점은 핵심점도 경계점도 되지 못합니다.",
        experiment:
          "막대 데이터에서 1로 낮추면 두 축에서 모인 점이 모두 빠집니다.",
      },
    ],
    complexity: {
      theory: "O(dn²)",
      implementation:
        "모든 쌍의 거리를 두 번 재고 가중 이웃 목록을 저장합니다.",
      space: "O(n²)",
      cost: "축 조합을 나열하지 않으므로 차원에는 비례해서만 늘어납니다.",
    },
    implementation: [
      "κ는 논문이 쓴 100으로 고정합니다.",
      "ε와 δ는 원래 데이터의 단위입니다.",
      "공간 색인 없이 모든 쌍을 비교합니다. 결과는 같습니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "넓혀 가는 방식은 같고, 점마다 다른 축 가중치를 쓰는 점이 다릅니다.",
      },
      {
        other: "SUBCLU",
        difference:
          "SUBCLU는 한 점을 여러 부분공간 군집에 넣고, PreDeCon은 점마다 군집 하나만 줍니다.",
      },
    ],
    references: [
      {
        title:
          "Böhm, Kailing, Kriegel & Kröger (2004), Density Connected Clustering with Local Subspace Preferences",
        url: "https://doi.org/10.1109/ICDM.2004.10087",
        note: "축 선호와 가중 거리의 정의",
      },
      {
        title: "ELKI: PreDeCon",
        url: "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/subspace/PreDeCon.java",
        note: "분산과 가중치 계산을 대조한 공개 구현",
      },
    ],
    preset: "elongated",
    events: ["initialize", "dimension", "core", "expand", "connect", "finish"],
    advanced: [
      "비스듬한 막대는 어느 축에서도 분산이 작지 않아 선호가 생기지 않습니다. 이런 데이터에는 방향을 직접 구하는 상관 군집화가 필요합니다.",
      "δ는 분산이므로 길이의 제곱 단위입니다. 이웃이 벗어나도 되는 거리를 제곱한 값에서 시작하면 정하기 쉽습니다.",
    ],
    experimentDataset: small("grid-rods-noisy"),
    experimentParams: { epsilon: 0.35, minPts: 6, delta: 0.004, lambda: 2 },
  },
  DOC: {
    purpose:
      "무작위 표본으로 군집을 묶는 축을 짐작하고, 가장 좋은 상자를 고릅니다. 묶은 축에서는 폭이 일정하고 나머지 축으로는 열린 상자를 하나씩 찾아 떼어 냅니다.",
    analogy:
      "한 사람을 고르고 몇 명을 더 불러 모두 비슷한 항목을 확인합니다. 우연히 같은 모임 사람만 불렀다면 그 항목이 모임의 특징입니다.",
    operations: [
      {
        title: "기준점과 표본",
        input: "남은 점",
        calculation: "기준점 p 하나와 작은 표본 X를 무작위로 뽑습니다.",
        output: "p, X",
      },
      {
        title: "묶을 축 고르기",
        input: "p, X, 반너비 w",
        calculation: "X의 모든 점이 p에서 w 이내인 축만 묶습니다.",
        output: "축의 집합 D",
      },
      {
        title: "상자 평가",
        input: "D, 남은 점",
        calculation:
          "묶은 축에서 모두 w 이내인 점을 담고, α 비율보다 적으면 버립니다. 나머지는 점 수와 축 수로 품질을 매깁니다.",
        output: "지금까지 가장 좋은 상자",
      },
      {
        title: "군집 떼어 내기",
        input: "가장 좋은 상자",
        calculation: "상자의 점을 군집으로 정하고 뺀 뒤 되풀이합니다.",
        output: "군집과 남은 노이즈",
      },
    ],
    equations: [
      {
        title: "상자의 품질",
        tex: "\\mu(a,b)=a\\,(1/\\beta)^{b}",
        symbols: "a: 담은 점 수, b: 묶은 축 수, β: 교환비",
        meaning: "축을 하나 더 묶을 수 있으면 점이 β배로 줄어도 같은 값입니다.",
        derivation: [
          "축을 하나 더 묶어 점이 βa개가 되었다고 합시다.",
          "μ(βa, b+1)=βa·(1/β)^(b+1)=μ(a, b)입니다.",
          "따라서 점이 βa개보다 많이 남으면 축을 더 묶는 편이 낫습니다.",
        ],
      },
      {
        title: "표본 크기와 시도 횟수",
        tex: "r=\\frac{\\log 2d}{\\log\\frac1{2\\beta}},\\qquad m=\\left(\\frac2\\alpha\\right)^{r}\\ln4",
        symbols:
          "d: 원래 축의 수, α: 군집의 최소 비율, m: 기준점마다 뽑는 표본 수",
        meaning:
          "기준점을 2/α번 바꾸고 표본을 m번씩 뽑으면 1/2 이상의 확률로 최적의 상자를 찾습니다.",
        derivation: [
          "군집에 속한 점만 표본으로 뽑힐 확률은 적어도 (α/2)^r 꼴입니다.",
          "표본이 r개이면 상관없는 축이 우연히 묶일 확률이 충분히 작아집니다.",
          "m번 되풀이하면 좋은 표본을 한 번도 못 뽑을 확률이 1/4 이하입니다.",
        ],
      },
    ],
    numerical: {
      title: "5차원, α=0.2, β=0.25",
      steps: [
        "r=log 10/log 2≈3.32이므로 표본은 4개입니다. 기준점은 2/0.2=10번 바꿉니다.",
        "기준점마다 필요한 표본은 10⁴×ln 4≈13 863번입니다.",
        "점 45개를 축 3개로 묶은 상자의 품질은 45×4³=2880입니다.",
        "점 90개를 축 1개로 묶은 상자는 90×4=360이므로 앞의 상자를 고릅니다.",
      ],
    },
    parameters: [
      {
        key: "bandwidth",
        effect:
          "작으면 군집의 가장자리가 잘리고, 크면 노이즈와 옆 군집이 섞입니다.",
        experiment: "0.04, 0.09, 0.2에서 담은 점 수를 비교해 보세요.",
      },
      {
        key: "alpha",
        effect:
          "작은 군집까지 찾으려면 낮춰야 하지만 필요한 표본이 급히 늘어납니다.",
        experiment:
          "0.45로 올리면 상자가 하나도 나오지 않는 까닭을 생각해 보세요.",
      },
      {
        key: "beta",
        effect:
          "0.5에 가까울수록 표본 크기 r이 커지고 점이 많은 상자를 고릅니다.",
        experiment: "0.1과 0.4에서 묶은 축의 수를 비교해 보세요.",
      },
      {
        key: "k",
        effect:
          "찾을 상자의 한도입니다. 조건을 만족하는 상자가 없으면 일찍 멈춥니다.",
        experiment: "6으로 올려 노이즈에서도 상자가 나오는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n d^(C+1)), C=log(2/α)/log(1/2β)",
      implementation:
        "표본마다 축을 고르되, 같은 기준점에서 이미 나온 축 조합은 점을 다시 세지 않습니다.",
      space: "O(nd)",
      cost: "점 수에는 비례하지만 α를 줄이면 표본 수가 거듭제곱으로 늘어납니다.",
    },
    implementation: [
      "군집 하나에 표본을 최대 40만 번 뽑습니다. 논문의 횟수가 이보다 많으면 기준점마다 고르게 줄입니다.",
      "어느 축도 묶지 않은 상자는 전체 데이터이므로 후보에서 뺍니다.",
      "최소 비율 α는 늘 처음 점 수를 기준으로 합니다.",
      "빠른 근사판인 FastDOC은 쓰지 않습니다.",
    ],
    comparison: [
      {
        other: "PROCLUS",
        difference:
          "PROCLUS는 모든 군집의 대표점을 한꺼번에 고치고, DOC은 상자를 하나씩 떼어 냅니다.",
      },
      {
        other: "CLIQUE",
        difference:
          "CLIQUE의 칸은 자리가 정해져 있고, DOC의 상자는 데이터의 점을 중심으로 놓입니다.",
      },
    ],
    references: [
      {
        title:
          "Procopiuc, Jones, Agarwal & Murali (2002), A Monte Carlo Algorithm for Fast Projective Clustering",
        url: "https://doi.org/10.1145/564691.564739",
        note: "품질 함수와 확률 보장",
      },
      {
        title: "ELKI: DOC",
        url: "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/subspace/DOC.java",
        note: "시도 횟수를 대조한 공개 구현",
      },
    ],
    preset: "blobs",
    events: ["initialize", "dimension", "visit", "extract", "prune", "finish"],
    advanced: [
      "상자는 기준점을 가운데에 두므로, 기준점이 군집 가장자리에 있으면 반대쪽 점이 빠집니다.",
      "먼저 뗀 상자가 다른 군집의 점을 조금 가져가면 뒤의 결과에 이어집니다.",
    ],
    experimentDataset: small("grid-subspace"),
    experimentParams: { bandwidth: 0.09, alpha: 0.15, beta: 0.25, k: 3 },
  },
  P3C: {
    purpose:
      "우연이라고 보기 어려울 만큼 점이 겹친 구간 조합에서 군집을 찾습니다. 군집 수를 정하지 않아도 되고, 통계 검정으로 군집마다 관련된 축을 가려냅니다.",
    analogy:
      "설문 항목마다 몰린 답을 표시한 뒤, 두 항목의 몰린 답을 함께 고른 사람이 우연보다 훨씬 많으면 한 무리로 의심하는 것과 같습니다.",
    operations: [
      {
        title: "몰린 구간 찾기",
        input: "축별 막대그래프",
        calculation:
          "나머지 칸이 고르다는 가설이 받아들여질 때까지 가장 높은 칸을 하나씩 표시하고, 붙은 칸을 구간으로 묶습니다.",
        output: "축마다 관련 구간",
      },
      {
        title: "구간 겹치기",
        input: "관련 구간",
        calculation:
          "구간을 하나 더 겹쳤을 때 남은 점이 구간의 너비에서 기대한 것보다 유의하게 많은지 포아송 검정으로 확인합니다.",
        output: "유의한 구간 조합",
      },
      {
        title: "군집 핵 고르기",
        input: "유의한 조합",
        calculation:
          "어떤 구간을 더해도 유의하게 많아지지 않는 조합만 남깁니다.",
        output: "군집 핵",
      },
      {
        title: "소속 다듬기",
        input: "군집 핵",
        calculation:
          "관련 축에서 정규분포의 평균과 공분산, 소속 확률을 번갈아 고칩니다.",
        output: "점마다 가장 확률이 높은 군집",
      },
      {
        title: "이상치와 관련 축",
        input: "군집의 공분산",
        calculation:
          "마할라노비스 거리가 카이제곱 분포의 한계를 넘는 점을 빼고, 군집 안에서 모인 축을 다시 검정합니다.",
        output: "군집, 노이즈, 군집별 축과 범위",
      },
    ],
    equations: [
      {
        title: "고르게 퍼졌는지 검정",
        tex: "\\chi^2=\\sum_{b=1}^{B}\\frac{(O_b-\\bar O)^2}{\\bar O}\\sim\\chi^2_{B-1}",
        symbols: "O_b: b번째 칸의 점 수, B: 아직 표시하지 않은 칸 수",
        meaning: "칸별 점 수가 평균에서 벗어난 정도입니다.",
        derivation: [
          "고르게 퍼졌다면 모든 칸의 기댓값은 평균과 같습니다.",
          "차이의 제곱을 기댓값으로 나누어 더합니다.",
          "합계가 정해져 있으므로 자유도는 B−1입니다.",
        ],
      },
      {
        title: "겹친 구간의 유의성",
        tex: "P\\bigl(X\\ge \\mathrm{Supp}(S\\cup I)\\bigr)<\\theta,\\quad X\\sim\\mathrm{Poisson}\\bigl(\\mathrm{Supp}(S)\\,|I|\\bigr)",
        symbols:
          "Supp(S): 조합 S에 든 점 수, |I|: 축 전체를 1로 본 구간 I의 너비, θ: 유의 수준",
        meaning: "새 축이 S와 무관하다면 이만큼 많은 점이 남을 확률입니다.",
        derivation: [
          "새 축에서 점이 고르게 퍼졌다면 S의 점 가운데 너비만큼의 비율이 I에 듭니다.",
          "드문 사건의 개수는 포아송 분포로 근사합니다.",
          "관측값 이상이 나올 확률이 θ보다 작으면 우연으로 보지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "칸별 점 수 5, 5, 25, 5",
      steps: [
        "평균은 10이고 χ²=(25+25+225+25)/10=30입니다. 자유도 3에서 p값은 약 0.0000014입니다.",
        "0.001보다 작으므로 가장 높은 세 번째 칸을 표시합니다. 남은 5, 5, 5는 고르므로 멈춥니다.",
        "이제 어떤 조합의 점 40개 가운데 25개가 너비 0.25인 구간에 들었다고 합시다. 우연이라면 10개를 기대합니다.",
        "평균이 10인 포아송 분포에서 25개 이상일 확률은 약 0.000047입니다. 유의 수준 0.0001보다 작아 구간을 더합니다.",
      ],
    },
    parameters: [
      {
        key: "significance",
        effect:
          "낮추면 확실한 조합만 남아 군집 핵이 줄고, 올리면 우연한 조합이 섞입니다.",
        experiment:
          "0.05와 0.000001에서 단계 수와 군집 핵을 비교해 보세요. 뚜렷한 군집은 어느 쪽에서도 남습니다.",
      },
      {
        key: "iterations",
        effect: "소속 확률이 더 바뀌지 않으면 이 횟수 전에 멈춥니다.",
        experiment: "1회와 10회의 경계 점을 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(nd + 2^p·n + TKnd²)",
      implementation:
        "축마다 점을 한 번 세고, 유의한 조합만 한 축씩 늘려 검사합니다.",
      space: "O(n·조합 수 + nK)",
      cost: "군집에 관련된 축의 수 p가 크면 조합 검사가 대부분의 시간을 차지합니다.",
    },
    implementation: [
      "칸 수는 1+log₂n의 정수 부분이고, 고른 분포의 검정 수준은 논문대로 0.001입니다.",
      "이상치는 보통의 평균과 공분산으로 판정합니다. 논문이 함께 제안한 강건한 타원체 추정은 하지 않습니다.",
      "공분산에는 계산이 무너지지 않도록 아주 작은 값을 더합니다.",
      "마지막 축 검사는 관련 축과 값의 범위를 알려 주기만 하고 군집을 더 나누지 않습니다.",
    ],
    comparison: [
      {
        other: "CLIQUE",
        difference:
          "CLIQUE는 고정된 밀도 기준을 쓰고, P3C는 기대한 점 수와 비교해 유의한 구간을 고릅니다.",
      },
      {
        other: "GMM",
        difference:
          "GMM은 군집 수와 처음 위치가 필요하고, P3C는 군집 핵에서 둘 다 얻습니다.",
      },
    ],
    references: [
      {
        title:
          "Moise, Sander & Ester (2006), P3C: A Robust Projected Clustering Algorithm",
        url: "https://doi.org/10.1109/ICDM.2006.123",
        note: "군집 핵의 정의와 전체 과정",
      },
      {
        title: "Moise, Sander & Ester (2008), Robust projected clustering",
        url: "https://doi.org/10.1007/s10115-007-0090-6",
        note: "같은 저자의 확장 논문",
      },
      {
        title: "ELKI: P3C",
        url: "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/subspace/P3C.java",
        note: "단계의 순서를 대조한 공개 구현",
      },
    ],
    preset: "blobs",
    events: [
      "initialize",
      "test",
      "dimension",
      "core",
      "assign",
      "expectation",
      "prune",
      "finish",
    ],
    advanced: [
      "점이 적으면 검정이 구조를 알아채지 못합니다. 군집 하나에 점이 수십 개는 있어야 안정됩니다.",
      "군집의 가운데가 칸의 경계에 걸리면 점이 두 칸으로 나뉘어 신호가 약해집니다.",
      "노이즈가 절반을 넘으면 소속을 다듬는 단계에서 한 군집이 넓어져 노이즈를 삼킬 수 있습니다.",
    ],
    experimentDataset: small("grid-subspace"),
    experimentParams: { significance: 0.0001, iterations: 10 },
  },
} satisfies Record<string, Lesson>;
