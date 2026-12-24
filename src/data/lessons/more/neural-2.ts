import type { Lesson } from "../types";

const phasePaper = {
  title:
    "Miyano & Tsutsui (2007), Data synchronization in a network of coupled phase oscillators",
  url: "https://doi.org/10.1103/PhysRevLett.98.024102",
  note: "데이터를 위상 진동자로 바꾸어 동기화로 묶는 발상",
};
const syncPaper = {
  title:
    "Novikov & Benderskaya (2014), Oscillatory neural networks based on the Kuramoto model for cluster analysis",
  url: "https://doi.org/10.1134/S1054661814030146",
  note: "연결 반경을 쓰는 진동자 군집화",
};
const library = {
  title: "Novikov (2019), PyClustering: Data Mining Library",
  url: "https://doi.org/10.21105/joss.01230",
  note: "SyncNet, HSyncNet, Sync-SOM의 기준 구현",
};
const phaseEquation: Lesson["equations"][number] = {
  title: "위상 방정식",
  tex: "\\frac{d\\theta_i}{dt}=\\frac{1}{|N_i|}\\sum_{j\\in N_i}\\sin(\\theta_j-\\theta_i)",
  symbols: "θᵢ: 진동자 i의 위상, Nᵢ: 연결된 이웃, |Nᵢ|: 이웃 수",
  meaning: "이웃보다 뒤처지면 빨라지고 앞서면 느려집니다.",
  derivation: [
    "쿠라모토 모형에서 모든 진동자의 고유 진동수를 0으로 둡니다.",
    "전체 대신 연결된 이웃과의 위상 차이만 더하고 이웃 수로 나눕니다.",
    "둘만 연결되면 위상 차이 φ는 dφ/dt=−2 sin φ를 따라 0으로 줄어듭니다.",
  ],
};
const lockRule =
  "연결된 두 진동자의 위상 차이가 0.1라디안보다 작으면 같은 무리로 봅니다. PyClustering은 연결을 따지지 않고 위상만 비교하므로, 따로 떨어진 무리가 우연히 같은 위상에서 멈추면 합쳐질 수 있습니다.";
const solver =
  "모든 위상을 간격 0.25의 4차 룽게–쿠타로 함께 적분합니다. PyClustering의 기본값은 간격 1의 오일러 방법입니다.";

