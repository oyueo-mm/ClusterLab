import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { gridProjectedLessons } from "./grid-2";
export const gridLessons = {
  STING: {
    purpose:
      "격자 칸의 통계만 보고 촘촘한 칸을 이어 군집을 찾습니다. 칸의 통계를 층층이 쌓아 두고 위에서부터 가망 없는 칸을 버리므로, 한 번 만든 통계로 여러 조건을 빠르게 물을 수 있습니다.",
    analogy:
      "인구가 몰린 동네를 찾을 때 시·도 통계를 먼저 보고, 사람이 거의 없는 지역은 그 아래 읍·면 통계를 펼치지 않는 것과 같습니다.",
    operations: [
      {
        title: "맨 아래층 통계",
        input: "점의 좌표, 격자 깊이",
        calculation:
          "평면을 정사각형 칸으로 나누고 칸마다 점 수, 평균, 표준편차, 최솟값, 최댓값을 구합니다.",
        output: "맨 아래층의 칸별 통계",
      },
      {
        title: "위층 통계",
        input: "아래층 네 칸의 통계",
        calculation:
          "점을 다시 읽지 않고 네 칸의 통계만 합쳐 부모 칸의 통계를 계산합니다.",
        output: "꼭대기까지 쌓인 통계 계층",
      },
      {
        title: "위에서 아래로 거르기",
        input: "통계 계층, 기준 밀도",
        calculation:
          "점이 모두 한 칸에 몰려도 기준 밀도에 못 미치는 칸은 버리고, 남은 칸의 자식만 검사합니다.",
        output: "기준 밀도를 넘는 맨 아래층 칸",
      },
      {
        title: "영역 잇기",
        input: "남은 칸, 살피는 거리 d",
        calculation:
          "칸 중심에서 d 안에 있는 칸들의 평균 밀도가 기준을 넘으면, 그 안의 남은 칸을 같은 영역에 넣고 차례로 반복합니다.",
        output: "이어진 영역과 노이즈",
      },
    ],
    equations: [
      {
        title: "부모 칸의 통계",
        tex: "n=\\sum_i n_i,\\quad m=\\frac{\\sum_i n_i m_i}{n},\\quad s^2=\\frac{\\sum_i n_i(s_i^2+m_i^2)}{n}-m^2",
        symbols: "nᵢ, mᵢ, sᵢ: 자식 칸 i의 점 수, 평균, 표준편차",
        meaning: "원래 점 없이 자식 네 칸의 통계만으로 정확한 값을 얻습니다.",
        derivation: [
          "자식 칸의 값 합은 nᵢmᵢ이므로 모두 더해 n으로 나누면 부모의 평균입니다.",
          "자식 칸의 제곱 합은 nᵢ(sᵢ²+mᵢ²)입니다.",
          "제곱의 평균에서 평균의 제곱을 빼면 부모의 분산입니다.",
        ],
      },
      {
        title: "둘레를 살피는 거리",
        tex: "d=\\max\\left(l,\\sqrt{\\frac{f}{c\\pi}}\\right)",
        symbols:
          "l: 맨 아래 칸의 한 변, c: 기준 밀도, f: 원 안에 기대하는 점 수",
        meaning:
          "기준 밀도일 때 점이 f개쯤 들어가는 원의 반지름이며, 칸 하나보다 작아지지 않습니다.",
        derivation: [
          "반지름 d인 원의 넓이는 πd²입니다.",
          "밀도가 c이면 원 안의 점은 cπd²개입니다.",
          "이를 f와 같게 놓으면 d=√(f/(cπ))입니다.",
        ],
      },
    ],
    numerical: {
      title: "점 네 개, 4×4칸",
      steps: [
        "점 (0, 0), (0.5, 0.5), (1.5, 0.5), (4, 4)를 한 변이 1인 칸 16개에 나눕니다. 첫 칸에 두 점, 그 오른쪽 칸과 맨 끝 칸에 한 점씩 들어갑니다.",
        "평균 밀도는 4/16=0.25입니다. 기준을 평균의 2배로 두면 c=0.5이고, f=3이면 d=√(3/0.5π)≈1.38입니다.",
        "d 안에는 자신과 상하좌우의 다섯 칸이 들어오므로 0.5×5=2.5개가 필요합니다. 첫 칸과 오른쪽 칸 둘레에는 3개가 있어 이어집니다.",
        "맨 끝 칸 둘레에는 1개뿐이라 (4, 4)는 노이즈입니다.",
      ],
    },
    parameters: [
      {
        key: "level",
        effect:
          "깊게 나누면 경계가 세밀해지지만 칸마다 점이 줄어 통계가 거칠어집니다.",
        experiment: "깊이 3과 6에서 두 초승달이 붙거나 끊기는지 비교해 보세요.",
      },
      {
        key: "densityThreshold",
        effect: "높이면 가장자리 칸이 먼저 빠지고 성긴 군집은 사라집니다.",
        experiment: "0.5에서 3까지 올리며 노이즈가 느는 순서를 보세요.",
      },
      {
        key: "minPts",
        effect: "키우면 더 넓은 둘레를 평균하므로 작은 틈을 건너 이어집니다.",
        experiment: "3과 12를 비교해 영역의 수가 어떻게 바뀌는지 보세요.",
      },
    ],
    complexity: {
      theory: "통계 만들기 O(n), 질의 O(G)",
      implementation:
        "맨 아래층 칸 수 G=4^깊이에 비례하며, 영역을 이을 때는 원에 드는 칸 수가 곱해집니다.",
      space: "O(G+n)",
      cost: "질의 시간은 점의 수와 무관하고 칸 수에만 달려 있습니다.",
    },
    implementation: [
      "점에 다른 속성이 없으므로 두 좌표의 통계를 저장하고, 밀도 조건만 질의합니다.",
      "분포 유형과 속성 범위의 신뢰구간은 계산하지 않습니다. 대신 위층 칸은 촘촘한 아래 칸을 하나라도 품을 수 있는지로 거르므로, 답에 들어갈 칸을 놓치지 않습니다.",
      "원과 겹치는 칸은 중심 사이의 거리로 판정하고, 격자 밖은 빈 칸으로 셉니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 점마다 이웃을 세고 STING은 칸의 개수만 셉니다. 칸을 잘게 나눌수록 두 결과가 가까워집니다.",
      },
      {
        other: "CLIQUE",
        difference:
          "CLIQUE는 여러 부분공간의 격자를 살피고, STING은 한 공간의 여러 해상도를 살핍니다.",
      },
    ],
    references: [
      {
        title:
          "Wang, Yang & Muntz (1997), STING: A Statistical Information Grid Approach to Spatial Data Mining",
        url: "https://www.vldb.org/conf/1997/P186.PDF",
        note: "통계 계층과 하향식 질의를 제안한 논문",
      },
      {
        title: "An Overview on Clustering Methods",
        url: "https://arxiv.org/pdf/1205.1117",
        note: "격자 기반 방법 가운데 STING의 요약",
      },
    ],
    preset: "moons",
    events: ["initialize", "aggregate", "grid", "expand", "connect", "finish"],
    advanced: [
      "군집의 경계는 가로와 세로 칸 모서리로만 이루어지므로, 비스듬한 경계는 계단처럼 됩니다.",
      "점을 하나 더하면 그 점이 든 칸과 조상 칸만 고치면 됩니다. 그래서 자주 바뀌는 데이터에 맞습니다.",
    ],
    experimentParams: { level: 3, densityThreshold: 0.5, minPts: 3 },
  },
  WaveCluster: {
    purpose:
      "점의 분포를 신호로 바꾸고 웨이블릿으로 다듬어 군집을 찾습니다. 드문 점은 옅어지고 빽빽한 곳은 또렷해져서, 굽은 모양의 군집과 노이즈를 함께 다룹니다.",
    analogy:
      "사진을 흐리게 줄이면 작은 티끌은 사라지고 큰 얼룩만 남습니다. 남은 얼룩을 하나씩 세는 것과 같습니다.",
    operations: [
      {
        title: "칸에 나누어 세기",
        input: "점의 좌표, 축별 칸 수",
        calculation: "평면을 같은 크기의 칸으로 나누고 칸마다 점을 셉니다.",
        output: "2차원 신호",
      },
      {
        title: "웨이블릿 변환",
        input: "2차원 신호",
        calculation:
          "가로와 세로에 차례로 필터를 적용해 부드러운 평균과 세부 변화로 나누고, 두 칸마다 하나만 남깁니다.",
        output: "한 변이 절반인 평균과 세부 성분 세 개",
      },
      {
        title: "약한 계수 지우기",
        input: "평균 성분",
        calculation:
          "양의 평균 계수에 문턱 배수를 곱하고, 그보다 작은 칸을 지웁니다.",
        output: "의미 있는 칸",
      },
      {
        title: "맞닿은 칸 잇기",
        input: "의미 있는 칸",
        calculation: "변이나 꼭짓점이 닿은 칸을 같은 덩어리로 묶습니다.",
        output: "칸마다 덩어리 번호",
      },
      {
        title: "점으로 되돌리기",
        input: "덩어리 번호, 원래 칸",
        calculation:
          "원래 칸이 변환된 격자의 어느 칸에 해당하는지 찾아 점에 번호를 붙입니다.",
        output: "점의 군집과 노이즈",
      },
    ],
    equations: [
      {
        title: "부드러운 평균",
        tex: "a_i=-\\tfrac18x_{2i-2}+\\tfrac28x_{2i-1}+\\tfrac68x_{2i}+\\tfrac28x_{2i+1}-\\tfrac18x_{2i+2}",
        symbols: "x: 칸별 점 수, aᵢ: 절반 해상도의 평균 계수",
        meaning:
          "이웃까지 섞어 평균하되 바깥쪽은 빼서, 군집 둘레를 비우고 가운데를 돋보이게 합니다.",
        derivation: [
          "먼저 홀수 칸을 양옆 평균으로 예측하고 차이를 dᵢ로 둡니다.",
          "짝수 칸에 (dᵢ₋₁+dᵢ)/4를 더해 평균을 맞춥니다.",
          "dᵢ를 풀어 쓰면 계수 −1/8, 2/8, 6/8, 2/8, −1/8이 됩니다. 합은 1입니다.",
        ],
      },
      {
        title: "세부 변화",
        tex: "d_i=x_{2i+1}-\\frac{x_{2i}+x_{2i+2}}{2}",
        symbols: "dᵢ: 홀수 칸이 양옆 평균에서 벗어난 양",
        meaning: "값이 곧게 변하는 곳에서는 0이고, 경계에서 커집니다.",
        derivation: [
          "양옆 두 칸의 평균은 직선으로 이은 예측값입니다.",
          "실제 값에서 예측값을 빼면 세부 변화만 남습니다.",
        ],
      },
      {
        title: "남기는 칸",
        tex: "a_{u}\\ge\\tau\\cdot\\frac{1}{|P|}\\sum_{v\\in P}a_v,\\quad P=\\{v:a_v>0\\}",
        symbols: "τ: 계수 문턱, P: 평균 계수가 양수인 칸의 집합",
        meaning: "점이 있는 곳의 평균에 비해 충분히 빽빽한 칸만 남깁니다.",
        derivation: [
          "빈 칸을 평균에 넣으면 기준이 0에 가까워지므로 양수인 칸만 평균합니다.",
          "여기에 τ를 곱한 값이 문턱입니다.",
        ],
      },
    ],
    numerical: {
      title: "한 줄 신호 0, 0, 4, 4, 0, 0, 0, 0",
      steps: [
        "짝수 자리 0, 2, 4, 6에서 부드러운 평균을 구합니다.",
        "2번 자리는 6/8×4+2/8×4=4이고, 0번 자리는 −1/8×4=−0.5, 4번 자리는 2/8×4−1/8×4=0.5입니다.",
        "평균은 −0.5, 4, 0.5, 0입니다. 양수의 평균은 2.25이므로 τ=0.5이면 문턱은 1.125입니다.",
        "4만 남아 원래의 2번과 3번 칸이 한 덩어리가 됩니다.",
      ],
    },
    parameters: [
      {
        key: "gridBins",
        effect: "촘촘하면 가는 틈을 구분하지만 점이 적을 때 군집이 조각납니다.",
        experiment: "12와 40을 비교해 붙는 군집과 끊기는 군집을 찾아보세요.",
      },
      {
        key: "level",
        effect: "단계를 올리면 더 넓게 섞여 큰 구조만 남습니다.",
        experiment: "1단계와 2단계에서 덩어리 수를 비교해 보세요.",
      },
      {
        key: "densityThreshold",
        effect: "올리면 가장자리와 드문 점이 노이즈가 됩니다.",
        experiment: "0.2에서 1.5까지 올리며 군집이 끊기는 때를 보세요.",
      },
    ],
    complexity: {
      theory: "O(n+G)",
      implementation:
        "점은 처음과 끝에 한 번씩 읽고, 나머지는 칸 수 G에만 비례합니다.",
      space: "O(n+G)",
      cost: "칸 수는 차원에 따라 지수로 늘어 낮은 차원에 맞습니다.",
    },
    implementation: [
      "Cohen–Daubechies–Feauveau (2,2) 필터를 합이 1이 되도록 맞춰 씁니다.",
      "격자 밖에는 점이 없다고 보고 0으로 채웁니다.",
      "문턱은 논문이 정하지 않은 부분으로, 양의 평균 계수에 대한 배수로 두었습니다.",
      "2차원만 다루며 여러 해상도의 결과는 변환 단계를 바꿔 하나씩 봅니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "DBSCAN은 점 사이의 거리를 재고, WaveCluster는 칸의 신호만 다뤄 점 쌍을 비교하지 않습니다.",
      },
      {
        other: "STING",
        difference:
          "STING은 칸의 통계를 그대로 쓰고, WaveCluster는 이웃 칸과 섞어 노이즈를 먼저 줄입니다.",
      },
    ],
    references: [
      {
        title:
          "Sheikholeslami, Chatterjee & Zhang (1998), WaveCluster: A Multi-Resolution Clustering Approach for Very Large Spatial Databases",
        url: "https://www.vldb.org/conf/1998/p428.pdf",
        note: "알고리즘을 제안한 논문",
      },
      {
        title:
          "Sheikholeslami, Chatterjee & Zhang (2000), WaveCluster: a wavelet-based clustering approach for spatial data in very large databases",
        url: "https://doi.org/10.1007/s007780050009",
        note: "The VLDB Journal 확장판",
      },
    ],
    preset: "moons",
    events: [
      "initialize",
      "grid",
      "embedding",
      "prune",
      "connect",
      "extract",
      "finish",
    ],
    advanced: [
      "점의 입력 순서를 바꾸어도 결과가 같습니다.",
      "바깥쪽 계수가 음수라서 군집 바로 옆의 드문 칸은 더 약해집니다. 이 효과가 가까운 군집의 틈을 넓힙니다.",
      "짝수 칸만 남기므로 격자를 한 칸 옮기면 계수가 달라질 수 있습니다.",
    ],
    experimentParams: { gridBins: 24, level: 1, densityThreshold: 0.5 },
  },
  BANG: {
    purpose:
      "점이 많은 곳만 잘게 나눈 블록을 촘촘한 순서로 합칩니다. 블록의 크기가 데이터에 맞춰지므로 빈 공간에 칸을 낭비하지 않고, 합친 순서로 계통도를 얻습니다.",
    analogy:
      "택배 구역을 나눌 때 집이 많은 동네는 작은 구역 여러 개로, 들판은 큰 구역 하나로 두는 것과 같습니다.",
    operations: [
      {
        title: "블록 나누기",
        input: "점의 좌표, 블록 용량",
        calculation:
          "용량을 넘는 블록에서 점이 많은 절반을 거듭 골라, 안팎의 점 수가 가장 비슷해지는 구역을 떼어 냅니다.",
        output: "크기가 다르고 서로 품을 수 있는 블록",
      },
      {
        title: "밀도 지수",
        input: "블록의 점 수와 넓이",
        calculation:
          "안에 품은 블록의 점과 넓이를 뺀 뒤 점 수를 넓이로 나눕니다.",
        output: "촘촘한 순서로 줄 세운 블록",
      },
      {
        title: "맞닿은 블록 합치기",
        input: "정렬된 블록, 이웃 관계",
        calculation:
          "차례로 꺼낸 블록이 기존 군집과 맞닿으면 합치고, 아니면 새 군집을 시작합니다.",
        output: "군집과 계통도",
      },
      {
        title: "성긴 블록 버리기",
        input: "밀도 기준",
        calculation: "기준보다 성긴 블록에 이르면 군집을 확정합니다.",
        output: "군집과 노이즈",
      },
    ],
    equations: [
      {
        title: "블록의 밀도 지수",
        tex: "D_B=\\frac{p_B}{V_B},\\quad V_B=V(B)-\\sum_{C\\subset B}V(C)",
        symbols:
          "p_B: B에만 속한 점 수, V(B): 블록이 차지한 전체 넓이, C: B 바로 안에 든 블록",
        meaning: "다른 블록에 맡긴 구역을 빼고 남은 부분의 밀도입니다.",
        derivation: [
          "중첩된 블록의 점은 안쪽 블록에만 속합니다.",
          "넓이도 같은 방식으로 안쪽 블록의 몫을 뺍니다.",
          "남은 점 수를 남은 넓이로 나눕니다.",
        ],
      },
      {
        title: "균형 잡힌 분할",
        tex: "R^{*}=\\arg\\min_{R\\subset B}\\bigl|\\,p_R-(p_B-p_R)\\,\\bigr|",
        symbols: "R: B를 반씩 잘라 만든 구역, p_R: 그 구역의 점 수",
        meaning: "떼어 낸 구역과 남은 블록의 점 수가 가장 비슷하게 나눕니다.",
        derivation: [
          "구역을 반으로 자를 때마다 점이 많은 쪽을 고릅니다.",
          "구역의 점이 남은 점보다 적어질 때까지 후보를 만듭니다.",
          "두 점 수의 차이가 가장 작은 후보를 씁니다.",
        ],
      },
    ],
    numerical: {
      title: "점 네 개, 용량 2, 4×4칸",
      steps: [
        "점 (0, 0), (0.5, 0.5), (1, 1), (4, 4)가 한 변이 4인 블록에 있습니다. 4개는 용량 2를 넘습니다.",
        "점이 많은 쪽으로 반씩 세 번 자르면, 넓이 2인 구역에 앞의 두 점이 들어가고 바깥에 두 점이 남습니다.",
        "안쪽 블록의 밀도는 2/2=1, 바깥 블록은 2/(16−2)=1/7입니다. 전체 평균은 4/16=0.25입니다.",
        "기준이 평균의 1.2배인 0.3이면 안쪽 블록만 군집이 되고, 나머지 두 점은 노이즈입니다.",
      ],
    },
    parameters: [
      {
        key: "minPts",
        effect: "작으면 블록이 잘고 경계가 세밀하지만 밀도가 들쭉날쭉합니다.",
        experiment: "용량 3과 15에서 블록 수와 군집 경계를 비교해 보세요.",
      },
      {
        key: "level",
        effect:
          "분할 횟수의 한도입니다. 같은 자리에 점이 겹쳐도 여기서 멈춥니다.",
        experiment:
          "4로 낮추면 경계가 거칠어져 노이즈가 얼마나 달라지는지 보세요.",
      },
      {
        key: "densityThreshold",
        effect: "계통도를 자르는 높이를 정합니다.",
        experiment: "0으로 두어 모든 블록이 하나로 합쳐지는 과정을 보세요.",
      },
    ],
    complexity: {
      theory: "O(nL + B log B)",
      implementation:
        "나눌 때마다 블록 안의 점을 다시 세고, 이웃은 가장 잘게 나눈 칸에서 한 번 찾습니다.",
      space: "O(n+2^L)",
      cost: "점이 아니라 블록 B개를 합치므로 점 사이의 거리를 재지 않습니다.",
    },
    implementation: [
      "BANG 파일은 점을 하나씩 넣으며 나누지만, 여기서는 전체 점으로 한 번에 나눕니다.",
      "디스크 디렉터리는 만들지 않습니다.",
      "변을 공유하는 블록만 이웃으로 봅니다. 꼭짓점만 닿으면 이웃이 아닙니다.",
      "밀도 기준 아래의 블록도 계통도에는 넣습니다.",
    ],
    comparison: [
      {
        other: "STING",
        difference:
          "STING의 칸은 크기가 같고, BANG의 블록은 점이 많은 곳에서만 작아집니다.",
      },
      {
        other: "AGNES",
        difference:
          "AGNES는 가까운 군집부터 합치고, BANG은 촘촘한 블록부터 맞닿은 군집에 붙입니다.",
      },
    ],
    references: [
      {
        title:
          "Schikuta & Erhart (1997), The BANG-Clustering System: Grid-Based Data Analysis",
        url: "https://doi.org/10.1007/BFb0052867",
        note: "블록 밀도 지수와 병합 순서",
      },
      {
        title:
          "Schikuta & Erhart (1998), BANG-Clustering: A Novel Grid-Clustering Algorithm for Huge Data Sets",
        url: "https://doi.org/10.1007/BFb0033313",
        note: "같은 저자의 후속 논문",
      },
    ],
    preset: "blobs",
    events: [
      "initialize",
      "split",
      "rank",
      "insert",
      "merge",
      "prune",
      "finish",
    ],
    advanced: [
      "블록이 겹겹이 품는 구조라서, 빽빽한 곳을 떼어 내도 바깥 블록을 여러 조각으로 부수지 않습니다.",
      "절반 자르기는 축과 나란하므로 가늘고 비스듬한 군집은 여러 블록으로 끊기기 쉽습니다.",
    ],
    experimentParams: { minPts: 6, level: 10, densityThreshold: 1.2 },
  },
  ...gridProjectedLessons,
} satisfies Record<MoreId<"grid">, Lesson>;
