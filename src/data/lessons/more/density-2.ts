import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { densityDatasets } from "../../more/density";
const sample = (id: string, count: number) => {
  const found = densityDatasets.find((d) => d.id === id)!;
  return found.generate(found.seed, count, found.dimensions);
};
/** Variants of DBSCAN, stream methods and the support-vector method. */
export const densityStreamLessons: Record<
  Exclude<
    MoreId<"density">,
    "SNN Clustering" | "DENCLUE" | "LSDBC" | "DeLiClu"
  >,
  Lesson
> = {
  "Generalized DBSCAN": {
    purpose:
      "DBSCAN의 반경과 개수를 원하는 이웃 관계와 무게로 바꿉니다. 여기서는 넓이가 있는 사각형을 다루어, 가장자리 사이의 틈으로 이웃을 정하고 넓이로 무게를 셉니다.",
    analogy:
      "지도에서 동네를 찾을 때 건물의 중심점이 아니라 담장 사이의 틈을 보고, 큰 공장 한 채는 작은 집 여러 채만큼 셈하는 것과 같습니다.",
    operations: [
      {
        title: "이웃 관계 정하기",
        input: "물체 두 개, 틈 한도 ε",
        calculation:
          "가장자리 사이의 가장 짧은 거리를 잽니다. 닿거나 겹치면 0입니다.",
        output: "이웃인지 여부",
      },
      {
        title: "무게 더하기",
        input: "한 물체의 이웃",
        calculation: "이웃의 넓이나 개수를 더해 최소 무게와 비교합니다.",
        output: "핵심 물체인지 여부",
      },
      {
        title: "군집 넓히기",
        input: "핵심 물체",
        calculation:
          "이웃을 군집에 넣고, 그중 핵심 물체에서 다시 이웃을 찾습니다.",
        output: "밀도로 이어진 군집",
      },
      {
        title: "노이즈 정하기",
        input: "군집에 들지 못한 물체",
        calculation: "어느 핵심 물체의 이웃도 아니면 노이즈로 둡니다.",
        output: "군집과 노이즈",
      },
    ],
    equations: [
      {
        title: "사각형의 이웃 관계",
        tex: "\\operatorname{gap}(o,p)=\\sqrt{\\textstyle\\sum_{j}\\max\\!\\left(0,|o_j-p_j|-\\tfrac{w^o_j+w^p_j}{2}\\right)^2}\\le\\varepsilon",
        symbols: "o_j: 중심의 j축 좌표, w_j: j축 방향 크기, ε: 틈 한도",
        meaning: "두 사각형의 가장자리가 ε 안에 있으면 이웃입니다.",
        derivation: [
          "축마다 중심 거리에서 두 물체의 반쪽 크기를 빼면 그 축의 틈입니다. 겹치면 음수이므로 0으로 둡니다.",
          "o와 p를 바꾸어도 값이 같고 자신과의 틈은 0입니다. 이웃 관계에 필요한 대칭성과 반사성을 갖춥니다.",
        ],
      },
      {
        title: "일반화한 핵심 조건",
        tex: "\\operatorname{wCard}(N(o))=\\sum_{p\\in N(o)}\\frac{\\operatorname{area}(p)}{\\overline{\\operatorname{area}}}\\ge\\operatorname{MinCard}",
        symbols: "N(o): o의 이웃 집합, MinCard: 최소 무게, 분모: 평균 넓이",
        meaning: "이웃의 수가 아니라 무게의 합으로 밀도를 판단합니다.",
        derivation: [
          "모든 무게를 1로 두면 합은 이웃의 수가 되어 DBSCAN의 MinPts 조건과 같습니다.",
          "평균 넓이로 나누면 최소 무게를 ‘평균 크기 물체 몇 개’로 읽을 수 있습니다.",
        ],
      },
    ],
    numerical: {
      title: "사각형 세 개, ε=1, 최소 무게 2",
      steps: [
        "중심이 0, 4, 9이고 한 변이 4, 2, 1인 정사각형입니다. 틈은 4−(4+2)/2=1과 5−(2+1)/2=3.5입니다.",
        "넓이 16, 4, 1의 평균은 7이므로 무게는 2.29, 0.57, 0.14입니다. 앞의 둘은 서로 이웃이라 합이 2.86입니다.",
        "앞의 둘은 군집이 되고 셋째는 무게 0.14로 노이즈입니다. 개수로 세고 3을 요구하면 셋 다 노이즈입니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect: "0이면 닿거나 겹친 물체만 이웃입니다.",
        experiment:
          "틈 한도를 0에서 조금씩 늘리며 길을 사이에 둔 동네가 이어지는 때를 찾아보세요.",
      },
      {
        key: "minWeight",
        effect: "올리면 큰 물체가 있거나 물체가 많은 곳만 남습니다.",
        experiment: "넓은 건물 한 채가 혼자 군집이 되는 값을 찾아보세요.",
      },
      {
        key: "selection",
        effect: "개수로 바꾸면 크기를 무시하고 모든 물체를 똑같이 셉니다.",
        experiment:
          "넓이와 개수에서 큰 건물 단지가 어떻게 달라지는지 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(n·이웃 질의), 색인이 있으면 O(n log n)에 가깝습니다.",
      implementation: "질의마다 모든 물체와의 틈을 재므로 O(n²)입니다.",
      space: "O(n)",
      cost: "DBSCAN과 같은 횟수로 질의하고, 틈 계산만 조금 더 비쌉니다.",
    },
    implementation: [
      "열은 가로 위치, 세로 위치, 너비, 높이 순서로 읽습니다. 두 열뿐이면 크기가 없는 점으로 보고 무게를 1로 둡니다.",
      "원 논문이 다루는 다각형은 축에 나란한 사각형으로 줄였습니다.",
      "두 군집에 닿는 경계 물체는 먼저 자란 군집에 들어갑니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 이웃 관계가 ‘거리 ε 이내’, 무게가 ‘개수’인 특별한 경우입니다.",
      },
      {
        other: "CLIQUE",
        difference:
          "CLIQUE는 공간의 칸을 세고, 여기서는 물체 사이의 관계를 따라갑니다.",
      },
    ],
    references: [
      {
        title:
          "Sander, Ester, Kriegel & Xu (1998), Density-Based Clustering in Spatial Databases: The Algorithm GDBSCAN and Its Applications",
        url: "https://doi.org/10.1023/A:1009745219419",
        note: "이웃 술어 NPred와 가중 개수 MinWeight의 정의",
      },
      {
        title:
          "Ester, Kriegel, Sander & Xu (1996), A Density-Based Algorithm for Discovering Clusters in Large Spatial Databases with Noise",
        url: "https://aaai.org/papers/kdd96-037-a-density-based-algorithm-for-discovering-clusters-in-large-spatial-databases-with-noise/",
        note: "일반화의 바탕이 된 DBSCAN",
      },
    ],
    preset: "blobs",
    experimentDataset: sample("density-buildings", 60),
    events: ["neighbors", "assign", "expand", "finish"],
    advanced: [
      "이웃 관계가 대칭이기만 하면 거리가 없어도 됩니다. 논문은 이웃한 다각형, 비슷한 색의 화소 같은 관계를 예로 듭니다.",
      "넓이를 무게로 쓰면 물체 하나를 여러 조각으로 나누어 적어도, 조각이 서로 닿아 있는 한 무게의 합이 유지됩니다.",
    ],
  },
  GriDBSCAN: {
    purpose:
      "공간을 칸으로 나누어 DBSCAN을 따로 돌린 뒤, 칸에 걸친 군집을 합칩니다. 거리를 재는 쌍은 줄어들고 핵심점의 군집은 원래 DBSCAN과 같습니다.",
    analogy:
      "넓은 지도를 여러 장으로 나누어 조사하되, 장마다 가장자리를 조금씩 겹쳐 두었다가 겹친 곳에서 같은 마을을 이어 붙이는 것과 같습니다.",
    operations: [
      {
        title: "칸 나누기",
        input: "점 전체, 축당 칸 수",
        calculation:
          "공간을 같은 크기의 칸으로 나누고 점마다 집이 되는 칸을 정합니다.",
        output: "칸별 점",
      },
      {
        title: "칸 넓히기",
        input: "칸, 반경 ε",
        calculation:
          "칸을 사방으로 ε만큼 넓혀 옆 칸의 가장자리 점까지 모읍니다.",
        output: "서로 겹치는 점 묶음",
      },
      {
        title: "칸별 DBSCAN",
        input: "넓힌 칸의 점, MinPts",
        calculation: "그 안에서만 거리를 재어 DBSCAN을 실행합니다.",
        output: "칸별 군집, 핵심점",
      },
      {
        title: "군집 합치기",
        input: "여러 칸에 든 핵심점",
        calculation:
          "핵심점 하나가 두 칸의 군집에 함께 있으면 두 군집을 합칩니다.",
        output: "전체 군집",
      },
    ],
    equations: [
      {
        title: "이웃이 빠지지 않는 까닭",
        tex: "x\\in C\\ \\Rightarrow\\ N_\\varepsilon(x)\\subseteq C^{+\\varepsilon}",
        symbols: "C: 원래 칸, C^{+ε}: 사방으로 ε 넓힌 칸, N_ε(x): x의 이웃",
        meaning: "집이 되는 칸에서는 핵심점 판정이 항상 맞습니다.",
        derivation: [
          "이웃 y는 어느 축에서도 x와 ε보다 멀지 않습니다.",
          "x가 칸 안에 있으므로 y는 ε 넓힌 칸을 벗어날 수 없습니다.",
        ],
      },
      {
        title: "거리 계산량",
        tex: "\\sum_{c} m_c^2\\quad\\text{대}\\quad n^2",
        symbols: "m_c: 넓힌 칸 c에 든 점의 수, n: 전체 점의 수",
        meaning: "칸이 고르게 차고 ε이 칸보다 훨씬 작을 때 이득이 큽니다.",
        derivation: [
          "칸 g개에 점이 고르게 있고 겹침이 없으면 g·(n/g)²=n²/g입니다.",
          "칸이 ε만큼 작아지면 같은 점이 여러 칸에 들어가 이득이 사라집니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 네 점, ε=1, MinPts 2, 두 칸",
      steps: [
        "점 0, 1, 2, 3을 1.5에서 나눕니다. 넓힌 왼쪽 칸은 2.5까지라 {0, 1, 2}, 오른쪽 칸은 0.5부터라 {1, 2, 3}입니다.",
        "두 칸 모두 군집을 하나씩 얻습니다. 핵심점 1이 양쪽에 있으므로 둘을 합쳐 {0, 1, 2, 3}이 됩니다.",
        "거리는 3×3+3×3=18번 쟀습니다. 모든 쌍은 16번이므로 이렇게 작은 예에서는 겹침 때문에 오히려 늘어납니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect: "이웃 반경과 겹치는 폭을 함께 정합니다.",
        experiment:
          "반경을 키우며 넓힌 칸에 들어오는 점이 얼마나 늘어나는지 보세요.",
      },
      {
        key: "minPts",
        effect: "자신을 포함해 이만큼 이웃이 있어야 핵심점입니다.",
        experiment:
          "MinPts를 올려 핵심점이 줄면 칸 사이의 병합도 줄어드는지 확인하세요.",
      },
      {
        key: "gridBins",
        effect: "결과는 같고 잰 거리의 비율만 달라집니다.",
        experiment: "1칸, 3칸, 10칸에서 잰 거리를 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(Σ m_c²)",
      implementation: "칸 안에서는 색인 없이 모든 쌍을 잽니다.",
      space: "O(Σ m_c)",
      cost: "칸별 작업은 서로 독립이라 나누어 처리할 수 있습니다.",
    },
    implementation: [
      "칸은 데이터 범위를 축마다 같은 수로 나눈 2차원 격자입니다.",
      "핵심점은 집이 되는 칸에서만 판정합니다. 옆 칸에서는 이웃이 잘려 보일 수 있기 때문입니다.",
      "두 군집에 함께 닿는 경계점은 DBSCAN과 다른 쪽에 붙을 수 있습니다. DBSCAN도 이런 점은 방문 순서로 정합니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "핵심점의 군집과 노이즈는 같습니다. 거리를 재는 범위와 병합 단계만 다릅니다.",
      },
      {
        other: "CLIQUE",
        difference:
          "CLIQUE는 칸의 점 수로 군집을 만들고, GriDBSCAN의 칸은 일을 나누는 데만 쓰입니다.",
      },
    ],
    references: [
      {
        title:
          "Mahran & Mahar (2008), Using Grid for Accelerating Density-Based Clustering",
        url: "https://doi.org/10.1109/CIT.2008.4594646",
        note: "격자 분할과 ε 겹침",
      },
      {
        title: "ELKI GriDBSCAN",
        url: "https://github.com/elki-project/elki/blob/master/elki-clustering/src/main/java/elki/clustering/dbscan/GriDBSCAN.java",
        note: "칸 너비 조건과 병합 규칙 대조. 코드는 옮기지 않았습니다.",
      },
    ],
    preset: "blobs",
    events: ["grid", "neighbors", "expand", "assign", "merge"],
    advanced: [
      "두 핵심점 p와 q가 이웃이면 q는 p의 넓힌 칸에도 들어 있어 p와 같은 칸별 군집에 듭니다. q를 통해 두 칸의 군집이 합쳐지므로 연결을 놓치지 않습니다.",
      "차원이 높으면 옆 칸의 수가 3의 d제곱으로 늘어 겹침이 커집니다.",
    ],
    experimentParams: { epsilon: 0.12, minPts: 3, gridBins: 2 },
  },
  "ST-DBSCAN": {
    purpose:
      "위치와 시각, 측정값이 모두 비슷한 점을 이웃으로 보아 사건을 묶습니다. 같은 장소에서 다른 때에 일어난 일을 갈라낼 수 있습니다.",
    analogy:
      "같은 광장의 아침 시장과 저녁 공연을 한 행사로 묶지 않으려면, 장소뿐 아니라 시간도 가까운지 보아야 합니다.",
    operations: [
      {
        title: "가까운 시각만 남기기",
        input: "점, 시각 차이 한도",
        calculation: "시각이 한도보다 떨어진 점을 먼저 뺍니다.",
        output: "시간 이웃",
      },
      {
        title: "위치와 값 비교하기",
        input: "시간 이웃, Eps1, Eps2",
        calculation: "위치 차이는 Eps1, 측정값 차이는 Eps2 안인 점만 남깁니다.",
        output: "이웃",
      },
      {
        title: "군집 시작하기",
        input: "이웃, MinPts",
        calculation: "이웃이 MinPts개 이상이면 이웃 모두로 군집을 시작합니다.",
        output: "새 군집 또는 노이즈 후보",
      },
      {
        title: "평균을 지키며 넓히기",
        input: "핵심점의 이웃, 군집 평균값, Δε",
        calculation:
          "값이 현재 군집 평균에서 Δε 안인 점만 넣습니다. 넣을 때마다 평균이 바뀝니다.",
        output: "값이 고른 군집",
      },
    ],
    equations: [
      {
        title: "시공간 이웃",
        tex: "N(p)=\\{q:\\ |t_p-t_q|\\le T,\\ \\lVert s_p-s_q\\rVert\\le\\varepsilon_1,\\ |v_p-v_q|\\le\\varepsilon_2\\}",
        symbols: "s: 위치, t: 시각, v: 측정값, T: 시각 차이 한도",
        meaning: "세 조건을 모두 만족해야 이웃입니다.",
        derivation: [
          "세 양은 단위가 달라 하나의 거리로 더하기 어렵습니다.",
          "그래서 한도를 따로 두고 조건을 함께 만족하는지만 봅니다.",
        ],
      },
      {
        title: "군집 평균 조건",
        tex: "\\left|\\frac{1}{|C|}\\sum_{q\\in C}v_q-v_o\\right|\\le\\Delta\\varepsilon",
        symbols: "C: 자라고 있는 군집, v_o: 새로 넣을 점 o의 값, Δε: 허용 차이",
        meaning:
          "이웃끼리는 조금씩만 달라도 전체로는 크게 달라지는 일을 막습니다.",
        derivation: [
          "이웃 조건만 쓰면 값이 조금씩 커지는 긴 사슬도 한 군집이 됩니다.",
          "군집 전체의 평균과 비교하면 사슬이 Δε보다 멀리 흘러가지 못합니다.",
        ],
      },
    ],
    numerical: {
      title: "네 기록, Eps1=0.6, Eps2=5, 시각 차이 5, MinPts 2, Δε=3",
      steps: [
        "위치 0, 0.5, 1, 1.5에서 시각 0, 1, 2, 30에 값 10, 11, 14, 14를 쟀습니다. 첫 점의 이웃은 첫째와 둘째입니다.",
        "두 점의 평균은 10.5입니다. 둘째 점의 이웃인 셋째 점은 값이 14라 차이가 3.5로 Δε를 넘어 들어오지 못합니다. 그래서 따로 군집을 시작합니다.",
        "넷째 점은 셋째와 0.5 떨어져 있지만 시각이 28 차이라 이웃이 없어 노이즈입니다. Δε를 5로 늘리면 앞의 세 점이 한 군집이 됩니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect: "위치가 얼마나 가까워야 하는지 정합니다.",
        experiment:
          "크게 늘려도 시각 조건 때문에 두 경로가 갈라져 있는지 보세요.",
      },
      {
        key: "epsilon2",
        effect: "이웃한 두 점의 값이 얼마나 달라도 되는지 정합니다.",
        experiment: "붙어 있는 따뜻한 지점이 언제 경로에 섞이는지 찾아보세요.",
      },
      {
        key: "maxAge",
        effect: "크게 두면 시간을 무시한 군집이 됩니다.",
        experiment: "100으로 올려 교차하는 두 경로가 합쳐지는지 확인하세요.",
      },
      {
        key: "minPts",
        effect: "작은 사건을 노이즈로 볼지 정합니다.",
        experiment: "2와 8에서 남는 군집을 비교하세요.",
      },
      {
        key: "delta",
        effect: "작으면 값이 서서히 변하는 군집이 여러 조각으로 나뉩니다.",
        experiment: "서서히 바뀌는 값에서 Δε를 20까지 늘려 보세요.",
      },
    ],
    complexity: {
      theory: "색인이 있으면 O(n log n)",
      implementation: "질의마다 모든 점을 훑어 O(n²)입니다.",
      space: "O(n)",
      cost: "시각으로 먼저 거르면 거리를 잴 점이 줄어듭니다.",
    },
    implementation: [
      "열은 가로 위치, 세로 위치, 시각, 측정값 순서로 읽습니다. 측정값 열이 없으면 값 조건은 항상 만족합니다.",
      "원 논문은 이어진 날짜나 이어진 해의 같은 날을 시간 이웃으로 봅니다. 여기서는 시각 차이 한도 하나로 바꾸었습니다.",
      "첫 핵심점의 이웃은 평균 조건 없이 모두 넣고, 그 뒤에는 나중에 들어온 점부터 확장합니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 거리 하나만 쓰고, 이웃을 따라 값이 끝없이 흘러가는 것을 막지 않습니다.",
      },
      {
        other: "DenStream",
        difference:
          "DenStream은 지금의 요약만 남기고, ST-DBSCAN은 저장된 기록 전체에서 사건을 찾습니다.",
      },
    ],
    references: [
      {
        title:
          "Birant & Kut (2007), ST-DBSCAN: An algorithm for clustering spatial–temporal data",
        url: "https://doi.org/10.1016/j.datak.2006.01.013",
        note: "Eps1, Eps2, MinPts, Δε의 정의",
      },
      {
        title: "Atluri, Karpatne & Kumar (2017), Spatio-Temporal Data Mining",
        url: "https://arxiv.org/pdf/1711.04710",
        note: "시공간 군집화 개관",
      },
    ],
    preset: "blobs",
    experimentDataset: sample("density-crossing", 80),
    events: ["neighbors", "core", "expand", "assign"],
    advanced: [
      "평균 조건 때문에 결과가 방문 순서에 따라 달라질 수 있습니다. Δε가 아주 크면 DBSCAN처럼 핵심점의 군집이 순서와 무관해집니다.",
      "세 한도로 각각 나눈 차이 가운데 가장 큰 값을 거리로 삼으면, 평균 조건을 뺀 부분은 반경 1인 DBSCAN과 같습니다.",
    ],
    experimentParams: { epsilon: 0.12 },
  },
  "D-Stream": {
    purpose:
      "점은 버리고 칸마다 옅어지는 밀도만 기억해, 지금의 군집을 찾습니다. 점이 끝없이 들어와도 기억하는 양은 칸의 수를 넘지 않습니다.",
    analogy:
      "눈밭의 발자국과 같습니다. 자주 밟는 길은 또렷하게 남고, 발길이 끊긴 길은 눈에 덮여 사라집니다.",
    operations: [
      {
        title: "칸에 더하기",
        input: "새 점, 도착 시각",
        calculation: "점이 든 칸의 밀도를 흐른 시간만큼 줄인 뒤 1을 더합니다.",
        output: "칸의 새 밀도",
      },
      {
        title: "버려진 칸 지우기",
        input: "칸 목록, 점검 시각",
        calculation:
          "점이 거의 오지 않는 칸에 표시하고, 다음 점검까지 새 점이 없으면 지웁니다.",
        output: "짧아진 칸 목록",
      },
      {
        title: "칸 나누기",
        input: "칸별 밀도, Cₘ, Cₗ",
        calculation: "밀도에 따라 조밀한 칸, 중간 칸, 성긴 칸으로 가릅니다.",
        output: "칸의 등급",
      },
      {
        title: "칸 잇기",
        input: "조밀한 칸과 중간 칸",
        calculation:
          "변을 맞댄 조밀한 칸을 잇고, 그 둘레의 중간 칸을 붙입니다.",
        output: "현재 군집",
      },
    ],
    equations: [
      {
        title: "감쇠하는 밀도",
        tex: "D(g,t_n)=\\lambda^{\\,t_n-t_l}D(g,t_l)+1",
        symbols:
          "g: 칸, t_l: 직전 도착 시각, t_n: 이번 도착 시각, λ: 감쇠 계수",
        meaning: "점이 들어온 칸만 고치면 됩니다.",
        derivation: [
          "점 하나의 무게는 도착할 때 1이고 시간이 흐르면 λ^{t−T}로 줄어듭니다.",
          "모든 점이 같은 비율로 줄어드므로 합에 λ^{t_n−t_l}을 한 번 곱하면 됩니다.",
        ],
      },
      {
        title: "조밀한 칸과 성긴 칸",
        tex: "D_m=\\frac{C_m}{N(1-\\lambda)},\\qquad D_l=\\frac{C_l}{N(1-\\lambda)}",
        symbols: "N: 전체 칸 수, C_m>1: 조밀 계수, 0<C_l<1: 성긴 계수",
        meaning: "평균 밀도의 몇 배인지로 등급을 가릅니다.",
        derivation: [
          "시각마다 점이 하나씩 오면 모든 무게의 합은 1+λ+λ²+…=1/(1−λ)로 다가갑니다.",
          "이를 N개 칸에 고르게 나눈 값이 평균이고, 거기에 계수를 곱합니다.",
        ],
      },
      {
        title: "점검 간격",
        tex: "\\mathrm{gap}=\\left\\lfloor\\log_\\lambda\\max\\!\\left\\{\\frac{C_l}{C_m},\\frac{N-C_m}{N-C_l}\\right\\}\\right\\rfloor",
        symbols: "N, C_m, C_l, λ: 앞 식과 같은 뜻, 값이 1보다 작으면 1",
        meaning: "칸의 등급이 한 번에 두 단계 바뀌기 전에 점검합니다.",
        derivation: [
          "조밀한 칸이 점 없이 성긴 칸이 되는 데는 log_λ(C_l/C_m)만큼 걸립니다.",
          "성긴 칸이 점을 계속 받아 조밀해지는 데는 log_λ((N−C_m)/(N−C_l))만큼 걸립니다. λ<1이므로 max를 고르면 둘 중 짧은 시간입니다.",
        ],
      },
    ],
    numerical: {
      title: "가로세로 4칸, λ=0.5, Cₘ=3, Cₗ=0.8",
      steps: [
        "칸은 16개이고 무게의 합은 1/(1−0.5)=2로 다가갑니다. 조밀 기준은 3×2/16=0.375, 성긴 기준은 0.8×2/16=0.1입니다.",
        "한 칸에 시각 1과 3에 점이 들어오면 밀도는 1×0.5²+1=1.25로 조밀합니다.",
        "그 뒤 점이 없으면 시각 5에 1.25×0.5²=0.3125가 되어 조밀 기준 아래로 내려갑니다.",
      ],
    },
    parameters: [
      {
        key: "damping",
        effect:
          "작을수록 최근 점만 남고, 1에 가까울수록 옛 점이 오래 남습니다.",
        experiment:
          "0.95와 0.99에서 사라진 무리의 칸이 얼마나 오래 남는지 비교하세요.",
      },
      {
        key: "gridBins",
        effect: "칸이 크면 군집이 붙고, 작으면 칸마다 점이 모자라 끊어집니다.",
        experiment: "꺾인 띠에서 칸 수를 늘려 띠가 끊기는 때를 찾아보세요.",
      },
      {
        key: "upperThreshold",
        effect: "올리면 군집의 중심부만 조밀한 칸으로 남습니다.",
        experiment: "기준을 낮춰 가며 군집 사이가 이어지는지 확인하세요.",
      },
      {
        key: "fraction",
        effect:
          "올리면 군집 둘레에 붙는 중간 칸이 줄고 빈 칸을 더 빨리 지웁니다.",
        experiment: "0.3과 0.9에서 보관한 칸 수를 비교하세요.",
      },
    ],
    complexity: {
      theory: "점마다 O(1), 점검마다 O(칸 수)",
      implementation: "칸을 해시 표로 찾고, 점검 때 남은 칸을 모두 훑습니다.",
      space: "O(남은 칸 수)",
      cost: "차원이 높아지면 칸 수가 기하급수로 늘어, 점이 든 칸만 보관합니다.",
    },
    implementation: [
      "점검 때마다 군집을 처음부터 다시 잇습니다. 원 논문은 등급이 바뀐 칸만 고치지만 군집의 정의는 같습니다.",
      "중간 칸은 맞닿은 군집 가운데 가장 큰 쪽에 붙이고, 거기서 더 넓히지 않습니다.",
      "공간의 범위는 입력 전체에서 미리 읽습니다. 끝없이 이어지는 스트림이라면 범위를 따로 정해야 합니다.",
      "지난 점의 색은 그 점이 든 칸의 지금 소속입니다. 칸이 지워지면 노이즈로 표시합니다.",
    ],
    comparison: [
      {
        other: "DenStream",
        difference:
          "DenStream은 움직이는 미소군집으로, D-Stream은 고정된 칸으로 요약합니다.",
      },
      {
        other: "CLIQUE",
        difference:
          "조밀한 칸을 잇는 점은 같지만, CLIQUE의 칸에는 시간이 없습니다.",
      },
    ],
    references: [
      {
        title:
          "Chen & Tu (2007), Density-Based Clustering for Real-Time Stream Data",
        url: "https://doi.org/10.1145/1281192.1281210",
        note: "밀도 감쇠, 점검 간격, 드문 칸의 제거",
      },
      {
        title: "R stream 패키지 DSC_DStream",
        url: "https://search.r-project.org/CRAN/refmans/stream/html/DSC_DStream.html",
        note: "다른 구현의 매개변수 설명",
      },
    ],
    preset: "blobs",
    experimentDataset: sample("density-stream-shift", 80),
    events: ["insert", "connect", "prune", "decay"],
    advanced: [
      "드문 칸을 지울 때는 밀도가 Cₗ(1−λ^{t−t_g+1})/(N(1−λ))보다 낮은지 봅니다. t_g는 마지막 도착 시각입니다. 갓 생긴 칸에는 느슨하고 오래된 칸에는 엄격한 기준입니다.",
      "한 번 지운 칸은 지운 시각의 1.3배가 지나기 전에는 다시 드문 칸으로 보지 않습니다.",
    ],
  },
  CluStream: {
    purpose:
      "스트림을 작은 요약 여러 개로 줄여 두고, 필요할 때 원하는 기간만 묶습니다. 요약은 더하고 뺄 수 있어서, 지난 요약을 빼면 최근 기간만 남습니다.",
    analogy:
      "계량기의 숫자를 날마다 적어 두면, 오늘 값에서 한 달 전 값을 빼 최근 한 달의 사용량을 알 수 있는 것과 같습니다.",
    operations: [
      {
        title: "미소군집 만들기",
        input: "먼저 온 점",
        calculation: "K-Means로 작은 무리 q개를 만들고 합과 제곱합만 남깁니다.",
        output: "미소군집 q개",
      },
      {
        title: "받아들이거나 새로 만들기",
        input: "새 점, 경계 배수",
        calculation:
          "가장 가까운 미소군집의 경계 안이면 더하고, 밖이면 새 미소군집을 만듭니다.",
        output: "고친 요약",
      },
      {
        title: "자리 비우기",
        input: "q개를 넘은 요약, 최근성 한도 δ",
        calculation:
          "오래 조용한 것이 있으면 지우고, 없으면 가장 가까운 둘을 합칩니다.",
        output: "다시 q개",
      },
      {
        title: "스냅숏 남기기",
        input: "현재 요약, 시각",
        calculation:
          "최근은 촘촘하게, 먼 과거는 드문드문 남도록 골라 저장합니다.",
        output: "피라미드 저장소",
      },
      {
        title: "기간을 골라 묶기",
        input: "현재 요약, 기간, K",
        calculation:
          "기간 시작 전의 요약을 빼고, 남은 미소군집을 무게가 있는 점으로 보아 K-Means를 돌립니다.",
        output: "최근 기간의 군집 K개",
      },
    ],
    equations: [
      {
        title: "더하고 뺄 수 있는 요약",
        tex: "\\mathrm{CF}=\\Bigl(\\sum x^2,\\ \\sum x,\\ \\sum t^2,\\ \\sum t,\\ n\\Bigr),\\quad \\mathrm{CF}_{(t_c-h,\\,t_c]}=\\mathrm{CF}(t_c)-\\mathrm{CF}(t_c-h)",
        symbols: "x: 점, t: 도착 시각, n: 점의 수, t_c: 지금, h: 살펴볼 기간",
        meaning: "원래 점이 없어도 최근 기간의 평균과 퍼짐을 정확히 구합니다.",
        derivation: [
          "모든 성분이 점마다의 합이므로 두 묶음의 요약은 성분끼리 더하면 됩니다.",
          "같은 까닭으로 앞부분의 합을 빼면 뒷부분의 합이 남습니다.",
        ],
      },
      {
        title: "받아들이는 경계",
        tex: "\\lVert x-\\bar x\\rVert\\le t\\sqrt{\\sum_j\\left(\\frac{\\mathrm{CF2}_j}{n}-\\frac{\\mathrm{CF1}_j^2}{n^2}\\right)}",
        symbols: "CF1: 합, CF2: 제곱합, t: 경계 배수, j: 차원 번호",
        meaning: "미소군집의 표준편차 t배 안에 있는 점만 받아들입니다.",
        derivation: [
          "분산은 제곱의 평균에서 평균의 제곱을 뺀 값입니다.",
          "점이 하나뿐이면 분산이 0이므로, 가장 가까운 다른 미소군집까지의 거리를 경계로 씁니다.",
        ],
      },
    ],
    numerical: {
      title: "점 0, 2, 4가 시각 1, 2, 3에 도착한 미소군집",
      steps: [
        "n=3, 합 6, 제곱합 20이므로 평균은 2, 분산은 20/3−4=2.667, 표준편차는 1.633입니다.",
        "경계 배수가 2이면 경계는 3.266입니다. 점 5는 거리 3이라 더하고, 점 6은 거리 4라 새 미소군집이 됩니다.",
        "시각 2의 요약 (n=2, 합 2, 제곱합 4)을 빼면 n=1, 합 4, 제곱합 16이 남습니다. 시각 3에 온 점 4의 요약과 같습니다.",
      ],
    },
    parameters: [
      {
        key: "maxClusters",
        effect: "많으면 요약이 자세하고 기억하는 양이 늘어납니다.",
        experiment:
          "K와 같은 값까지 줄여 서로 다른 무리가 한 요약에 섞이는지 보세요.",
      },
      {
        key: "k",
        effect: "마지막에 묶는 수입니다. 온라인 요약에는 영향이 없습니다.",
        experiment: "K만 바꾸었을 때 미소군집이 그대로인지 확인하세요.",
      },
      {
        key: "maxAge",
        effect: "짧으면 최근 점만 색을 얻습니다.",
        experiment:
          "기간을 전체 길이로 늘려 사라진 무리가 결과에 다시 섞이는지 보세요.",
      },
      {
        key: "scaleCoefficient",
        effect: "작으면 새 미소군집이 자주 생겨 지우기와 합치기가 늘어납니다.",
        experiment: "1과 3에서 합치기 단계의 수를 비교하세요.",
      },
      {
        key: "minSize",
        effect: "작으면 잠시 조용한 무리도 곧 지워집니다.",
        experiment:
          "살펴볼 기간보다 짧게 두면 기간 안의 점도 요약을 잃는지 확인하세요.",
      },
    ],
    complexity: {
      theory: "점마다 O(qd), 합칠 때 O(q²d)",
      implementation: "가장 가까운 쌍은 모든 미소군집 쌍을 비교해 찾습니다.",
      space: "O(qd log T), T: 흐른 시간",
      cost: "점의 수와 상관없이 q와 스냅숏 수가 기억하는 양을 정합니다.",
    },
    implementation: [
      "처음 2q개의 점으로 미소군집을 만듭니다. 원 논문은 이 수를 저장 공간이 허락하는 만큼 크게 둡니다.",
      "최근성은 도착 시각이 정규분포를 따른다고 보고 최근 10점의 시각을 추정합니다. 점이 20개보다 적으면 평균 시각을 씁니다.",
      "스냅숏은 2의 거듭제곱 간격마다 다섯 개씩 남깁니다. 점이 없는 시각에는 남기지 않습니다.",
      "마지막 K-Means는 무게에 비례해 씨앗을 뽑아 다섯 번 돌리고 오차가 가장 작은 것을 씁니다.",
      "지난 점에 색을 칠하려고 각 점이 들어간 미소군집의 번호를 따로 적어 둡니다. 계산에는 쓰지 않습니다.",
    ],
    comparison: [
      {
        other: "DenStream",
        difference:
          "DenStream은 무게를 줄여 과거를 잊고 밀도로 묶습니다. CluStream은 스냅숏을 빼서 기간을 고르고 K-Means로 묶습니다.",
      },
      {
        other: "BIRCH",
        difference:
          "BIRCH의 요약에 도착 시각의 합과 제곱합을 더한 것이 CluStream의 요약입니다.",
      },
    ],
    references: [
      {
        title:
          "Aggarwal, Han, Wang & Yu (2003), A Framework for Clustering Evolving Data Streams",
        url: "https://mail.vldb.org/archives/website/2003/papers/S04P02.pdf",
        note: "미소군집, 피라미드 시간 틀, 오프라인 군집화",
      },
      {
        title: "Data stream clustering",
        url: "https://en.wikipedia.org/wiki/Data_stream_clustering",
        note: "스트림 군집화 개관",
      },
    ],
    preset: "blobs",
    experimentDataset: sample("density-stream-shift", 80),
    events: ["prototype", "insert", "merge", "aggregate", "extract"],
    advanced: [
      "합쳐진 미소군집은 원래 번호를 모두 간직합니다. 그래야 지난 스냅숏에서 어느 요약을 빼야 하는지 알 수 있습니다.",
      "2의 거듭제곱마다 일정 수만 남기므로, 어느 과거 시각이든 그 간격에 견주어 가까운 스냅숏이 있습니다.",
    ],
  },
  "StreamKM++": {
    purpose:
      "스트림을 무게가 있는 대표점 몇 개로 줄인 뒤 K-Means++를 돌립니다. 대표점은 전체의 오차를 비슷하게 흉내 내도록 고르므로, 작은 표본만으로 좋은 중심을 얻습니다.",
    analogy:
      "전국 여론을 알려고 모든 사람에게 묻는 대신, 지역마다 대표를 뽑고 그 지역의 인구만큼 무게를 주어 셈하는 것과 같습니다.",
    operations: [
      {
        title: "블록 채우기",
        input: "들어오는 점, 코어셋 크기 m",
        calculation: "점을 바구니 0에 m개가 될 때까지 모읍니다.",
        output: "꽉 찬 바구니",
      },
      {
        title: "바구니 올리기",
        input: "꽉 찬 바구니",
        calculation:
          "다음 바구니가 비었으면 옮기고, 차 있으면 둘을 합쳐 줄인 뒤 또 다음으로 올립니다.",
        output: "크기 m인 바구니 몇 개",
      },
      {
        title: "코어셋 트리로 줄이기",
        input: "합친 대표점 2m개",
        calculation:
          "오차가 큰 조각을 골라 그 안에서 먼 점을 새 대표로 뽑고 조각을 둘로 나눕니다. 조각이 m개가 되면 멈춥니다.",
        output: "대표점 m개와 무게",
      },
      {
        title: "군집 구하기",
        input: "모든 바구니의 대표점",
        calculation:
          "한 번 더 m개로 줄이고, 무게를 반영한 K-Means++를 다섯 번 돌려 가장 좋은 답을 고릅니다.",
        output: "중심 K개",
      },
    ],
    equations: [
      {
        title: "새 대표를 뽑는 확률",
        tex: "\\Pr[p]=\\frac{\\operatorname{cost}(P_\\ell)}{\\operatorname{cost}(P)}\\cdot\\frac{w_p\\lVert p-q_\\ell\\rVert^2}{\\operatorname{cost}(P_\\ell)}",
        symbols: "P_ℓ: 고른 조각, q_ℓ: 그 조각의 대표, w_p: 점 p의 무게",
        meaning: "지금 대표에서 멀고 무거운 점일수록 잘 뽑힙니다.",
        derivation: [
          "트리를 위에서 아래로 내려오며 자식의 오차에 비례해 길을 고르면 첫 분수의 확률로 조각에 닿습니다.",
          "조각 안에서 거리 제곱에 비례해 뽑으면 조각의 오차가 약분되어 전체에서 직접 뽑은 것과 같은 꼴이 됩니다.",
        ],
      },
      {
        title: "코어셋의 뜻",
        tex: "\\Bigl|\\sum_{s\\in S}w_s\\min_{c\\in C}\\lVert s-c\\rVert^2-\\sum_{p\\in P}\\min_{c\\in C}\\lVert p-c\\rVert^2\\Bigr|\\le\\varepsilon\\sum_{p\\in P}\\min_{c\\in C}\\lVert p-c\\rVert^2",
        symbols:
          "P: 전체 점, S: 대표점, w_s: 대표가 맡은 점의 수, C: 임의의 중심 K개",
        meaning:
          "어떤 중심을 놓아도 대표점으로 잰 오차가 전체 오차와 비슷합니다.",
        derivation: [
          "이 성질이 있으면 대표점에서 좋은 중심은 전체에서도 좋은 중심입니다.",
          "코어셋 둘을 합치면 합집합의 코어셋이 되므로, 합치고 줄이기를 되풀이할 수 있습니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 네 점을 대표점 두 개로",
      steps: [
        "점 0, 1, 10, 11에서 0이 첫 대표로 뽑혔다면 오차는 0+1+100+121=222입니다.",
        "다음 대표가 10이나 11일 확률은 221/222입니다. 11이 뽑히면 조각은 {0, 1}과 {10, 11}입니다.",
        "대표점은 0과 11, 무게는 2씩입니다. 남은 오차는 1+1=2입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "마지막에 구하는 중심의 수입니다. 대표점을 뽑는 과정은 그대로입니다.",
        experiment: "실제 섬의 수보다 작게 두어 어느 섬이 합쳐지는지 보세요.",
      },
      {
        key: "sampleSize",
        effect:
          "크면 대표점의 오차가 실제 오차에 가까워지고 계산이 늘어납니다.",
        experiment: "12와 60에서 두 오차의 차이를 비교하세요.",
      },
    ],
    complexity: {
      theory: "O(dnm)",
      implementation:
        "조각을 나눌 때 그 조각의 점만 다시 비교하므로, 조각이 고르면 줄이기 한 번에 약 m log m번입니다.",
      space: "O(dm log(n/m))",
      cost: "바구니는 많아야 log₂(n/m)+2개입니다.",
    },
    implementation: [
      "점의 번호 순서를 도착 순서로 봅니다.",
      "원 논문은 m을 200K로 둡니다. 여기서는 과정을 볼 수 있도록 훨씬 작게 두어 이론의 오차 보장은 기대할 수 없습니다.",
      "블록이 들어올 때마다 그때까지의 답을 구해 색을 칠합니다. 원래는 답을 물을 때만 계산합니다.",
      "마지막 색은 모든 점을 가장 가까운 중심에 배정한 결과이며, 이 배정은 대표점만 남기는 요약에는 포함되지 않습니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means는 모든 점을 되풀이해 읽고, StreamKM++는 한 번만 읽고 대표점에서 되풀이합니다.",
      },
      {
        other: "CluStream",
        difference:
          "CluStream의 요약은 평균과 퍼짐이고, StreamKM++의 요약은 실제 점입니다. 오래된 점을 잊지 않습니다.",
      },
    ],
    references: [
      {
        title:
          "Ackermann et al. (2012), StreamKM++: A Clustering Algorithm for Data Streams",
        url: "https://doi.org/10.1145/2133803.2184450",
        note: "코어셋 트리와 합치고 줄이기",
      },
      {
        title: "streamDM StreamKM++ 문서",
        url: "https://huawei-noah.github.io/streamDM/docs/StreamKM.html",
        note: "다른 구현의 단계 설명",
      },
      {
        title: "An Empirical Evaluation of k-Means Coresets",
        url: "https://arxiv.org/pdf/2207.00966",
        note: "코어셋의 실제 오차 비교",
      },
    ],
    preset: "five",
    events: ["insert", "aggregate", "merge", "split", "assign", "extract"],
    advanced: [
      "바구니가 차고 비는 모양은 지금까지 온 블록 수를 이진수로 쓴 것과 같습니다.",
      "코어셋 트리의 높이가 log m쯤이면 조각을 찾는 일이 빨라집니다. 한쪽으로 치우친 데이터에서는 더 깊어질 수 있습니다.",
    ],
    experimentParams: { k: 2, sampleSize: 12 },
  },
  "Support Vector Clustering": {
    purpose:
      "점들을 커널 공간의 가장 작은 구로 감싸고, 그 경계를 군집의 윤곽으로 씁니다. 원래 공간으로 되돌리면 구의 표면이 여러 개의 닫힌 곡선으로 나뉘어 임의 모양의 군집을 그립니다.",
    analogy:
      "접힌 종이 위의 점들을 고무막 하나로 감쌉니다. 종이를 다시 펼치면 막의 자국이 여러 개의 울타리로 보입니다.",
    operations: [
      {
        title: "커널 공간으로 옮기기",
        input: "점 전체, 커널 계수 q",
        calculation: "점 사이의 거리를 가우시안 커널 값으로 바꿉니다.",
        output: "커널 행렬",
      },
      {
        title: "가장 작은 구 찾기",
        input: "커널 행렬, 이상치 비율 p",
        calculation:
          "조건을 가장 크게 어긴 두 점의 가중치를 주고받는 일을 되풀이합니다.",
        output: "점별 가중치 β",
      },
      {
        title: "점의 역할 읽기",
        input: "β와 상한 C",
        calculation:
          "β가 0이면 안쪽, 0과 C 사이면 경계 위, C에 닿으면 경계 위이거나 바깥입니다.",
        output: "서포트 벡터와 노이즈",
      },
      {
        title: "선분으로 잇기",
        input: "노이즈가 아닌 점",
        calculation:
          "두 점을 잇는 선분이 구를 벗어나지 않으면 연결하고, 연결된 점을 모읍니다.",
        output: "군집",
      },
    ],
    equations: [
      {
        title: "가장 작은 구의 쌍대 문제",
        tex: "\\max_\\beta\\ \\sum_j\\beta_jK(x_j,x_j)-\\sum_{i,j}\\beta_i\\beta_jK(x_i,x_j),\\quad 0\\le\\beta_j\\le C,\\ \\sum_j\\beta_j=1",
        symbols: "K(x,y)=exp(−q‖x−y‖²), C=1/(np), p: 이상치 비율의 상한",
        meaning: "구의 중심은 β로 무게를 준 점들의 평균입니다.",
        derivation: [
          "반지름 제곱과 벗어난 양의 벌점을 줄이는 문제에 라그랑주 승수를 넣고 중심과 반지름을 없애면 이 식이 됩니다.",
          "가우시안 커널에서는 K(x, x)=1이라 첫 항이 상수입니다. 남은 이차식을 줄이면 됩니다.",
          "구 밖의 점은 β=C이고 합이 1이므로, 그 수는 1/C=np를 넘지 못합니다.",
        ],
      },
      {
        title: "중심까지의 거리",
        tex: "R^2(x)=1-2\\sum_j\\beta_jK(x_j,x)+\\sum_{i,j}\\beta_i\\beta_jK(x_i,x_j)",
        symbols: "R(x): 커널 공간에서 x와 구의 중심 사이의 거리",
        meaning: "R(x)가 서포트 벡터의 값과 같은 자리가 군집의 윤곽입니다.",
        derivation: [
          "중심이 Σβⱼφ(xⱼ)이므로 ‖φ(x)−중심‖²을 전개합니다.",
          "내적을 모두 커널로 바꾸면 φ를 직접 계산하지 않아도 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "거리 1인 두 점, p=0",
      steps: [
        "대칭이므로 β는 0.5씩입니다. q=1이면 K=e^{−1}=0.3679이고 반지름 제곱은 (1−K)/2=0.316입니다.",
        "경계에서 Σβ K는 (1+K)/2=0.684입니다. 가운데 점에서는 e^{−1/4}=0.7788로 더 크므로 구 안입니다. 두 점은 한 군집입니다.",
        "q=4이면 경계 값이 0.509, 가운데 값이 e^{−1}=0.368입니다. 가운데가 구 밖이라 군집이 둘로 갈라집니다.",
      ],
    },
    parameters: [
      {
        key: "gamma",
        effect:
          "q를 키우면 윤곽이 점에 달라붙고 군집 수가 늘어나는 경향이 있습니다.",
        experiment:
          "작은 값에서 시작해 두 배씩 늘리며 윤곽이 갈라지는 순간을 찾아보세요.",
      },
      {
        key: "fraction",
        effect: "올리면 일부 점을 밖에 두고 더 매끄러운 윤곽을 얻습니다.",
        experiment: "겹치는 군집에서 0.02와 0.2의 윤곽을 비교하세요.",
      },
    ],
    complexity: {
      theory: "최적화는 데이터에 따라 O(n²) 안팎, 연결 검사는 O(n²s)",
      implementation:
        "이미 군집에 든 점은 다시 검사하지 않고, 선분의 가운데부터 보아 끊긴 선을 일찍 버립니다.",
      space: "커널 행렬 O(n²)",
      cost: "s는 서포트 벡터 수입니다. 선분마다 20곳에서 s번씩 커널을 계산합니다.",
    },
    implementation: [
      "가중치 두 개를 골라 정확히 푸는 순차 최소 최적화를 씁니다. 가장 크게 어긋난 정도가 10⁻⁷보다 작아지면 멈춥니다.",
      "구 밖의 점은 노이즈로 둡니다. 원 논문은 가까운 군집에 붙이는 방법도 제시합니다.",
      "윤곽은 격자에서 값을 구해 이은 그림이며, 군집은 윤곽이 아니라 선분 검사로 정합니다.",
      "p가 1/n 이하이면 어떤 점도 밖에 둘 수 없습니다.",
    ],
    comparison: [
      {
        other: "Spectral Clustering",
        difference:
          "둘 다 가우시안 커널에서 출발하지만, SVC는 군집 수를 정하지 않고 윤곽이 갈라진 대로 읽습니다.",
      },
      {
        other: "DENCLUE",
        difference:
          "DENCLUE는 모든 점을 더한 밀도의 등고선을, SVC는 서포트 벡터만 더한 값의 등고선을 씁니다.",
      },
    ],
    references: [
      {
        title:
          "Ben-Hur, Horn, Siegelmann & Vapnik (2001), Support Vector Clustering",
        url: "https://jmlr.org/papers/v2/horn01a.html",
        note: "쌍대 문제, 윤곽, 선분 연결 검사",
      },
      {
        title: "저자들의 NIPS 2000 논문",
        url: "https://proceedings.neurips.cc/paper_files/paper/2000/file/14cfdb59b5bda1fc245aadae15b1984a-Paper.pdf",
        note: "초기 제안",
      },
    ],
    preset: "blobs",
    events: ["move", "extract", "connect", "finish"],
    advanced: [
      "가우시안 커널에서는 이 문제의 해가 단일 클래스 SVM의 해와 같습니다. 가중치의 합을 맞추는 배율만 다릅니다.",
      "윤곽 안쪽이 이어져 있어도 두 점 사이 선분은 밖으로 나갈 수 있습니다. 그래서 직접 이어지지 않은 점도 다른 점을 거쳐 같은 군집이 됩니다.",
    ],
    experimentParams: { gamma: 30, fraction: 0 },
  },
};
