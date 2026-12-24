import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
export const prototypesLessons2 = {
  "Subtractive Clustering": {
    purpose:
      "둘레에 점이 많은 점을 중심으로 뽑고 그 둘레의 점수를 깎아 다음 중심을 찾습니다. 군집 수 대신 반경 하나를 정합니다.",
    analogy:
      "가장 높은 봉우리에 깃발을 꽂고 그 산을 깎아 낸 다음, 남은 지형에서 다시 가장 높은 봉우리를 찾는 일을 되풀이하는 것과 같습니다.",
    operations: [
      {
        title: "전위 계산",
        input: "점 전체, 반경 r",
        calculation:
          "열마다 값을 0과 1 사이로 맞추고, 점마다 다른 모든 점의 영향을 더합니다. 영향은 거리가 r만큼 멀어지면 거의 사라집니다.",
        output: "점마다의 전위",
      },
      {
        title: "후보 판정",
        input: "전위가 가장 높은 점",
        calculation:
          "첫 중심의 전위에 견준 비율이 높으면 받아들이고 낮으면 끝냅니다. 그 사이이면 기존 중심에서 충분히 먼지도 함께 봅니다.",
        output: "새 중심, 건너뛰기, 또는 끝",
      },
      {
        title: "전위 깎기",
        input: "새 중심과 그 전위",
        calculation:
          "모든 점의 전위에서 새 중심에 가까울수록 많이 뺍니다. 조금 더 넓은 반경으로 깎아 바로 옆에 중심이 또 생기지 않게 합니다.",
        output: "남은 전위",
      },
      {
        title: "소속 정하기",
        input: "모든 중심",
        calculation: "점마다 가장 가까운 중심에 넣습니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "처음의 전위",
        tex: "P_i=\\sum_{j=1}^{n}\\exp\\!\\Bigl(-\\frac{4\\lVert x_i-x_j\\rVert^2}{r_a^2}\\Bigr)",
        symbols: "Pᵢ: 점 i의 전위, r_a: 영향 반경, xᵢ: 0과 1 사이로 맞춘 점",
        meaning: "반경 안에 점이 많을수록 전위가 높습니다.",
        derivation: [
          "거리가 0이면 영향은 1이고 r_a이면 e⁻⁴ ≈ 0.018입니다.",
          "점마다 이 영향을 더하면 매끈하게 센 이웃의 수가 됩니다.",
          "격자를 만들지 않고 점 자체를 후보로 쓰므로 차원이 늘어도 후보의 수는 n입니다.",
        ],
      },
      {
        title: "전위 깎기와 중간 구간의 판정",
        tex: "P_i\\leftarrow P_i-P^{*}\\exp\\!\\Bigl(-\\frac{4\\lVert x_i-x^{*}\\rVert^2}{r_b^2}\\Bigr),\\qquad \\frac{d_{\\min}}{r_a}+\\frac{P^{*}}{P_1^{*}}\\ge 1",
        symbols:
          "x*, P*: 새 중심과 그 전위, P₁*: 첫 중심의 전위, r_b: 깎는 반경, d_min: 가장 가까운 중심까지의 거리",
        meaning:
          "전위가 어중간한 후보는 그만큼 기존 중심에서 멀어야 받아들입니다.",
        derivation: [
          "새 중심 자신의 전위는 정확히 0이 되어 다시 뽑히지 않습니다.",
          "r_b를 r_a보다 크게 하면 중심 바로 옆의 점도 함께 낮아집니다.",
          "비율이 0.4이면 거리가 r_a의 0.6배 이상이어야 부등식이 성립합니다.",
        ],
      },
    ],
    numerical: {
      title: "점 0, 0.1, 0.2, 0.9, 1에서 r = 0.4",
      steps: [
        "0.1의 전위는 자신 1에 양옆의 영향 e^(−0.25) = 0.779를 두 번 더한 2.558로 가장 높습니다. 첫 중심입니다.",
        "깎는 반경 0.5로 전위를 빼면 0과 0.2의 전위는 0 아래로 내려가고, 0.9와 1의 전위는 둘 다 1.779로 거의 그대로입니다.",
        "더 멀어서 덜 깎인 1이 아주 조금 높습니다. 비율이 1.779 / 2.558 = 0.70으로 0.5보다 높아 두 번째 중심이 됩니다.",
        "이제 가장 높은 것은 0.9의 0.263이고 비율은 0.10입니다. 0.15보다 낮아 끝냅니다. 군집은 {0, 0.1, 0.2}와 {0.9, 1}입니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect:
          "한 중심이 책임지는 너비입니다. 작으면 봉우리가 잘게 나뉘고 크면 이웃한 무리가 하나로 보입니다.",
        experiment: "0.4에서 0.2로 줄여 중심이 몇 개로 늘어나는지 보세요.",
      },
      {
        key: "expansion",
        effect:
          "1보다 크면 중심의 둘레를 넉넉히 깎아 중심끼리 떨어지게 합니다.",
        experiment: "0.7로 줄여 한 무리에 중심이 여럿 생기는지 보세요.",
      },
      {
        key: "upperThreshold",
        effect: "낮추면 작은 무리의 중심도 거리를 따지지 않고 받아들입니다.",
        experiment: "0.2로 낮춰 중심이 늘어나는지 보세요.",
      },
      {
        key: "threshold",
        effect: "낮추면 점이 적은 무리나 이상치까지 중심이 될 수 있습니다.",
        experiment: "0.05로 낮춰 살피는 후보의 수를 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(n²d + Kn)",
      implementation:
        "처음의 전위를 구할 때 점의 모든 쌍을 비교하고, 그 뒤로는 중심마다 한 바퀴만 돕니다.",
      space: "O(n)",
      cost: "반복해서 중심을 옮기지 않으므로 한 번에 끝납니다.",
    },
    implementation: [
      "판정 규칙의 순서와 기본값(배율 1.25, 비율 0.5와 0.15)은 널리 쓰이는 subclust의 것입니다. 원 논문의 본문은 확인하지 못했습니다.",
      "원래 방법은 중심까지만 구하고 퍼지 규칙을 만드는 데 씁니다. 점의 소속은 여기서 더했습니다.",
      "중심을 정할 때마다 반경 안의 점에 먼저 소속을 주고, 어느 반경에도 들지 않은 점은 마지막에 넣습니다.",
    ],
    comparison: [
      {
        other: "Canopy",
        difference:
          "캐노피는 아무 점이나 뽑아 반경 안의 점을 후보에서 지웁니다. 감산 군집화는 가장 붐비는 점부터 뽑고, 지우는 대신 거리만큼 점수를 깎습니다.",
      },
      {
        other: "K-Means",
        difference:
          "K-평균은 중심 수를 받아 중심을 옮기며 맞추고, 여기서는 중심이 늘 데이터의 점이며 한 번 정하면 옮기지 않습니다. 둥근 무리에서는 두 방법의 결과가 거의 같아 K-평균의 시작점으로도 씁니다.",
      },
      {
        other: "Density Peaks / CFSFDP",
        difference:
          "밀도 봉우리 방법은 밀도와 더 높은 점까지의 거리를 한 번에 보고 중심을 고르고, 감산 군집화는 하나를 고를 때마다 밀도를 고쳐 씁니다.",
      },
    ],
    references: [
      {
        title:
          "Chiu (1994), Fuzzy Model Identification Based on Cluster Estimation",
        url: "https://doi.org/10.3233/IFS-1994-2306",
        note: "감산 군집화를 제안한 논문",
      },
      {
        title: "MATLAB subclust",
        url: "https://www.mathworks.com/help/fuzzy/subclust.html",
        note: "네 파라미터의 뜻과 기본값",
      },
    ],
    preset: "blobs",
    events: [
      "initialize",
      "density",
      "prototype",
      "decay",
      "stability",
      "finish",
    ],
    advanced: [
      "반경 하나로 모든 무리를 재므로 크기가 크게 다른 무리에서는 작은 쪽이 이웃한 봉우리에 묻힙니다.",
      "격자의 교차점을 후보로 쓰는 산 방법을 고친 것입니다. 후보를 점으로 바꾸어 차원에 따라 격자가 폭발하는 문제를 없앴습니다.",
      "열마다 폭을 1로 맞추므로 이상치 하나가 폭을 늘리면 나머지 점이 좁은 곳에 몰립니다.",
    ],
    experimentParams: {
      epsilon: 0.4,
      expansion: 1.25,
      upperThreshold: 0.5,
      threshold: 0.15,
    },
  },
  "QT Clustering": {
    purpose:
      "지름이 한도를 넘지 않는 가장 큰 무리를 찾아 떼어 내기를 되풀이합니다. 어디에도 들지 못한 점은 억지로 넣지 않고 남깁니다.",
    analogy:
      "저마다 자기를 중심으로 모임을 꾸려 보게 한 다음, 가장 많이 모인 모임 하나만 인정하고 남은 사람끼리 처음부터 다시 꾸리게 하는 것과 같습니다.",
    operations: [
      {
        title: "점마다 후보 키우기",
        input: "남은 점, 지름 한도 d",
        calculation:
          "점 하나에서 시작해 지름이 가장 조금 늘어나는 점을 하나씩 더합니다. 더하면 한도를 넘게 될 때 멈춥니다.",
        output: "점의 수만큼의 후보 군집",
      },
      {
        title: "가장 큰 후보 고르기",
        input: "모든 후보",
        calculation: "점이 가장 많은 후보 하나만 고릅니다.",
        output: "군집 하나",
      },
      {
        title: "떼어 내고 다시",
        input: "고른 군집을 뺀 점",
        calculation:
          "남은 점만으로 후보를 다시 키웁니다. 잃은 점이 없는 후보는 다시 키워도 같으므로 그대로 씁니다.",
        output: "다음 군집",
      },
      {
        title: "끝내기",
        input: "가장 큰 후보의 크기, 최소 크기",
        calculation:
          "가장 큰 후보도 최소 크기에 못 미치면 멈추고 남은 점은 잡음으로 둡니다.",
        output: "군집과 잡음",
      },
    ],
    equations: [
      {
        title: "지름과 품질 조건",
        tex: "\\operatorname{diam}(C)=\\max_{x,y\\in C}\\lVert x-y\\rVert\\ \\le\\ d",
        symbols: "diam(C): 군집 C에서 가장 먼 두 점의 거리, d: 지름 한도",
        meaning:
          "평균이 아니라 최댓값을 묶으므로 한 군집의 어느 두 점도 d보다 멀지 않습니다.",
        derivation: [
          "이웃을 이어 붙이는 방법은 가까운 점을 따라 끝없이 길어질 수 있습니다.",
          "가장 먼 두 점의 거리를 제한하면 길게 늘어진 군집이 생기지 않습니다.",
        ],
      },
      {
        title: "더할 점 고르기",
        tex: "x^{*}=\\arg\\min_{x\\notin A}\\ \\max_{y\\in A}\\lVert x-y\\rVert,\\qquad m_x\\leftarrow\\max(m_x,\\lVert x-x^{*}\\rVert)",
        symbols:
          "A: 키우는 중인 후보, mₓ: 점 x에서 후보 안의 가장 먼 점까지의 거리",
        meaning:
          "한 점을 더할 때마다 mₓ만 고치면 되므로 지름을 처음부터 다시 재지 않습니다.",
        derivation: [
          "점 x를 더한 지름은 지금의 지름과 mₓ 가운데 큰 값입니다.",
          "따라서 mₓ가 가장 작은 점이 지름을 가장 조금 늘립니다.",
          "mₓ는 줄지 않으므로 한번 d를 넘은 점은 이 후보에서 다시 볼 필요가 없습니다.",
        ],
      },
    ],
    numerical: {
      title: "점 0, 1, 2, 3, 7, 8, 20에서 d = 2, 최소 크기 2",
      steps: [
        "0에서 시작하면 1을 더해 지름 1, 2를 더해 지름 2가 됩니다. 3을 더하면 지름이 3이라 멈춥니다. 후보는 {0, 1, 2}입니다.",
        "3에서 시작하면 {1, 2, 3}이고 7과 8에서는 {7, 8}, 20에서는 {20}입니다.",
        "크기 3인 후보가 여럿이라 먼저 나온 {0, 1, 2}를 떼어 냅니다. 그러면 3의 후보는 {3}으로 줄어듭니다.",
        "다음은 {7, 8}입니다. 남은 3과 20의 후보는 크기가 1이라 잡음으로 남습니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect:
          "군집의 너비를 직접 정합니다. 무리의 너비보다 작으면 한 무리가 여러 조각이 되고, 크면 둘레의 흩어진 점까지 끌어옵니다.",
        experiment: "0.15에서 0.08로 줄여 무리가 쪼개지는지 보세요.",
      },
      {
        key: "minSize",
        effect: "작게 두면 흩어진 점 몇 개가 우연히 모인 것도 군집이 됩니다.",
        experiment: "2로 줄여 군집 수가 얼마나 늘어나는지 보세요.",
      },
    ],
    complexity: {
      theory: "한 바퀴에 후보 n개를 키우므로 O(n³), 군집 수만큼 되풀이",
      implementation:
        "점을 잃은 후보만 다시 키우고, 한도 밖의 점은 처음부터 뺍니다.",
      space: "모든 거리를 저장해 O(n²)",
      cost: "지름 한도가 전체 폭에 가까울수록 오래 걸립니다.",
    },
    implementation: [
      "논문은 유전자 발현에 맞춘 잭나이프 상관으로 거리를 재지만 여기서는 유클리드 거리를 씁니다.",
      "거리가 같거나 크기가 같은 후보가 있으면 먼저 나온 점을 고릅니다.",
      "R의 flexclust에도 qtclust가 있으나 후보를 무작위로 골라 중심에서 반경으로 키우는 다른 방법입니다. 여기서는 논문의 절차대로 모든 점에서 키웁니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 이웃을 따라 군집이 얼마든지 길어집니다. QT는 지름에 한도가 있어 길쭉하거나 큰 무리를 여러 조각으로 나눕니다.",
      },
      {
        other: "Leader",
        difference:
          "리더 방법은 점을 한 번씩만 보고 먼저 온 점이 기준이 됩니다. QT는 모든 점을 기준으로 시험하므로 점의 순서는 같은 값이 나올 때만 영향을 줍니다.",
      },
      {
        other: "K-Means",
        difference:
          "K-평균은 흩어진 점도 모두 어느 군집에 넣어 중심이 끌려갑니다. QT는 군집 수를 묻지 않고 흩어진 점을 남깁니다.",
      },
    ],
    references: [
      {
        title:
          "Heyer, Kruglyak & Yooseph (1999), Exploring Expression Data: Identification and Analysis of Coexpressed Genes",
        url: "https://genome.cshlp.org/content/9/11/1106",
        note: "QT 군집화를 제안한 논문",
      },
      {
        title: "Quality Threshold Clustering",
        url: "https://link.springer.com/rwe/10.1007/978-0-387-30164-8_686",
        note: "기계학습 백과사전의 항목",
      },
    ],
    preset: "five",
    events: ["initialize", "test", "expand", "extract", "prune", "finish"],
    advanced: [
      "가장 큰 후보부터 욕심껏 떼어 내므로, 전체 군집 수를 가장 적게 하는 답이라는 보장은 없습니다.",
      "가우시안처럼 끝이 흐린 무리에서는 한도 밖의 꼬리가 잡음으로 남습니다.",
      "완전 연결 계층 군집화도 지름을 살피지만 가까운 쌍부터 합치므로, 처음의 합치기가 뒤의 큰 무리를 가로막을 수 있습니다.",
    ],
    experimentParams: { epsilon: 0.2, minSize: 3 },
  },
  "Fuzzy C-Shells": {
    purpose:
      "속이 찬 덩어리가 아니라 원의 테두리를 군집으로 찾습니다. 군집마다 중심과 반지름을 가지므로 서로 엇갈린 고리도 나눕니다.",
    analogy:
      "물 위에 겹쳐 퍼진 물결 자국을 보고 저마다 어디에 돌이 떨어졌고 얼마나 퍼졌는지 되짚는 것과 같습니다.",
    operations: [
      {
        title: "원으로 시작",
        input: "점 전체, 군집 수 K",
        calculation:
          "가까운 점 몇 개를 지나는 원을 여럿 그려 보고 둘레에 점이 많은 것을 고릅니다. 이미 설명된 점은 덜 뽑히게 합니다.",
        output: "중심과 반지름 K쌍",
      },
      {
        title: "테두리까지의 거리",
        input: "점, 원",
        calculation:
          "점에서 중심까지의 거리와 반지름의 차이를 잽니다. 원의 한가운데는 테두리에서 가장 먼 안쪽입니다.",
        output: "점과 원의 거리",
      },
      {
        title: "소속도 나누기",
        input: "모든 거리, 퍼지 지수 m",
        calculation:
          "거리의 비율로 소속도를 나눕니다. 두 고리가 만나는 곳의 점은 양쪽에 비슷하게 속합니다.",
        output: "점마다 합이 1인 소속도",
      },
      {
        title: "원 다시 맞추기",
        input: "소속도",
        calculation:
          "소속도의 m제곱을 무게로 하여 테두리까지의 제곱거리가 가장 작은 중심과 반지름을 찾습니다. 소속도가 멈출 때까지 되풀이합니다.",
        output: "새 원",
      },
    ],
    equations: [
      {
        title: "테두리까지의 거리와 목적함수",
        tex: "J=\\sum_{i=1}^{n}\\sum_{j=1}^{K}u_{ij}^{m}\\bigl(\\lVert x_i-c_j\\rVert-\\rho_j\\bigr)^2,\\qquad u_{ij}=\\Bigl[\\sum_{h}\\Bigl(\\tfrac{d_{ij}^2}{d_{ih}^2}\\Bigr)^{\\frac{1}{m-1}}\\Bigr]^{-1}",
        symbols:
          "cⱼ, ρⱼ: 원 j의 중심과 반지름, d²ᵢⱼ: 테두리까지의 제곱거리, uᵢⱼ: 소속도, m: 퍼지 지수",
        meaning:
          "퍼지 C-평균에서 거리의 뜻만 바꾼 것입니다. ρ가 모두 0이면 퍼지 C-평균이 됩니다.",
        derivation: [
          "점에서 중심으로 곧게 그은 선이 테두리와 만나는 곳까지가 가장 짧은 거리입니다.",
          "그 길이는 중심까지의 거리와 반지름의 차이입니다.",
          "소속도의 식은 거리의 종류와 상관없이 합이 1이라는 조건에서 나옵니다.",
        ],
      },
      {
        title: "반지름과 중심",
        tex: "\\rho=\\frac{\\sum_i w_i\\lVert x_i-c\\rVert}{\\sum_i w_i},\\qquad c=\\frac{\\sum_i w_i\\bigl(x_i-\\rho\\,\\frac{x_i-c}{\\lVert x_i-c\\rVert}\\bigr)}{\\sum_i w_i}",
        symbols: "wᵢ = uᵢⱼᵐ: 점의 무게, c: 중심, ρ: 반지름",
        meaning:
          "반지름은 중심까지 거리의 가중 평균입니다. 중심은 식의 양쪽에 있어 되풀이해 풉니다.",
        derivation: [
          "J를 ρ로 미분해 0으로 두면 첫 식이 나옵니다.",
          "c로 미분하면 둘째 식이 나오지만 오른쪽에도 c가 들어 있습니다.",
          "지금의 c를 오른쪽에 넣어 새 c를 구하면 목적함수가 늘지 않습니다.",
        ],
      },
      {
        title: "한 번에 맞추는 원",
        tex: "\\min_{c,\\,s}\\ \\sum_i w_i\\bigl(\\lVert x_i\\rVert^2-2c^{\\top}x_i-s\\bigr)^2,\\qquad \\rho=\\sqrt{s+\\lVert c\\rVert^2}",
        symbols: "s = ρ² − ‖c‖²: 새 미지수, c: 중심, wᵢ: 점의 무게",
        meaning:
          "제곱한 값으로 재면 일차 방정식으로 풀립니다. 이 원을 되풀이의 좋은 시작으로 씁니다.",
        derivation: [
          "‖x−c‖² = ρ²을 펼치면 ‖x‖² = 2cᵀx + (ρ² − ‖c‖²)입니다.",
          "c와 s에 대해 일차식이므로 최소제곱으로 풀 수 있습니다.",
          "큰 원의 오차를 더 크게 세므로 마지막 답은 원래의 거리로 다시 맞춥니다.",
        ],
      },
    ],
    numerical: {
      title: "반지름이 다른 두 원 사이의 점",
      steps: [
        "원 A는 중심 (0, 0)에 반지름 2, 원 B는 중심 (6, 0)에 반지름 1입니다. 점 (3, 0)은 두 중심에서 똑같이 3만큼 떨어져 있습니다.",
        "테두리까지는 A가 |3 − 2| = 1, B가 |3 − 1| = 2입니다.",
        "m = 2이면 A의 소속도는 1 / (1 + 1/4) = 0.8, B는 0.2입니다. 중심까지의 거리로는 갈리지 않던 점이 A에 속합니다.",
        "세 점 (0, 0), (2, 0), (0, 2)를 지나는 원을 식으로 풀면 중심은 (1, 1), 반지름은 √2 ≈ 1.414입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "고리보다 많으면 한 고리를 두 원이 나눠 갖고, 적으면 두 고리에 걸친 원이 생깁니다.",
        experiment: "2와 4로 바꿔 원이 어디에 앉는지 보세요.",
      },
      {
        key: "runs",
        effect:
          "이 방법은 나쁜 답에 자주 멈춥니다. 여러 번 시작해 가장 좋은 답을 고릅니다.",
        experiment: "1로 줄이고 시드를 바꿔 고리를 놓치는 때를 찾아보세요.",
      },
      {
        key: "fuzziness",
        effect:
          "1에 가까우면 만나는 곳의 점도 한쪽으로 정해지고, 크면 먼 고리의 점까지 원을 끌어당깁니다.",
        experiment: "3으로 올려 원이 고리에서 벗어나는지 보세요.",
      },
    ],
    complexity: {
      theory: "한 번 고칠 때 O(nK), 되풀이와 시도 횟수를 곱합니다.",
      implementation:
        "한 번 고칠 때마다 원 하나에 일차 방정식 한 번과 여덟 번 이내의 되풀이를 씁니다.",
      space: "O(nK)",
      cost: "대부분의 시간은 여러 번의 시도에 듭니다.",
    },
    implementation: [
      "거리는 다베의 방법대로 테두리까지의 곧은 거리입니다. 두 원 논문의 본문은 확인하지 못했고, 식은 R 패키지 e1071의 cshell 코드와 맞춰 보았습니다.",
      "cshell은 원을 수치 최적화로 맞춥니다. 여기서는 크리슈나푸람의 일차 방정식으로 구한 원과 지금의 원 가운데 나은 쪽에서 시작해 되풀이로 다듬습니다.",
      "시작 원을 뽑는 방법은 이 구현에서 정했습니다. 여러 번 시도해 목적함수가 가장 작은 답을 씁니다.",
      "타원 껍질로 넓힌 방법과 군집 수를 스스로 정하는 절차는 넣지 않았습니다.",
    ],
    comparison: [
      {
        other: "Fuzzy C-Means",
        difference:
          "퍼지 C-평균은 중심까지의 거리를 재므로 고리를 부채꼴로 자릅니다. 여기서는 중심에서 먼 테두리의 점이 오히려 원에 가깝습니다.",
      },
      {
        other: "DBSCAN",
        difference:
          "떨어져 있는 고리라면 DBSCAN도 나눕니다. 고리가 서로 엇갈리면 점이 이어져 하나가 되지만, C-껍질은 원의 모양을 알기 때문에 나눕니다.",
      },
      {
        other: "Spectral Clustering",
        difference:
          "스펙트럼 군집화도 이어짐을 따르므로 만나는 고리를 원 단위로 풀지 못합니다. 대신 원이 아닌 휜 모양을 다룹니다.",
      },
    ],
    references: [
      {
        title:
          "Krishnapuram, Nasraoui & Frigui (1992), The Fuzzy C Spherical Shells Algorithm: A New Approach",
        url: "https://www.researchgate.net/publication/5576546_The_Fuzzy_C_Spherical_Shells_Algorithm_A_New_Approach",
        note: "일차 방정식으로 푸는 원의 갱신",
      },
      {
        title:
          "Davé (1992), Generalized fuzzy c-shells clustering and detection of circular and elliptical boundaries",
        url: "https://www.sciencedirect.com/science/article/abs/pii/0031320392901345",
        note: "1990년에 낸 C-껍질 방법을 타원까지 넓힌 논문",
      },
      {
        title: "R 패키지 e1071의 cshell",
        url: "https://github.com/cran/e1071",
        note: "소속도와 반지름의 식 확인",
      },
    ],
    preset: "circles",
    events: ["initialize", "maximization", "assign", "finish"],
    advanced: [
      "속이 찬 무리에서는 작은 원 하나가 무리의 가운데를 지나게 되어 뜻있는 답이 아닙니다.",
      "이상치도 어느 원에든 속해야 하므로 멀리 떨어진 점이 원을 끌어당깁니다. 잡음 군집을 함께 두면 줄일 수 있습니다.",
      "두 원이 만나는 곳에서는 소속도가 반반이 됩니다. 색이 섞인 점은 계산이 덜 끝난 것이 아니라 정말 두 원에 놓인 점입니다.",
    ],
    experimentParams: {
      k: 2,
      fuzziness: 2,
      runs: 20,
      iterations: 100,
      tolerance: 0.001,
    },
  },
} satisfies Partial<Record<MoreId<"prototypes">, Lesson>>;
