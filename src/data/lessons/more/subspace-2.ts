import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { subspaceDatasets } from "../../more/subspace";
const small = (id: string) =>
  subspaceDatasets.find((d) => d.id === id)!.generate(42, 48, 0);
const evaluation = {
  title:
    "Müller, Günnemann, Assent & Seidl (2009), Evaluating Clustering in Subspace Projections of High Dimensional Data",
  url: "https://www.doi.org/10.14778/1687627.1687770",
};

/** Methods that look for dense regions in subsets of the axes. */
export const subspaceGridLessons = {
  MAFIA: {
    purpose:
      "점이 몰린 모양에 맞춰 칸의 폭을 정합니다. 같은 폭으로 자르면 군집이 여러 칸으로 쪼개지지만, 경계를 데이터가 바뀌는 곳에 두면 칸 하나에 담깁니다.",
    analogy:
      "책장을 같은 폭으로 나누지 않고, 책의 두께가 바뀌는 곳에 칸막이를 세우는 것과 같습니다.",
    operations: [
      {
        title: "좁은 창으로 세기",
        input: "축 하나의 값",
        calculation: "좁은 창마다 점을 세어 가장 높은 값을 창의 높이로 둡니다.",
        output: "창의 높이",
      },
      {
        title: "이웃 창 합치기",
        input: "창의 높이, 비율 β",
        calculation: "높이의 차이가 β 이하인 이웃 창을 한 칸으로 합칩니다.",
        output: "폭이 다른 칸",
      },
      {
        title: "촘촘한 칸 고르기",
        input: "칸의 점 수와 폭",
        calculation: "고르게 퍼졌을 때보다 α배 많은 칸만 남깁니다.",
        output: "촘촘한 칸",
      },
      {
        title: "축 더하기",
        input: "촘촘한 칸",
        calculation:
          "축 하나만 다른 두 칸을 겹쳐 한 차원 높은 칸을 만들고 다시 셉니다.",
        output: "높은 차원의 촘촘한 칸",
      },
      {
        title: "이웃 칸 잇기",
        input: "차원이 같은 촘촘한 칸",
        calculation: "맞닿은 칸을 잇고, 더 높은 차원에 든 칸은 뺍니다.",
        output: "부분공간 군집",
      },
    ],
    equations: [
      {
        title: "칸마다의 기준",
        tex: "N_b>\\alpha\\,\\frac{n\\,a_b}{D_j}",
        symbols:
          "N_b: 칸 b의 점 수, a_b: 칸의 폭, D_j: 축 j의 전체 범위, n: 점 수",
        meaning: "고르게 퍼졌다면 들어왔을 점 수의 α배를 넘어야 촘촘합니다.",
        derivation: [
          "점이 고르게 퍼지면 폭이 a인 칸에는 n·a/D개가 들어옵니다.",
          "칸이 넓을수록 기준도 높아지므로 폭이 달라도 공정하게 비교합니다.",
        ],
      },
      {
        title: "여러 축의 칸",
        tex: "N_u>\\max_{b\\in u} t_b",
        symbols: "u: 축마다 칸 하나를 골라 겹친 칸, t_b: 칸 b의 기준",
        meaning: "겹친 칸은 자기를 이루는 모든 칸의 기준을 넘어야 합니다.",
        derivation: [
          "칸 u의 점은 각 축의 칸에도 모두 들어 있습니다.",
          "그래서 u가 촘촘하면 축을 하나 뺀 칸도 촘촘하고, 낮은 차원부터 쌓을 수 있습니다.",
        ],
      },
    ],
    numerical: {
      title: "창 4개로 나눈 점 7개",
      steps: [
        "값 0, 0.5, 1, 1.5, 2.2, 2.4, 8을 폭 2인 창 4개로 나눕니다. 창마다 폭 1인 칸 둘을 셉니다.",
        "창의 높이는 큰 쪽 값인 2, 2, 0, 1입니다.",
        "β=0.5이면 앞의 두 창만 합쳐 칸은 [0,4), [4,6), [6,8]이고 점은 6, 0, 1개입니다.",
        "α=1.5이면 기준은 5.25, 2.625, 2.625이므로 첫 칸만 촘촘합니다.",
      ],
    },
    parameters: [
      {
        key: "gridBins",
        effect:
          "많으면 경계가 정확해지고, 너무 많으면 우연한 높낮이에 갈라집니다.",
        experiment: "8과 40에서 칸의 경계를 비교해 보세요.",
      },
      {
        key: "beta",
        effect: "크면 칸이 적고 넓어집니다.",
        experiment: "0.2로 낮춰 한 군집이 여러 칸으로 나뉘는지 보세요.",
      },
      {
        key: "alpha",
        effect: "크면 아주 촘촘한 칸만 남습니다.",
        experiment: "3으로 올려 가로띠가 사라지는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(c^q + nqc)",
      implementation: "후보 칸마다 점 전체를 훑어 셉니다.",
      space: "O(nd + 촘촘한 칸의 총 크기)",
      cost: "군집이 놓인 차원 q가 커지면 거쳐야 할 낮은 차원의 칸이 크게 늘어납니다.",
    },
    implementation: [
      "공개된 설명을 따라 만들었고 원래 프로그램과 결과를 맞춰 보지는 못했습니다.",
      "논문은 점이 아주 많다고 보고 창을 훨씬 잘게 나눕니다. 여기서는 창마다 두 칸만 셉니다.",
      "높낮이가 없는 축은 같은 폭 다섯 칸으로 나누고 기준을 1.5배로 높입니다.",
      "여러 컴퓨터로 나눠 세는 병렬 처리는 넣지 않았습니다.",
    ],
    comparison: [
      {
        other: "CLIQUE",
        difference:
          "CLIQUE는 모든 축을 같은 폭으로 자르고 같은 밀도 기준을 씁니다.",
      },
      {
        other: "SCHISM",
        difference: "SCHISM은 폭이 같은 칸을 쓰고 차원에 따라 기준을 낮춥니다.",
      },
    ],
    references: [
      {
        title: "Goil, Nagesh & Choudhary, MAFIA project page",
        url: "https://users.ece.northwestern.edu/~sgoil/mafia.html",
        note: "저자의 소개",
      },
      {
        title:
          "Nagesh, Goil & Choudhary (2001), Adaptive Grids for Clustering Massive Data Sets",
        url: "https://www.math.unipd.it/~dulli/corso04/sdm01_07.pdf",
        note: "적응 격자를 다룬 SDM 논문",
      },
    ],
    preset: "blobs",
    events: ["initialize", "grid", "density", "connect", "dimension", "finish"],
    advanced: [
      "후보는 축 하나만 다른 칸이면 모두 겹쳐 만듭니다. CLIQUE의 앞부분 맞추기보다 후보가 많습니다.",
      "축에 비친 그림자가 겹치는 군집은 경계가 생기지 않아 합쳐질 수 있습니다.",
      "넓은 칸은 기준이 높아, 데이터의 절반 폭을 차지하는 군집은 놓치기 쉽습니다.",
    ],
    experimentParams: { gridBins: 15, beta: 0.5, alpha: 1.5 },
  },
  SCHISM: {
    purpose:
      "축을 더할수록 필요한 점의 수를 낮춥니다. 높은 차원의 칸은 우연히 차기 어려우므로, 기준을 고정하지 않고 우연으로 보기 힘든 만큼만 요구합니다.",
    analogy:
      "주사위 하나에서 6이 나오는 것은 흔하지만 다섯 개가 모두 6이면 몇 번만 나와도 놀랍습니다. 놀라움을 느끼는 횟수가 조건의 수에 따라 달라집니다.",
    operations: [
      {
        title: "구간으로 바꾸기",
        input: "점의 좌표, 구간 수 ξ",
        calculation: "축마다 같은 폭의 구간 ξ개로 나누고 번호를 붙입니다.",
        output: "점마다 구간 번호",
      },
      {
        title: "기준 정하기",
        input: "n, d, ξ, τ, u",
        calculation: "축의 수마다 우연히 넘을 확률이 τ 이하인 비율을 구합니다.",
        output: "차원별 기준",
      },
      {
        title: "깊이 우선으로 늘리기",
        input: "기준을 넘은 칸",
        calculation:
          "축을 하나씩 더하고, 더할 축이 없으면 결과에 넣고 돌아갑니다.",
        output: "더 늘릴 수 없는 칸",
      },
      {
        title: "비슷한 영역 합치기",
        input: "찾은 칸, 비율 ρ",
        calculation: "구간을 ρ보다 많이 나눠 가진 두 영역을 하나로 합칩니다.",
        output: "부분공간 군집",
      },
    ],
    equations: [
      {
        title: "차원에 따른 기준",
        tex: "\\text{thresh}(p)=\\min\\Bigl(u,\\;\\xi^{-p}+\\sqrt{\\frac{d\\,\\ln(1/\\tau)}{2np}}\\Bigr)",
        symbols:
          "p: 칸이 쓰는 축의 수, d: 전체 축의 수, ξ: 구간 수, τ: 유의수준, u: 상한",
        meaning: "칸이 결과가 되려면 넘어야 할 점의 비율입니다.",
        derivation: [
          "점이 고르게 퍼지면 축 p개의 칸에 드는 비율은 ξ⁻ᵖ입니다.",
          "호에프딩 부등식은 비율이 이보다 t만큼 클 확률이 exp(−2nt²) 이하라고 합니다.",
          "이 확률을 τ로 두어 t를 구하고, 축이 적을 때는 √(d/p)를 곱해 더 엄하게 합니다.",
        ],
      },
      {
        title: "축이 많을 때의 기준",
        tex: "\\text{thresh}(p)=\\sqrt{\\frac{\\ln(1/\\tau)}{2n}},\\qquad p\\ge\\Bigl\\lceil\\frac{\\ln n}{\\ln \\xi}\\Bigr\\rceil",
        symbols: "n: 점 수, ξ: 구간 수, τ: 유의수준, p: 축의 수",
        meaning: "칸의 수가 점의 수를 넘어서면 기준이 더 낮아지지 않습니다.",
        derivation: [
          "이때 ξ⁻ᵖ은 1/n 이하라 무시할 수 있습니다.",
          "남는 것은 우연한 흔들림의 크기뿐이며 차원과 무관합니다.",
        ],
      },
    ],
    numerical: {
      title: "점 100개, 축 4개, ξ=5, τ=0.01, u=1",
      steps: [
        "ln(1/τ)은 4.605이고 ⌈ln 100 / ln 5⌉은 3입니다.",
        "축 1개: 0.2 + √(4×4.605/200) = 0.503이라 점 51개가 필요합니다.",
        "축 2개: 0.04 + √(4×4.605/400) = 0.255라 점 26개가 필요합니다.",
        "축 3개부터: √(4.605/200) = 0.152라 점 16개면 됩니다.",
      ],
    },
    parameters: [
      {
        key: "gridBins",
        effect: "많으면 칸이 작아져 군집이 경계에서 갈라지기 쉽습니다.",
        experiment: "5와 9에서 찾은 영역을 비교해 보세요.",
      },
      {
        key: "significance",
        effect: "낮출수록 기준이 올라 우연한 칸이 줄어듭니다.",
        experiment: "0.0001로 낮춰 사라지는 영역이 있는지 보세요.",
      },
      {
        key: "densityThreshold",
        effect: "작은 군집이 축 하나의 단계에서 버려지지 않게 기준을 누릅니다.",
        experiment: "0.5로 올리면 탐색이 어디서 끊기는지 보세요.",
      },
      {
        key: "beta",
        effect: "작을수록 이웃한 칸이 쉽게 합쳐집니다.",
        experiment: "구간을 9개로 늘린 뒤 0.3과 0.9를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "최악 O(n(1+ξ)^d)",
      implementation:
        "칸마다 점 목록을 두고 축을 더할 때 겹치는 점만 남깁니다.",
      space: "O(nd + 영역의 총 크기)",
      cost: "기준이 낮아 살아남는 칸이 많으면 탐색이 크게 늘어납니다.",
    },
    implementation: [
      "기준과 합치는 규칙은 저자의 공개 프로그램에서 확인했습니다. 저자는 축 하나일 때만 1/ξ을 쓰지만 여기서는 같은 식을 씁니다.",
      "저자는 점을 가장 비슷한 영역에 맡기고 영역을 되풀이해 다듬습니다. 여기서는 모든 구간에 든 점만 넣습니다.",
      "합칠 때는 가장 비슷한 영역과 합칩니다. 저자의 기본값은 0.8이고 여기서는 0.5입니다.",
    ],
    comparison: [
      {
        other: "CLIQUE",
        difference:
          "CLIQUE는 모든 차원에 같은 기준을 써 높은 차원의 군집을 놓칩니다.",
      },
      {
        other: "MAFIA",
        difference:
          "MAFIA는 기준을 칸의 폭에 맞추고, 여기서는 축의 수에 맞춥니다.",
      },
      {
        other: "SUBCLU",
        difference: "SUBCLU는 격자 없이 점마다 이웃을 셉니다.",
      },
    ],
    references: [
      {
        title:
          "Sequeira & Zaki (2005), SCHISM: a new approach to interesting subspace mining",
        url: "https://www.inderscience.com/offers.php?id=8360",
        note: "2004년 학회 논문을 넓힌 저널판의 초록",
      },
      {
        title: "SCHISM 저자의 프로그램",
        url: "https://github.com/zakimjz/SCHISM",
        note: "기준과 합치는 규칙의 원본",
      },
      { ...evaluation, note: "부분공간 방법 열 가지의 비교 실험" },
    ],
    preset: "blobs",
    events: ["initialize", "visit", "extract", "finish"],
    advanced: [
      "축을 더하면 점은 줄기만 하지만 기준도 낮아지므로, 낮은 차원에서 버린 칸 위에 흥미로운 칸이 숨어 있을 수 있습니다.",
      "상한 u는 이런 손실을 줄이려고 둔 값입니다.",
      "군집이 구간의 경계에 걸치면 점이 두 칸으로 나뉘어 둘 다 기준에 못 미칠 수 있습니다.",
    ],
    experimentDataset: small("subspace-bands"),
    experimentParams: {
      gridBins: 5,
      significance: 0.01,
      densityThreshold: 0.3,
      beta: 0.5,
    },
  },
  FIRES: {
    purpose:
      "축마다 찾은 군집을 이어 맞춥니다. 모든 축 조합을 뒤지지 않고, 서로 다른 축의 군집이 같은 점을 많이 가지면 한 군집의 여러 면으로 보고 묶습니다.",
    analogy:
      "동아리, 학원, 통학버스의 명단만 보고 친한 무리를 찾는 것과 같습니다. 여러 명단에 같은 이름이 겹치면 한 무리일 것입니다.",
    operations: [
      {
        title: "축마다 군집 찾기",
        input: "축 하나의 값",
        calculation:
          "DBSCAN으로 축마다 몰린 곳을 찾고 너무 작은 것은 버립니다.",
        output: "축별 군집",
      },
      {
        title: "닮은 상대 찾기",
        input: "축별 군집의 점 목록",
        calculation: "나눠 가진 점이 많은 순서로 상대 k개를 고릅니다.",
        output: "축별 군집의 이웃 그래프",
      },
      {
        title: "밑그림 만들기",
        input: "이웃 그래프, μ",
        calculation: "같은 상대를 μ개 이상 가진 축별 군집을 묶습니다.",
        output: "부분공간 군집의 밑그림",
      },
      {
        title: "어울리지 않는 축 빼기",
        input: "밑그림",
        calculation: "빼면 점수가 떨어지지 않는 축별 군집을 하나씩 뺍니다.",
        output: "다듬은 축 조합",
      },
      {
        title: "점 다시 고르기",
        input: "밑그림의 점과 축",
        calculation: "묶은 축 모두를 쓴 거리로 DBSCAN을 다시 합니다.",
        output: "부분공간 군집",
      },
    ],
    equations: [
      {
        title: "축별 군집의 닮음",
        tex: "\\text{sim}(c_s,c_t)=\\lvert c_s\\cap c_t\\rvert",
        symbols: "c_s, c_t: 서로 다른 축에서 찾은 군집의 점 집합",
        meaning: "나눠 가진 점이 많을수록 닮았습니다.",
        derivation: [
          "부분공간 군집의 점은 관련된 모든 축에서 몰려 있습니다.",
          "그래서 그 축들의 군집은 같은 점을 함께 담게 됩니다.",
        ],
      },
      {
        title: "밑그림의 점수",
        tex: "\\text{score}(G)=\\sqrt{\\Bigl\\lvert\\bigcap_{c\\in G}c\\Bigr\\rvert}\\;\\cdot\\lvert G\\rvert^{2}",
        symbols: "G: 밑그림에 묶인 축별 군집, |G|: 묶인 수",
        meaning: "함께 가진 점이 많고 축도 많을수록 높습니다.",
        derivation: [
          "축을 더하면 함께 가진 점은 줄거나 그대로입니다.",
          "축의 수를 제곱해 점보다 차원을 더 무겁게 봅니다.",
          "축을 빼도 점수가 떨어지지 않으면 그 축은 군집과 무관합니다.",
        ],
      },
    ],
    numerical: {
      title: "어울리지 않는 축별 군집 빼기",
      steps: [
        "축별 군집 A와 B는 같은 점 16개를 담고, C는 그중 1개만 담습니다.",
        "셋을 모두 묶은 점수는 √1 × 3² = 9입니다.",
        "C를 빼면 √16 × 2² = 16이라 더 높으므로 C를 뺍니다.",
        "하나를 더 빼면 √16 × 1² = 4라 떨어지므로 A와 B에서 멈춥니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect: "크면 축 위의 여러 무리가 하나로 붙습니다.",
        experiment: "0.03으로 올려 축별 군집의 수를 비교해 보세요.",
      },
      {
        key: "minPts",
        effect: "크면 축 하나에서 살짝 몰린 곳이 사라집니다.",
        experiment: "4와 12에서 노이즈로 생긴 축별 군집을 찾아보세요.",
      },
      {
        key: "neighbors",
        effect: "크면 약하게 겹친 군집까지 상대로 봅니다.",
        experiment: "4로 올려 서로 다른 군집이 묶이는지 보세요.",
      },
      {
        key: "level",
        effect: "크면 상대가 많이 겹치는 것만 묶습니다.",
        experiment: "1로 낮추면 밑그림이 몇 개로 줄어드는지 보세요.",
      },
      {
        key: "epsilon2",
        effect: "작으면 마지막에 남는 점이 줄어듭니다.",
        experiment: "0.05와 0.3에서 군집의 크기를 비교해 보세요.",
      },
    ],
    complexity: {
      theory: "O(dn² + b²n)",
      implementation:
        "축마다 DBSCAN을 하고 축별 군집 b개를 모두 짝지어 비교합니다.",
      space: "O(nd + b²)",
      cost: "축의 조합을 세지 않으므로 차원이 늘어도 비용이 지수로 커지지 않습니다.",
    },
    implementation: [
      "논문이 열어 둔 부분은 OpenSubspace 구현을 따랐습니다. 크기가 평균의 25%보다 작으면 버리고, 나눈 두 쪽이 평균의 0.66배를 넘으면 둘로 나눕니다.",
      "핵심 군집이 되는 데 필요한 상대 수는 1로 고정했습니다.",
      "다듬기 반경은 식으로 계산하지 않고 직접 정합니다.",
      "밑그림마다 가장 큰 군집 하나만 남깁니다.",
    ],
    comparison: [
      {
        other: "SUBCLU",
        difference:
          "SUBCLU는 가능한 축 조합을 모두 살피고, FIRES는 축 하나의 결과만으로 짐작합니다.",
      },
      {
        other: "P3C",
        difference:
          "P3C는 축별 구간을 통계 검정으로 합치고 확률 모형으로 다듬습니다.",
      },
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 모든 축을 한꺼번에 써서 관련 없는 축에 흔들립니다.",
      },
    ],
    references: [
      {
        title:
          "Kriegel, Kröger, Renz & Wurst (2005), A Generic Framework for Efficient Subspace Clustering of High-Dimensional Data",
        url: "https://www.dbs.ifi.lmu.de/Publikationen/Papers/kriegel-subspace.pdf",
        note: "원 논문",
      },
      {
        title: "FIRES, R 패키지 subspace 문서",
        url: "https://search.r-project.org/CRAN/refmans/subspace/html/FIRES.html",
        note: "세 단계와 매개변수 설명",
      },
      { ...evaluation, note: "부분공간 방법 열 가지의 비교 실험" },
    ],
    preset: "blobs",
    events: [
      "initialize",
      "density",
      "prune",
      "neighbors",
      "merge",
      "refine",
      "finish",
    ],
    advanced: [
      "축 하나만 보아도 몰린 곳이 있어야 합니다. 두 축을 함께 볼 때만 드러나는 군집은 찾지 못합니다.",
      "한 축에서 두 군집이 같은 자리에 겹치면 축별 군집을 나누는 단계가 필요합니다.",
      "축별 군집이 그래프에서 이어지면 서로 다른 군집도 한 밑그림에 섞일 수 있습니다.",
    ],
    experimentDataset: small("subspace-bands"),
    experimentParams: {
      epsilon: 0.02,
      minPts: 6,
      neighbors: 2,
      level: 2,
      epsilon2: 0.12,
    },
  },
  INSCY: {
    purpose:
      "축이 많은 조합부터 군집을 찾습니다. 그 군집이 이미 담고 있는 낮은 차원의 구역은 계산하지 않고 건너뛰어, 같은 군집이 여러 번 나오지 않게 합니다.",
    analogy:
      "서랍을 가장 안쪽까지 연 다음 닫으면서 정리하는 것과 같습니다. 안쪽에서 이미 정리한 물건은 바깥에서 다시 보지 않습니다.",
    operations: [
      {
        title: "축 하나로 구역 나누기",
        input: "점, 축, 반경 ε",
        calculation: "반경보다 넓은 틈이 있는 곳에서 구역을 끊습니다.",
        output: "서로 이어질 수 없는 구역",
      },
      {
        title: "가망 없는 점 빼기",
        input: "구역의 점",
        calculation: "가장 낮은 기준에도 이웃이 모자란 점을 뺍니다.",
        output: "더 작은 구역",
      },
      {
        title: "축을 더해 깊이 들어가기",
        input: "남은 구역",
        calculation: "다음 축으로 다시 나누며, 큰 조합을 먼저 끝냅니다.",
        output: "높은 차원의 군집",
      },
      {
        title: "겹치면 건너뛰기",
        input: "돌아온 구역과 찾은 군집",
        calculation:
          "구역의 점 가운데 r 이상이 더 높은 차원의 군집에 있으면 멈춥니다.",
        output: "계산하지 않은 구역",
      },
      {
        title: "촘촘한 점 잇기",
        input: "건너뛰지 않은 구역",
        calculation: "이웃이 기준 이상인 점을 ε 이내로 이어 묶습니다.",
        output: "겹치지 않는 부분공간 군집",
      },
    ],
    equations: [
      {
        title: "차원에 맞춘 밀도 기준",
        tex: "\\lvert N_S(x)\\rvert\\ge\\max\\bigl(F\\,\\alpha(S),\\,\\mu\\bigr),\\qquad \\alpha(S)=n\\,c_{\\lvert S\\rvert}\\prod_{j\\in S}\\frac{\\varepsilon}{v_j}",
        symbols:
          "N_S(x): 축 S에서 x의 이웃, c: 단위 공의 부피, v_j: 축 j의 범위, F: 배수, μ: 최소 이웃 수",
        meaning: "고르게 퍼졌을 때 기대하는 이웃 수의 F배를 넘어야 촘촘합니다.",
        derivation: [
          "반경 ε인 공의 부피를 전체 부피로 나누면 점 하나가 이웃일 확률입니다.",
          "점 수 n을 곱하면 기대하는 이웃 수가 됩니다.",
          "축이 늘면 이 값이 빠르게 줄므로 최소 μ개는 있게 합니다.",
        ],
      },
      {
        title: "겹치는 군집",
        tex: "(C,S)\\text{ redundant}\\iff\\exists (C',S'):\\;S\\subset S',\\;\\lvert C\\cap C'\\rvert\\ge r\\,\\lvert C\\rvert",
        symbols: "C, C′: 점 집합, S, S′: 축 집합, r: 중복 비율",
        meaning: "점의 r 이상이 더 높은 차원의 군집에 들어 있으면 버립니다.",
        derivation: [
          "촘촘한 곳은 축을 줄여도 대개 촘촘해 같은 군집이 되풀이됩니다.",
          "큰 조합을 먼저 끝내면 작은 조합을 볼 때 비교할 군집이 모두 있습니다.",
        ],
      },
    ],
    numerical: {
      title: "점 100개, 범위 1, ε=0.1, F=2, μ=5",
      steps: [
        "축 1개: 기대하는 이웃은 100×2×0.1=20이라 이웃 40개가 필요합니다.",
        "축 2개: 100×π×0.01=3.14라 6.28, 곧 7개가 필요합니다.",
        "축 3개: 100×4.19×0.001=0.42이고 두 배도 5보다 작아 μ=5개가 필요합니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect: "크면 군집이 넓어지고 구역이 덜 나뉩니다.",
        experiment: "0.05와 0.15에서 살펴본 구역의 수를 비교해 보세요.",
      },
      {
        key: "minPts",
        effect: "차원이 높을 때의 기준을 정합니다.",
        experiment: "3으로 낮춰 노이즈가 군집이 되는지 보세요.",
      },
      {
        key: "densityThreshold",
        effect: "차원이 낮을 때의 기준을 정합니다.",
        experiment: "1로 낮춰 축 두 개짜리 군집이 늘어나는지 보세요.",
      },
      {
        key: "minSize",
        effect: "작은 군집과 구역을 일찍 버립니다.",
        experiment: "10으로 낮춰 추가로 나오는 군집을 살펴보세요.",
      },
      {
        key: "alpha",
        effect: "작을수록 조금만 겹쳐도 버립니다.",
        experiment: "1로 올려 비슷한 군집이 몇 개나 남는지 보세요.",
      },
    ],
    complexity: {
      theory: "최악 O(2^d n²)",
      implementation: "구역 안에서만 모든 쌍의 거리를 잽니다.",
      space: "O(n² + dn)",
      cost: "겹치는 구역을 많이 건너뛸수록 빨라집니다.",
    },
    implementation: [
      "원래의 SCY-트리 대신 구역마다 점 목록을 둡니다. 구역은 같지만 여러 구역이 셈을 나눠 쓰는 속도 이점은 없습니다.",
      "격자의 칸 수는 ε에서 정하며 결과에 영향을 주지 않습니다.",
      "거리에 따라 무게를 주는 밀도 대신 반경 안의 점 수를 셉니다.",
      "촘촘한 점만 군집에 넣고 경계의 점은 넣지 않습니다.",
    ],
    comparison: [
      {
        other: "SUBCLU",
        difference: "SUBCLU는 낮은 차원부터 쌓고, 겹치는 군집을 모두 남깁니다.",
      },
      {
        other: "CLIQUE",
        difference: "CLIQUE는 격자의 칸을, INSCY는 점마다의 이웃을 셉니다.",
      },
      {
        other: "FIRES",
        difference:
          "FIRES는 축 하나의 결과로 짐작하고, INSCY는 축 조합을 직접 확인합니다.",
      },
    ],
    references: [
      {
        title: "Assent, Krieger, Müller & Seidl (2008), INSCY",
        url: "https://dbis.ipd.kit.edu/mitarbeiter/muellere/publications/ICDM2008.pdf",
        note: "원 논문",
      },
      {
        title: "Jørgensen, Scheel & Assent (2021), GPU-INSCY",
        url: "https://edbt2021proceedings.github.io/docs/p31.pdf",
        note: "밀도 기준과 계산 순서의 자세한 설명",
      },
      { ...evaluation, note: "부분공간 방법 열 가지의 비교 실험" },
    ],
    preset: "blobs",
    events: ["initialize", "dimension", "prune", "expand", "finish"],
    advanced: [
      "축을 줄이면 거리는 짧아지기만 하므로, 구역을 나눌 때 끊긴 점은 더 높은 차원에서도 이어지지 않습니다.",
      "r=1이면 구역을 건너뛰어도 결과가 달라지지 않습니다. r이 작으면 구역에 섞인 새 군집을 놓칠 수 있습니다.",
      "기준은 축이 하나일 때 가장 높아, 낮은 차원의 거짓 군집이 줄어듭니다.",
    ],
    experimentDataset: small("subspace-bands"),
    experimentParams: {
      epsilon: 0.1,
      minPts: 4,
      densityThreshold: 3,
      minSize: 8,
      alpha: 0.5,
    },
  },
} satisfies Partial<Record<MoreId<"subspace">, Lesson>>;
