import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";

export const fuzzyLessons = {
  "Gustafson–Kessel": {
    purpose:
      "군집마다 거리 재는 자를 달리해 타원 모양을 나눕니다. 소속은 퍼지 C-평균처럼 여러 군집에 나뉘어 있습니다.",
    analogy:
      "강을 따라 늘어선 마을은 강 방향으로 1km를 가깝게 느끼고, 강을 건너는 1km는 멀게 느낍니다. 마을마다 그 마을의 지형에 맞는 자를 쓰는 셈입니다.",
    operations: [
      {
        title: "중심 옮기기",
        input: "소속도",
        calculation: "소속도의 m제곱을 무게로 점의 평균을 냅니다.",
        output: "군집 중심",
      },
      {
        title: "퍼진 모양 재기",
        input: "중심, 소속도",
        calculation: "같은 무게로 공분산을 구합니다.",
        output: "퍼지 공분산 F",
      },
      {
        title: "자 만들기",
        input: "F",
        calculation:
          "F의 역행렬을 쓰되, 부피가 1이 되도록 크기를 맞춥니다. 길게 뻗은 쪽의 거리는 짧게, 좁은 쪽의 거리는 길게 재집니다.",
        output: "군집별 거리",
      },
      {
        title: "소속도 나누기",
        input: "군집별 거리",
        calculation:
          "가까운 군집에 큰 몫을 줍니다. 한 점의 몫을 모두 더하면 1입니다.",
        output: "새 소속도",
      },
    ],
    equations: [
      {
        title: "줄이려는 값",
        tex: "J=\\sum_{i}\\sum_{j}u_{ij}^{m}\\,(x_i-v_j)^{\\top}A_j(x_i-v_j),\\qquad \\det A_j=1",
        symbols:
          "uᵢⱼ: 점 i가 군집 j에 속한 정도, vⱼ: 중심, Aⱼ: 군집 j의 자, m: 퍼지 지수",
        meaning: "퍼지 C-평균의 거리에 군집별 자를 넣은 식입니다.",
        derivation: [
          "Aⱼ를 자유롭게 두면 0에 가깝게 줄여 J를 없앨 수 있습니다.",
          "그래서 det Aⱼ를 고정해 부피는 그대로 두고 모양만 바꾸게 합니다.",
        ],
      },
      {
        title: "가장 알맞은 자",
        tex: "A_j=(\\det F_j)^{1/d}F_j^{-1},\\qquad F_j=\\frac{\\sum_i u_{ij}^{m}(x_i-v_j)(x_i-v_j)^{\\top}}{\\sum_i u_{ij}^{m}}",
        symbols: "Fⱼ: 퍼지 공분산, d: 차원",
        meaning: "점이 많이 퍼진 방향의 거리를 줄여 잽니다.",
        derivation: [
          "det Aⱼ = 1 조건을 라그랑주 승수로 붙여 Aⱼ로 미분합니다.",
          "0으로 두면 Aⱼ는 Fⱼ⁻¹에 비례합니다.",
          "비례 상수는 det Aⱼ = 1에서 (det Fⱼ)^(1/d)로 정해집니다.",
        ],
      },
    ],
    numerical: {
      title: "가로로 긴 네 점",
      steps: [
        "점 (4,0), (−4,0), (0,2), (0,−2)의 무게가 같으면 중심은 (0,0)입니다.",
        "F는 가로 분산 (16+16)/4 = 8, 세로 분산 (4+4)/4 = 2입니다. √det F = 4입니다.",
        "A는 가로 4/8 = 0.5, 세로 4/2 = 2이고 둘을 곱하면 1입니다.",
        "(4,0)의 거리 제곱은 16에서 8로, (0,2)는 4에서 8로 바뀝니다. 네 점이 모두 같은 거리에 놓입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "타원의 수입니다.",
        experiment: "K를 2로 줄여 나란한 두 타원이 하나로 합쳐지는지 보세요.",
      },
      {
        key: "fuzziness",
        effect: "크면 먼 점도 모양을 재는 데 끼어들어 타원이 둥글어집니다.",
        experiment: "1.2와 3에서 타원의 길쭉한 정도를 비교해 보세요.",
      },
      {
        key: "warmIterations",
        effect: "둥근 거리로 먼저 자리를 잡는 횟수입니다.",
        experiment: "0으로 두고 시드를 바꿔 결과가 달라지는지 보세요.",
      },
      {
        key: "iterations",
        effect: "소속도가 멈추기 전에 끝낼 한도입니다.",
        experiment: "3으로 줄이면 타원이 아직 덜 기울어 있습니다.",
      },
    ],
    complexity: {
      theory: "O(TK(nd²+d³))",
      implementation: "공분산마다 고윳값 분해를 한 번 합니다.",
      space: "O(nK+Kd²)",
      cost: "차원이 크면 공분산을 재고 뒤집는 일이 가장 무겁습니다.",
    },
    implementation: [
      "모든 군집의 부피를 1로 둡니다. 원 논문은 군집마다 부피를 정해 줄 수 있게 합니다.",
      "점이 한 직선에 놓이면 F를 뒤집을 수 없습니다. 바부슈카 등(2002)처럼 고윳값의 비를 10¹⁵ 아래로 막습니다.",
      "점이 모두 겹친 군집은 둥근 거리로 돌아갑니다.",
    ],
    comparison: [
      {
        other: "Fuzzy C-Means",
        difference:
          "퍼지 C-평균은 모든 군집을 둥근 거리로 재므로, 나란한 긴 타원의 끝부분을 옆 군집에 넣곤 합니다.",
      },
      {
        other: "Gath–Geva",
        difference:
          "가트–게바는 모양에 더해 크기와 몫까지 맞춥니다. 대신 시작 자리에 더 민감합니다.",
      },
    ],
    references: [
      {
        title:
          "Gustafson & Kessel (1979), Fuzzy clustering with a fuzzy covariance matrix",
        url: "https://doi.org/10.1109/CDC.1978.268028",
        note: "원 논문",
      },
      {
        title:
          "Babuška, van der Veen & Kaymak (2002), Improved covariance estimation for Gustafson-Kessel clustering",
        url: "https://research.tudelft.nl/en/publications/improved-covariance-estimation-for-gustafson-kessel-clustering/",
        note: "고윳값의 비를 막는 방법",
      },
      {
        title: "fclust의 FKM.gk",
        url: "https://search.r-project.org/CRAN/refmans/fclust/html/FKM.gk.html",
        note: "식을 맞춰 본 구현",
      },
    ],
    preset: "anisotropic",
    events: ["initialize", "assign", "maximization", "finish"],
    advanced: [
      "중심, 자, 소속도는 저마다 나머지를 고정했을 때의 최적해라서 목적함수가 늘지 않습니다. 도착점이 전체 최적이라는 뜻은 아닙니다.",
      "부피가 같다는 조건 때문에 큰 군집과 작은 군집이 섞이면 경계가 작은 쪽에서 큰 쪽으로 밀립니다.",
    ],
  },
  "Gath–Geva": {
    purpose:
      "크기, 밀도, 모양이 모두 다른 군집을 나눕니다. 군집마다 정규분포를 두고, 그럴듯하지 않은 만큼 거리를 크게 잽니다.",
    analogy:
      "넓은 들판과 작은 화분을 견줄 때 같은 1m라도 뜻이 다릅니다. 들판에서는 가까운 거리이고 화분에서는 한참 바깥입니다.",
    operations: [
      {
        title: "시작 자리 잡기",
        input: "점 전체, K",
        calculation: "퍼지 C-평균을 몇 번 돌립니다.",
        output: "첫 소속도",
      },
      {
        title: "중심과 모양",
        input: "소속도",
        calculation: "소속도의 m제곱을 무게로 평균과 공분산을 구합니다.",
        output: "중심 v, 공분산 F",
      },
      {
        title: "몫",
        input: "소속도",
        calculation: "군집이 가진 무게가 전체 무게에서 차지하는 비율입니다.",
        output: "몫 P",
      },
      {
        title: "지수 거리",
        input: "v, F, P",
        calculation:
          "넓이 √det F를 몫으로 나누고, 중심에서 벗어난 만큼 지수로 키웁니다.",
        output: "군집별 거리와 새 소속도",
      },
    ],
    equations: [
      {
        title: "지수 거리",
        tex: "d_{ij}^{2}=\\frac{\\sqrt{\\det F_j}}{P_j}\\exp\\!\\Big(\\tfrac12(x_i-v_j)^{\\top}F_j^{-1}(x_i-v_j)\\Big)",
        symbols: "Fⱼ: 퍼지 공분산, Pⱼ: 군집 j의 몫, vⱼ: 중심",
        meaning:
          "몫을 곱한 정규분포 밀도의 역수입니다. 밀도가 높을수록 거리가 짧습니다.",
        derivation: [
          "정규분포 밀도는 exp(−½q)/√det F에 비례합니다. q는 중심에서 벗어난 정도입니다.",
          "몫 Pⱼ를 곱하고 뒤집으면 식의 오른쪽이 됩니다.",
        ],
      },
      {
        title: "소속도",
        tex: "u_{ij}=\\frac{d_{ij}^{-2/(m-1)}}{\\sum_h d_{ih}^{-2/(m-1)}}",
        symbols: "m: 퍼지 지수, h: 모든 군집",
        meaning: "m = 2이면 정규혼합모형의 소속 확률과 같은 식입니다.",
        derivation: [
          "m = 2이면 지수가 −2이므로 1/d²를 전체 합으로 나눈 값입니다.",
          "1/d²는 몫을 곱한 밀도이므로 베이즈 정리의 식과 같아집니다.",
          "다만 중심과 공분산을 잴 때는 u 대신 u²를 무게로 써 혼합모형과 답이 달라집니다.",
        ],
      },
    ],
    numerical: {
      title: "두 군집의 한가운데 있는 점",
      steps: [
        "작은 군집은 중심 (0,0), F는 단위행렬, 몫 0.2입니다. 큰 군집은 중심 (4,0), F는 그 4배, 몫 0.8입니다.",
        "점 (2,0)은 두 중심에서 똑같이 2만큼 떨어져 있습니다. 벗어난 정도는 작은 쪽 4, 큰 쪽 4/4 = 1입니다.",
        "거리는 작은 쪽 (1/0.2)·e² ≈ 36.95, 큰 쪽 (4/0.8)·e^0.5 ≈ 8.24입니다.",
        "m = 2이면 작은 군집의 몫은 1/(1+36.95/8.24) ≈ 0.18입니다. 점은 큰 군집으로 갑니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "군집 수입니다. 많으면 작은 조각에 좁은 분포가 붙습니다.",
        experiment: "K를 4로 늘려 큰 무리가 둘로 갈라지는지 보세요.",
      },
      {
        key: "fuzziness",
        effect: "크면 거리의 큰 차이가 소속도에서는 누그러집니다.",
        experiment: "1.5와 3에서 경계 근처의 색을 비교해 보세요.",
      },
      {
        key: "warmIterations",
        effect: "지수 거리로 넘어가기 전에 자리를 잡는 횟수입니다.",
        experiment: "0으로 두고 시드를 여러 번 바꿔 보세요.",
      },
      {
        key: "iterations",
        effect: "소속도가 멈추기 전에 끝낼 한도입니다.",
        experiment: "한 번만 돌려 둥근 거리에서 무엇이 바뀌는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(TK(nd²+d³))",
      implementation: "공분산마다 촐레스키 분해를 한 번 합니다.",
      space: "O(nK+Kd²)",
      cost: "한 번의 비용은 구스타프슨–케셀과 같습니다.",
    },
    implementation: [
      "원 논문은 시작 단계의 소속도와 최대우도 단계의 소속 확률을 따로 씁니다. 여기서는 R 패키지 ppclust처럼 평균, 공분산, 몫을 모두 u의 m제곱으로 잽니다.",
      "K를 하나씩 늘리며 부피와 밀도로 군집 수를 고르는 절차는 넣지 않았습니다.",
      "지수는 금방 넘치므로 거리는 로그로 계산합니다.",
      "분산이 전체 평균 분산의 만분의 일보다 작아지지 않게 막아, 한 점으로 쪼그라드는 일을 피합니다.",
    ],
    comparison: [
      {
        other: "GMM",
        difference:
          "정규혼합모형은 가능도를 높이는 방향으로만 움직입니다. 가트–게바는 확신이 큰 점에 더 큰 무게를 주며, 줄어드는 목적함수가 보장되지 않습니다.",
      },
      {
        other: "Gustafson–Kessel",
        difference:
          "구스타프슨–케셀은 모양만 맞추고 부피는 같다고 봅니다. 가트–게바는 부피와 몫도 맞춥니다.",
      },
    ],
    references: [
      {
        title: "Gath & Geva (1989), Unsupervised optimal fuzzy clustering",
        url: "https://doi.org/10.1109/34.192473",
        note: "원 논문",
      },
      {
        title: "ppclust의 gg",
        url: "https://search.r-project.org/CRAN/refmans/ppclust/html/gg.html",
        note: "식을 맞춰 본 구현",
      },
    ],
    preset: "density",
    events: ["initialize", "assign", "maximization", "finish"],
    advanced: [
      "정규분포 밀도의 상수 (2π)^(d/2)는 모든 군집에 똑같이 곱해지므로 소속도에 영향이 없습니다.",
      "몫을 고칠 때 목적함수를 줄이는 값은 군집별 비용의 제곱근에 비례합니다. 이 방법은 무게의 비율을 쓰므로 목적함수가 늘 수 있고, 그래서 소속도의 변화로 멈춥니다.",
    ],
  },
  "Fuzzy C-Medoids": {
    purpose:
      "실제 점을 대표로 세우고 소속을 여러 군집에 나눕니다. 평균을 낼 수 없는 자료도 점 사이의 거리만 있으면 다룹니다.",
    analogy:
      "반 평균 점수를 가진 학생은 없을 수 있지만 반장은 반드시 그 반 학생입니다. 친구들과의 거리를 모두 더해 가장 가까운 학생을 반장으로 뽑습니다.",
    operations: [
      {
        title: "거리표 만들기",
        input: "점 전체",
        calculation: "모든 쌍의 거리를 잽니다. 이후에는 이 표만 씁니다.",
        output: "n×n 거리표",
      },
      {
        title: "소속도 나누기",
        input: "대표점까지의 거리",
        calculation: "가까운 대표점에 큰 몫을 줍니다.",
        output: "소속도",
      },
      {
        title: "대표점 다시 뽑기",
        input: "소속도, 거리표",
        calculation:
          "모든 점을 후보로 놓고 소속도로 무게를 준 거리 합이 가장 작은 점을 고릅니다.",
        output: "새 대표점",
      },
      {
        title: "멈추기",
        input: "앞뒤의 대표점",
        calculation: "대표점이 하나도 바뀌지 않으면 끝냅니다.",
        output: "대표점과 소속도",
      },
    ],
    equations: [
      {
        title: "대표점 고르기",
        tex: "v_j=\\operatorname*{arg\\,min}_{p}\\sum_{i}u_{ij}^{m}\\,r(x_i,x_p)",
        symbols: "r: 두 점의 거리, uᵢⱼ: 소속도, p: 후보 점",
        meaning: "그 군집의 점들에서 가장 가까운 실제 점입니다.",
        derivation: [
          "목적함수에서 vⱼ가 나오는 부분은 군집 j의 합뿐입니다.",
          "vⱼ는 데이터의 점이어야 하므로 후보를 모두 넣어 가장 작은 값을 찾습니다.",
        ],
      },
      {
        title: "소속도",
        tex: "u_{ij}=\\frac{r(x_i,v_j)^{-1/(m-1)}}{\\sum_h r(x_i,v_h)^{-1/(m-1)}}",
        symbols: "m: 퍼지 지수, h: 모든 군집",
        meaning: "대표점 자신은 소속도가 정확히 1입니다.",
        derivation: [
          "한 점의 소속도 합이 1이라는 조건에서 목적함수를 줄이면 나옵니다.",
          "거리가 0이면 그 군집이 몫을 모두 가져갑니다.",
        ],
      },
    ],
    numerical: {
      title: "멀리 떨어진 점이 낀 다섯 점, K=1",
      steps: [
        "점 0, 1, 2, 3, 14의 소속도는 모두 1입니다. 평균은 4입니다.",
        "거리 합은 후보 0이 20, 1이 17, 2가 16, 3이 17, 14가 50입니다.",
        "가장 작은 2가 대표점이 됩니다. 평균 4와 달리 점이 모인 곳 안에 있습니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "대표점의 수입니다.",
        experiment: "K를 4로 늘리면 꼬리에 대표점이 생기는지 보세요.",
      },
      {
        key: "metric",
        effect: "점 사이의 거리를 재는 방법입니다.",
        experiment: "두 거리에서 같은 점이 대표로 뽑히는지 보세요.",
      },
      {
        key: "fuzziness",
        effect:
          "크면 다른 군집의 점도 대표점 고르기에 끼어들어 대표점이 가운데로 몰립니다.",
        experiment: "1.2와 3에서 대표점의 위치를 비교해 보세요.",
      },
      {
        key: "runs",
        effect: "적은 반복으로 멈추기 때문에 시작점의 영향이 큽니다.",
        experiment: "1로 줄이고 시드를 바꿔 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²d+TKn²)",
      implementation: "시도마다 같은 거리표를 다시 씁니다.",
      space: "O(n²)",
      cost: "모든 점을 대표점 후보로 재는 단계가 가장 무겁습니다.",
    },
    implementation: [
      "멀리 있는 점을 잘라 내는 강건한 형태와 후보를 줄여 빠르게 하는 형태는 넣지 않았습니다.",
      "두 군집이 같은 점을 대표로 뽑지 못하게 합니다. 군집 번호가 앞선 쪽이 먼저 고릅니다.",
      "비용이 같으면 지금 대표점을 그대로 둡니다.",
    ],
    comparison: [
      {
        other: "PAM",
        difference:
          "PAM은 점을 한 군집에만 넣고 대표점을 하나씩 바꿔 봅니다. 퍼지 C-메도이드는 소속을 나누고 군집마다 대표점을 새로 뽑습니다.",
      },
      {
        other: "Fuzzy C-Means",
        difference:
          "퍼지 C-평균의 중심은 좌표의 평균이라 빈 곳에 놓일 수 있고, 좌표가 없는 자료에는 쓸 수 없습니다.",
      },
    ],
    references: [
      {
        title:
          "Krishnapuram et al. (2001), Low-complexity fuzzy relational clustering algorithms for Web mining",
        url: "https://doi.org/10.1109/91.940971",
        note: "원 논문",
      },
      {
        title: "저자가 공개한 논문 파일",
        url: "https://userpages.cs.umbc.edu/joshi/web-mine/tfs_fcmdd.pdf",
        note: "같은 논문",
      },
      {
        title: "fclust의 FKM.med",
        url: "https://search.r-project.org/CRAN/refmans/fclust/html/FKM.med.html",
        note: "대표점이 겹치지 않게 하는 구현",
      },
    ],
    preset: "blobs",
    events: ["initialize", "assign", "maximization", "finish"],
    advanced: [
      "대표점 후보가 유한하고 바뀔 때마다 목적함수가 줄어들므로 반드시 멈춥니다.",
      "거리에 제곱을 쓰면 멀리 있는 점의 영향이 커집니다. 여기서는 제곱하지 않은 거리를 씁니다.",
    ],
  },
  "Kernel Fuzzy C-Means": {
    purpose:
      "커널로 옮긴 공간에서 퍼지 C-평균을 해 휘어진 군집을 나눕니다. 소속도가 반반인 경계가 직선이 아니라 곡선이 됩니다.",
    analogy:
      "평평한 종이에서는 가위질 한 번으로 못 나누는 무늬도, 종이를 구부려 세우면 곧은 칼질로 나눌 수 있습니다.",
    operations: [
      {
        title: "닮은 정도 재기",
        input: "점 전체, γ",
        calculation:
          "두 점이 가까우면 1, 멀면 0에 다가가는 값을 모든 쌍에 매깁니다.",
        output: "커널 표 K",
      },
      {
        title: "평균까지의 거리",
        input: "K, 소속도",
        calculation:
          "특징 공간의 좌표를 구하지 않고 커널 값만으로 평균과의 거리를 셈합니다.",
        output: "거리 제곱",
      },
      {
        title: "소속도 나누기",
        input: "거리 제곱",
        calculation: "퍼지 C-평균과 같은 비율로 몫을 나눕니다.",
        output: "새 소속도",
      },
      {
        title: "가장 좋은 시도 고르기",
        input: "시작점을 바꾼 여러 풀이",
        calculation: "목적함수가 가장 작은 풀이를 남깁니다.",
        output: "소속도와 경계",
      },
    ],
    equations: [
      {
        title: "특징 공간의 거리",
        tex: "d_{ij}^{2}=K_{ii}-2\\sum_h a_{hj}K_{hi}+\\sum_h\\sum_l a_{hj}a_{lj}K_{hl},\\qquad a_{hj}=\\frac{u_{hj}^{m}}{\\sum_l u_{lj}^{m}}",
        symbols:
          "K: 커널 값, aₕⱼ: 점 h가 군집 j의 평균에서 차지하는 비중, uₕⱼ: 소속도",
        meaning: "점 i와 군집 j의 평균 사이 거리의 제곱입니다.",
        derivation: [
          "평균은 옮긴 점 φ(xₕ)를 비중 aₕⱼ로 더한 것입니다.",
          "‖φ(xᵢ)−평균‖²을 펼치면 내적만 남습니다.",
          "내적 φ(x)·φ(y)를 커널 값으로 바꾸면 식이 됩니다.",
        ],
      },
      {
        title: "가우시안 커널",
        tex: "K_{hi}=\\exp(-\\gamma\\lVert x_h-x_i\\rVert^2)",
        symbols: "γ: 커널 폭, xₕ, xᵢ: 두 점",
        meaning: "가까운 점끼리만 서로 닮았다고 봅니다.",
        derivation: [
          "자기 자신과의 값은 1입니다.",
          "γ가 크면 조금만 떨어져도 0에 가까워집니다.",
        ],
      },
    ],
    numerical: {
      title: "점 a, b로 이뤄진 군집",
      steps: [
        "K(a,b) = 0.5이고 두 점의 무게가 같으면 평균의 길이 제곱은 (1+1+2·0.5)/4 = 0.75입니다.",
        "a와 평균 사이의 거리 제곱은 1 − 2·(1+0.5)/2 + 0.75 = 0.25입니다.",
        "K(x,a) = 0.5, K(x,b) = 0.25인 점 x는 1 − 2·0.375 + 0.75 = 1입니다.",
      ],
    },
    parameters: [
      {
        key: "gamma",
        effect:
          "크면 경계가 잘게 휘고, 작으면 보통의 퍼지 C-평균에 가까워집니다.",
        experiment: "1, 20, 200에서 경계의 모양을 비교해 보세요.",
      },
      {
        key: "k",
        effect: "특징 공간에 둘 평균의 수입니다.",
        experiment: "K를 3으로 늘려 어느 초승달이 잘리는지 보세요.",
      },
      {
        key: "fuzziness",
        effect: "크면 소속도가 고르게 퍼집니다.",
        experiment: "1.2와 3에서 경계 가까이의 색을 비교해 보세요.",
      },
      {
        key: "runs",
        effect: "시작점을 바꿔 푸는 횟수입니다.",
        experiment: "1로 줄이고 시드를 바꿔 보세요.",
      },
    ],
    complexity: {
      theory: "O(n²d+TKn²)",
      implementation: "시도마다 같은 커널 표를 다시 씁니다.",
      space: "O(n²)",
      cost: "점이 두 배면 반복마다 네 배의 계산이 듭니다.",
    },
    implementation: [
      "평균을 커널로 옮긴 공간에 두는 형태(KFCM-K)입니다. 중심을 원래 좌표에 두는 형태(KFCM-F)는 넣지 않았습니다.",
      "가우시안 커널만 씁니다. γ는 자동으로 정하지 않습니다.",
      "특징 공간의 평균을 원래 좌표로 되돌리는 근사는 하지 않으므로 중심을 그리지 않습니다.",
    ],
    comparison: [
      {
        other: "Kernel K-Means",
        difference:
          "커널 K-평균은 점을 한 군집에만 넣습니다. 커널 퍼지 C-평균은 경계 근처의 점을 나눠 줍니다.",
      },
      {
        other: "Fuzzy C-Means",
        difference:
          "퍼지 C-평균의 경계는 두 중심의 한가운데를 지나는 직선입니다.",
      },
    ],
    references: [
      {
        title:
          "Graves & Pedrycz (2010), Kernel-based fuzzy clustering and fuzzy clustering: A comparative experimental study",
        url: "https://doi.org/10.1016/j.fss.2009.10.021",
        note: "KFCM-F와 KFCM-K의 비교",
      },
      {
        title:
          "Zhang & Chen (2004), A novel kernelized fuzzy C-means algorithm with application in medical image segmentation",
        url: "https://doi.org/10.1016/j.artmed.2004.01.012",
        note: "중심을 원래 공간에 두는 다른 형태",
      },
    ],
    preset: "moons",
    events: ["initialize", "assign", "maximization", "finish"],
    advanced: [
      "커널을 보통의 내적으로 바꾸면 퍼지 C-평균과 똑같은 계산이 됩니다.",
      "퍼지 C-평균보다 언제나 나은 것은 아닙니다. 그레이브스와 페드리치는 대부분의 자료에서 차이가 작고 커널 폭에 민감하다고 보고했습니다.",
    ],
  },
  "Noise Clustering": {
    purpose:
      "어느 군집에도 가깝지 않은 점을 잡음 군집에 맡깁니다. 멀리 떨어진 점이 중심을 끌어당기지 못합니다.",
    analogy:
      "모둠을 나눌 때 어디에도 어울리지 않는 사람을 억지로 넣지 않고 ‘기타’ 칸을 하나 두는 것과 같습니다. 기타 칸은 누구에게나 똑같이 멉니다.",
    operations: [
      {
        title: "잡음 거리 정하기",
        input: "점과 중심의 거리, λ",
        calculation: "모든 거리 제곱의 평균에 λ를 곱합니다.",
        output: "잡음 거리 δ",
      },
      {
        title: "소속도 나누기",
        input: "중심까지의 거리, δ",
        calculation:
          "잡음 군집을 거리 δ에 있는 군집 하나로 보고 몫을 함께 나눕니다.",
        output: "군집별 몫과 잡음의 몫",
      },
      {
        title: "중심 옮기기",
        input: "잡음을 뺀 소속도",
        calculation:
          "소속도의 m제곱을 무게로 평균을 냅니다. 잡음의 몫이 큰 점은 무게가 작습니다.",
        output: "새 중심",
      },
      {
        title: "잡음 가리기",
        input: "마지막 소속도",
        calculation: "잡음의 몫이 가장 큰 점을 잡음으로 둡니다.",
        output: "군집과 잡음",
      },
    ],
    equations: [
      {
        title: "잡음 군집을 더한 목적함수",
        tex: "J=\\sum_i\\sum_{j}u_{ij}^{m}d_{ij}^{2}+\\delta^2\\sum_i u_{i*}^{m},\\qquad u_{i*}=1-\\sum_j u_{ij}",
        symbols: "dᵢⱼ: 점과 중심의 거리, δ: 잡음 거리, uᵢ*: 잡음의 몫",
        meaning: "점을 군집에 넣지 않는 값이 δ²입니다.",
        derivation: [
          "퍼지 C-평균에 중심이 없는 군집을 하나 더합니다.",
          "그 군집까지의 거리는 어느 점에서나 δ입니다.",
        ],
      },
      {
        title: "소속도와 잡음 거리",
        tex: "u_{ij}=\\frac{d_{ij}^{-2/(m-1)}}{\\sum_h d_{ih}^{-2/(m-1)}+\\delta^{-2/(m-1)}},\\qquad \\delta^2=\\frac{\\lambda}{nK}\\sum_i\\sum_j d_{ij}^2",
        symbols: "λ: 잡음 거리 계수, n: 점의 수, K: 군집 수",
        meaning:
          "모든 중심에서 멀어지면 분모에 δ 항만 남아 소속도가 0으로 갑니다.",
        derivation: [
          "몫의 합이 1이라는 조건에서 J를 uᵢⱼ로 미분해 0으로 둡니다.",
          "δ를 고정해 두면 자료의 단위에 따라 뜻이 달라지므로 평균 거리에 맞춥니다.",
        ],
      },
    ],
    numerical: {
      title: "중심 둘, δ² = 4, m = 2",
      steps: [
        "가까운 점의 거리 제곱이 1과 4이면 역수는 1, 0.25이고 잡음은 1/4 = 0.25입니다.",
        "합 1.5로 나누면 몫은 0.667, 0.167, 잡음 0.167입니다.",
        "먼 점의 거리 제곱이 100과 64이면 역수는 0.01, 0.0156, 잡음 0.25입니다.",
        "잡음의 몫이 0.25/0.2756 ≈ 0.907이므로 이 점은 잡음입니다.",
      ],
    },
    parameters: [
      {
        key: "lambda",
        effect: "작을수록 잡음 거리가 짧아져 더 많은 점이 잡음이 됩니다.",
        experiment: "0.05와 1에서 잡음 점의 수를 비교해 보세요.",
      },
      {
        key: "epsilon",
        effect: "0보다 크면 잡음 거리를 이 값으로 고정합니다.",
        experiment: "0.1로 고정하고 원의 크기가 그대로인지 보세요.",
      },
      {
        key: "k",
        effect: "잡음을 뺀 군집 수입니다.",
        experiment: "K를 4로 늘려 먼 점들 사이에 중심이 생기는지 보세요.",
      },
      {
        key: "fuzziness",
        effect: "크면 잡음 점의 영향이 조금 더 남습니다.",
        experiment: "1.3과 3에서 중심의 위치를 비교해 보세요.",
      },
      {
        key: "runs",
        effect: "시작 중심이 먼 점에 놓이면 거기 머물 수 있어 여러 번 풉니다.",
        experiment: "1로 줄이고 시드를 바꿔 보세요.",
      },
    ],
    complexity: {
      theory: "O(TnKd)",
      implementation: "시도 횟수만큼 되풀이합니다.",
      space: "O(nK)",
      cost: "퍼지 C-평균에 군집을 하나 더한 만큼입니다.",
    },
    implementation: [
      "시작 중심은 서로 떨어진 점에서 고릅니다. 시도마다 δ가 달라서, 가장 작은 δ 하나로 다시 잰 목적함수로 견줍니다.",
      "δ를 매번 새로 정하면 목적함수가 늘 수도 있습니다. δ를 고정하면 늘지 않습니다.",
      "점이 모두 중심과 겹쳐 평균 거리가 0이면 δ를 1로 둡니다.",
    ],
    comparison: [
      {
        other: "Fuzzy C-Means",
        difference:
          "퍼지 C-평균은 몫의 합이 반드시 1이라, 아주 먼 점도 군집들에 똑같이 나뉘어 중심을 끌어당깁니다.",
      },
      {
        other: "Possibilistic C-Means",
        difference:
          "가능성 C-평균은 합이 1이라는 조건을 없앱니다. 잡음 군집화는 조건을 지키고 잡음이라는 자리를 더합니다.",
      },
      {
        other: "Gaussian–Uniform Mixture",
        difference: "잡음을 일정한 거리가 아니라 고른 밀도의 분포로 둡니다.",
      },
    ],
    references: [
      {
        title:
          "Davé (1991), Characterization and detection of noise in clustering",
        url: "https://doi.org/10.1016/0167-8655(91)90002-4",
        note: "원 논문",
      },
      {
        title: "fclust의 FKM.noise",
        url: "https://search.r-project.org/CRAN/refmans/fclust/html/FKM.noise.html",
        note: "잡음 거리를 고정하는 구현",
      },
    ],
    preset: "outliers",
    events: ["initialize", "assign", "maximization", "finish"],
    advanced: [
      "δ를 끝없이 키우면 잡음의 몫이 0이 되어 퍼지 C-평균과 같아집니다.",
      "K = 1이면 m = 2일 때 소속도는 1/(1+d²/δ²)입니다. 가능성 C-평균의 식과 같습니다.",
    ],
  },
} satisfies Record<MoreId<"fuzzy">, Lesson>;
