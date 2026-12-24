import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";

const source =
  "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/correlation/";
/** Clusters along lines and planes of any direction. */
export const correlationFlatLessons = {
  "4C": {
    purpose:
      "같은 방향으로 길게 이어진 점들을 묶습니다. DBSCAN의 둥근 이웃을 점마다 구한 방향에 맞춰 납작하게 바꿔, 기울어진 띠를 서로 구분합니다.",
    analogy:
      "나뭇결을 따라 손을 움직이는 일과 같습니다. 결 방향으로는 멀리 가도 되지만, 결을 가로질러서는 조금만 벗어나도 다른 나무입니다.",
    operations: [
      {
        title: "둥근 이웃 모으기",
        input: "점, 반경 ε",
        calculation: "거리 ε 안에 있는 점을 모두 모읍니다.",
        output: "이웃 집합",
      },
      {
        title: "이웃의 방향 구하기",
        input: "이웃 집합, 비율 δ",
        calculation:
          "공분산의 고유값을 가장 큰 값으로 나눕니다. δ보다 작은 방향은 얇은 방향입니다.",
        output: "긴 방향의 수와 얇은 방향",
      },
      {
        title: "이웃을 납작하게 바꾸기",
        input: "얇은 방향, 가중치 κ",
        calculation:
          "얇은 방향의 제곱 거리에 κ를 곱해 다시 잽니다. 두 점이 서로를 이웃으로 볼 때만 남깁니다.",
        output: "납작한 이웃",
      },
      {
        title: "핵심점 고르기",
        input: "납작한 이웃, 최소 점 수, 최대 차원 λ",
        calculation:
          "긴 방향이 λ개 이하이고 이웃이 최소 점 수 이상이면 핵심점입니다.",
        output: "핵심점",
      },
      {
        title: "군집 넓히기",
        input: "핵심점",
        calculation: "핵심점의 납작한 이웃을 차례로 같은 군집에 붙입니다.",
        output: "방향이 이어지는 군집과 노이즈",
      },
    ],
    equations: [
      {
        title: "방향에 맞춘 거리",
        tex: "d_p(q)^2=\\sum_{j\\in S}\\langle q-p,v_j\\rangle^2+\\kappa\\sum_{j\\in W}\\langle q-p,v_j\\rangle^2",
        symbols:
          "v_j: p 이웃의 고유벡터, S: 긴 방향, W: 얇은 방향, κ: 얇은 방향의 가중치",
        meaning: "긴 방향은 그대로, 얇은 방향은 √κ배 늘려 재는 거리입니다.",
        derivation: [
          "차이 q-p를 고유벡터 방향의 성분으로 나눕니다.",
          "얇은 방향 성분의 제곱에만 κ를 곱해 더합니다.",
          "반경이 ε이면 얇은 방향으로는 ε/√κ까지만 이웃입니다.",
        ],
      },
      {
        title: "서로 이웃인 조건",
        tex: "q\\in N(p)\\iff\\max\\{d_p(q),\\,d_q(p)\\}\\le\\varepsilon",
        symbols: "d_p(q): p의 방향으로 잰 거리, d_q(p): q의 방향으로 잰 거리",
        meaning: "두 점의 방향이 모두 동의해야 이웃입니다.",
        derivation: [
          "p와 q의 방향이 다르면 두 거리도 다릅니다.",
          "큰 쪽을 쓰면 관계가 대칭이 되어 군집이 방문 순서에 덜 기댑니다.",
        ],
      },
    ],
    numerical: {
      title: "선 위 다섯 점과 벗어난 한 점, ε=1, κ=50, 최소 3점",
      steps: [
        "점은 (0,0), (1,0), (2,0), (3,0), (4,0)과 (2, 0.5)입니다. (2,0)의 이웃은 (1,0), (2,0), (3,0), (2,0.5)입니다.",
        "이웃의 가로 분산은 0.5, 세로 분산은 0.046875입니다. 비율 0.094가 δ=0.1보다 작아 세로가 얇은 방향입니다.",
        "(2,0.5)까지의 제곱 거리는 50×0.25=12.5로 1보다 큽니다. 원래 거리는 0.5였지만 이웃에서 빠집니다.",
        "선 위의 다섯 점이 한 군집이고, (2,0.5)는 노이즈입니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect:
          "너무 작으면 방향이 불안정하고, 너무 크면 다른 띠까지 섞여 방향이 사라집니다.",
        experiment: "ε을 절반으로 줄여 한 선이 몇 조각으로 끊기는지 보세요.",
      },
      {
        key: "delta",
        effect: "높이면 덜 납작한 이웃도 선으로 인정합니다.",
        experiment: "δ를 0.02까지 낮추면 핵심점이 얼마나 줄어드는지 보세요.",
      },
      {
        key: "scaleCoefficient",
        effect: "높이면 선에서 벗어난 점을 더 엄격하게 뺍니다.",
        experiment: "κ를 1로 두면 둥근 이웃으로 돌아갑니다. 결과를 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(n²d² + nd³)",
      implementation: "이웃을 전수 비교로 찾고 점마다 고유분해를 한 번 합니다.",
      space: "O(n² + nd²)",
      cost: "이웃이 많을수록 저장하는 이웃 목록이 n²에 가까워집니다.",
    },
    implementation: [
      "논문은 공간 색인을 전제하지만 여기서는 모든 점과 비교합니다.",
      "같은 자리에 겹친 점만 있으면 긴 방향이 없는 0차원으로 봅니다.",
      "군집 위의 선분은 군집 전체의 주성분으로 그린 것이며 배정에는 쓰지 않습니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "κ=1이고 차원 제한이 없으면 DBSCAN과 같습니다. 4C는 가까워도 방향이 다르면 나눕니다.",
      },
      {
        other: "COPAC",
        difference:
          "4C는 ε 안에서 이어져야 하고, COPAC은 같은 직선이면 떨어져 있어도 묶습니다.",
      },
    ],
    references: [
      {
        title:
          "Böhm et al. (2004), Computing Clusters of Correlation Connected Objects",
        url: "https://doi.org/10.1145/1007568.1007620",
        note: "상관 연결과 κ 가중 거리의 정의",
      },
      {
        title: "ELKI · 4C",
        url: source + "FourC.java",
        note: "고유값 비율과 상호 이웃 조건의 비교 기준",
      },
    ],
    preset: "diagonal",
    events: [
      "initialize",
      "eigen",
      "core",
      "expand",
      "extract",
      "assign",
      "finish",
    ],
    advanced: [
      "교점 근처에서는 이웃에 두 방향이 섞여 핵심점이 사라집니다. 그래서 한 직선이 교점에서 여러 조각으로 끊깁니다.",
      "δ는 상대 비율이라 데이터 전체를 같은 배율로 키워도 방향의 수가 바뀌지 않습니다. ε은 함께 키워야 합니다.",
    ],
  },
  CASH: {
    purpose:
      "점이 많이 놓인 직선을 데이터 전체에서 찾습니다. 점을 직선들의 곡선으로 바꾸고, 곡선이 가장 많이 겹치는 곳을 반씩 좁혀 갑니다.",
    analogy:
      "증인마다 지나갔을 법한 길을 모두 지도에 그리게 합니다. 선이 가장 많이 겹친 길이 실제로 지나간 길입니다.",
    operations: [
      {
        title: "점을 곡선으로 바꾸기",
        input: "점 (x, y)",
        calculation:
          "각도 α마다, 그 점을 지나고 법선 각도가 α인 직선의 원점 거리를 구합니다.",
        output: "매개변수 공간의 곡선",
      },
      {
        title: "거리 축 나누기",
        input: "곡선 전체, 띠 폭",
        calculation:
          "거리 축을 띠 폭 이하의 칸으로 나누고 칸을 지나는 곡선을 셉니다.",
        output: "각도 전체를 덮는 첫 구간들",
      },
      {
        title: "각도를 반으로 나누기",
        input: "곡선이 가장 많은 구간",
        calculation:
          "각도 구간을 둘로 나누고 각 절반을 지나는 곡선만 남깁니다. 최소 점 수보다 적으면 버립니다.",
        output: "더 좁은 구간",
      },
      {
        title: "군집 덜어 내기",
        input: "정해진 깊이에 닿은 구간",
        calculation:
          "구간의 점으로 직선을 맞추고 그 직선에 가까운 점을 더한 뒤, 데이터에서 덜어 냅니다.",
        output: "직선 군집 하나와 남은 점",
      },
    ],
    equations: [
      {
        title: "점 하나의 곡선",
        tex: "f_p(\\alpha)=x\\cos\\alpha+y\\sin\\alpha,\\qquad 0\\le\\alpha<\\pi",
        symbols:
          "α: 직선에 수직인 방향의 각도, f_p(α): 원점에서 직선까지의 부호 있는 거리",
        meaning: "점 p를 지나는 모든 직선을 곡선 하나로 나타냅니다.",
        derivation: [
          "법선이 (cos α, sin α)이고 원점과의 거리가 δ인 직선은 x cos α + y sin α = δ입니다.",
          "점 p를 지나려면 δ가 f_p(α)와 같아야 합니다.",
          "두 곡선의 교점은 두 점을 모두 지나는 직선입니다.",
        ],
      },
      {
        title: "구간을 지나는 곡선 수",
        tex: "|\\{p:\\min_{\\alpha\\in I}f_p\\le\\delta_{\\max},\\ \\max_{\\alpha\\in I}f_p\\ge\\delta_{\\min}\\}|",
        symbols: "I: 각도 구간, [δ_min, δ_max]: 거리 칸",
        meaning: "각도와 거리로 정한 상자를 지나는 점의 수입니다.",
        derivation: [
          "코사인 곡선의 최솟값과 최댓값은 구간의 양 끝이나 꼭짓점에서만 나옵니다.",
          "각도 구간을 줄이면 지나는 곡선은 줄거나 그대로입니다.",
          "그래서 수가 가장 많은 구간부터 나누면, 처음 마지막 깊이에 닿은 구간이 가장 많은 점을 가집니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 x+y=1 위의 세 점과 원점",
      steps: [
        "점 (1,0), (0,1), (0.5,0.5)의 곡선은 cos α, sin α, 0.5 cos α + 0.5 sin α입니다.",
        "α=45°에서 세 값은 모두 0.7071입니다. 세 곡선이 한 점에서 만납니다.",
        "원점의 곡선은 항상 0이라 그 점을 지나지 않습니다.",
        "최소 3점이면 세 점이 군집 하나이고 원점은 노이즈입니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect: "넓히면 두꺼운 직선도 잡지만 주변 잡음이 더 섞입니다.",
        experiment: "띠 폭을 두 배로 늘려 군집에 섞인 잡음 수를 비교하세요.",
      },
      {
        key: "level",
        effect: "깊을수록 각도가 정밀하지만 휘거나 두꺼운 직선이 나뉩니다.",
        experiment: "깊이 3과 9에서 찾은 직선의 수를 비교하세요.",
      },
      {
        key: "minPts",
        effect: "낮추면 잡음끼리 우연히 늘어선 직선도 군집이 됩니다.",
        experiment: "절반으로 낮추고 새로 생기는 직선을 확인하세요.",
      },
    ],
    complexity: {
      theory: "구간 수 S에 대해 O(S·n), S는 차원에 따라 지수로 늘 수 있습니다.",
      implementation:
        "2차원에서는 거리 칸 수×2^깊이가 구간 수의 상한이고, 다음 구간은 목록을 훑어 고릅니다.",
      space: "O(S·n)",
      cost: "거리 행렬은 만들지 않습니다. 구간마다 점 번호를 저장합니다.",
    },
    implementation: [
      "2차원 점에서 직선만 찾습니다. 원래 알고리즘은 찾은 초평면 안으로 데이터를 옮겨 더 낮은 차원을 다시 찾습니다.",
      "항상 점이 가장 많은 구간을 나눕니다. ELKI는 나은 쪽 절반으로 곧장 내려가므로 순서가 다를 수 있습니다.",
      "한 직선이 거리 칸의 경계에 걸리는 일을 줄이려고, 맞춘 직선에서 칸 너비의 절반 안에 있는 점을 더합니다.",
    ],
    comparison: [
      {
        other: "4C",
        difference:
          "4C는 이웃에서 방향을 구해 교점에서 끊깁니다. CASH는 이웃을 보지 않아 교점을 지나서도 한 직선으로 찾습니다.",
      },
      {
        other: "LMCLUS",
        difference:
          "LMCLUS는 직선을 무작위로 뽑고, CASH는 모든 직선을 구간으로 나눠 조사합니다.",
      },
    ],
    references: [
      {
        title:
          "Achtert et al. (2008), Global Correlation Clustering Based on the Hough Transform",
        url: "https://doi.org/10.1002/sam.10012",
        note: "매개변수 함수와 구간 분할 탐색",
      },
      {
        title:
          "Achtert et al. (2008), Robust Clustering in Arbitrarily Oriented Subspaces",
        url: "https://doi.org/10.1137/1.9781611972788.69",
        note: "CASH를 처음 발표한 학회 논문",
      },
      {
        title: "ELKI · CASH",
        url: "https://elki-project.github.io/releases/current/doc/elki/clustering/correlation/CASH.html",
        note: "파라미터와 구현 문서",
      },
    ],
    preset: "cross",
    events: ["initialize", "grid", "split", "density", "assign", "finish"],
    advanced: [
      "직선 위의 점 사이 거리는 보지 않습니다. 같은 직선에 놓인 멀리 떨어진 두 무리도 한 군집입니다.",
      "교점의 점은 먼저 찾은 직선에 들어갑니다. 군집은 겹치지 않습니다.",
    ],
    experimentParams: { epsilon: 0.05, level: 5 },
  },
  LMCLUS: {
    purpose:
      "무작위로 뽑은 직선 둘레에 점이 몰리는지 보고 군집을 떼어 냅니다. 거리 분포의 골짜기를 최소 오류 기준으로 찾아 자릅니다.",
    analogy:
      "자를 아무렇게나 대 보며 점이 가장 바짝 붙는 자리를 찾는 일과 같습니다. 딱 맞으면 가까운 점과 먼 점 사이에 빈틈이 보입니다.",
    operations: [
      {
        title: "직선 뽑기",
        input: "남은 점, 차원 k",
        calculation:
          "점 k+1개를 무작위로 뽑아 그 점들을 지나는 k차원 평면을 만듭니다. 2차원 점에서는 두 점을 지나는 직선입니다.",
        output: "후보 직선",
      },
      {
        title: "거리 분포 만들기",
        input: "후보 직선, 나머지 점",
        calculation: "모든 점의 직선까지 거리를 같은 너비의 칸에 셉니다.",
        output: "거리 히스토그램",
      },
      {
        title: "골짜기 찾기",
        input: "히스토그램",
        calculation:
          "칸마다 분포를 둘로 나눴을 때의 오류 기준 J를 구하고, J의 골짜기 깊이에 두 무리가 떨어진 정도를 곱합니다.",
        output: "자를 거리와 갈라지는 정도",
      },
      {
        title: "가까운 점만 남기기",
        input: "가장 잘 갈라진 후보",
        calculation:
          "갈라지는 정도가 기준보다 크면 가까운 점만 남기고 다시 뽑습니다. 더 갈라지지 않으면 군집으로 정합니다.",
        output: "직선 군집 하나와 남은 점",
      },
    ],
    equations: [
      {
        title: "직선까지의 거리",
        tex: "d(x)=\\sqrt{\\lVert x-o\\rVert^2-\\lVert B^{\\top}(x-o)\\rVert^2}",
        symbols: "o: 뽑은 첫 점, B: 직선 방향의 정규직교 기저",
        meaning: "직선 방향 성분을 뺀 나머지 길이입니다.",
        derivation: [
          "x-o를 직선 방향과 수직 방향으로 나눕니다.",
          "피타고라스 정리로 수직 성분의 길이만 남깁니다.",
        ],
      },
      {
        title: "최소 오류 기준",
        tex: "J(t)=1+\\sum_{i=1}^{2}P_i\\ln\\sigma_i^2-2\\sum_{i=1}^{2}P_i\\ln P_i",
        symbols: "P_i: 칸 t에서 나눈 양쪽의 비율, σ_i²: 양쪽 칸 번호의 분산",
        meaning:
          "양쪽을 정규분포로 볼 때 잘못 나눌 오류를 재며, 작을수록 좋습니다.",
        derivation: [
          "각 점을 비율, 평균, 분산이 정해진 두 정규분포 가운데 하나로 봅니다.",
          "평균 로그 우도에서 상수를 빼고 부호를 바꾸면 J가 됩니다.",
          "분산에는 칸 안에 고르게 퍼졌다고 보고 1/12을 더합니다.",
        ],
      },
      {
        title: "뽑는 횟수",
        tex: "m=\\left\\lceil\\frac{\\ln 0.2}{\\ln(1-L^{-k})}\\right\\rceil",
        symbols: "L: 예상 군집 수에 가까운 표본 수준, k: 평면의 차원",
        meaning:
          "한 번쯤은 모든 점이 같은 군집에서 뽑힐 확률을 80%로 맞춥니다.",
        derivation: [
          "군집이 L개로 고르면 나머지 k개 점이 첫 점과 같은 군집일 확률은 L의 -k제곱입니다.",
          "m번 모두 실패할 확률이 0.2 이하가 되도록 풉니다.",
        ],
      },
    ],
    numerical: {
      title: "여섯 칸 히스토그램 [4, 4, 0, 0, 4, 4] 자르기",
      steps: [
        "둘째 칸 뒤에서 자르면 양쪽 비율은 0.5, 칸 번호 평균은 0.5와 4.5, 분산은 0.25+1/12=1/3입니다.",
        "J = 1 + ln(1/3) + 2 ln 2 = 1.288입니다.",
        "첫 칸 뒤에서 자르면 J=2.320이라 골짜기 깊이는 1.033입니다.",
        "떨어진 정도는 (4.5-0.5)²/(1/3+1/3)=24이고, 둘을 곱하면 24.8입니다. 기준 5보다 커서 자릅니다.",
      ],
    },
    parameters: [
      {
        key: "threshold",
        effect:
          "높이면 뚜렷한 직선만 떼어 내고, 낮추면 한 직선이나 잡음까지 잘게 나눕니다.",
        experiment: "기준을 1로 낮춰 군집 수가 어떻게 바뀌는지 보세요.",
      },
      {
        key: "samplingFactor",
        effect: "높이면 후보를 더 많이 뽑아 좋은 직선을 놓칠 일이 줄어듭니다.",
        experiment: "수준 2에서 시드를 바꿔 결과가 얼마나 흔들리는지 보세요.",
      },
      {
        key: "gridBins",
        effect: "늘리면 가는 골짜기가 보이지만 점이 적은 칸의 요동도 커집니다.",
        experiment: "칸을 60개로 늘려 거짓 골짜기가 생기는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(K·m·n·kd)",
      implementation:
        "후보 하나마다 모든 점의 거리를 재고, 히스토그램 b칸에서 O(b²)로 기준을 구합니다.",
      space: "O(nd + b)",
      cost: "차원 k가 커지면 필요한 후보 수가 L의 k제곱으로 늘어 n에서 멈춥니다.",
    },
    implementation: [
      "히스토그램 칸은 지정한 수와 점 수의 1/4 가운데 작은 값입니다. ELKI는 50칸을 씁니다.",
      "뽑은 점은 거리가 항상 0이므로 히스토그램에서 뺍니다.",
      "더 갈라지지 않는 나머지는 ELKI처럼 노이즈로 둡니다. 그래서 직선 하나만 있는 데이터는 군집이 없다고 나올 수 있습니다.",
      "J의 분산에 1/12을 더한 것은 군집이 한 칸에 모두 들어가도 기준이 정해지게 하려는 것입니다.",
    ],
    comparison: [
      {
        other: "CASH",
        difference:
          "CASH는 모든 직선을 조사해 시드가 필요 없고, LMCLUS는 뽑은 직선만 봐서 결과가 시드에 따라 달라집니다.",
      },
      {
        other: "K-Means",
        difference:
          "K-Means는 점 중심에, LMCLUS는 직선이나 평면에 가까운 점을 묶습니다.",
      },
    ],
    references: [
      {
        title:
          "Haralick & Harpaz (2007), Linear manifold clustering in high dimensional spaces by stochastic search",
        url: "https://doi.org/10.1016/j.patcog.2007.01.020",
        note: "표본 추출, 히스토그램 분리, 전체 절차",
      },
      {
        title: "ELKI · LMCLUS",
        url: "https://elki-project.github.io/releases/current/doc/elki/clustering/correlation/LMCLUS.html",
        note: "골짜기 평가와 종료 조건의 비교 기준",
      },
    ],
    preset: "diagonal",
    events: ["initialize", "test", "split", "assign", "finish"],
    advanced: [
      "좋은 직선은 가까운 점의 거리가 거의 0으로 몰리고 나머지가 멀리 퍼집니다. 기울어진 직선은 분포가 고르게 퍼져 골짜기가 얕습니다.",
      "직선들이 교차하면 어느 직선에서든 중간 거리의 점이 많아 골짜기가 메워집니다.",
    ],
    experimentParams: { samplingFactor: 5, threshold: 1 },
  },
  COPAC: {
    purpose:
      "둘레가 몇 방향으로 퍼졌는지로 점을 나눈 뒤 같은 직선 위의 점을 묶습니다. 떨어져 있어도 같은 직선에 놓이면 한 군집입니다.",
    analogy:
      "끊어진 철길도 같은 선로 위에 있으면 한 노선으로 봅니다. 먼저 철길과 광장을 구분하고, 철길끼리만 노선을 비교합니다.",
    operations: [
      {
        title: "이웃 k개로 방향 구하기",
        input: "점, 이웃 수 k",
        calculation: "가장 가까운 k개의 공분산을 고유분해합니다.",
        output: "고유값과 방향",
      },
      {
        title: "상관 차원 정하기",
        input: "고유값, 비율 α",
        calculation:
          "큰 고유값부터 더해 전체의 α 이상을 설명하는 가장 작은 개수를 셉니다.",
        output: "상관 차원 λ",
      },
      {
        title: "차원별로 나누기",
        input: "점마다 상관 차원",
        calculation:
          "같은 차원끼리 묶음을 만듭니다. 전체 차원과 같으면 방향이 없으므로 노이즈입니다.",
        output: "차원별 묶음",
      },
      {
        title: "묶음 안에서 밀도 군집",
        input: "묶음, 거리 ε, 최소 점 수",
        calculation:
          "서로의 직선까지 거리가 모두 ε 이하인 점을 이웃으로 하여 핵심점을 넓혀 갑니다.",
        output: "상관 군집",
      },
    ],
    equations: [
      {
        title: "상관 차원",
        tex: "\\lambda(p)=\\min\\left\\{r:\\frac{\\sum_{i=1}^{r}e_i}{\\sum_{i=1}^{d}e_i}\\ge\\alpha\\right\\}",
        symbols: "e_i: 이웃 공분산의 i번째로 큰 고유값, α: 설명할 분산 비율",
        meaning: "이웃을 거의 다 설명하는 데 필요한 방향의 수입니다.",
        derivation: [
          "고유값은 그 방향의 분산이고 합은 전체 분산입니다.",
          "큰 방향부터 더해 비율이 α를 넘는 순간의 개수를 셉니다.",
        ],
      },
      {
        title: "상관 거리",
        tex: "d(p,q)=\\max\\left\\{\\sqrt{(p-q)^{\\top}\\hat M_p(p-q)},\\ \\sqrt{(p-q)^{\\top}\\hat M_q(p-q)}\\right\\}",
        symbols: "M̂_p: p의 얇은 방향만 1로 남긴 투영 행렬",
        meaning:
          "상대가 내 직선에서 얼마나 벗어났는지를 양쪽에서 재어 큰 값을 씁니다.",
        derivation: [
          "긴 방향의 가중치를 0, 얇은 방향을 1로 두면 직선까지의 수직 거리가 됩니다.",
          "직선 방향으로 멀리 떨어진 것은 거리에 들어가지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "나란한 두 직선, k=3, ε=1, 최소 3점",
      steps: [
        "아래 직선 y=0에 x=0, 1, 2, 20, 21, 22가, 위 직선 y=5에 x=0, 1, 2가 있습니다.",
        "어느 점이든 가까운 3개는 한 직선 위에 있어 첫 고유값이 분산의 100%입니다. 상관 차원은 모두 1입니다.",
        "아래 직선의 점끼리는 20만큼 떨어져도 상관 거리가 0이고, 위 직선과는 5입니다.",
        "아래 여섯 점이 한 군집, 위 세 점이 다른 군집입니다.",
      ],
    },
    parameters: [
      {
        key: "neighbors",
        effect:
          "적으면 우연히 늘어선 점에 속고, 많으면 다른 군집이 섞여 방향을 잃습니다.",
        experiment: "이웃 수를 20으로 늘려 노이즈가 어디서 늘어나는지 보세요.",
      },
      {
        key: "alpha",
        effect: "높이면 더 가는 띠만 1차원으로 인정합니다.",
        experiment: "0.95로 올려 상관 차원 2인 점이 얼마나 늘어나는지 보세요.",
      },
      {
        key: "epsilon",
        effect: "넓히면 두꺼운 띠도 묶지만 나란한 두 띠가 합쳐질 수 있습니다.",
        experiment: "띠 사이 간격보다 크게 올려 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²d² + nd³)",
      implementation:
        "모든 점쌍의 상관 거리를 두 방향으로 재고, 이웃 찾기에 정렬을 씁니다.",
      space: "O(n² + nd²)",
      cost: "차원별로 나누면 비교할 점쌍이 줄어드는 만큼 빨라집니다.",
    },
    implementation: [
      "묶음마다 따로 돌리지 않고, 이웃 조건에 같은 상관 차원을 넣어 한 번에 넓힙니다. 군집은 같습니다.",
      "같은 자리에 겹친 이웃만 있으면 상관 차원을 0으로 둡니다.",
      "이웃은 자기 자신을 포함해 k개이고, 거리가 같으면 앞 번호를 고릅니다.",
    ],
    comparison: [
      {
        other: "4C",
        difference:
          "4C는 반경 안에서 이어진 점만 묶고 모든 점의 방향을 같은 반경으로 구합니다. COPAC은 이웃 수를 고정해 밀도 차이에 덜 흔들립니다.",
      },
      {
        other: "ERiC",
        difference:
          "ERiC은 두 직선이 이루는 각도까지 비교하고, 군집 사이의 포함 관계를 만듭니다.",
      },
    ],
    references: [
      {
        title:
          "Achtert et al. (2007), Robust, Complete, and Efficient Correlation Clustering",
        url: "https://doi.org/10.1137/1.9781611972771.37",
        note: "상관 차원 분할과 상관 거리",
      },
      {
        title: "ELKI · COPAC",
        url: "https://elki-project.github.io/releases/current/doc/elki/clustering/correlation/COPAC.html",
        note: "일반화 DBSCAN을 쓰는 구현 문서",
      },
    ],
    preset: "diagonal",
    events: [
      "initialize",
      "eigen",
      "dimension",
      "core",
      "expand",
      "extract",
      "assign",
      "finish",
    ],
    advanced: [
      "거리 조건만 보므로 교점 가까이의 두 점은 방향이 달라도 이웃이 될 수 있습니다. 그런 점이 다리가 되면 교차하는 직선이 합쳐집니다.",
      "최소 점 수가 이웃 수 k보다 크면, k개로 뚜렷한 방향을 얻은 점도 핵심점이 되지 못할 수 있습니다. 보통 k 이하로 둡니다.",
    ],
  },
  ERiC: {
    purpose:
      "선과 평면 군집을 찾고 선이 평면 안에 놓이는지까지 알아냅니다. 방향과 거리가 거의 같은 점을 묶고, 군집의 포함 관계를 만듭니다.",
    analogy:
      "책상 위의 연필은 책상 면에 담기지만, 허공에 비스듬히 든 연필은 그렇지 않습니다. ERiC은 연필과 책상을 먼저 찾고 어느 쪽인지 가립니다.",
    operations: [
      {
        title: "상관 차원 구하기",
        input: "점마다 가까운 k개, 비율 α",
        calculation:
          "이웃의 고유값을 큰 것부터 더해 α 이상을 설명하는 방향 수를 셉니다.",
        output: "점마다 차원과 방향",
      },
      {
        title: "나란하고 가까운 점 묶기",
        input: "같은 차원의 점, 각도 한도 δ, 거리 한도 τ",
        calculation:
          "서로의 방향이 상대의 평면에서 δ 이내로 벗어나고, 서로의 평면까지 거리가 τ 이내이면 이웃입니다. 이 이웃으로 밀도 군집을 만듭니다.",
        output: "차원이 정해진 군집",
      },
      {
        title: "군집의 방향 다시 구하기",
        input: "군집의 모든 점",
        calculation:
          "중심과 주성분을 구해 군집을 하나의 선이나 평면으로 나타냅니다.",
        output: "군집 모형",
      },
      {
        title: "포함 관계 잇기",
        input: "차원이 다른 군집 쌍",
        calculation:
          "낮은 차원 군집의 방향과 중심이 높은 차원 군집의 평면에 놓이면 부모로 잇습니다. 다른 부모를 거쳐 이어지면 생략합니다.",
        output: "군집 계층",
      },
    ],
    equations: [
      {
        title: "거의 나란한 방향",
        tex: "\\lVert v\\rVert^2-\\sum_{j=1}^{\\lambda_p}\\langle v,p_j\\rangle^2\\le\\delta^2\\quad\\text{for every strong } v\\text{ of }q",
        symbols: "p_j: p의 긴 방향, v: q의 긴 방향, δ: 허용하는 사인 값",
        meaning:
          "q의 방향이 p의 평면에서 벗어난 성분이 작으면 나란하다고 봅니다.",
        derivation: [
          "단위벡터 v를 p의 평면에 투영하고 남은 길이를 잽니다.",
          "두 직선이면 남은 길이는 사잇각의 사인입니다.",
        ],
      },
      {
        title: "평면까지의 거리",
        tex: "d_p(q)=\\sqrt{(q-p)^{\\top}\\left(I-\\sum_{j=1}^{\\lambda_p}p_jp_j^{\\top}\\right)(q-p)}\\le\\tau",
        symbols: "I: 단위행렬, λ_p: p의 상관 차원, τ: 거리 한도",
        meaning: "나란해도 멀리 떨어진 평면은 다른 군집으로 둡니다.",
        derivation: [
          "q-p에서 p의 긴 방향 성분을 뺍니다.",
          "남은 벡터의 길이가 평면까지의 수직 거리입니다.",
        ],
      },
    ],
    numerical: {
      title: "두 직선과 한 평면, δ=0.35, τ=0.04",
      steps: [
        "10° 벌어진 두 직선의 벗어난 성분은 sin 10°=0.174로 0.35보다 작아 나란하다고 봅니다.",
        "30° 벌어지면 sin 30°=0.5라 다른 방향입니다.",
        "평면 z=0에 대해 z=0인 가로선은 방향 차이 0, 거리 0이므로 평면 안에 있습니다.",
        "같은 가로선을 z=0.1로 올리면 거리 0.1이 τ보다 커서 평면의 하위 군집이 아닙니다.",
      ],
    },
    parameters: [
      {
        key: "neighbors",
        effect: "늘리면 평면 안의 가는 선이 평면의 점에 묻힙니다.",
        experiment: "이웃 수를 20으로 늘려 선 군집이 사라지는지 보세요.",
      },
      {
        key: "delta",
        effect: "높이면 방향이 다른 직선도 한 군집이 될 수 있습니다.",
        experiment: "0.1과 0.7에서 군집 수를 비교하세요.",
      },
      {
        key: "epsilon",
        effect:
          "높이면 두꺼운 평면을 받아들이고, 떠 있는 선도 평면 안에 있다고 봅니다.",
        experiment: "크게 올려 바깥 선의 부모가 언제 바뀌는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²d² + nd³ + C²d²)",
      implementation:
        "모든 점쌍에서 두 방향의 각도와 거리를 비교합니다. C는 군집 수입니다.",
      space: "O(n² + nd²)",
      cost: "포함 관계 계산은 군집 수가 적어 가볍습니다.",
    },
    implementation: [
      "거리 한도 τ는 보통 거리와 비교합니다. ELKI는 제곱 거리와 비교합니다.",
      "모든 차원으로 퍼진 점은 노이즈이고, 계층의 맨 위 점은 데이터 전체를 뜻합니다.",
      "나무 그림은 부모를 하나만 보여 줍니다. 모든 부모는 표에 적습니다.",
      "3차원 데이터는 비스듬히 본 그림으로 표시하지만 계산은 세 좌표로 합니다.",
    ],
    comparison: [
      {
        other: "COPAC",
        difference:
          "COPAC은 거리만 비교해 교차하는 직선을 합칠 수 있습니다. ERiC은 각도도 비교해 나눕니다.",
      },
      {
        other: "DiSH",
        difference:
          "DiSH는 축에 평행한 부분공간의 계층을, ERiC은 기울어진 선과 평면의 계층을 찾습니다.",
      },
    ],
    references: [
      {
        title:
          "Achtert et al. (2007), On Exploring Complex Relationships of Correlation Clusters",
        url: "https://doi.org/10.1109/SSDBM.2007.21",
        note: "근사 선형 종속과 군집 계층",
      },
      {
        title: "ELKI · ERiC",
        url: source + "ERiC.java",
        note: "이웃 조건과 계층 구성의 비교 기준",
      },
    ],
    preset: "cross",
    events: [
      "initialize",
      "eigen",
      "dimension",
      "core",
      "expand",
      "extract",
      "assign",
      "rank",
      "connect",
      "finish",
    ],
    advanced: [
      "한 선이 두 평면의 교선이면 부모가 둘입니다. 그래서 결과는 나무가 아니라 그래프입니다.",
      "평면 안의 선 둘레에서는 이웃에 평면의 점이 섞입니다. 선의 밀도가 평면보다 높아야 선을 따로 찾을 수 있습니다.",
    ],
  },
} satisfies Partial<Record<MoreId<"correlation">, Lesson>>;
