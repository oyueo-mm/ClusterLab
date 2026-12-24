import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { sequencesDatasets } from "../../more/sequences";
import { patternLessons } from "./sequences-2";
const sample = (id: string, count: number) => {
  const found = sequencesDatasets.find((d) => d.id === id)!;
  return found.generate(found.seed, count, found.dimensions);
};
export const sequencesLessons = {
  TICC: {
    purpose:
      "센서들이 함께 움직이는 방식으로 시간을 나눕니다. 값의 높낮이가 같아도 센서 사이의 관계가 달라지면 다른 군집이 됩니다.",
    analogy:
      "운전 기록에서 속도의 크기보다 핸들과 브레이크가 어떻게 함께 움직이는지를 보고 회전, 정차, 직진 구간을 가르는 것과 같습니다.",
    operations: [
      {
        title: "창 만들기",
        input: "시간 순서의 센서 값, 창 길이 w",
        calculation:
          "센서마다 평균 0, 표준편차 1로 맞추고 이어진 w개 시점의 값을 한 줄로 붙입니다.",
        output: "시점마다 w·p개의 값",
      },
      {
        title: "첫 배정",
        input: "모든 창",
        calculation: "순서를 무시하고 가우시안 혼합으로 K개 군집을 만듭니다.",
        output: "시점별 첫 군집",
      },
      {
        title: "관계 구하기",
        input: "군집마다 모인 창",
        calculation:
          "공분산을 구하고, 같은 시차는 같은 값이라는 조건과 희소 벌점을 두어 역공분산을 구합니다.",
        output: "군집마다 역공분산 Θ",
      },
      {
        title: "경로 찾기",
        input: "시점과 군집마다의 비용, 전환 벌점 β",
        calculation:
          "뒤에서부터 남은 비용의 최솟값을 더해 오며, 비용의 합이 가장 작은 군집 순서를 찾습니다.",
        output: "시점별 새 군집",
      },
      {
        title: "되풀이",
        input: "새 군집",
        calculation:
          "배정이 바뀌지 않을 때까지 관계 구하기와 경로 찾기를 번갈아 합니다.",
        output: "구간과 군집별 관계",
      },
    ],
    equations: [
      {
        title: "전체 비용",
        tex: "\\min_{\\Theta,c}\\sum_{i=1}^{K}\\lambda\\lVert\\Theta_i\\rVert_1+\\sum_{t}\\left(-\\ell(X_t;\\Theta_{c_t})+\\beta\\,\\mathbb{1}[c_t\\ne c_{t-1}]\\right)",
        symbols:
          "Θᵢ: i번 군집의 역공분산, X_t: t에서 시작하는 창, c_t: 시점 t의 군집, ℓ: 로그 가능도, λ: 희소 벌점, β: 전환 벌점",
        meaning:
          "창을 잘 설명하면서, 관계는 적게 쓰고 군집은 덜 바꾸는 답을 찾습니다.",
        derivation: [
          "군집이 정해지면 Θ마다 따로 풀 수 있는 볼록 문제가 됩니다.",
          "Θ가 정해지면 시점마다의 비용과 전환 벌점만 남아 가장 싼 경로를 찾는 문제가 됩니다.",
          "두 문제를 번갈아 풀면 비용은 늘지 않습니다. 시작에 따라 다른 답에 멈출 수는 있습니다.",
        ],
      },
      {
        title: "역공분산 구하기",
        tex: "\\min_{\\Theta\\in\\mathcal{T}}\\;-\\log\\det\\Theta+\\operatorname{tr}(S\\Theta)+\\frac{\\lambda}{|P|}\\lVert\\Theta\\rVert_1",
        symbols:
          "S: 군집에 든 창의 공분산, |P|: 창의 수, 𝒯: 시차가 같은 블록이 모두 같은 행렬의 집합",
        meaning:
          "Θ의 한 칸이 0이면 나머지 값을 모두 알 때 그 두 센서와 시차 사이에 직접 관계가 없다는 뜻입니다.",
        derivation: [
          "가우시안의 로그 가능도를 군집 안에서 더하면 앞의 두 항이 나옵니다.",
          "관계는 시점이 아니라 시차에만 달려 있다고 보아 같은 시차의 블록을 하나로 묶습니다.",
          "ADMM은 고윳값으로 푸는 단계와, 묶인 칸을 평균 내어 0 쪽으로 당기는 단계를 번갈아 합니다.",
        ],
      },
      {
        title: "가장 싼 경로",
        tex: "V_t(c)=a_t(c)+\\min\\left(V_{t+1}(c),\\;\\min_{c'}V_{t+1}(c')+\\beta\\right)",
        symbols:
          "a_t(c): 시점 t를 군집 c에 둘 때의 비용, V_t(c): t부터 끝까지의 최소 비용",
        meaning:
          "머물거나 β를 내고 옮기는 두 길 가운데 싼 쪽을 고릅니다. K개 군집과 n개 시점에 O(n·K)면 됩니다.",
        derivation: [
          "마지막 시점에서는 V가 그 시점의 비용입니다.",
          "앞 시점의 답은 뒤 시점의 최소 비용만 알면 정해집니다.",
        ],
      },
    ],
    numerical: {
      title:
        "네 시점, 두 군집의 비용이 A = (1, 1, 3, 1), B = (4, 4, 1, 4)일 때",
      steps: [
        "β = 0이면 시점마다 싼 쪽을 골라 A A B A가 되고 비용은 1+1+1+1 = 4입니다.",
        "β = 3이면 그 경로는 두 번 바꾸므로 4+2·3 = 10이 듭니다.",
        "계속 A에 머물면 1+1+3+1 = 6입니다. 10보다 싸므로 셋째 시점도 A에 남습니다.",
        "β = 0.5이면 바꾸는 경로가 4+2·0.5 = 5로 6보다 싸서 A A B A를 고릅니다.",
      ],
    },
    parameters: [
      {
        key: "walkSteps",
        effect:
          "한 시점을 몇 개의 이어진 값으로 볼지 정합니다. 1이면 같은 시점의 관계만 봅니다.",
        experiment:
          "1로 줄이고 여러 시드로 데이터를 만들면, 한 시점 늦게 따라가는 구간을 구분하지 못하는 일이 생깁니다.",
      },
      {
        key: "cost",
        effect:
          "크면 군집이 덜 바뀌고 구간이 길어집니다. 0이면 시점마다 따로 배정합니다.",
        experiment: "0과 15에서 군집이 바뀐 횟수를 비교하세요.",
      },
      {
        key: "lambda",
        effect: "크면 역공분산에서 0이 되는 칸이 늘어 관계가 단순해집니다.",
        experiment: "1과 50에서 행렬의 빈칸이 얼마나 달라지는지 보세요.",
      },
      {
        key: "k",
        effect: "되풀이되는 상태의 수입니다.",
        experiment: "2로 줄이면 어떤 두 상태가 합쳐지는지 보세요.",
      },
    ],
    complexity: {
      theory:
        "반복마다 경로 찾기는 O(n·K), 창의 비용은 O(n·K·(w·p)²)입니다. p는 센서 수입니다.",
      implementation:
        "역공분산은 ADMM을 한 번 돌 때마다 고윳값 분해 O((w·p)³)가 듭니다.",
      space: "O(n·(w·p+K)+K·(w·p)²)",
      cost: "창 길이와 센서 수의 곱이 커지면 고윳값 분해가 대부분의 시간을 차지합니다.",
    },
    implementation: [
      "센서마다 평균과 표준편차를 맞춘 뒤 계산합니다.",
      "마지막 w−1개 시점은 완전한 창이 없으므로 바로 앞 시점의 군집을 따릅니다.",
      "희소 벌점은 논문의 식처럼 군집마다 λ로 두므로, ADMM에서는 창의 수로 나눈 값을 씁니다.",
      "빈 군집이 생기면 가장 넓게 퍼진 군집에서 짧은 구간을 떼어 다시 시작합니다. 이때는 비용이 늘 수 있습니다.",
      "창 길이와 센서 수의 곱은 40까지 받습니다.",
    ],
    comparison: [
      {
        other: "GMM",
        difference:
          "가우시안 혼합은 시점의 순서를 쓰지 않아 군집이 자주 바뀝니다. TICC는 창으로 시차를 담고 전환 벌점으로 구간을 잇습니다.",
      },
      {
        other: "K-Means",
        difference:
          "K-평균은 값의 높낮이로 나눕니다. 상태마다 평균이 다르면 K-평균으로도 충분하지만, 평균이 같고 관계만 다르면 나누지 못합니다.",
      },
    ],
    references: [
      {
        title:
          "Hallac, Vare, Boyd & Leskovec (2017), Toeplitz Inverse Covariance-Based Clustering of Multivariate Time Series Data",
        url: "https://arxiv.org/abs/1706.03161",
        note: "방법을 제안한 논문입니다.",
      },
      {
        title: "davidhallac/TICC",
        url: "https://github.com/davidhallac/TICC",
        note: "저자가 공개한 파이썬 코드입니다.",
      },
    ],
    preset: "blobs",
    events: ["initialize", "prototype", "maximization", "assign", "finish"],
    advanced: [
      "역공분산의 0은 조건부 독립을 뜻하므로, 군집마다 센서와 시차를 잇는 그래프로 읽을 수 있습니다.",
      "구간이 창보다 짧으면 한 창에 두 상태가 섞여 경계가 흐려집니다.",
      "K, λ, β를 함께 고를 때는 관계의 수를 벌점으로 넣는 정보 기준(BIC)을 쓰기도 합니다.",
    ],
    experimentDataset: sample("sequences-machine", 90),
    experimentParams: { k: 3, walkSteps: 2, cost: 10, lambda: 5 },
  },
  "U-Shapelets": {
    purpose:
      "시계열에 숨은 짧은 공통 모양을 찾아 묶습니다. 나머지 구간이 제각각이어도 한 조각이 닮으면 같은 군집이 됩니다.",
    analogy:
      "긴 노래 전체를 비교하지 않고, 되풀이되는 몇 마디가 들어 있는지로 노래를 가르는 것과 같습니다.",
    operations: [
      {
        title: "조각 자르기",
        input: "시계열 하나, 조각 길이",
        calculation:
          "한 칸씩 옮기며 조각을 모두 자르고, 각각 평균 0, 표준편차 1로 맞춥니다.",
        output: "후보 조각",
      },
      {
        title: "거리 재기",
        input: "후보 조각, 남은 시계열",
        calculation:
          "시계열마다 조각과 가장 닮은 위치를 찾아 그때의 거리를 적습니다.",
        output: "거리 순으로 놓은 시계열",
      },
      {
        title: "틈 고르기",
        input: "후보마다의 거리",
        calculation:
          "가까운 무리와 먼 무리 사이의 틈이 가장 넓은 조각과 경계를 고릅니다.",
        output: "셰이프릿 하나",
      },
      {
        title: "떼어 내고 되풀이",
        input: "가까운 무리",
        calculation:
          "평균에 표준편차를 더한 거리 안의 시계열을 떼어 내고, 가장 먼 시계열에서 다음 조각을 찾습니다.",
        output: "셰이프릿 여러 개",
      },
      {
        title: "거리로 묶기",
        input: "모든 시계열에서 셰이프릿까지의 거리",
        calculation:
          "셰이프릿을 하나씩 늘리며 K-평균을 실행하고, 앞 결과와 가장 적게 달라진 때를 고릅니다.",
        output: "군집 K개",
      },
    ],
    equations: [
      {
        title: "조각과 시계열의 거리",
        tex: "d(S,T)=\\min_{p}\\sqrt{\\frac{1}{\\ell}\\sum_{i=1}^{\\ell}(\\hat S_i-\\hat T_{p+i})^2}",
        symbols:
          "S: 조각, T: 시계열, ℓ: 조각 길이, p: 시계열에서 맞춰 볼 위치, ^: 평균 0, 표준편차 1로 맞춘 값",
        meaning:
          "시계열 어디에 있든 가장 닮은 곳과의 거리입니다. 0이면 같은 모양이 들어 있습니다.",
        derivation: [
          "조각마다 크기와 높이를 맞추므로 모양만 비교합니다.",
          "ℓ로 나누어 길이가 다른 조각의 거리도 견줄 수 있게 합니다.",
        ],
      },
      {
        title: "틈",
        tex: "\\mathrm{gap}=(\\mu_B-\\sigma_B)-(\\mu_A+\\sigma_A)",
        symbols:
          "A: 조각과 가까운 무리, B: 먼 무리, μ와 σ: 무리 안 거리의 평균과 표준편차",
        meaning:
          "가까운 무리가 빽빽하고 먼 무리가 멀리 있을수록 큽니다. 0 이하이면 두 무리가 겹칩니다.",
        derivation: [
          "가까운 무리는 대체로 μ_A+σ_A 안에 있습니다.",
          "먼 무리는 대체로 μ_B−σ_B 밖에 있습니다.",
          "두 값의 차이가 빈 구간의 너비입니다.",
        ],
      },
    ],
    numerical: {
      title: "여섯 시계열까지의 거리 0.1, 0.2, 0.3, 1.1, 1.2, 1.3",
      steps: [
        "앞의 셋을 가까운 무리로 보면 평균은 0.2, 표준편차는 0.082입니다.",
        "뒤의 셋은 평균 1.2, 표준편차 0.082입니다.",
        "틈은 (1.2−0.082)−(0.2+0.082) = 0.837입니다. 다른 경계에서는 이보다 작습니다.",
        "떼어 내는 한도는 0.2+0.082 = 0.282이므로 0.1과 0.2인 시계열만 먼저 빠집니다.",
      ],
    },
    parameters: [
      {
        key: "walkSteps",
        effect:
          "찾을 모양의 길이입니다. 실제 모양보다 훨씬 길면 주변의 무관한 구간까지 비교하게 됩니다.",
        experiment: "8과 40에서 고른 조각과 틈을 비교하세요.",
      },
      {
        key: "minSize",
        effect:
          "가까운 무리와 먼 무리의 최소 크기입니다. 작으면 시계열 한두 개만 가진 모양을 고르기 쉽습니다.",
        experiment: "1로 줄여 첫 조각이 몇 개의 시계열과 가까운지 보세요.",
      },
      {
        key: "k",
        effect: "마지막 K-평균의 군집 수입니다. 고른 조각은 바뀌지 않습니다.",
        experiment: "2와 3에서 거리 공간의 점이 어떻게 나뉘는지 보세요.",
      },
    ],
    complexity: {
      theory:
        "조각 하나를 고르는 데 O(n·T²·ℓ)입니다. T는 시계열의 길이, ℓ은 조각의 길이입니다.",
      implementation:
        "모든 위치의 거리를 직접 셉니다. 지금까지의 최소를 넘으면 그 위치의 계산을 멈춥니다.",
      space: "맞춘 조각을 모두 저장해 O(n·T·ℓ)입니다.",
      cost: "시계열이 길어지면 제곱으로 느려집니다.",
    },
    implementation: [
      "논문은 여러 길이를 함께 살피지만 여기서는 길이 하나만 씁니다.",
      "논문은 두 무리의 크기 비율을 제한하고, 여기서는 두 쪽 모두 최소 크기만 지키게 합니다.",
      "셰이프릿은 12개까지 찾고, 틈이 0보다 큰 조각이 없으면 멈춥니다.",
      "앞 결과와의 차이는 1에서 랜드 지수를 뺀 값입니다.",
    ],
    comparison: [
      {
        other: "K-Shape",
        difference:
          "K-셰이프는 시계열 전체를 밀어 맞춥니다. U-셰이프릿은 짧은 조각만 비교하므로 나머지가 제각각이어도 됩니다.",
      },
      {
        other: "Soft-DTW K-Means",
        difference:
          "소프트 DTW는 시간축을 늘이고 줄여 처음부터 끝까지 맞춥니다. 전체 모양이 뚜렷한 기록이라면 그쪽이 더 직접적입니다.",
      },
    ],
    references: [
      {
        title:
          "Zakaria, Mueen & Keogh (2012), Clustering Time Series Using Unsupervised-Shapelets",
        url: "https://www.cs.ucr.edu/~eamonn/ClusteringTimeSeriesUsingUnsupervised-Shapelets.pdf",
        note: "방법을 제안한 논문입니다.",
      },
      {
        title:
          "Zakaria et al. (2015), Accelerating the Discovery of Unsupervised-Shapelets",
        url: "https://www.cs.ucr.edu/~neal/publication/Zakaria15Accelerating.pdf",
        note: "조각 찾기를 빠르게 하는 후속 연구입니다.",
      },
    ],
    preset: "blobs",
    events: [
      "initialize",
      "test",
      "extract",
      "align",
      "visit",
      "embedding",
      "assign",
      "finish",
    ],
    advanced: [
      "공통 모양이 없어도 틈이 조금은 생기므로 조각이 나옵니다. 틈의 크기와 조각의 모양을 함께 보아야 합니다.",
      "모든 조각을 평균 0, 표준편차 1로 맞추기 때문에 거의 평평한 구간의 작은 흔들림도 크게 보일 수 있습니다.",
    ],
    experimentDataset: sample("sequences-marks", 18),
    experimentParams: { k: 3, walkSteps: 18, minSize: 3 },
  },
  TRACLUS: {
    purpose:
      "여러 경로가 함께 지난 구간을 찾습니다. 출발과 도착이 달라도 가운데 길을 함께 지났다면 그 부분만 묶습니다.",
    analogy:
      "등산객의 발자취를 통째로 비교하지 않고, 짧은 구간으로 끊어 많은 사람이 지난 길을 지도에 그리는 것과 같습니다.",
    operations: [
      {
        title: "경로 자르기",
        input: "경로 하나의 점",
        calculation:
          "곧은 선분으로 바꿨을 때의 비트가 원래 점들의 비트를 넘는 곳에서 끊습니다.",
        output: "선분 몇 개",
      },
      {
        title: "선분 거리 재기",
        input: "선분 두 개",
        calculation:
          "긴 선분을 기준으로 옆으로 떨어진 거리, 앞뒤로 어긋난 거리, 방향 차이를 더합니다.",
        output: "선분 사이의 거리",
      },
      {
        title: "밀도로 묶기",
        input: "모든 선분, ε, 최소 선분 수",
        calculation:
          "ε 안에 선분이 충분하면 군집을 시작하고 이웃을 따라 넓힙니다.",
        output: "선분의 군집과 잡음",
      },
      {
        title: "경로 수 확인",
        input: "선분의 군집",
        calculation:
          "서로 다른 경로의 수가 최소 선분 수에 못 미치는 군집을 버립니다.",
        output: "여러 경로가 지난 군집",
      },
      {
        title: "대표 경로 그리기",
        input: "군집 하나의 선분",
        calculation:
          "평균 방향으로 훑으며 선분이 충분히 겹치는 곳마다 평균 위치를 이어 갑니다.",
        output: "대표 경로",
      },
    ],
    equations: [
      {
        title: "선분 사이의 거리",
        tex: "d=\\frac{l_{\\perp1}^2+l_{\\perp2}^2}{l_{\\perp1}+l_{\\perp2}}+\\min(l_{\\parallel1},l_{\\parallel2})+\\lVert L_j\\rVert\\sin\\theta",
        symbols:
          "Lⱼ: 짧은 선분, l⊥: 짧은 선분의 양 끝에서 긴 선분의 직선까지의 거리, l∥: 양 끝을 내린 점에서 긴 선분의 가까운 끝까지의 거리, θ: 두 선분의 각",
        meaning:
          "나란하고 가까우며 방향이 같은 선분일수록 작습니다. θ가 90도 이상이면 마지막 항은 짧은 선분의 길이입니다.",
        derivation: [
          "첫째 항은 두 수직 거리의 평균 가운데 큰 값에 더 무게를 둔 것입니다.",
          "둘째 항은 같은 직선 위에 있어도 멀리 떨어진 선분을 구분합니다.",
          "셋째 항은 방향이 반대인 선분을 멀게 만듭니다.",
        ],
      },
      {
        title: "자를 곳을 정하는 비트",
        tex: "\\log_2 \\lVert p_ip_j\\rVert+\\sum_{k}\\left(\\log_2 d_{\\perp}+\\log_2 d_{\\theta}\\right)\\;>\\;\\sum_k\\log_2\\lVert p_kp_{k+1}\\rVert",
        symbols:
          "pᵢ, pⱼ: 선분의 양 끝, p_k: 그 사이의 점, d⊥와 d_θ: 원래 한 걸음과 선분 사이의 수직 거리와 각 거리",
        meaning:
          "왼쪽은 선분 하나로 줄였을 때, 오른쪽은 점을 그대로 둘 때 드는 비트입니다. 왼쪽이 커지면 바로 앞 점에서 끊습니다.",
        derivation: [
          "선분이 길어질수록 저장할 점은 줄지만 원래 경로에서 벗어난 양이 늘어납니다.",
          "두 비용을 더한 값이 가장 작은 설명을 고르는 것이 최소 기술 길이 원리입니다.",
          "처음으로 손해가 되는 곳에서 끊는 근사이므로 점을 한 번만 훑습니다.",
        ],
      },
    ],
    numerical: {
      title: "선분 (0,0)→(10,0)과 (2,3)→(6,6)",
      steps: [
        "길이는 10과 5이므로 앞의 선분을 기준으로 삼습니다.",
        "수직 거리는 3과 6입니다. (9+36)/(3+6) = 5입니다.",
        "양 끝을 내린 자리는 2와 6입니다. 가까운 끝까지 2와 4이므로 작은 값은 2입니다.",
        "sin θ = 3/5이므로 각 거리는 5·3/5 = 3입니다.",
        "거리는 5+2+3 = 10입니다. ε이 10 이상이면 이웃입니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect:
          "크면 떨어진 길과 방향이 조금 다른 길까지 합쳐지고, 작으면 잡음이 늘어납니다.",
        experiment: "6과 16에서 군집과 잡음이 어떻게 달라지는지 보세요.",
      },
      {
        key: "minPts",
        effect: "길로 인정할 최소한의 선분과 경로 수입니다.",
        experiment: "3과 8에서 남는 군집을 비교하세요.",
      },
      {
        key: "bandwidth",
        effect:
          "비트를 셀 때 무시할 흔들림의 크기입니다. 점 사이의 간격에 가까워지면 원래 점의 비트가 0이 되어 거의 모든 점에서 끊깁니다.",
        experiment: "1과 5에서 선분의 수를 비교하세요.",
      },
      {
        key: "cost",
        effect: "크면 조금 굽은 경로는 자르지 않아 선분이 길고 적어집니다.",
        experiment: "0과 10에서 선분의 수를 비교하세요.",
      },
      {
        key: "gamma",
        effect: "대표 경로에서 이웃한 점의 간격입니다. 군집은 바뀌지 않습니다.",
        experiment: "0과 15에서 대표 경로의 모양을 비교하세요.",
      },
    ],
    complexity: {
      theory:
        "자르기는 점의 수에, 묶기는 선분의 수 m에 달려 있습니다. 공간 색인이 있으면 O(m·log m), 없으면 O(m²)입니다.",
      implementation:
        "모든 선분 쌍의 거리를 구합니다. 자를 곳을 볼 때마다 선분 안의 걸음을 다시 더합니다.",
      space: "이웃 목록에 최대 O(m²)입니다.",
      cost: "경로를 많이 줄일수록 묶는 비용이 작아집니다.",
    },
    implementation: [
      "행은 가로 위치, 세로 위치, 경로 번호, 시각입니다.",
      "점은 자신을 덮는 선분의 군집을 받습니다. 두 선분이 만나는 점은 뒤 선분을 따르고, 앞 선분만 군집에 들었다면 앞 선분을 따릅니다.",
      "거리의 세 부분은 같은 비중으로 더합니다.",
      "정밀도 δ보다 작은 길이는 0비트로 셉니다.",
      "자르기 여유를 비트로 더해, 그만큼 손해가 커질 때까지 자르지 않습니다.",
      "ε과 최소 선분 수를 데이터에서 고르는 절차는 넣지 않았습니다.",
    ],
    comparison: [
      {
        other: "DBSCAN",
        difference:
          "묶는 방식은 DBSCAN과 같지만 점 대신 선분을 묶습니다. 점만 보면 같은 자리를 다른 방향으로 지난 경로를 구분하지 못합니다.",
      },
      {
        other: "ST-DBSCAN",
        difference:
          "ST-DBSCAN은 가까운 곳에 비슷한 때 있었던 점을 묶습니다. TRACLUS는 시각을 순서로만 쓰므로 다른 날 같은 길을 지난 경로도 묶습니다.",
      },
    ],
    references: [
      {
        title:
          "Lee, Han & Whang (2007), Trajectory Clustering: A Partition-and-Group Framework",
        url: "https://hanj.cs.illinois.edu/pdf/sigmod07_jglee.pdf",
        note: "방법을 제안한 논문입니다.",
      },
      {
        title: "apolcyn/traclus_impl",
        url: "https://github.com/apolcyn/traclus_impl",
        note: "공개된 파이썬 구현입니다.",
      },
    ],
    preset: "blobs",
    events: [
      "initialize",
      "split",
      "neighbors",
      "core",
      "expand",
      "representatives",
      "finish",
    ],
    advanced: [
      "선분이 짧으면 각 거리가 작아져 방향이 다른 선분끼리도 이웃이 되기 쉽습니다. 자르기 여유를 두는 까닭입니다.",
      "밀도로 이어 붙이므로 완만하게 휘는 길은 한 군집이 되고, 대표 경로는 평균 방향 하나로 훑어 급한 굽이를 잘 그리지 못합니다.",
    ],
    experimentDataset: sample("sequences-routes", 150),
    experimentParams: {
      epsilon: 12,
      minPts: 4,
      bandwidth: 1,
      cost: 2,
      gamma: 4,
    },
  },
  ...patternLessons,
} satisfies Record<MoreId<"sequences">, Lesson>;
