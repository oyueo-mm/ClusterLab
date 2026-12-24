import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
export const modesLessons2 = {
  DBCLASD: {
    purpose:
      "점이 고르게 퍼진 구역을 이웃까지의 거리 분포로 찾아냅니다. 점을 하나 더 넣어도 간격의 분포가 어긋나지 않으면 군집을 넓히므로, 거리나 밀도의 문턱을 정하지 않아도 됩니다.",
    analogy:
      "나무 사이의 간격만 보고 같은 밭인지 가리는 일과 같습니다. 간격이 갑자기 달라지는 나무가 나오면 거기서 밭이 바뀐 것입니다.",
    operations: [
      {
        title: "군집 시작",
        input: "아직 군집에 들지 않은 점",
        calculation:
          "그 점과 가장 가까운 점 29개를 모읍니다. 이 30개의 간격이 고르게 퍼진 점의 분포와 맞는지 먼저 봅니다.",
        output: "첫 구성원 30개",
      },
      {
        title: "넓이 재기",
        input: "구성원의 위치",
        calculation:
          "가장 긴 최근접 거리를 한 변으로 하는 격자를 깔고, 점이 든 칸의 넓이를 더합니다.",
        output: "군집이 차지한 넓이",
      },
      {
        title: "후보 시험",
        input: "구성원 둘레의 점 하나",
        calculation:
          "그 점을 넣었을 때 최근접 거리들이 기대 분포를 따르는지 카이제곱 검정으로 봅니다. 맞으면 넣습니다.",
        output: "커진 군집, 또는 미뤄 둔 후보",
      },
      {
        title: "미뤄 둔 후보 다시 보기",
        input: "떨어진 후보",
        calculation:
          "군집이 자란 뒤 다시 시험합니다. 한 바퀴 동안 아무도 들어오지 못하면 군집을 마칩니다.",
        output: "완성된 군집",
      },
    ],
    equations: [
      {
        title: "가장 가까운 점까지 거리의 분포",
        tex: "F(x)=P(D\\le x)=1-\\left(1-\\frac{\\pi x^2}{A}\\right)^{N}",
        symbols: "D: 최근접 거리, N: 구성원 수, A: 군집의 넓이",
        meaning: "넓이 A에 N개가 고르게 퍼졌을 때 기대되는 분포입니다.",
        derivation: [
          "한 점이 반지름 x인 원 안에 들 확률은 πx²/A입니다.",
          "N개가 모두 원 밖에 있을 확률은 (1 − πx²/A)ᴺ입니다.",
          "이를 1에서 빼면 가장 가까운 점이 x 안에 있을 확률입니다.",
        ],
      },
      {
        title: "카이제곱 검정",
        tex: "\\chi^2=\\sum_{b=1}^{B}\\frac{(O_b-N/B)^2}{N/B}",
        symbols:
          "B: 구간 수, O_b: 최근접 거리의 F값이 b번째 구간에 든 구성원 수",
        meaning:
          "값이 클수록 간격이 기대 분포에서 멀다는 뜻입니다. p값이 유의수준보다 작으면 후보를 미룹니다.",
        derivation: [
          "거리를 F에 넣으면 기대 분포에서는 0과 1 사이에 고르게 놓입니다.",
          "0과 1 사이를 B등분하면 구간마다 N/B개가 기대됩니다.",
          "실제 개수와의 차이를 제곱해 더하고, 자유도 B−1인 카이제곱 분포와 견줍니다.",
        ],
      },
      {
        title: "후보를 찾는 반경",
        tex: "N\\,(1-F(m))<1\\iff m>\\sqrt{\\frac{A}{\\pi}\\left(1-N^{-1/N}\\right)}",
        symbols:
          "m: 후보를 찾는 반경, N(1−F(m)): m 안에 이웃이 없는 점의 기대 개수",
        meaning:
          "구성원 둘레를 이만큼 살피면 같은 군집의 점을 거의 놓치지 않습니다.",
        derivation: [
          "이웃이 m보다 먼 점의 기대 개수는 N(1 − πm²/A)ᴺ입니다.",
          "이 값이 1보다 작도록 양변에 N제곱근을 취해 m에 대해 풉니다.",
        ],
      },
    ],
    numerical: {
      title: "한 변이 1인 정사각형의 네 꼭짓점",
      steps: [
        "네 점의 최근접 거리는 모두 1입니다. 한 변이 1인 격자를 깔면 점이 든 칸은 4개이고 넓이는 A=4입니다.",
        "F(1) = 1 − (1 − π/4)⁴ ≈ 0.998이므로 네 값이 모두 위쪽 구간에 듭니다.",
        "구간을 둘로 나누면 기대는 2개씩인데 실제는 0개와 4개입니다. χ² = (0−2)²/2 + (4−2)²/2 = 4입니다.",
        "자유도 1에서 p값은 약 0.046입니다. 유의수준 0.05에서는 고르게 퍼진 점으로 보지 않고, 0.001에서는 받아들입니다. 자로 잰 듯한 격자도 무작위로 퍼진 점과는 다릅니다.",
      ],
    },
    parameters: [
      {
        key: "significance",
        effect:
          "크면 작은 어긋남에도 후보를 미뤄 군집이 잘게 나뉘고, 작으면 다른 밭까지 삼킬 수 있습니다.",
        experiment: "0.001과 0.05를 비교해 밭이 몇 조각으로 나뉘는지 보세요.",
      },
      {
        key: "sampleSize",
        effect:
          "적으면 첫 넓이 추정이 거칠고, 많으면 작은 군집에서 시작할 수 없습니다.",
        experiment: "15로 줄여 군집의 출발이 얼마나 흔들리는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(tn), t는 후보를 시험한 횟수",
      implementation:
        "후보마다 구성원의 최근접 거리를 고치고 격자 칸을 다시 셉니다. 이웃 순서는 처음에 O(n² log n)으로 구해 둡니다.",
      space: "O(n²)",
      cost: "미뤄 둔 후보를 되풀이해 시험하므로 경계가 긴 군집일수록 오래 걸립니다.",
    },
    implementation: [
      "원 논문의 전문을 확인하지 못했습니다. 널리 알려진 절차와 공개된 Python 구현의 구조를 참고했고, 세부는 아래와 같이 정했습니다.",
      "검정 구간은 최대 10개이며 구간마다 5개 이상이 기대되도록 둡니다. 최근접 거리는 군집 구성원끼리만 잽니다.",
      "후보 반경은 식의 값에 1.5를 곱합니다. 격자가 작은 군집의 넓이를 작게 재기 때문입니다. 후보는 한 바퀴마다 다시 모읍니다.",
      "처음 30개가 검정에 떨어지면 그 점에서는 시작하지 않습니다. 끝까지 남은 점은 노이즈입니다.",
      "후보는 앞서 만든 군집에서 옮겨 올 수 있습니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 ε와 MinPts로 밀도 문턱을 정합니다. 여기서는 군집마다 스스로 밀도를 재는 대신, 안쪽이 고르다는 가정이 필요합니다.",
      },
      {
        other: "Gaussian–Uniform Mixture",
        difference:
          "그 모델에서는 고르게 퍼진 점이 잡음이고, 여기서는 고르게 퍼진 점이 군집입니다.",
      },
      {
        other: "Multi Density DBSCAN",
        difference:
          "두 방법 모두 군집마다 밀도가 달라도 됩니다. 이쪽은 평균 간격 하나가 아니라 간격의 분포 전체를 봅니다.",
      },
    ],
    references: [
      {
        title:
          "Xu, Ester, Kriegel & Sander (1998), A distribution-based clustering algorithm for mining in large spatial databases",
        url: "https://doi.org/10.1109/ICDE.1998.655795",
        note: "알고리즘 원 논문",
      },
      {
        title: "py-dbclasd",
        url: "https://github.com/spalaciob/py-dbclasd",
        note: "확장 순서를 참고한 Python 구현",
      },
    ],
    preset: "checker",
    events: ["initialize", "test", "expand", "defer", "stability", "finish"],
    advanced: [
      "서로가 서로의 최근접 이웃인 쌍이 많아 거리들은 독립이 아닙니다. 검정이 말하는 것보다 자주 어긋나므로 유의수준을 흔히 쓰는 0.05보다 훨씬 작게 둡니다.",
      "가운데가 빽빽하고 가장자리가 성긴 정규분포 모양의 무리는 안쪽이 고르지 않아 여러 군집으로 갈라집니다.",
      "점을 살피는 순서가 결과에 영향을 줍니다. 미뤄 둔 후보를 다시 보고 다른 군집에서 옮겨 오게 하는 것은 이 영향을 줄이려는 장치입니다.",
    ],
    experimentParams: { significance: 0.001, sampleSize: 30 },
  },
  "Quick Shift": {
    purpose:
      "점마다 자기보다 촘촘한 곳의 가장 가까운 점에 한 번만 이어 나무를 만듭니다. 긴 연결을 끊으면 밀도 봉우리마다 나무가 하나씩 남고, 그 나무가 군집입니다.",
    analogy:
      "산에서 저마다 지금보다 높은 곳에 있는 가장 가까운 사람의 손을 잡는 것과 같습니다. 멀리 뻗은 손만 놓으면 봉우리마다 한 줄이 남습니다.",
    operations: [
      {
        title: "밀도 재기",
        input: "점 전체, 커널 폭 h",
        calculation:
          "점마다 다른 점들을 가까울수록 크게 세어 더하고, 가장 큰 값을 1로 맞춥니다.",
        output: "점마다의 밀도",
      },
      {
        title: "더 높은 이웃에 잇기",
        input: "점 하나, 밀도",
        calculation:
          "자기보다 밀도가 높은 점 가운데 가장 가까운 점에 잇습니다. 가장 높은 점은 뿌리로 남습니다.",
        output: "모든 점을 잇는 나무 하나",
      },
      {
        title: "긴 연결 고르기",
        input: "연결 길이, τ",
        calculation: "τ보다 긴 연결을 찾습니다.",
        output: "끊을 연결",
      },
      {
        title: "끊어 나누기",
        input: "나무, 끊을 연결",
        calculation: "긴 것부터 끊어, 떨어져 나온 가지를 새 군집으로 둡니다.",
        output: "봉우리마다 하나씩인 군집",
      },
    ],
    equations: [
      {
        title: "파젠 밀도",
        tex: "f(x_i)=\\sum_{j=1}^{n}\\exp\\!\\left(-\\frac{\\lVert x_i-x_j\\rVert^2}{2h^2}\\right)",
        symbols: "h: 커널 폭, n: 점의 수, f: 밀도",
        meaning: "둘레에 점이 많고 가까울수록 커집니다.",
        derivation: [
          "점마다 폭 h인 종 모양 언덕을 하나씩 얹고 높이를 더합니다.",
          "높낮이의 순서만 쓰므로 앞에 곱하는 상수는 빼도 됩니다.",
        ],
      },
      {
        title: "한 번의 이동",
        tex: "\\pi(i)=\\operatorname*{arg\\,min}_{j:\\ f(x_j)>f(x_i)}\\lVert x_i-x_j\\rVert",
        symbols: "π(i): i가 이어지는 점, f: 밀도",
        meaning: "언제나 밀도가 높은 쪽으로만 이으므로 고리가 생기지 않습니다.",
        derivation: [
          "연결을 따라가면 밀도가 계속 커지므로 같은 점으로 돌아올 수 없습니다.",
          "뿌리가 아닌 점마다 연결이 하나씩이므로 전체는 나무입니다.",
          "평균 이동처럼 여러 번 옮기지 않고 거리 비교 한 번으로 끝납니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 네 점, h=1, τ=3",
      steps: [
        "점 0, 1, 2, 10의 밀도는 약 1.74, 2.21, 1.74, 1.00입니다. 1에서는 1 + 0.607 + 0.607입니다.",
        "0과 2는 더 높은 1에 길이 1로 이어지고, 10은 자기보다 높은 점 가운데 가장 가까운 2에 길이 8로 이어집니다.",
        "τ=3보다 긴 연결은 하나입니다. 이를 끊으면 {0, 1, 2}와 {10}이 남습니다.",
      ],
    },
    parameters: [
      {
        key: "bandwidth",
        effect:
          "작으면 잔봉우리가 많아지고, 크면 여러 무리가 한 봉우리로 뭉개집니다.",
        experiment: "0.02와 0.12를 비교해 끊기는 연결의 수를 보세요.",
      },
      {
        key: "threshold",
        effect:
          "나무는 그대로 두고 어디서 끊을지만 정합니다. 키우면 군집이 합쳐지기만 합니다.",
        experiment: "막대에서 길이가 뚝 떨어지는 곳에 τ를 맞춰 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²d)",
      implementation: "밀도에 거리 n²/2개, 연결에 다시 최대 n²/2개를 잽니다.",
      space: "O(n)",
      cost: "τ를 바꿀 때는 나무를 다시 만들 필요가 없습니다.",
    },
    implementation: [
      "모든 점의 쌍을 비교합니다. VLFeat의 영상 분할용 구현은 둘레 τ 안의 화소만 살핍니다.",
      "밀도가 같으면 먼저 나온 점을 더 높다고 봅니다. 좌표가 같은 점들이 저마다 봉우리가 되는 것을 막습니다.",
      "연결 길이 막대에는 가장 긴 80개까지만 보입니다.",
    ],
    comparison: [
      {
        other: "Mean Shift",
        difference:
          "평균 이동은 점을 빈 공간까지 조금씩 옮기며 봉우리를 찾고, 퀵 시프트는 이미 있는 점으로 한 번에 건너뜁니다.",
      },
      {
        other: "Density Peaks / CFSFDP",
        difference:
          "더 촘촘한 최근접 점에 잇는 규칙이 같습니다. 밀도 봉우리 방법은 밀도와 거리가 모두 큰 점을 중심으로 고르고, 여기서는 연결 길이만 봅니다.",
      },
      {
        other: "ToMATo",
        difference:
          "퀵 시프트는 연결의 길이로, 토마토는 봉우리가 솟은 높이로 나눌지를 정합니다.",
      },
    ],
    references: [
      {
        title:
          "Vedaldi & Soatto (2008), Quick Shift and Kernel Methods for Mode Seeking",
        url: "https://link.springer.com/chapter/10.1007/978-3-540-88693-8_52",
        note: "알고리즘 원 논문",
      },
      {
        title: "VLFeat의 vl_quickshift",
        url: "https://github.com/vlfeat/vlfeat",
        note: "저자가 관여한 영상 분할용 구현",
      },
    ],
    preset: "five",
    events: ["initialize", "density", "connect", "rank", "split", "finish"],
    advanced: [
      "τ를 키우며 얻는 군집들은 서로 포함 관계를 이룹니다. 하나의 나무가 모든 τ의 결과를 담고 있습니다.",
      "외딴 점은 연결이 길어 혼자 군집이 됩니다. 노이즈라는 표시는 따로 없습니다.",
      "굽은 띠에서는 띠 안의 잔봉우리 사이보다 옆 군집이 더 가까울 때 엉뚱한 쪽으로 이어질 수 있습니다.",
    ],
    experimentParams: { bandwidth: 0.05, threshold: 0.15 },
  },
  ToMATo: {
    purpose:
      "밀도의 봉우리가 얼마나 솟았는지를 재어 뚜렷한 봉우리만 남깁니다. 작은 봉우리는 이웃 봉우리에 합쳐지고, 이웃 그래프를 따라 자라므로 굽은 모양도 찾습니다.",
    analogy:
      "물에 잠긴 땅에서 물이 빠질 때 섬이 하나둘 드러나는 모습과 같습니다. 드러나자마자 옆 섬과 붙는 작은 둔덕은 따로 이름을 붙이지 않습니다.",
    operations: [
      {
        title: "높이와 이웃 정하기",
        input: "점 전체, 커널 폭 h, 이웃 반경 δ",
        calculation:
          "점마다 밀도를 재어 높이로 삼고, δ 안에 있는 점끼리 잇습니다.",
        output: "높이가 있는 이웃 그래프",
      },
      {
        title: "솟은 높이 재기",
        input: "높은 점부터 늘어놓은 순서",
        calculation:
          "문턱 없이 한 번 훑어, 두 봉우리가 만날 때 낮은 봉우리가 만난 점보다 얼마나 높은지 적습니다.",
        output: "봉우리마다 솟은 높이",
      },
      {
        title: "봉우리에서 자라기",
        input: "점 하나와 그보다 높은 이웃",
        calculation:
          "높은 이웃이 없으면 새 봉우리이고, 있으면 가장 높은 이웃의 군집에 들어갑니다.",
        output: "점의 소속",
      },
      {
        title: "낮은 봉우리 합치기",
        input: "한 점에서 만난 두 군집, τ",
        calculation:
          "낮은 봉우리가 만난 점보다 τ만큼 솟지 못했으면 높은 쪽에 합칩니다.",
        output: "합쳐진 군집",
      },
      {
        title: "노이즈 가리기",
        input: "끝까지 남은 봉우리",
        calculation: "봉우리의 높이 자체가 τ보다 낮으면 노이즈로 둡니다.",
        output: "군집과 노이즈",
      },
    ],
    equations: [
      {
        title: "봉우리의 지속성",
        tex: "\\mathrm{pers}(p)=f(p)-f(s_p)",
        symbols:
          "f: 밀도, p: 봉우리, s_p: p의 군집이 더 높은 봉우리의 군집과 처음 만나는 점",
        meaning: "봉우리가 둘레의 안부보다 얼마나 솟았는지를 나타냅니다.",
        derivation: [
          "높이 f(p)에서 새 섬이 생기고, 물이 f(s_p)까지 빠지면 더 높은 섬과 붙습니다.",
          "따로 있던 기간이 곧 두 높이의 차입니다.",
          "끝까지 붙지 않는 봉우리는 높이 자체를 그 값으로 씁니다.",
        ],
      },
      {
        title: "합치는 조건",
        tex: "\\min\\{f(p),f(q)\\}<f(x)+\\tau\\ \\Rightarrow\\ p\\cup q",
        symbols: "p, q: 두 봉우리, x: 두 군집이 만난 점, τ: 돌출 기준",
        meaning: "낮은 쪽이 τ만큼 솟지 못했으면 따로 두지 않습니다.",
        derivation: [
          "낮은 봉우리의 지속성이 τ보다 작다는 말과 같습니다.",
          "따라서 남는 군집의 수는 지속성이 τ 이상인 봉우리의 수와 같습니다.",
        ],
      },
    ],
    numerical: {
      title: "높이가 다른 두 언덕, h=0.3, δ=1",
      steps: [
        "점 0에 세 개, 1에 하나, 2에 두 개가 있습니다. 커널이 좁아 밀도는 거의 개수에 비례하고, 1로 맞추면 약 1, 0.34, 0.67입니다.",
        "높은 점부터 보면 0에서 첫 봉우리가, 2에서 둘째 봉우리가 생깁니다. 둘은 서로 이웃이 아닙니다.",
        "점 1에서 두 군집이 만납니다. 낮은 봉우리는 0.67 − 0.34 ≈ 0.33만큼 솟았습니다.",
        "τ=0.4이면 합쳐져 군집이 하나이고, τ=0.2이면 둘로 남습니다.",
      ],
    },
    parameters: [
      {
        key: "bandwidth",
        effect: "작으면 잔봉우리가 많아지지만 τ가 대부분을 걸러 냅니다.",
        experiment: "h를 절반으로 줄여도 같은 τ에서 군집 수가 같은지 보세요.",
      },
      {
        key: "epsilon",
        effect:
          "어떤 점들이 만날 수 있는지를 정합니다. 군집 사이의 틈보다 크면 서로 붙습니다.",
        experiment: "0.1에서 0.2로 키워 두 초승달이 만나는지 보세요.",
      },
      {
        key: "threshold",
        effect: "이보다 낮게 솟은 봉우리를 합칩니다.",
        experiment: "막대가 크게 벌어진 틈 사이에 τ를 놓아 보세요.",
      },
    ],
    complexity: {
      theory: "O(n log n + E·α(n)), E는 이웃 그래프의 연결 수",
      implementation:
        "밀도와 이웃 그래프를 전수로 구해 O(n²)이 들고, 점마다 높은 이웃을 정렬합니다.",
      space: "O(n + E)",
      cost: "솟은 높이를 재는 훑기와 군집을 만드는 훑기, 두 번을 돕니다.",
    },
    implementation: [
      "밀도는 가우시안 커널 추정이고 가장 큰 값을 1로 맞춥니다. 그래서 τ를 0과 1 사이에서 고를 수 있습니다.",
      "이웃 그래프는 반경 δ 하나로 만듭니다. 원래 방법은 다른 그래프와 밀도 추정도 받아들입니다.",
      "밀도가 같으면 먼저 나온 점을 더 높다고 봅니다.",
      "솟은 높이 막대에는 높은 순서로 60개까지만 보입니다.",
    ],
    comparison: [
      {
        other: "Quick Shift",
        difference:
          "퀵 시프트는 먼 연결을 끊고, 토마토는 낮은 봉우리를 합칩니다. 띠 모양 군집 안의 잔봉우리는 토마토 쪽이 잘 합칩니다.",
      },
      {
        other: "DENCLUE",
        difference:
          "DENCLUE는 밀도 문턱 이상의 길로 이어진 봉우리를 합치고, 토마토는 봉우리와 안부의 높이 차로 합칩니다.",
      },
      {
        other: "HDBSCAN",
        difference:
          "둘 다 밀도 수준을 훑으며 무리의 생김과 합쳐짐을 봅니다. HDBSCAN은 크기와 지속 기간의 합으로, 토마토는 솟은 높이로 고릅니다.",
      },
    ],
    references: [
      {
        title:
          "Chazal, Guibas, Oudot & Skraba (2013), Persistence-based clustering in Riemannian manifolds",
        url: "https://doi.org/10.1145/2535927",
        note: "알고리즘과 봉우리 수에 대한 보장",
      },
      {
        title: "GUDHI의 ToMATo",
        url: "https://github.com/GUDHI/gudhi-devel",
        note: "검증에 쓴 구현",
      },
    ],
    preset: "moons",
    events: [
      "initialize",
      "density",
      "graph",
      "stability",
      "core",
      "expand",
      "merge",
      "prune",
      "finish",
    ],
    advanced: [
      "밀도를 조금 흔들어도 솟은 높이는 그 이상 변하지 않습니다. 막대에 큰 틈이 있으면 그 사이의 어떤 τ를 골라도 군집 수가 같습니다.",
      "τ를 무한히 크게 두면 이웃 그래프의 이어진 덩어리가, 0으로 두면 모든 잔봉우리가 군집이 됩니다.",
      "두 무리가 좁은 다리로 닿아 있어도 다리의 밀도가 낮으면 봉우리는 높이 솟아 갈라집니다.",
    ],
    experimentParams: { bandwidth: 0.08, epsilon: 0.1, threshold: 0.4 },
  },
  SkinnyDip: {
    purpose:
      "점을 축에 눌러 모아 유난히 몰린 구간을 딥 검정으로 찾습니다. 축마다 구간을 좁혀 가므로, 고르게 뿌려진 잡음이 대부분이어도 그 속의 작은 군집을 건져 냅니다.",
    analogy:
      "넓은 바다를 옆에서 바라보며 물고기가 몰린 곳을 찾고, 그 자리만 위에서 다시 들여다보는 것과 같습니다.",
    operations: [
      {
        title: "축에 누르기",
        input: "상자 안의 점, 축 하나",
        calculation: "점을 축에 내려 한 줄로 늘어놓고 정렬합니다.",
        output: "정렬된 값",
      },
      {
        title: "봉우리가 하나인지 검정",
        input: "정렬된 값",
        calculation:
          "딥 통계량으로 봉우리가 하나인 분포에서 얼마나 벗어났는지 재고 p값을 구합니다.",
        output: "p값, 가장 가파르게 몰린 구간",
      },
      {
        title: "구간 좁히기",
        input: "봉우리가 여럿인 구간",
        calculation:
          "가장 가파른 구간으로 좁혀 다시 검정합니다. 봉우리가 하나가 되면 군집의 구간으로 잡습니다.",
        output: "구간 하나",
      },
      {
        title: "양옆 살피기",
        input: "잡은 구간의 바깥쪽",
        calculation:
          "구간과 바깥쪽을 합쳐 검정해, 다른 봉우리가 있으면 바깥쪽에서 되풀이합니다.",
        output: "그 축의 모든 구간",
      },
      {
        title: "다음 축으로",
        input: "구간마다의 점",
        calculation:
          "구간 안의 점만 다음 축에 누릅니다. 마지막 축까지 남은 상자가 군집이고 상자 밖은 노이즈입니다.",
        output: "축에 나란한 상자",
      },
    ],
    equations: [
      {
        title: "딥 통계량",
        tex: "\\mathrm{dip}(F_n)=\\min_{U\\in\\mathcal U}\\ \\sup_x\\,|F_n(x)-U(x)|",
        symbols:
          "F_n: 표본의 누적분포, 𝒰: 봉우리가 하나인 누적분포 전체, sup: 가장 큰 차이",
        meaning:
          "봉우리가 하나인 분포로 아무리 잘 맞춰도 남는 가장 큰 차이입니다.",
        derivation: [
          "봉우리가 하나인 누적분포는 봉우리 왼쪽에서 아래로 볼록하고 오른쪽에서 위로 볼록합니다.",
          "표본의 누적분포 아래에 볼록한 줄을, 위에 오목한 줄을 팽팽히 당겨 가장 벌어진 곳을 찾습니다.",
          "그 구간 안에서 되풀이하면 차이의 최댓값과 함께 가장 가파른 구간이 남습니다.",
        ],
      },
      {
        title: "p값",
        tex: "p=P\\bigl(\\sqrt n\\,\\mathrm{dip}(U_n)\\ge\\sqrt n\\,\\mathrm{dip}(F_n)\\bigr)",
        symbols: "U_n: 균등분포에서 뽑은 n개의 표본, n: 구간 안의 점 수",
        meaning:
          "고르게 뿌린 점에서 우연히 이만큼 벌어질 확률입니다. 작으면 봉우리가 여럿입니다.",
        derivation: [
          "봉우리가 하나인 분포 가운데 균등분포가 봉우리 여럿으로 오해받기 가장 쉽습니다.",
          "균등 표본을 여러 번 뽑아 딥을 구해 두고, 관찰한 값 이상인 비율을 읽습니다.",
          "잡음도 균등분포이므로 잡음만 있는 구간은 봉우리 하나로 판정됩니다.",
        ],
      },
    ],
    numerical: {
      title: "여덟 점의 딥",
      steps: [
        "0, 1, 2, …, 7처럼 간격이 같으면 딥은 가능한 가장 작은 값 1/(2·8) = 0.0625입니다. p값은 1이고 봉우리는 하나입니다.",
        "0이 네 개, 1이 네 개이면 누적분포는 0에서 0.5로, 1에서 1로 뜁니다.",
        "봉우리가 하나인 분포는 두 번의 뜀 가운데 하나만 따라갈 수 있어, 나머지 뜀 0.5의 절반인 0.25가 차이로 남습니다. 딥은 0.25입니다.",
        "균등 표본 여덟 개에서 0.25가 나올 확률은 0.05보다 작습니다. 봉우리가 여럿이라고 보고 구간을 둘로 나눕니다.",
      ],
    },
    parameters: [
      {
        key: "significance",
        effect:
          "작으면 뚜렷한 봉우리만 나누고, 크면 우연히 몰린 잡음까지 군집으로 잡습니다.",
        experiment: "0.01과 0.2를 비교해 상자의 수를 세어 보세요.",
      },
    ],
    complexity: {
      theory: "정렬 O(n log n)에 검정마다 O(n)",
      implementation:
        "딥은 줄을 다시 당기는 방식으로 구해 검정마다 최악 O(n²)이지만 보통은 몇 번 만에 끝납니다.",
      space: "O(nd)",
      cost: "점 사이의 거리를 재지 않습니다. 비용은 축의 수와 찾은 상자의 수를 따라 늘어납니다.",
    },
    implementation: [
      "저자의 R 코드는 확인하지 못했고, ClustPy 0.0.3의 단계를 읽고 옮겼습니다. 잡음 섞인 표본 여덟 벌에서 같은 군집이 나오는지 견주었습니다.",
      "봉우리가 하나인 구간은 한쪽 끝에서 거울처럼 접어 붙인 표본으로 다시 재어 구간을 다듬습니다.",
      "이웃한 두 구간을 합쳐도 봉우리가 하나이면 합칩니다. 이 단계는 첫 구간과 마지막 구간에서는 시작하지 않습니다.",
      "p값 표는 표본 크기마다 균등 표본 400개로 만듭니다. 0.0025보다 작은 값은 구별하지 못하고, 256개가 넘으면 256개의 표를 씁니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN도 ε를 군집의 간격에 꼭 맞추면 잡음 속 군집을 찾지만, 조금만 크면 잡음까지 이어집니다. 여기에는 거리 문턱이 없습니다.",
      },
      {
        other: "Dip-Means",
        difference:
          "딥-평균은 군집을 둘로 나눌지 정하는 데 딥 검정을 쓰고, 스키니딥은 가장 가파른 구간의 위치까지 씁니다.",
      },
      {
        other: "CLIQUE",
        difference:
          "CLIQUE는 미리 정한 격자 칸의 밀도를 세고, 여기서는 구간의 끝을 데이터가 정합니다.",
      },
    ],
    references: [
      {
        title:
          "Maurus & Plant (2016), Skinny-dip: Clustering in a Sea of Noise",
        url: "https://dl.acm.org/doi/10.1145/2939672.2939740",
        note: "알고리즘 원 논문",
      },
      {
        title: "ClustPy",
        url: "https://github.com/collinleiber/ClustPy",
        note: "검증에 쓴 SkinnyDip 구현",
      },
      {
        title: "Bauer et al. (2023), Extension of the Dip-test Repertoire",
        url: "https://arxiv.org/pdf/2312.12050",
        note: "딥 검정의 p값 계산과 후속 방법 TailoredDip",
      },
    ],
    preset: "outliers",
    events: ["initialize", "dimension", "test", "extract", "split", "finish"],
    advanced: [
      "비스듬한 띠는 축에 누르면 넓게 퍼져 봉우리로 보이지 않습니다. 이런 데이터는 먼저 돌려 놓아야 합니다.",
      "첫 축에서 두 군집이 겹쳐도 됩니다. 다음 축에서 갈라지기 때문입니다. 반대로 어느 축에서도 갈라지지 않는 군집은 나눌 수 없습니다.",
      "상자는 군집의 가장 가파른 부분만 담으므로 꼬리에 있는 점은 노이즈로 남습니다. 이를 되찾으려는 후속 방법이 TailoredDip입니다.",
    ],
    experimentParams: { significance: 0.05 },
  },
} satisfies Pick<
  Record<MoreId<"modes">, Lesson>,
  "DBCLASD" | "Quick Shift" | "ToMATo" | "SkinnyDip"
>;
