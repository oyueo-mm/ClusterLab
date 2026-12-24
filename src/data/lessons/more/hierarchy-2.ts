import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { hierarchyDatasets } from "../../more/hierarchy";
export const chainLessons = {
  COBWEB: {
    purpose:
      "행을 하나씩 읽으며 비슷한 것끼리 모은 개념 나무를 키웁니다. 속성을 가장 잘 알아맞히게 하는 쪽으로 나무의 모양을 고르고, 개념의 수도 그 과정에서 정해집니다.",
    analogy:
      "처음 보는 동물을 만날 때마다 아는 무리에 넣을지, 새 무리를 만들지, 무리를 합치거나 쪼갤지 정하는 것과 같습니다.",
    operations: [
      {
        title: "넣어 보기",
        input: "새 행, 현재 개념의 하위 개념들",
        calculation:
          "하위 개념 하나하나에 넣었을 때의 범주 효용을 구해 가장 좋은 두 곳을 찾습니다.",
        output: "가장 잘 맞는 개념과 그다음 개념",
      },
      {
        title: "새로 만들어 보기",
        input: "새 행",
        calculation: "이 행만 담은 새 개념을 더했을 때의 효용을 구합니다.",
        output: "만들기의 효용",
      },
      {
        title: "합치기와 쪼개기",
        input: "가장 잘 맞는 두 개념",
        calculation:
          "두 개념을 하나로 합친 경우와, 가장 잘 맞는 개념을 없애고 그 하위 개념을 올린 경우를 비교합니다.",
        output: "네 선택의 효용",
      },
      {
        title: "고르고 내려가기",
        input: "네 선택의 효용",
        calculation:
          "효용이 가장 큰 선택을 실행합니다. 넣거나 합쳤으면 그 개념으로 내려가 잎에 닿을 때까지 되풀이합니다.",
        output: "행이 자리 잡은 개념 나무",
      },
    ],
    equations: [
      {
        title: "범주 효용",
        tex: "CU=\\frac1K\\sum_{k=1}^{K}P(C_k)\\sum_{i,j}\\left[P(A_i=v_{ij}\\mid C_k)^2-P(A_i=v_{ij})^2\\right]",
        symbols: "Cₖ: k번째 개념, Aᵢ: 속성, vᵢⱼ: 그 속성의 값",
        meaning:
          "개념을 알 때 속성을 더 맞히는 개수의 기댓값을 개념 하나당으로 나눈 값입니다.",
        derivation: [
          "값 v를 확률 P(v)로 추측하면 맞힐 확률도 P(v)이므로, 맞히는 개수의 기댓값은 P(v)²의 합입니다.",
          "개념을 알면 조건부 확률로 추측합니다. 두 기댓값의 차이가 개념 덕분에 얻은 몫입니다.",
          "개념을 잘게 나누면 이 몫은 늘기만 하므로 개념의 수 K로 나눕니다.",
        ],
      },
      {
        title: "한 행을 더한 확률",
        tex: "P(A_i=v\\mid C\\cup\\{x\\})=\\frac{n_C(v)+\\mathbb 1[x_i=v]}{n_C+1}",
        symbols: "n_C(v): 개념 C에서 값 v를 가진 행의 수, x: 새 행",
        meaning:
          "값마다 개수만 세어 두면 지난 행을 다시 읽지 않고 효용을 구할 수 있습니다.",
        derivation: [
          "값이 같으면 개수가 하나 늘고, 다르면 그대로입니다.",
          "개념을 합칠 때도 값마다 개수를 더하면 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "속성 두 개, 동물 네 마리",
      steps: [
        "(털, 네 방) 두 마리와 (비늘, 두 방) 두 마리입니다. 전체에서는 속성마다 0.5²+0.5² = 0.5, 합은 1입니다.",
        "같은 것끼리 둘로 나누면 개념마다 합이 1+1 = 2입니다. CU = ½(½×1+½×1) = 0.5입니다.",
        "비늘 동물을 따로 떼어 셋으로 나누면 CU = ⅓(½×1+¼×1+¼×1) ≈ 0.333입니다.",
        "효용이 큰 두 개념을 고릅니다.",
      ],
    },
    parameters: [
      {
        key: "level",
        effect:
          "나무를 읽는 깊이입니다. 깊을수록 개념이 잘게 나뉘며, 나무는 바뀌지 않습니다.",
        experiment: "1과 2에서 큰 개념이 어떻게 나뉘는지 비교해 보세요.",
      },
      {
        key: "selection",
        effect:
          "읽는 순서를 바꿉니다. 합치기와 쪼개기가 순서의 영향을 줄이지만 없애지는 못합니다.",
        experiment: "종류별로 줄지은 물건에서 두 순서의 결과를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "한 행에 O(B² log n · AV)입니다. B는 평균 가지 수입니다.",
      implementation:
        "하위 개념마다 전체 효용을 다시 계산하므로 깊이마다 O(B²AV)입니다.",
      space: "O(n·AV). A는 속성의 수, V는 속성마다 값의 수입니다.",
      cost: "지난 행을 다시 보지 않으므로 새 행이 계속 들어와도 이어서 배울 수 있습니다.",
    },
    implementation: [
      "모든 값이 같은 행은 한 잎에 모아 개수만 늘립니다.",
      "쪼개기의 효용은 새 행이 올라온 하위 개념 가운데 가장 잘 맞는 곳에 들어간다고 보고 구합니다.",
      "하위 개념이 둘뿐일 때는 합쳐도 부모와 같아지므로 합치기를 살피지 않습니다.",
      "나무가 커지는 것을 막는 컷오프는 없습니다. 수치 속성을 다루는 CLASSIT도 넣지 않았습니다.",
    ],
    comparison: [
      {
        other: "K-Modes",
        difference:
          "K-Modes는 군집 수를 정하고 모든 행을 여러 번 읽습니다. 코브웹은 한 번씩만 읽으며 수도 스스로 정합니다.",
      },
      {
        other: "BIRCH",
        difference:
          "BIRCH도 한 행씩 나무에 넣지만 수치 요약과 거리 한계를 쓰고, 코브웹은 값의 빈도와 효용을 씁니다.",
      },
    ],
    references: [
      {
        title:
          "Fisher (1987), Knowledge Acquisition Via Incremental Conceptual Clustering",
        url: "https://doi.org/10.1023/A:1022852608280",
        note: "네 연산과 범주 효용",
      },
      {
        title: "Conceptual clustering",
        url: "https://en.wikipedia.org/wiki/Conceptual_clustering",
        note: "개념 군집화와 코브웹의 예",
      },
    ],
    preset: "categorical",
    events: ["insert", "expand", "merge", "split", "assign", "finish"],
    advanced: [
      "이 방법은 언덕 오르기 탐색입니다. 합치기와 쪼개기는 서로를 되돌리는 연산이어서, 나쁜 초기 순서에서 벗어날 길을 줍니다.",
      "속성이 서로 독립이라고 보고 확률을 더하므로, 두 속성의 조합에만 있는 구조는 놓칠 수 있습니다.",
    ],
    experimentDataset: hierarchyDatasets[0].generate(42, 18, 6),
  },
  SLINK: {
    purpose:
      "점을 하나씩 끼워 넣어 최단 연결 계층을 빠르게 만듭니다. 거리 표를 저장하지 않고 점마다 숫자 둘만 기억하면서도 AGNES의 최단 연결과 같은 결과를 냅니다.",
    analogy:
      "도로망 전체를 외우지 않고, 마을마다 다음에 합류할 마을과 그때까지의 거리만 적어 둡니다. 새 마을이 생기면 적어 둔 것만 고칩니다.",
    operations: [
      {
        title: "새 점 놓기",
        input: "다음 점",
        calculation:
          "Π는 자기 자신, Λ는 무한대로 두고, 앞선 점까지의 거리를 M에 적습니다.",
        output: "거리 M",
      },
      {
        title: "더 낮은 합류 찾기",
        input: "점마다 Λ와 M",
        calculation:
          "새 점이 지금의 합류보다 가까우면 Π와 Λ를 새 점으로 바꿉니다. 밀려난 높이는 예전 상대에게 넘깁니다.",
        output: "고친 Π와 Λ",
      },
      {
        title: "순서 바로잡기",
        input: "Π와 Λ",
        calculation:
          "상대가 나보다 먼저 합류하면, 그 상대가 합류한 새 점을 가리키게 합니다.",
        output: "올바른 포인터",
      },
      {
        title: "계층 읽고 자르기",
        input: "완성된 포인터",
        calculation:
          "Λ가 작은 순서로 합쳐 덴드로그램을 그리고 K개에서 자릅니다.",
        output: "덴드로그램과 군집",
      },
    ],
    equations: [
      {
        title: "포인터 표현",
        tex: "\\Lambda(i)=\\min\\{h:\\exists\\,j>i,\\ i\\sim_h j\\},\\qquad \\Pi(i)=\\max\\{j:i\\sim_{\\Lambda(i)}j\\}",
        symbols:
          "i∼ₕj: 높이 h에서 i와 j가 한 군집, 점은 들어온 순서로 번호를 매김",
        meaning:
          "점 i가 자기 군집의 마지막 번호가 아니게 되는 높이와, 그때 군집의 마지막 번호입니다.",
        derivation: [
          "합칠 때마다 두 군집의 마지막 번호 가운데 작은 쪽만 자격을 잃습니다.",
          "따라서 병합 하나가 점 하나의 Λ에 정확히 대응하고, n−1번의 병합이 모두 담깁니다.",
        ],
      },
      {
        title: "점을 하나 더할 때",
        tex: "M(\\Pi(i))\\leftarrow\\min\\{M(\\Pi(i)),\\max(\\Lambda(i),M(i))\\},\\quad \\Lambda(i)\\leftarrow\\min(\\Lambda(i),M(i))",
        symbols: "M(i): i의 군집에서 새 점까지의 가장 짧은 거리",
        meaning: "앞에서 뒤로 한 번만 훑으면 계층 전체가 고쳐집니다.",
        derivation: [
          "새 점이 더 가까우면 i는 새 점과 먼저 합류합니다. 예전 상대는 Λ(i) 높이에서 i를 거쳐 새 점에 닿습니다.",
          "더 멀면 i는 그대로이고, 상대가 i를 거쳐 M(i) 거리에서 새 점에 닿습니다.",
          "두 경우를 합치면 상대에게 넘기는 값은 max(Λ(i), M(i))입니다.",
        ],
      },
    ],
    numerical: {
      title: "점 0, 3, 1을 이 순서로 넣기",
      steps: [
        "0과 3을 넣으면 첫 점은 Π=2번, Λ=3입니다.",
        "1을 넣으면 거리는 1과 2입니다. 첫 점은 1이 더 가까우므로 Λ가 3에서 1로 줄고 3번을 가리킵니다.",
        "밀려난 높이 3과 직접 거리 2 가운데 작은 2가 둘째 점의 값이 됩니다. 둘째 점은 Λ=2, Π=3번입니다.",
        "병합 높이는 1과 2입니다. K=2로 자르면 {0, 1}과 {3}입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "다 만든 계층에서 가장 높은 병합 K−1개를 끊습니다. 계층은 그대로입니다.",
        experiment:
          "외딴 점이 있는 데이터에서 K를 늘려 무엇이 떨어지는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²). 최단 연결 계층을 구하는 데 이보다 빠를 수 없습니다.",
      implementation:
        "새 점마다 앞선 점을 두 번 훑습니다. 거리는 점마다 한 번만 잽니다.",
      space: "Π, Λ, M을 담는 O(n)",
      cost: "거리 표가 필요 없어, 메모리에 다 올리지 못하는 데이터에도 쓸 수 있습니다.",
    },
    implementation: [
      "논문의 점화식을 그대로 따릅니다. 유클리드 거리를 씁니다.",
      "점이 들어오는 동안 보이는 군집은 지금까지 넣은 점의 계층을 K개로 자른 것입니다.",
    ],
    comparison: [
      {
        other: "AGNES",
        difference:
          "최단 연결의 병합 높이는 같습니다. AGNES는 매번 가장 가까운 쌍을 찾고, SLINK는 점을 차례로 끼워 넣습니다.",
      },
      {
        other: "CLINK",
        difference:
          "같은 표현으로 최장 연결을 다룹니다. SLINK의 병합 높이는 입력 순서와 무관하지만 CLINK는 그렇지 않습니다.",
      },
      {
        other: "HDBSCAN",
        difference:
          "HDBSCAN은 거리 대신 밀도를 반영한 도달 거리로 최단 연결을 해, 가는 다리에 덜 속습니다.",
      },
    ],
    references: [
      {
        title:
          "Sibson (1973), SLINK: An optimally efficient algorithm for the single-link cluster method",
        url: "https://doi.org/10.1093/comjnl/16.1.30",
        note: "포인터 표현과 최적성",
      },
      {
        title: "ELKI · SLINK",
        url: "https://elki-project.github.io/releases/current/doc/elki/clustering/hierarchical/SLINK.html",
        note: "널리 쓰이는 구현의 문서",
      },
    ],
    preset: "moons",
    events: ["distance", "insert", "merge", "extract"],
    advanced: [
      "최단 연결 계층은 최소 신장 트리와 같은 정보를 담습니다. 트리의 간선 길이를 정렬하면 병합 높이가 됩니다.",
      "간선이 하나만 짧아도 두 군집이 이어지는 사슬 효과는 SLINK에서도 그대로입니다.",
    ],
    experimentParams: { k: 2 },
  },
  CLINK: {
    purpose:
      "점을 하나씩 끼워 넣어 최장 연결 계층을 만듭니다. 빠르고 메모리를 적게 쓰지만, 읽는 순서에 따라 잘 떨어진 군집도 섞일 수 있습니다.",
    analogy:
      "이미 짐을 실은 상자는 다시 풀지 않고 새 짐을 넣을 자리만 찾는 것과 같습니다. 짐이 들어온 순서가 나쁘면 정리도 나빠집니다.",
    operations: [
      {
        title: "거리 재기",
        input: "새 점, 앞선 점들",
        calculation: "새 점에서 앞선 모든 점까지의 거리를 M에 적습니다.",
        output: "거리 M",
      },
      {
        title: "가장 먼 거리로 올리기",
        input: "Λ와 M",
        calculation:
          "새 점이 지금의 합류 높이보다 멀면, 더 큰 군집의 M을 가장 먼 거리로 고칩니다.",
        output: "군집마다 새 점까지의 가장 먼 거리",
      },
      {
        title: "들어갈 자리 찾기",
        input: "M과 Λ",
        calculation:
          "이미 있는 병합을 깨지 않는 자리 가운데 M이 가장 작은 곳을 고릅니다.",
        output: "새 점이 합류할 군집",
      },
      {
        title: "포인터 밀어내기",
        input: "합류할 군집의 포인터",
        calculation:
          "그 자리의 포인터를 새 점으로 바꾸고, 밀려난 포인터를 위로 차례차례 옮깁니다.",
        output: "새 점이 든 계층",
      },
      {
        title: "계층 읽고 자르기",
        input: "완성된 포인터",
        calculation: "Λ가 작은 순서로 합치고 K개에서 자릅니다.",
        output: "덴드로그램과 군집",
      },
    ],
    equations: [
      {
        title: "최장 연결 거리",
        tex: "d(A,B)=\\max_{i\\in A,\\,j\\in B}d(i,j)",
        symbols: "A, B: 두 군집, d(i,j): 두 점의 거리",
        meaning: "합친 군집에서 가장 먼 두 점의 거리를 병합 높이로 씁니다.",
        derivation: [
          "이 높이에서 합치면 군집 안의 어떤 두 점도 그보다 멀지 않습니다.",
        ],
      },
      {
        title: "더 낮출 수 없는 상한",
        tex: "u(i,j)\\ge d(i,j),\\qquad \\nexists\\,v\\ne u:\\ d\\le v\\le u",
        symbols:
          "u(i,j): i와 j가 처음 한 군집이 되는 높이, v: 다른 계층의 높이",
        meaning:
          "병합 높이는 실제 거리보다 작지 않으며, 다른 높이를 올리지 않고는 더 낮출 수 없습니다.",
        derivation: [
          "이 조건을 만족하는 계층은 하나가 아닙니다.",
          "CLINK는 입력 순서에 따라 그 가운데 하나를 찾습니다. 가장 좋은 것이라는 보장은 없습니다.",
        ],
      },
    ],
    numerical: {
      title: "점 0, 3, 1을 이 순서로 넣기",
      steps: [
        "0과 3을 넣으면 첫 점은 Π=2번, Λ=3입니다.",
        "1을 넣으면 거리는 1과 2입니다. M이 가장 작은 첫 점 쪽에 들어가 Λ가 1이 됩니다.",
        "밀려난 높이 3은 둘째 점으로 옮겨 가 Λ=3이 됩니다.",
        "병합 높이는 1과 3입니다. 같은 점에서 최단 연결은 1과 2였습니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "완성된 계층을 자를 위치입니다. 순서가 나쁜 계층은 K를 바꿔도 나아지지 않습니다.",
        experiment: "안쪽부터 읽는 두 섬에서 K를 늘려 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²)",
      implementation: "새 점마다 앞선 점을 몇 번 훑고, 거리는 한 번만 잽니다.",
      space: "Π, Λ, M을 담는 O(n)",
      cost: "가장 가까운 쌍부터 합치는 최장 연결보다 메모리는 적게 들지만 결과가 대체로 나쁩니다.",
    },
    implementation: [
      "논문의 여덟 단계를 그대로 따릅니다. 유클리드 거리를 씁니다.",
      "점의 순서를 바꾸지 않습니다. 추천 데이터는 결과가 무너지지 않도록 바깥쪽 점부터 놓은 것입니다.",
    ],
    comparison: [
      {
        other: "AGNES",
        difference:
          "AGNES의 최장 연결은 매번 전체에서 가장 가까운 쌍을 합칩니다. CLINK는 이미 만든 병합을 바꾸지 못합니다.",
      },
      {
        other: "SLINK",
        difference:
          "SLINK는 어떤 순서로 넣어도 병합 높이가 같습니다. CLINK는 순서마다 다른 계층이 나옵니다.",
      },
      {
        other: "NN-Chain HAC",
        difference:
          "거리 표를 저장할 수 있다면 최근접 이웃 사슬이 같은 O(n²) 시간에 일반적인 최장 연결을 구합니다.",
      },
    ],
    references: [
      {
        title:
          "Defays (1977), An efficient algorithm for a complete link method",
        url: "https://doi.org/10.1093/comjnl/20.4.364",
        note: "CLINK 원논문",
      },
      {
        title: "ELKI · CLINK",
        url: "https://elki-project.github.io/releases/current/doc/elki/clustering/hierarchical/CLINK.html",
        note: "순서 의존성과 결과의 질에 대한 설명",
      },
    ],
    preset: "sparse",
    events: ["distance", "insert", "merge", "extract"],
    advanced: [
      "새 점이 기존 군집의 지름을 늘리면 아래쪽 자리는 모두 막힙니다. 가까운 짝이 있어도 맨 위에 붙게 되어, 결과가 크게 나빠집니다.",
      "그래서 바깥쪽 점을 먼저 넣어 지름을 일찍 정하면 두 무리를 잘 가릅니다. 군집이 셋 이상이면 이 순서로도 부족할 수 있습니다.",
    ],
    experimentParams: { k: 3 },
  },
  "NN-Chain HAC": {
    purpose:
      "가장 가까운 이웃을 따라가다 서로를 가리키는 두 군집을 합칩니다. 전체에서 가장 가까운 쌍을 찾지 않아도 되므로, 같은 덴드로그램을 훨씬 빨리 얻습니다.",
    analogy:
      "저마다 가장 친한 사람을 소개받아 따라가다 보면, 서로가 서로의 가장 친한 사람인 둘을 만납니다. 그 둘은 지금 짝지어도 나중에 달라지지 않습니다.",
    operations: [
      {
        title: "사슬 시작",
        input: "남은 군집",
        calculation: "사슬이 비었으면 아무 군집이나 하나 올립니다.",
        output: "길이 1인 사슬",
      },
      {
        title: "가장 가까운 군집으로 잇기",
        input: "사슬의 끝",
        calculation:
          "끝에서 가장 가까운 군집을 찾아 사슬에 붙입니다. 거리는 갈수록 줄어듭니다.",
        output: "길어진 사슬",
      },
      {
        title: "서로 가장 가까우면 합치기",
        input: "사슬의 마지막 두 군집",
        calculation:
          "끝에서 가장 가까운 군집이 바로 앞 군집이면 둘을 합치고 사슬에서 뺍니다.",
        output: "새 군집, 짧아진 사슬",
      },
      {
        title: "거리 고치기",
        input: "합친 두 군집과 나머지의 거리",
        calculation: "Lance–Williams 식으로 새 군집까지의 거리를 구합니다.",
        output: "고친 거리 표",
      },
      {
        title: "높이순으로 세우기",
        input: "발견한 병합",
        calculation:
          "병합을 높이로 정렬해 덴드로그램을 완성하고 K개에서 자릅니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "Lance–Williams 갱신",
        tex: "d(A\\cup B,C)=\\alpha_A d(A,C)+\\alpha_B d(B,C)+\\beta d(A,B)+\\gamma|d(A,C)-d(B,C)|",
        symbols: "A, B: 합친 군집, C: 나머지 군집, α·β·γ: 연결법마다 정한 계수",
        meaning:
          "원래 점을 다시 보지 않고 거리 세 개만으로 새 거리를 구합니다.",
        derivation: [
          "최단은 α=½, γ=−½, 최장은 α=½, γ=½입니다. 절댓값 항이 최솟값과 최댓값을 만듭니다.",
          "평균은 α가 두 군집 크기의 비율입니다.",
          "Ward는 제곱 거리에 αA=(|A|+|C|)/N, β=−|C|/N을 씁니다. N은 세 군집 크기의 합입니다.",
        ],
      },
      {
        title: "환원성",
        tex: "d(A,B)\\le\\min\\{d(A,C),d(B,C)\\}\\Rightarrow d(A\\cup B,C)\\ge\\min\\{d(A,C),d(B,C)\\}",
        symbols: "A, B: 서로 가장 가까운 두 군집, C: 다른 군집",
        meaning: "둘을 합쳐도 남은 군집에 더 가까워지지 않습니다.",
        derivation: [
          "사슬에 남은 군집의 가장 가까운 이웃이 합치기 때문에 바뀌지 않으므로, 사슬을 버리지 않고 이어 쓸 수 있습니다.",
          "발견한 순서는 달라도 높이로 정렬하면 가장 가까운 쌍부터 합친 결과와 같습니다.",
          "중심 연결과 중앙값 연결은 이 성질이 없습니다.",
        ],
      },
    ],
    numerical: {
      title: "점 0, 1, 5, 7, 평균 연결",
      steps: [
        "0에서 시작하면 0→1이고, 1에서 가장 가까운 점은 0입니다. 둘을 높이 1에서 합칩니다.",
        "{0, 1}에서 5까지의 평균 거리는 4.5이므로 5로 갑니다. 5에서는 7이 거리 2로 더 가깝고, 7에서 가장 가까운 군집은 5입니다. 높이 2에서 합칩니다.",
        "{0, 1}에서 5까지 4.5, 7까지 6.5이므로 {5, 7}까지는 ½×4.5+½×6.5 = 5.5입니다.",
        "병합 높이는 1, 2, 5.5입니다. K=2로 자르면 {0, 1}과 {5, 7}입니다.",
      ],
    },
    parameters: [
      {
        key: "linkage",
        effect:
          "Ward와 최장은 둥글고 고른 군집을, 최단은 길게 이어진 군집을 만듭니다. 평균은 그 사이입니다.",
        experiment: "동심원에서 Ward와 최단을 비교해 보세요.",
      },
      {
        key: "k",
        effect: "완성된 계층을 자를 위치입니다.",
        experiment: "2부터 늘리며 어떤 군집이 먼저 갈라지는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²)",
      implementation:
        "사슬에는 모두 3n번보다 적게 올리고, 한 번 올릴 때마다 남은 군집을 한 번 훑습니다.",
      space: "거리 표에 O(n²)",
      cost: "매번 전체 쌍을 뒤지는 방법의 O(n³)보다 빠르지만 거리 표가 메모리를 차지합니다.",
    },
    implementation: [
      "거리가 같으면 사슬의 바로 앞 군집을 먼저 고릅니다. 이 규칙이 없으면 사슬이 끝나지 않을 수 있습니다.",
      "Ward의 병합 높이는 SciPy와 같은 값입니다.",
      "사슬을 그린 선은 군집의 평균 위치를 잇습니다. 거리 계산에는 쓰지 않습니다.",
    ],
    comparison: [
      {
        other: "AGNES",
        difference:
          "거리가 같은 쌍이 없으면 결과는 같습니다. 합치는 쌍을 발견하는 순서와 속도가 다릅니다.",
      },
      {
        other: "SLINK",
        difference: "SLINK는 메모리를 O(n)만 쓰지만 최단 연결만 구합니다.",
      },
    ],
    references: [
      {
        title:
          "Murtagh (1983), A survey of recent advances in hierarchical clustering algorithms",
        url: "https://doi.org/10.1093/comjnl/26.4.354",
        note: "최근접 이웃 사슬과 상호 최근접 이웃",
      },
      {
        title:
          "Müllner (2011), Modern hierarchical, agglomerative clustering algorithms",
        url: "https://arxiv.org/abs/1109.2378",
        note: "정확성 증명과 동률 처리",
      },
      {
        title: "Nearest-neighbor chain algorithm",
        url: "https://en.wikipedia.org/wiki/Nearest-neighbor_chain_algorithm",
        note: "연결법별 환원성과 역사",
      },
    ],
    preset: "blobs",
    events: ["visit", "merge", "extract"],
    advanced: [
      "사슬의 거리가 줄기만 하므로 같은 군집을 두 번 지나지 않습니다. 그래서 사슬은 반드시 서로 가장 가까운 쌍에서 끝납니다.",
      "1982년에 벤제크리와 후안이 각각 발표했고, 머타의 정리로 널리 알려졌습니다.",
    ],
    experimentParams: { k: 3 },
  },
  "Evidence Accumulation Clustering": {
    purpose:
      "K-Means를 여러 번 돌려 자주 함께 묶인 점끼리 모읍니다. 한 번의 분할은 둥근 군집만 찾지만, 여러 분할을 모으면 굽은 모양도 드러납니다.",
    analogy:
      "여러 사람에게 사진을 마음대로 나누게 한 뒤, 두 사진이 같은 묶음에 든 횟수를 셉니다. 거의 모두가 함께 묶은 사진은 같은 무리로 봅니다.",
    operations: [
      {
        title: "여러 번 나누기",
        input: "점, 최대 K",
        calculation:
          "매번 K와 첫 중심을 새로 뽑아 K-Means를 실행합니다. K는 찾으려는 군집 수보다 크게 잡습니다.",
        output: "서로 다른 분할들",
      },
      {
        title: "표 쌓기",
        input: "분할 하나",
        calculation: "같은 군집에 든 모든 쌍에 한 표를 줍니다.",
        output: "함께 묶인 비율 C",
      },
      {
        title: "최단 연결로 합치기",
        input: "1−C를 거리로 본 표",
        calculation: "비율이 높은 쌍부터 이어 계층을 만듭니다.",
        output: "덴드로그램",
      },
      {
        title: "오래가는 수 고르기",
        input: "병합 높이",
        calculation:
          "군집 수마다 유지되는 높이 구간의 길이를 재고, 가장 긴 수에서 자릅니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "함께 묶인 비율",
        tex: "C(i,j)=\\frac{n_{ij}}{R}",
        symbols: "nᵢⱼ: i와 j가 같은 군집에 든 분할의 수, R: 분할 횟수",
        meaning: "1이면 늘 함께, 0이면 한 번도 함께 묶이지 않았습니다.",
        derivation: [
          "분할마다 군집 번호가 달라도 두 점이 함께인지는 비교할 수 있습니다.",
          "그래서 번호를 맞추지 않고 여러 분할을 더할 수 있습니다.",
        ],
      },
      {
        title: "K개 군집의 유지 구간",
        tex: "l_K=h_{n-K+1}-h_{n-K},\\qquad \\hat K=\\operatorname*{arg\\,max}_K l_K",
        symbols: "hₘ: m번째로 낮은 병합 높이, h₀=0, hₙ=1",
        meaning:
          "자르는 높이를 바꾸어도 군집 수가 그대로인 구간이 길수록 믿을 만합니다.",
        derivation: [
          "병합을 n−K번 하면 군집이 K개 남습니다.",
          "다음 병합의 높이까지는 어디서 잘라도 K개이므로, 두 높이의 차이가 유지 구간입니다.",
        ],
      },
    ],
    numerical: {
      title: "점 네 개, 병합 높이 0, 0.2, 0.9",
      steps: [
        "높이 0.2의 병합은 두 군집에서 가장 자주 함께 묶인 두 점이 분할의 80%에서 함께였다는 뜻입니다.",
        "유지 구간은 4개일 때 0, 3개일 때 0.2, 2개일 때 0.9−0.2 = 0.7, 1개일 때 1−0.9 = 0.1입니다.",
        "가장 긴 구간은 0.7이므로 군집은 2개입니다.",
      ],
    },
    parameters: [
      {
        key: "runs",
        effect: "늘리면 비율이 안정되고, 적으면 몇 번의 우연에 흔들립니다.",
        experiment:
          "5와 100에서 병합 높이가 얼마나 고르게 나뉘는지 비교해 보세요.",
      },
      {
        key: "maxClusters",
        effect:
          "크면 조각이 작아져 모양을 잘 따라가지만, 너무 크면 한 군집도 끊어집니다. 작으면 서로 다른 군집이 섞입니다.",
        experiment: "초승달에서 4, 12, 40을 비교해 보세요.",
      },
      {
        key: "selection",
        effect: "군집 수를 유지 구간으로 고를지 직접 정할지 바꿉니다.",
        experiment: "직접 정하기로 2부터 4까지 바꾸어 보세요.",
      },
    ],
    complexity: {
      theory: "O(R(nKTd + n²))",
      implementation:
        "분할마다 모든 쌍의 표를 고치고, 마지막에 최대 신장 트리를 O(n²)에 만듭니다.",
      space: "모든 쌍의 표에 O(n²)",
      cost: "점이 많아지면 K-Means보다 표를 고치는 시간이 더 걸립니다.",
    },
    implementation: [
      "K는 최대 K의 절반부터 최대 K까지에서 고르게 뽑습니다. 논문은 범위를 데이터에 맞게 정하도록 둡니다.",
      "K-Means는 점 K개를 무작위로 골라 시작하고 최대 20번 갱신합니다.",
      "군집 1개의 유지 구간도 함께 비교하므로, 뚜렷한 구조가 없으면 나누지 않을 수 있습니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means의 한 결과는 첫 중심과 K에 흔들립니다. 여기서는 그 차이를 증거로 씁니다.",
      },
      {
        other: "Spectral Clustering",
        difference:
          "둘 다 유사도 표에서 굽은 군집을 찾습니다. 이 방법은 유사도를 거리 함수가 아니라 반복된 분할에서 얻습니다.",
      },
    ],
    references: [
      {
        title:
          "Fred & Jain (2005), Combining multiple clusterings using evidence accumulation",
        url: "https://doi.org/10.1109/TPAMI.2005.113",
        note: "공동 연관 행렬과 유지 구간",
      },
      {
        title:
          "Fred & Jain (2002), Data clustering using evidence accumulation",
        url: "https://doi.org/10.1109/ICPR.2002.1047450",
        note: "먼저 발표된 학회 논문",
      },
    ],
    preset: "moons",
    events: ["assign", "connect", "merge", "extract"],
    advanced: [
      "최단 연결을 쓰므로 군집 사이에 점이 듬성듬성 놓이면 표가 그 점을 타고 이어집니다.",
      "모든 쌍의 표 대신 가까운 이웃 몇 개의 표만 저장해 큰 데이터를 다루는 변형도 있습니다.",
    ],
    experimentParams: { runs: 10, maxClusters: 5 },
  },
  Leader: {
    purpose:
      "점을 한 번만 훑으며 가까운 리더를 따르게 합니다. 따를 리더가 없으면 그 점이 새 리더가 되므로, 군집 수는 임계 거리에 따라 저절로 정해집니다.",
    analogy:
      "먼저 온 사람이 깃발을 들고 섭니다. 뒤에 온 사람은 가까운 깃발 아래 서고, 주변에 깃발이 없으면 새 깃발을 듭니다.",
    operations: [
      {
        title: "첫 리더",
        input: "첫 점",
        calculation: "첫 점을 리더로 삼고 군집 하나를 만듭니다.",
        output: "리더 목록",
      },
      {
        title: "리더와 비교",
        input: "다음 점, 리더 목록",
        calculation: "먼저 생긴 리더부터 차례로 거리를 잽니다.",
        output: "임계 거리 안의 리더",
      },
      {
        title: "따르기",
        input: "임계 거리 안의 리더",
        calculation:
          "처음 만난 리더의 군집에 들어가고 비교를 멈춥니다. 리더의 위치는 바뀌지 않습니다.",
        output: "점의 소속",
      },
      {
        title: "새 리더 세우기",
        input: "모든 리더에서 먼 점",
        calculation: "그 점을 리더 목록의 끝에 더합니다.",
        output: "새 군집",
      },
    ],
    equations: [
      {
        title: "배정 규칙",
        tex: "c(x)=\\min\\{\\,k:d(x,\\ell_k)\\le T\\,\\}",
        symbols: "ℓₖ: k번째 리더, T: 임계 거리, c(x): 점 x의 군집",
        meaning:
          "임계 거리 안의 리더 가운데 가장 먼저 생긴 리더를 따릅니다. 해당하는 k가 없으면 x가 새 리더입니다.",
        derivation: [
          "리더를 생긴 순서로 비교하고 처음 맞는 곳에서 멈추면 가장 작은 k가 됩니다.",
          "가장 가까운 리더를 따르는 변형은 거리가 가장 작은 k를 고릅니다.",
        ],
      },
      {
        title: "군집의 크기와 간격",
        tex: "d(x,y)\\le 2T\\ (c(x)=c(y)),\\qquad d(\\ell_a,\\ell_b)>T\\ (a\\ne b)",
        symbols: "x, y: 같은 군집의 두 점, ℓₐ·ℓ_b: 서로 다른 리더",
        meaning: "군집의 지름은 2T를 넘지 않고, 리더끼리는 T보다 멉니다.",
        derivation: [
          "두 점은 같은 리더에서 T 이내이므로 삼각부등식으로 2T를 넘지 않습니다.",
          "리더가 될 때 앞선 모든 리더에서 T보다 멀었으므로 간격이 보장됩니다.",
        ],
      },
    ],
    numerical: {
      title: "점 0, 2, 5, 3을 이 순서로, T=3",
      steps: [
        "0이 첫 리더입니다. 2는 거리 2로 0을 따릅니다.",
        "5는 0에서 5만큼 떨어져 둘째 리더가 됩니다.",
        "3은 첫 리더 0까지 거리 3이므로 0을 따릅니다. 군집은 {0, 2, 3}과 {5}입니다.",
        "가장 가까운 리더를 따르게 하면 3은 거리 2인 5를 따라 {0, 2}와 {5, 3}이 됩니다.",
      ],
    },
    parameters: [
      {
        key: "threshold",
        effect:
          "줄이면 리더가 늘고, 키우면 서로 다른 무리가 한 리더를 따릅니다.",
        experiment: "0.1부터 0.4까지 바꾸며 리더의 수를 세어 보세요.",
      },
      {
        key: "selection",
        effect:
          "먼저 만난 리더를 따르면 비교가 적고, 가장 가까운 리더를 따르면 경계가 고르게 나뉩니다.",
        experiment:
          "리더끼리 가까운 데이터에서 두 규칙의 경계를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(nLd). L은 리더의 수입니다.",
      implementation:
        "먼저 만난 리더를 따르면 처음 맞는 리더에서 비교를 멈춥니다.",
      space: "소속 O(n)과 리더 O(Ld)",
      cost: "데이터를 한 번만 읽으므로 파일에서 차례로 읽으며 처리할 수 있습니다.",
    },
    implementation: [
      "점은 데이터에 놓인 순서로 읽습니다. 거리가 임계 거리와 같으면 따르는 것으로 봅니다.",
      "가장 가까운 리더를 따르는 규칙은 뒤에 널리 쓰인 변형입니다.",
    ],
    comparison: [
      {
        other: "BSAS",
        difference:
          "BSAS는 점이 들어올 때마다 군집의 대표를 평균으로 옮깁니다. 리더는 처음 자리에서 움직이지 않습니다.",
      },
      {
        other: "Canopy",
        difference:
          "캐노피는 거리 기준을 두 개 두어 점이 여러 군집에 들 수 있게 합니다.",
      },
      {
        other: "K-Center",
        difference:
          "K-센터는 가장 먼 점을 찾아 대표점을 K개로 고정합니다. 리더는 순서대로 정해지고 수가 고정되지 않습니다.",
      },
    ],
    references: [
      {
        title: "leaderCluster: Leader Clustering Algorithm (CRAN)",
        url: "https://cran.r-project.org/package=leaderCluster",
        note: "Hartigan (1975), Clustering Algorithms에 근거한 구현",
      },
      {
        title: "probout · leader",
        url: "https://www.rdocumentation.org/packages/probout/versions/1.1.2/topics/leader",
        note: "가장 가까운 리더를 따르는 변형",
      },
    ],
    preset: "sparse",
    events: ["prototype", "assign", "finish"],
    advanced: [
      "먼저 만난 리더를 따르는 규칙에서는 먼저 생긴 군집이 커지기 쉽습니다.",
      "리더만 모아 다른 군집화를 실행하면 큰 데이터를 줄이는 전처리가 됩니다.",
    ],
    experimentParams: { threshold: 0.2 },
  },
  Canopy: {
    purpose:
      "느슨한 거리와 빡빡한 거리로 겹치는 덮개를 빠르게 씌웁니다. 같은 덮개에 함께 든 점끼리만 자세히 비교하면 되므로, 큰 데이터를 군집화하기 전에 씁니다.",
    analogy:
      "넓은 천막과 그 안의 좁은 원을 함께 칩니다. 좁은 원에 든 사람은 새 천막을 칠 수 없지만, 넓은 천막의 가장자리에 든 사람은 다른 천막에도 들 수 있습니다.",
    operations: [
      {
        title: "후보 목록 만들기",
        input: "점 전체",
        calculation: "모든 점을 중심 후보로 올립니다.",
        output: "후보 목록",
      },
      {
        title: "중심 뽑기",
        input: "후보 목록",
        calculation:
          "남은 후보 하나를 무작위로 뽑아 새 캐노피의 중심으로 삼습니다.",
        output: "캐노피 중심",
      },
      {
        title: "바깥 원 안을 담기",
        input: "중심, T1",
        calculation:
          "T1 안의 점을 모두 캐노피에 담습니다. 이미 다른 캐노피에 든 점도 담습니다.",
        output: "겹칠 수 있는 캐노피",
      },
      {
        title: "안쪽 원 안을 빼기",
        input: "중심, T2",
        calculation:
          "T2 안의 점을 후보 목록에서 뺍니다. 후보가 없어질 때까지 되풀이합니다.",
        output: "줄어든 후보 목록",
      },
    ],
    equations: [
      {
        title: "캐노피와 후보",
        tex: "K_c=\\{x:d(x,c)\\le T_1\\},\\qquad L\\leftarrow L\\setminus\\{x:d(x,c)\\le T_2\\},\\quad T_1>T_2",
        symbols: "c: 뽑은 중심, K_c: 그 캐노피, L: 남은 후보 목록",
        meaning: "넓은 원은 소속을, 좁은 원은 다음 중심이 될 자격을 정합니다.",
        derivation: [
          "T2 안의 점은 이미 중심에 충분히 가까우므로 다른 중심이 될 필요가 없습니다.",
          "T2와 T1 사이의 점은 후보로 남아, 다른 캐노피에도 들 수 있습니다.",
        ],
      },
      {
        title: "남는 비교의 비율",
        tex: "\\rho=\\frac{\\left|\\{(i,j):\\exists c,\\ i,j\\in K_c\\}\\right|}{\\binom n2}",
        symbols: "ρ: 자세히 비교할 쌍의 비율, n: 점의 수",
        meaning:
          "캐노피가 하나도 겹치지 않는 쌍은 멀다고 보고 비교하지 않습니다.",
        derivation: [
          "모든 쌍을 비교하면 n(n−1)/2번입니다.",
          "같은 캐노피에 한 번이라도 함께 든 쌍만 세어 나눕니다.",
        ],
      },
    ],
    numerical: {
      title: "점 0, 1, 3, 4, T1=3.5, T2=1.5, 0과 4가 차례로 뽑힌 경우",
      steps: [
        "0을 뽑으면 거리 0, 1, 3인 점이 첫 캐노피에 듭니다. T2 안의 0과 1은 후보에서 빠집니다.",
        "남은 후보 3과 4 가운데 4를 뽑으면 거리 3, 1, 0인 점 1, 3, 4가 둘째 캐노피에 듭니다.",
        "3과 4가 빠져 후보가 없습니다. 캐노피는 {0, 1, 3}과 {1, 3, 4}이고 1과 3이 겹칩니다.",
        "함께 든 적이 없는 쌍은 0과 4뿐이므로, 6쌍 가운데 5쌍만 자세히 비교합니다.",
      ],
    },
    parameters: [
      {
        key: "upperThreshold",
        effect:
          "키우면 캐노피가 더 많이 겹칩니다. 놓치는 쌍은 줄지만 비교할 쌍이 늘어납니다.",
        experiment: "0.3과 0.6에서 비교할 쌍의 비율을 견주어 보세요.",
      },
      {
        key: "threshold",
        effect: "줄이면 후보가 천천히 빠져 캐노피가 많아집니다.",
        experiment: "0.28에서 0.15로 줄여 캐노피의 수를 세어 보세요.",
      },
    ],
    complexity: {
      theory: "O(nCd). C는 캐노피의 수입니다.",
      implementation:
        "중심을 뽑을 때마다 모든 점까지의 거리를 한 번 잽니다. 마지막에 비교할 쌍을 세는 데 O(n²)이 더 듭니다.",
      space: "O(nC)",
      cost: "거리를 싸게 어림할 수 있을 때 가장 큰 이득을 봅니다.",
    },
    implementation: [
      "논문은 캐노피를 만들 때 색인으로 구한 싼 거리를 쓰고, 정밀한 거리는 나중에만 씁니다. 여기서는 두 거리가 같습니다.",
      "캐노피 안에서만 비교하는 둘째 단계는 실행하지 않고, 비교할 쌍의 비율만 구합니다.",
      "점마다 군집 번호는 하나만 둡니다. 여러 캐노피에 든 점은 가장 가까운 중심을 따르고, 겹친 소속은 따로 기록합니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "캐노피는 K-Means를 대신하기보다 앞에 놓입니다. 캐노피의 중심으로 시작하고 같은 캐노피의 중심하고만 비교하게 합니다.",
      },
      {
        other: "Leader",
        difference:
          "두 거리가 같다면 T1과 T2 사이의 점이 사라져 가까운 리더를 따르는 방법과 비슷해집니다.",
      },
    ],
    references: [
      {
        title:
          "McCallum, Nigam & Ungar (2000), Efficient clustering of high-dimensional data sets with application to reference matching",
        url: "https://doi.org/10.1145/347090.347123",
        note: "캐노피와 두 단계 군집화",
      },
      {
        title: "Canopy clustering algorithm",
        url: "https://en.wikipedia.org/wiki/Canopy_clustering_algorithm",
        note: "절차와 한계의 요약",
      },
    ],
    preset: "blobs",
    events: ["prototype", "assign", "prune", "finish"],
    advanced: [
      "진짜 군집마다 그 군집을 통째로 담는 캐노피가 있으면, 비교를 줄여도 정밀한 방법의 결과가 나빠지지 않습니다.",
      "차원이 높으면 거리가 서로 비슷해져 T1과 T2를 정하기 어렵습니다.",
    ],
    experimentParams: { upperThreshold: 0.4, threshold: 0.28 },
  },
} satisfies Partial<Record<MoreId<"hierarchy">, Lesson>>;