export const syncLessons: Record<"SyncNet" | "HSyncNet" | "Sync-SOM", Lesson> =
  {
    SyncNet: {
      purpose:
        "가까운 점끼리 박자를 맞추게 해 군집을 찾습니다. 점마다 진동자를 하나씩 두고, 위상이 같아진 이웃들을 한 무리로 읽습니다.",
      analogy:
        "공연장에서 관객이 옆 사람의 박수에 맞춰 박자를 고칩니다. 서로 들리는 자리끼리는 곧 박자가 맞지만, 멀리 떨어진 구역은 자기들만의 박자로 칩니다.",
      operations: [
        {
          title: "무작위 위상",
          input: "점, 시드",
          calculation: "점마다 0과 2π 사이의 위상을 하나 뽑습니다.",
          output: "처음 위상",
        },
        {
          title: "이웃 연결",
          input: "점, 연결 반경",
          calculation: "거리가 반경 이하인 점끼리 잇습니다.",
          output: "진동자 연결망",
        },
        {
          title: "위상 맞추기",
          input: "위상, 연결망",
          calculation: "이웃과의 위상 차이에 따라 모든 위상을 조금씩 옮깁니다.",
          output: "새 위상",
        },
        {
          title: "종료 확인",
          input: "연결된 쌍의 위상 차이",
          calculation: "국소 동기화 정도가 목표에 닿으면 멈춥니다.",
          output: "마지막 위상",
        },
        {
          title: "무리 읽기",
          input: "마지막 위상, 연결망",
          calculation: "위상이 거의 같은 이웃을 이어 붙입니다.",
          output: "군집과 짝 없는 점",
        },
      ],
      equations: [
        phaseEquation,
        {
          title: "국소 동기화 정도",
          tex: "r=\\frac{1}{|E|}\\sum_{(i,j)\\in E}e^{-|\\theta_i-\\theta_j|}",
          symbols: "E: 연결된 쌍의 집합, |θᵢ−θⱼ|: 원 위에서 잰 두 위상의 차이",
          meaning: "연결된 위상이 모두 같으면 1입니다.",
          derivation: [
            "차이가 0이면 항은 1이고, 차이가 커질수록 0에 가까워집니다.",
            "연결된 쌍만 평균하므로 떨어진 무리끼리는 달라도 됩니다.",
          ],
        },
      ],
      numerical: {
        title: "연결된 두 진동자, 처음 차이 90도",
        steps: [
          "위상을 0과 π/2로 둡니다. 차이는 φ=1.571입니다.",
          "dφ/dt=−2 sin φ를 풀면 tan(φ/2)=tan(φ₀/2)e^(−2t)입니다.",
          "t=1에서 tan(φ/2)=1×0.1353이므로 φ=0.269입니다.",
          "t=2에서는 φ=0.037입니다. 두 위상은 가운데인 π/4로 모입니다.",
        ],
      },
      parameters: [
        {
          key: "epsilon",
          effect: "크면 무리가 합쳐지고 작으면 끊어집니다.",
          experiment:
            "초승달 두 개에서 0.05와 0.16을 비교하고, 두 초승달이 이어지는 반경을 찾아보세요.",
        },
        {
          key: "fraction",
          effect: "낮추면 약하게 이어진 무리가 박자를 맞추기 전에 멈춥니다.",
          experiment:
            "연결된 군집에서 0.99와 0.9999의 무리 수를 비교해 보세요.",
        },
        {
          key: "iterations",
          effect: "길게 늘어선 무리는 박자가 전해지는 데 오래 걸립니다.",
          experiment: "초승달에서 50단계와 2000단계를 비교해 보세요.",
        },
      ],
      complexity: {
        theory: "O(n²d+TE)",
        implementation:
          "모든 쌍의 거리를 재고, 적분 단계마다 연결을 네 번 훑습니다.",
        space: "O(n²)",
        cost: "연결 반경이 크면 연결 수 E가 n²에 가까워집니다.",
      },
      implementation: [
        solver,
        lockRule,
        "이웃과 하나도 동기화되지 않은 점은 짝 없는 점으로 표시합니다. PyClustering은 이런 점도 군집 하나로 셉니다.",
        "진행 중에는 셋 이상 맞은 무리에만 색을 입히고, 둘짜리 무리는 끝에 표시합니다.",
        "모든 위상의 속도가 1e-5보다 작아지면 목표에 닿지 않아도 멈춥니다.",
        "연결선은 짧은 것부터 4000개까지만 그리고, 점 수의 네 배를 넘으면 위상을 맞추는 동안 숨깁니다. 계산에는 모두 씁니다.",
      ],
      comparison: [
        {
          other: "DBSCAN",
          difference:
            "DBSCAN은 이웃 수로 핵심점을 정합니다. SyncNet은 밀도를 따지지 않아 충분히 적분하면 최소 이웃 수가 1인 DBSCAN과 비슷해집니다.",
        },
        {
          other: "Label Propagation",
          difference:
            "레이블 전파는 이웃의 번호를 베끼고, SyncNet은 연속적인 위상을 조금씩 맞춥니다.",
        },
        {
          other: "HSyncNet",
          difference: "HSyncNet은 반경을 단계마다 넓혀 무리 수를 맞춥니다.",
        },
      ],
      references: [syncPaper, phasePaper, library],
      preset: "moons",
      events: [
        "initialize",
        "neighbors",
        "connect",
        "messages",
        "assign",
        "finish",
      ],
      advanced: [
        "고리 모양 연결에서는 이웃끼리 조금씩 어긋난 채 한 바퀴를 도는 상태도 안정합니다. 동심원에서 무리가 잘게 나뉘면 이 상태에 갇힌 것입니다.",
        "위상이 전해지는 속도는 정규화 라플라시안의 둘째로 작은 고윳값이 정합니다. 그래서 가는 다리로 이어진 무리는 늦게 맞습니다.",
        "처음 위상이 무작위라 시드에 따라 갇히는 상태가 달라질 수 있습니다.",
      ],
    },
    HSyncNet: {
      purpose:
        "연결 반경을 넓혀 가며 무리가 K개가 될 때까지 박자를 맞춥니다. 작은 무리가 먼저 생기고, 반경이 커지면 서로 합쳐집니다.",
      analogy:
        "처음에는 바로 옆 사람의 박수만 들립니다. 소리가 들리는 거리를 조금씩 늘리면 구역마다 박자가 맞고, 이어서 구역끼리도 합쳐집니다. 구역이 K개 남으면 멈춥니다.",
      operations: [
        {
          title: "처음 반경",
          input: "점, 처음 이웃 수 m",
          calculation:
            "점마다 가까운 m개까지의 거리를 재어 전체 평균을 냅니다.",
          output: "좁은 연결 반경",
        },
        {
          title: "동기화",
          input: "연결망, 지금 위상",
          calculation:
            "연결된 위상이 충분히 맞을 때까지 위상 방정식을 적분합니다.",
          output: "이 반경의 무리",
        },
        {
          title: "무리 세기",
          input: "마지막 위상",
          calculation: "외딴 점까지 포함해 무리를 세고 K와 비교합니다.",
          output: "계속하거나 멈춤",
        },
        {
          title: "반경 넓히기",
          input: "이웃 증가 비율",
          calculation:
            "m을 늘려 평균 거리를 다시 구합니다. 위상은 이어서 씁니다.",
          output: "더 넓은 반경",
        },
      ],
      equations: [
        phaseEquation,
        {
          title: "이웃 수로 정하는 반경",
          tex: "\\varepsilon(m)=\\frac{1}{nm}\\sum_{i=1}^{n}\\sum_{k=1}^{m}d_{i(k)}",
          symbols:
            "dᵢ₍ₖ₎: 점 i에서 k번째로 가까운 점까지의 거리, m: 이웃 수, n: 점 수",
          meaning: "평균적으로 m개의 이웃에 닿는 반경입니다.",
          derivation: [
            "점마다 가까운 순서로 m개의 거리를 더합니다.",
            "모든 점의 합을 nm으로 나눕니다.",
            "더 먼 이웃이 추가되므로 m이 커지면 반경은 줄지 않습니다.",
          ],
        },
        {
          title: "멈추는 조건",
          tex: "|\\mathcal{C}(\\varepsilon(m))|\\le K",
          symbols: "𝒞(ε): 반경 ε에서 동기화된 무리의 집합, K: 원하는 무리 수",
          meaning: "무리가 K개 이하가 되는 첫 반경에서 끝납니다.",
          derivation: [
            "반경이 커지면 연결이 늘어나고, 이어진 무리는 합쳐집니다.",
            "한 단계에 여러 무리가 합쳐지면 K보다 적게 남을 수 있습니다.",
          ],
        },
      ],
      numerical: {
        title: "직선 위 점 0, 1, 4, 5, K=1",
        steps: [
          "m=1이면 네 점의 최근접 거리가 모두 1이라 반경은 1입니다. 무리는 {0, 1}과 {4, 5}입니다.",
          "m=2이면 둘째 거리 4, 3, 3, 4가 더해져 18/8=2.25입니다. 새 연결이 없어 무리는 그대로입니다.",
          "m=3이면 셋째 거리 5, 4, 4, 5가 더해져 36/12=3입니다. 거리가 3인 1과 4가 이어집니다.",
          "네 점의 위상이 맞아 무리가 하나가 되고 끝납니다.",
        ],
      },
      parameters: [
        {
          key: "k",
          effect: "작을수록 반경을 더 넓혀 많이 합칩니다.",
          experiment: "초승달에서 K를 6, 4, 2로 줄이며 합쳐지는 순서를 보세요.",
        },
        {
          key: "neighbors",
          effect: "크면 처음부터 큰 무리로 시작합니다.",
          experiment: "1과 20에서 첫 단계의 무리 수를 비교해 보세요.",
        },
        {
          key: "fraction",
          effect: "크면 빨리 끝나지만 여러 무리가 한꺼번에 합쳐질 수 있습니다.",
          experiment: "다섯 섬에서 K를 5로 두고 0.02와 0.15를 비교해 보세요.",
        },
        {
          key: "iterations",
          effect: "단계마다 적분할 수 있는 최대 길이입니다.",
          experiment: "20으로 낮추면 덜 맞은 위상으로 다음 단계에 넘어갑니다.",
        },
      ],
      complexity: {
        theory: "O(n²log n+LTE)",
        implementation:
          "모든 쌍을 거리순으로 한 번 정렬하고, L개 단계마다 다시 적분합니다.",
        space: "O(n²)",
        cost: "마지막 단계로 갈수록 연결이 많아져 가장 오래 걸립니다.",
      },
      implementation: [
        solver,
        lockRule,
        "종료 동기화 정도는 0.998로 고정했습니다.",
        "논문은 부호 길이로 가장 좋은 단계를 고르지만, 여기서는 PyClustering처럼 K를 직접 정합니다.",
        "PyClustering의 기본 증가 비율은 0.15입니다. 한꺼번에 합쳐지는 일을 줄이려고 0.05로 시작합니다.",
        "m이 점 수에 이르면 반경 자체를 같은 비율로 키우며, 새 연결이 적어도 하나는 생기게 합니다.",
        "연결선은 짧은 것부터 4000개까지만 그리고, 점 수의 네 배를 넘으면 위상을 맞추는 동안 숨깁니다. 계산에는 모두 씁니다.",
      ],
      comparison: [
        {
          other: "SyncNet",
          difference:
            "SyncNet은 반경 하나로 끝내고, HSyncNet은 반경을 넓히며 여러 번 동기화합니다.",
        },
        {
          other: "AGNES",
          difference:
            "AGNES는 한 번에 두 군집을 합칩니다. HSyncNet은 한 반경에서 여러 무리가 함께 합쳐집니다.",
        },
      ],
      references: [
        {
          title:
            "Shao, He, Böhm, Yang & Plant (2013), Synchronization-inspired partitioning and hierarchical clustering",
          url: "https://doi.org/10.1109/TKDE.2012.32",
          note: "반경을 넓히는 동기화 계층",
        },
        library,
        phasePaper,
      ],
      preset: "moons",
      events: ["initialize", "neighbors", "messages", "merge", "finish"],
      advanced: [
        "외딴 점도 무리 하나로 세므로, 이상치가 남아 있으면 큰 무리끼리 먼저 합쳐질 수 있습니다.",
        "완전히 동기화되면 각 단계의 무리는 반경 ε의 연결 성분과 같습니다. 단일 연결 계층을 정해진 높이에서 자른 결과와 같습니다.",
        "앞 단계의 위상을 이어 쓰므로 이미 맞은 무리는 한 덩어리처럼 움직입니다.",
      ],
      experimentParams: { fraction: 0.05 },
    },
    "Sync-SOM": {
      purpose:
        "뉴런 지도로 점을 줄인 뒤 뉴런끼리 박자를 맞춰 군집을 찾습니다. 진동자 수가 점 수가 아니라 뉴런 수라서 동기화 계산이 가벼워집니다.",
      analogy:
        "관객 모두가 아니라 구역 대표만 박자를 맞춥니다. 먼저 대표를 관객 사이에 고르게 세우고, 가까운 구역의 대표끼리 서로의 박자를 듣게 합니다.",
      operations: [
        {
          title: "뉴런 지도 학습",
          input: "점, 뉴런 격자",
          calculation:
            "점마다 가장 가까운 뉴런과 격자 이웃을 점 쪽으로 옮깁니다.",
          output: "데이터를 따라 펴진 지도",
        },
        {
          title: "진동자로 바꾸기",
          input: "뉴런이 맡은 점",
          calculation: "점을 하나 이상 맡은 뉴런만 둘째 층에 올립니다.",
          output: "무작위 위상을 가진 진동자",
        },
        {
          title: "뉴런 연결",
          input: "맡은 점, 연결 반경",
          calculation:
            "두 뉴런이 맡은 점 가운데 반경 안에 드는 쌍이 하나라도 있으면 잇습니다.",
          output: "둘째 층의 연결망",
        },
        {
          title: "동기화",
          input: "위상, 연결망",
          calculation: "위상 방정식을 적분해 이어진 뉴런의 위상을 맞춥니다.",
          output: "위상이 같은 뉴런 무리",
        },
        {
          title: "점으로 옮기기",
          input: "뉴런 무리",
          calculation: "점은 자기를 맡은 뉴런의 무리를 따릅니다.",
          output: "군집",
        },
      ],
      equations: [
        {
          title: "지도 학습",
          tex: "w_j\\leftarrow w_j+\\eta_t\\,e^{-g(j,b)^2/2\\sigma_t^2}\\,(x-w_j)",
          symbols:
            "b: 점 x에 가장 가까운 뉴런, g(j,b): 격자에서 두 뉴런의 거리, ηₜ: 학습률, σₜ: 이웃 반경",
          meaning:
            "승자와 격자 이웃이 함께 움직여 지도가 데이터 위에 펴집니다.",
          derivation: [
            "승자는 η만큼 점에 다가갑니다.",
            "이웃은 격자 거리가 멀수록 적게 움직이고, σₜ 이상이면 움직이지 않습니다.",
          ],
        },
        {
          title: "뉴런 연결 조건",
          tex: "a\\sim b\\iff\\min_{x\\in P_a,\\,y\\in P_b}\\lVert x-y\\rVert\\le\\varepsilon",
          symbols: "Pₐ와 P_b: 두 뉴런이 맡은 점의 집합, ε: 연결 반경",
          meaning: "뉴런 사이가 아니라 맡은 점 사이의 가장 짧은 거리를 봅니다.",
          derivation: [
            "뉴런은 여러 점의 평균 근처에 있어 군집 사이의 틈을 잘 드러내지 못합니다.",
            "실제 점끼리 비교하면 틈이 ε보다 넓은 군집은 이어지지 않습니다.",
          ],
        },
        phaseEquation,
      ],
      numerical: {
        title: "직사각형 꼭짓점 네 개, 2×2 뉴런, 반경 1.5",
        steps: [
          "점 (0, 0), (1, 0), (0, 3), (1, 3)이 있습니다. 뉴런도 데이터 범위의 네 모서리에서 시작합니다.",
          "이웃 반경이 1 이하이면 승자만 움직입니다. 점과 승자가 같은 자리라 뉴런은 그대로입니다.",
          "가로로 이웃한 뉴런은 맡은 점의 거리가 1이라 이어집니다. 세로 거리 3은 반경보다 큽니다.",
          "연결이 두 개라 아래 두 점과 위 두 점이 따로 동기화됩니다. 군집은 두 개입니다.",
        ],
      },
      parameters: [
        {
          key: "grid",
          effect: "크면 모양을 자세히 따르지만 진동자가 늘어납니다.",
          experiment:
            "동심원에서 5와 9를 비교해 한 뉴런이 두 원을 함께 맡는지 보세요.",
        },
        {
          key: "radius",
          effect: "크면 지도가 뭉쳐서 움직이고, 작으면 뉴런이 따로 움직입니다.",
          experiment: "0.5와 4에서 점을 맡은 뉴런 수를 비교해 보세요.",
        },
        {
          key: "epochs",
          effect: "길면 지도가 더 고르게 자리를 잡습니다.",
          experiment: "2회차와 40회차의 평균 거리를 비교해 보세요.",
        },
        {
          key: "epsilon",
          effect: "크면 더 많은 뉴런이 이어져 무리가 합쳐집니다.",
          experiment: "0.08에서 0.2까지 올리며 무리 수를 보세요.",
        },
        {
          key: "iterations",
          effect: "동기화를 이어 갈 최대 길이입니다.",
          experiment: "10으로 낮추면 덜 맞은 무리가 나뉘어 보입니다.",
        },
      ],
      complexity: {
        theory: "O(TnGd+n²d+SG²)",
        implementation:
          "지도 학습, 맡은 점끼리의 거리 비교, 뉴런 G개의 동기화를 차례로 합니다.",
        space: "O(Gd+G²+n)",
        cost: "적분 비용은 점 수가 아니라 점을 맡은 뉴런 수에 달려 있습니다.",
      },
      implementation: [
        solver,
        lockRule,
        "논문은 연결 반경을 따로 추정하지 않는다고 소개하지만, 여기서는 PyClustering의 뉴런 연결 규칙을 따라 반경을 받습니다.",
        "학습률은 0.1에서 시작하고, 종료 동기화 정도는 0.998로 고정했습니다.",
        "학습이 끝난 뒤 점마다 가장 가까운 뉴런을 다시 정합니다. PyClustering은 마지막 회차 도중의 승자를 씁니다.",
        "격자 이웃은 상하좌우만이 아니라 이웃 반경 안의 모든 뉴런입니다.",
        "혼자 남은 뉴런이 맡은 점도 군집 하나로 셉니다.",
      ],
      comparison: [
        {
          other: "SOM",
          difference:
            "SOM은 지도까지만 만듭니다. Sync-SOM은 그 뉴런을 다시 묶어 군집을 냅니다.",
        },
        {
          other: "SyncNet",
          difference:
            "SyncNet은 점마다 진동자를 두고, Sync-SOM은 뉴런마다 둡니다.",
        },
        {
          other: "BIRCH",
          difference:
            "BIRCH도 먼저 요약하고 묶지만, 요약에 트리를 쓰고 거리로 합칩니다.",
        },
      ],
      references: [
        {
          title:
            "Novikov & Benderskaya (2014), SYNC-SOM: Double-layer oscillatory network for cluster analysis",
          url: "https://doi.org/10.5220/0004906703050309",
          note: "지도 층과 진동자 층을 잇는 구조",
        },
        library,
        {
          title:
            "Kohonen (1982), Self-organized formation of topologically correct feature maps",
          url: "https://doi.org/10.1007/BF00337288",
          note: "첫째 층의 학습 규칙",
        },
      ],
      preset: "moons",
      events: [
        "initialize",
        "prototype",
        "extract",
        "connect",
        "messages",
        "assign",
        "finish",
      ],
      advanced: [
        "한 뉴런이 두 군집의 점을 함께 맡으면 둘째 층에서는 되돌릴 수 없습니다. 틈이 좁을수록 격자가 촘촘해야 합니다.",
        "뉴런 연결은 맡은 점 집합 사이의 단일 연결 거리와 같습니다.",
        "뉴런 사이의 연결은 처음 격자와 다릅니다. 격자에서 이웃이어도 맡은 점이 멀면 끊어집니다.",
      ],
    },
  };
