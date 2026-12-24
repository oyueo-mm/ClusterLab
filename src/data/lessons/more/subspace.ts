import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { subspaceDatasets } from "../../more/subspace";
import { subspaceGridLessons } from "./subspace-2";
const small = (id: string) =>
  subspaceDatasets.find((d) => d.id === id)!.generate(42, 48, 0);

export const subspaceLessons = {
  "K-Subspaces": {
    purpose:
      "점 대신 직선이나 평면을 군집의 대표로 삼습니다. 점을 가까운 직선에 맡기고 직선을 다시 맞추기를 되풀이해, 길게 뻗어 서로 가로지르는 군집을 나눕니다.",
    analogy:
      "바늘꽂이에 꽂힌 바늘 여러 개를 점 사진만 보고 되살리는 일과 같습니다. 자를 대충 놓고 가까운 점을 모은 뒤, 그 점에 맞게 자를 돌립니다.",
    operations: [
      {
        title: "직선 놓기",
        input: "점, K, 차원 q",
        calculation:
          "점을 q+1개씩 무작위로 골라 그 점을 지나는 직선을 놓습니다.",
        output: "직선 K개",
      },
      {
        title: "가까운 직선 고르기",
        input: "점과 직선",
        calculation: "점마다 수직 거리가 가장 짧은 직선을 고릅니다.",
        output: "점의 소속",
      },
      {
        title: "직선 다시 맞추기",
        input: "군집마다 모인 점",
        calculation:
          "평균을 지나고 점이 가장 넓게 퍼진 방향으로 직선을 돌립니다.",
        output: "거리 제곱합이 줄어든 직선",
      },
      {
        title: "가장 좋은 시작 고르기",
        input: "시작마다의 거리 제곱합",
        calculation: "옮기는 점이 없을 때까지 되풀이한 뒤 합을 비교합니다.",
        output: "합이 가장 작은 결과",
      },
    ],
    equations: [
      {
        title: "줄이려는 값",
        tex: "\\min_{\\{m_k,U_k\\}}\\sum_{i=1}^{n}\\min_{k}\\left\\lVert (I-U_kU_k^{\\top})(x_i-m_k)\\right\\rVert^2",
        symbols: "m_k: 군집 k의 평균, U_k: 부분공간의 방향 q개, x_i: i번째 점",
        meaning: "점에서 자기 부분공간까지 잰 수직 거리의 제곱합입니다.",
        derivation: [
          "점에서 평균을 빼고, 부분공간 방향의 성분을 지웁니다.",
          "남은 벡터의 길이가 수직 거리입니다.",
          "점마다 가장 짧은 거리만 더합니다.",
        ],
      },
      {
        title: "가장 잘 맞는 방향",
        tex: "U_k=\\text{eig}_q\\Bigl(\\sum_{i\\in C_k}(x_i-m_k)(x_i-m_k)^{\\top}\\Bigr)",
        symbols: "C_k: 군집 k의 점, eig_q: 고유값이 큰 고유벡터 q개",
        meaning:
          "소속이 정해지면 PCA의 앞쪽 방향이 거리 제곱합을 가장 줄입니다.",
        derivation: [
          "전체 흩어짐은 부분공간 안의 흩어짐과 수직 거리 제곱의 합입니다.",
          "전체는 정해져 있으므로 안쪽 흩어짐이 가장 큰 방향을 고르면 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 두 개와 점 다섯 개",
      steps: [
        "점 A(0,0), B(3,1), C(6,0), D(3,5), E(3,8)에 직선 y=0과 x=2.5를 둡니다.",
        "B는 y=0까지 1, x=2.5까지 0.5이므로 D, E와 함께 두 번째 직선으로 갑니다.",
        "제곱합은 B, D, E에서 0.25씩 모두 0.75입니다.",
        "두 번째 직선을 다시 맞추면 x=3이 되고 제곱합은 0입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "직선을 늘리면 거리 제곱합은 줄지만 한 군집이 쪼개집니다.",
        experiment: "K를 4로 올려 어느 직선이 둘로 갈라지는지 보세요.",
      },
      {
        key: "subspaceDimensions",
        effect: "0이면 평균만 남아 K-Means가 됩니다.",
        experiment: "0과 1을 비교해 교차하는 곳의 색을 살펴보세요.",
      },
      {
        key: "runs",
        effect: "시작이 많을수록 나쁜 국소 최적에 덜 머뭅니다.",
        experiment: "1로 낮추고 시드를 바꾸며 틀리는 때를 찾아보세요.",
      },
    ],
    complexity: {
      theory: "O(RT(nKqd + nd² + Kd³))",
      implementation:
        "시작 R번을 끝까지 계산하고 가장 좋은 하나만 다시 재생합니다.",
      space: "O(nd + Kqd)",
      cost: "차원이 크면 군집마다 푸는 고유값 문제가 가장 오래 걸립니다.",
    },
    implementation: [
      "시작마다 겹치지 않는 점 q+1개씩을 지나게 놓습니다.",
      "점을 모두 잃은 직선은 그 자리에 두며, 나중에 점을 되찾을 수 있습니다.",
      "2차원에서는 q가 0이나 1일 때만 뜻이 있습니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means의 대표는 점입니다. q=0으로 두면 두 방법이 같습니다.",
      },
      {
        other: "ORCLUS",
        difference:
          "ORCLUS는 씨앗을 많이 두고 합치며 차원을 줄이고, 여기서는 K와 q가 고정입니다.",
      },
      {
        other: "LMCLUS",
        difference:
          "LMCLUS는 부분공간을 하나씩 떼어 내므로 차원이 달라도 됩니다.",
      },
    ],
    references: [
      {
        title: "Tseng (2000), Nearest q-Flat to m Points",
        url: "https://www.doi.org/10.1023/A:1004678431677",
        note: "차원 q인 부분공간으로 넓힌 방법",
      },
      {
        title: "Bradley & Mangasarian, k-Plane Clustering",
        url: "https://minds.wisc.edu/items/fd73e46e-d03b-4c6b-8ec0-f010a8234764",
        note: "평면을 대표로 삼는 원래 방법의 기술 보고서",
      },
    ],
    preset: "cross",
    events: ["initialize", "assign", "eigen", "finish"],
    advanced: [
      "배정과 맞추기는 모두 제곱합을 늘리지 않으므로 유한 번 안에 멈춥니다.",
      "직선은 끝이 없어, 같은 직선 위에 떨어져 있는 두 무리는 하나로 봅니다.",
      "교차점 근처의 점은 어느 직선에도 가까워 소속을 믿기 어렵습니다.",
    ],
    experimentParams: { k: 3, subspaceDimensions: 1, runs: 10, iterations: 50 },
  },
  "Sparse Subspace Clustering": {
    purpose:
      "점마다 다른 점 몇 개만 섞어 자신을 만들어 봅니다. 같은 부분공간의 점을 쓰면 가장 적은 점으로 되므로, 서로를 만드는 관계가 곧 군집의 그래프가 됩니다.",
    analogy:
      "빨강과 노랑만 섞어 만드는 주황은 같은 색 계열의 물감 몇 개면 됩니다. 어떤 물감을 골랐는지 보면 그 색의 계열을 알 수 있습니다.",
    operations: [
      {
        title: "길이 맞추기",
        input: "원점에서 본 점",
        calculation: "점의 길이를 1로 맞춰 방향만 남깁니다.",
        output: "단위벡터",
      },
      {
        title: "자신을 만들기",
        input: "점 하나와 나머지 점",
        calculation: "오차와 계수의 절댓값 합을 함께 줄이는 계수를 찾습니다.",
        output: "몇 개만 0이 아닌 계수",
      },
      {
        title: "그래프 만들기",
        input: "모든 점의 계수",
        calculation: "계수의 절댓값을 양쪽 방향으로 더해 이웃의 무게로 씁니다.",
        output: "부분공간마다 따로 이어진 그래프",
      },
      {
        title: "그래프 자르기",
        input: "무게가 있는 그래프, K",
        calculation: "정규화 라플라시안의 고유벡터를 K-Means로 묶습니다.",
        output: "군집 K개",
      },
    ],
    equations: [
      {
        title: "희소한 자기 표현",
        tex: "\\min_{c_i}\\;\\lVert c_i\\rVert_1+\\frac{\\lambda}{2}\\lVert x_i-Xc_i\\rVert_2^2,\\qquad c_{ii}=0",
        symbols:
          "x_i: i번째 점, X: 모든 점을 세운 행렬, c_i: 계수, λ: 오차 가중치",
        meaning: "자신을 빼고 되도록 적은 점으로 자신을 만드는 계수입니다.",
        derivation: [
          "쓰는 점의 수를 줄이는 문제는 풀기 어려워 절댓값 합으로 바꿉니다.",
          "자기 자신을 쓰면 답이 뻔하므로 그 계수는 0으로 묶습니다.",
          "잡음이 있으면 정확히 만들 수 없으므로 오차를 허용하고 λ로 저울질합니다.",
        ],
      },
      {
        title: "오차 가중치",
        tex: "\\lambda=\\frac{\\alpha}{\\mu},\\qquad \\mu=\\min_i\\max_{j\\ne i}\\lvert x_i^{\\top}x_j\\rvert",
        symbols: "α: 1보다 큰 배수, μ: 가장 외딴 점의 최대 닮음",
        meaning: "α가 1보다 크면 모든 점이 적어도 한 점과 이어집니다.",
        derivation: [
          "모든 계수가 0인 답은 λ|xᵢᵀxⱼ|가 모두 1 이하일 때만 최적입니다.",
          "가장 외딴 점에서도 이를 넘기려면 λ가 1/μ보다 커야 합니다.",
        ],
      },
    ],
    numerical: {
      title: "축 두 개 위의 점 네 개",
      steps: [
        "점 (1,0), (2,0), (0,1), (0,3)의 길이를 1로 맞추면 (1,0) 둘, (0,1) 둘이 됩니다.",
        "가장 큰 닮음은 어느 점이나 1이므로 μ=1, α=20이면 λ=20입니다.",
        "첫 점은 둘째 점만 씁니다. |c|+10(1−c)²을 줄이면 c=1−1/20=0.95입니다.",
        "직각인 점의 계수는 0이라 {1,2}와 {3,4}만 이어집니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "그래프를 자를 조각의 수입니다.",
        experiment:
          "K를 2로 낮추면 평면과 두 직선 가운데 무엇이 합쳐지는지 보세요.",
      },
      {
        key: "alpha",
        effect: "크면 오차가 줄고, 다른 부분공간의 점까지 쓰기 쉬워집니다.",
        experiment: "2와 200에서 점마다 쓴 이웃 수를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(sn²d + n³)",
      implementation:
        "점마다 상대를 하나씩 넣으며 작은 연립방정식을 풀고, 마지막에 n×n 고유값 문제를 풉니다.",
      space: "O(n²)",
      cost: "점이 많으면 고유값 계산이 대부분의 시간을 차지합니다.",
    },
    implementation: [
      "논문의 ADMM 대신 부호를 정해 가며 정확히 푸는 방법(feature-sign search)을 썼습니다. 같은 볼록 문제라 최솟값이 같습니다.",
      "크게 벗어난 값을 따로 떼는 항과 원점을 지나지 않는 부분공간을 위한 제약은 넣지 않았습니다.",
      "그래프를 만들기 전에 점마다 가장 큰 계수가 1이 되게 맞춥니다.",
      "원점에 있는 점은 방향이 없어 군집에 넣지 않습니다.",
    ],
    comparison: [
      {
        other: "Spectral Clustering",
        difference:
          "보통의 스펙트럼 군집화는 가까운 점을 잇고, 여기서는 서로를 만드는 점을 잇습니다.",
      },
      {
        other: "Low-Rank Representation",
        difference:
          "저계수 표현은 모든 점을 한꺼번에 나타내고, 여기서는 점마다 따로 풉니다.",
      },
      {
        other: "K-Subspaces",
        difference:
          "K-Subspaces와 달리 차원을 정하지 않으며 군집마다 달라도 됩니다.",
      },
    ],
    references: [
      {
        title:
          "Elhamifar & Vidal (2013), Sparse Subspace Clustering: Algorithm, Theory, and Applications",
        url: "https://arxiv.org/abs/1203.1005",
        note: "문제 정의와 이론적 조건",
      },
      {
        title: "Liu, Lin & Yu (2010), Robust Subspace Segmentation by LRR",
        url: "https://icml.cc/imls/conferences/2010/papers/521.pdf",
        note: "같은 자기 표현을 낮은 계수로 푸는 방법",
      },
    ],
    preset: "cross",
    events: ["initialize", "connect", "eigen", "assign", "finish"],
    advanced: [
      "부분공간이 서로 독립이면 잡음이 없을 때 다른 부분공간의 계수가 정확히 0입니다.",
      "같은 부분공간의 점이라도 그래프에서 둘로 끊길 수 있습니다. 계수가 지나치게 희소할 때 생깁니다.",
      "부분공간은 원점을 지나야 합니다. 그렇지 않은 자료는 계수의 합을 1로 묶는 제약이 필요합니다.",
    ],
    experimentDataset: small("subspace-plane-lines"),
    experimentParams: { k: 3, alpha: 20 },
  },
  "Low-Rank Representation": {
    purpose:
      "모든 점의 관계를 계수가 가장 낮은 표 하나로 나타냅니다. 점마다 따로 풀지 않고 전체를 한꺼번에 보며, 크게 벗어난 점의 오차는 따로 갈라 냅니다.",
    analogy:
      "학급 전체의 답안을 몇 가지 풀이 방식의 조합으로 설명하는 일과 같습니다. 방식의 수를 줄이면 같은 방식을 쓴 학생이 드러나고, 엉뚱한 답은 따로 빠집니다.",
    operations: [
      {
        title: "크기 맞추기",
        input: "점의 좌표",
        calculation: "가장 큰 특잇값이 1이 되게 전체를 나눕니다.",
        output: "단위에 좌우되지 않는 데이터",
      },
      {
        title: "계수 낮추기",
        input: "지금의 관계 표",
        calculation: "특잇값을 모두 같은 양만큼 깎고 작은 것은 0으로 만듭니다.",
        output: "계수가 낮아진 표",
      },
      {
        title: "오차 갈라 내기",
        input: "표로 만들지 못한 나머지",
        calculation: "점마다 나머지의 길이를 줄이고, 짧으면 0으로 둡니다.",
        output: "오차가 있는 점과 그 크기",
      },
      {
        title: "그래프 자르기",
        input: "식이 맞을 때까지 되풀이한 표",
        calculation:
          "값의 절댓값을 이웃의 무게로 삼아 스펙트럼 군집화를 합니다.",
        output: "군집 K개",
      },
    ],
    equations: [
      {
        title: "낮은 계수와 오차",
        tex: "\\min_{Z,E}\\;\\lVert Z\\rVert_*+\\lambda\\lVert E\\rVert_{2,1}\\quad\\text{s.t.}\\quad X=XZ+E",
        symbols:
          "Z: n×n 관계 표, E: 오차, ‖Z‖_*: 특잇값의 합, ‖E‖₂,₁: 점마다 오차 길이의 합",
        meaning:
          "데이터로 데이터를 만들되 표의 계수를 낮추고 오차는 몇 점에 몰아 줍니다.",
        derivation: [
          "계수를 직접 줄이는 문제는 어려워 특잇값의 합으로 바꿉니다.",
          "오차를 점 단위의 길이로 더하면 대부분의 점에서 오차가 정확히 0이 됩니다.",
          "Z의 사본을 하나 더 두면 두 항을 번갈아 풀 수 있습니다.",
        ],
      },
      {
        title: "잡음이 없을 때의 답",
        tex: "Z^{*}=VV^{\\top},\\qquad X=U\\Sigma V^{\\top}",
        symbols: "V: X의 오른쪽 특이벡터, U와 Σ: 나머지 특잇값 분해",
        meaning: "부분공간이 독립이면 다른 부분공간의 점 사이 값이 0입니다.",
        derivation: [
          "X=XZ를 만족하는 표 가운데 X의 행공간으로 투영하는 표의 핵노름이 가장 작습니다.",
          "그 투영이 VVᵀ이고, 핵노름은 X의 계수와 같습니다.",
        ],
      },
      {
        title: "특잇값 깎기",
        tex: "D_{\\tau}(A)=U\\,\\max(\\Sigma-\\tau I,0)\\,V^{\\top}",
        symbols: "A: 깎기 전의 표, τ: 깎는 양, UΣVᵀ: A의 특잇값 분해",
        meaning: "핵노름을 더한 최소제곱 문제의 정확한 답입니다.",
        derivation: [
          "문제는 특잇값마다 따로 푸는 문제로 나뉩니다.",
          "각각의 답은 τ만큼 줄이고 음수는 0으로 두는 것입니다.",
        ],
      },
    ],
    numerical: {
      title: "축 두 개 위의 점 네 개",
      steps: [
        "점 (1,0), (2,0), (0,1), (0,2)에는 잡음이 없습니다.",
        "V의 두 열은 (1,2,0,0)/√5와 (0,0,1,2)/√5입니다.",
        "VVᵀ에서 1·2번의 블록은 [0.2, 0.4; 0.4, 0.8]이고 3·4번도 같습니다.",
        "두 블록 사이의 값은 0이고 핵노름은 계수와 같은 2입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "관계 표를 자를 조각의 수입니다.",
        experiment: "K를 2로 낮춰 어떤 두 직선이 합쳐지는지 보세요.",
      },
      {
        key: "lambda",
        effect: "작으면 많은 점을 오차로 보고, 크면 오차까지 표에 담습니다.",
        experiment: "0.05와 1에서 오차가 있는 점의 수를 비교해 보세요.",
      },
      {
        key: "iterations",
        effect: "적으면 식이 맞기 전에 멈춥니다.",
        experiment: "30에서 멈춰 표의 계수와 식의 어긋남을 확인해 보세요.",
      },
    ],
    complexity: {
      theory: "O(T(ndr + nr² + r³) + n³)",
      implementation:
        "표를 데이터의 행공간 좌표로 들고 있어, 되풀이마다 n×n 대신 r×r 고유값 문제를 풉니다.",
      space: "O(n²)",
      cost: "데이터의 차원 r이 작으면 마지막 스펙트럼 단계가 가장 오래 걸립니다.",
    },
    implementation: [
      "논문의 부정확 증강 라그랑주 방법을 따르되, 벌점의 시작값을 10⁻⁶ 대신 0.01로 두어 표가 모두 0인 앞부분을 건너뜁니다.",
      "2010년 논문대로 |Z|+|Zᵀ|를 그래프로 씁니다. 뒤에 나온 저널판의 후처리는 넣지 않았습니다.",
      "λ는 크기를 맞춘 데이터에 대한 값이라 다른 구현의 λ와 바로 비교할 수 없습니다.",
    ],
    comparison: [
      {
        other: "Sparse Subspace Clustering",
        difference:
          "희소 표현은 이웃을 몇 개만 고르고, 저계수 표현은 같은 부분공간의 모든 점을 잇습니다.",
      },
      {
        other: "Spectral Clustering",
        difference: "거리로 만든 그래프 대신 풀어서 얻은 관계 표를 자릅니다.",
      },
    ],
    references: [
      {
        title:
          "Liu, Lin & Yu (2010), Robust Subspace Segmentation by Low-Rank Representation",
        url: "https://icml.cc/imls/conferences/2010/papers/521.pdf",
        note: "문제 정의와 푸는 방법",
      },
      {
        title:
          "Liu et al., Robust Recovery of Subspace Structures by Low-Rank Representation",
        url: "https://arxiv.org/abs/1010.2955",
        note: "이상치가 있을 때의 이론",
      },
    ],
    preset: "cross",
    events: ["initialize", "refine", "graph", "eigen", "assign", "finish"],
    advanced: [
      "부분공간의 차원을 더한 값이 데이터의 차원보다 크면 VVᵀ의 블록이 섞입니다. 3차원의 평면 하나와 직선 둘이 그렇습니다.",
      "3차원 데이터에서 표의 계수는 3을 넘지 않습니다.",
      "이상치는 오차로 갈라지지만 마지막에는 어느 군집의 색을 받습니다.",
    ],
    experimentDataset: small("subspace-space-lines"),
    experimentParams: { k: 3, lambda: 0.45, iterations: 300 },
  },
  ...subspaceGridLessons,
} satisfies Record<MoreId<"subspace">, Lesson>;
