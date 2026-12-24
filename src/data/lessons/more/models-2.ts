import type { Lesson } from "../types";

const restarts = {
  key: "runs" as const,
  effect: "적으면 덜 좋은 풀이에서 멈춘 결과가 남을 수 있습니다.",
  experiment: "1로 낮추고 시드를 바꾸어 결과가 흔들리는지 보세요.",
};

/** The second half of the models lessons. */
export const modelsMapLessons = {
  GTM: {
    purpose:
      "휘는 격자를 자료에 맞추고 이어진 마디로 묶습니다. 격자의 마디마다 작은 정규분포를 놓아, 자기조직화지도와 닮은 그림을 확률 모형으로 만듭니다.",
    analogy:
      "바느질한 그물을 과일 더미 위에 덮는 일과 같습니다. 그물코는 이웃과 이어진 채로 늘어나고, 과일이 없는 자리에 걸친 그물코는 비어 있습니다.",
    operations: [
      {
        title: "격자 펼치기",
        input: "자료의 가장 넓은 두 방향",
        calculation:
          "정사각 격자의 마디를 두 방향이 만드는 평면 위에 고르게 놓습니다.",
        output: "평평한 격자",
      },
      {
        title: "맡은 양 구하기",
        input: "점, 마디의 자리, 공통 퍼짐",
        calculation:
          "점마다 어느 마디에서 나왔을지 확률을 구합니다. 가까운 마디가 많이 맡습니다.",
        output: "점과 마디 사이의 확률",
      },
      {
        title: "격자 휘기",
        input: "맡은 양, 기저 함수",
        calculation:
          "마디가 맡은 점 쪽으로 가도록 기저 함수의 무게를 고칩니다. 마디를 따로 옮기지 않으므로 이웃한 마디는 함께 움직입니다.",
        output: "휜 격자, 새 퍼짐",
      },
      {
        title: "군집 읽기",
        input: "마디마다 맡은 점의 양",
        calculation:
          "거의 비어 있는 마디를 지우고 격자에서 이어진 나머지 마디를 한 군집으로 봅니다.",
        output: "점마다 군집",
      },
    ],
    equations: [
      {
        title: "격자에서 자료로",
        tex: "y(u)=W^{\\top}\\phi(u),\\qquad p(x)=\\frac1Q\\sum_{q=1}^{Q}\\mathcal N\\!\\left(x;\\,y(u_q),\\,\\beta^{-1}I\\right)",
        symbols:
          "u_q: 격자 위 q번째 마디, φ: 격자에 고르게 놓은 기저 함수, W: 무게, β⁻¹: 모든 마디에 공통인 분산",
        meaning:
          "가우시안 혼합이지만 중심이 제멋대로 움직이지 못하고 매끄러운 면 위에 놓입니다.",
        derivation: [
          "격자의 점 u를 매끄러운 함수 y로 자료 공간에 옮깁니다.",
          "u를 마디 Q개로만 두면 적분이 합이 되어 비율이 같은 가우시안 혼합이 됩니다.",
        ],
      },
      {
        title: "맡은 양",
        tex: "r_{iq}=\\frac{\\exp\\left(-\\tfrac{\\beta}{2}\\lVert x_i-y(u_q)\\rVert^2\\right)}{\\sum_{l}\\exp\\left(-\\tfrac{\\beta}{2}\\lVert x_i-y(u_l)\\rVert^2\\right)}",
        symbols: "r_iq: 점 i를 마디 q가 맡는 비율, β: 퍼짐의 역수",
        meaning: "점 하나를 여러 마디가 나누어 맡고, 비율의 합은 1입니다.",
        derivation: [
          "마디의 비율과 분산이 모두 같으므로 베이즈 정리에서 거리만 남습니다.",
        ],
      },
      {
        title: "격자를 휘는 갱신",
        tex: "\\left(\\Phi^{\\top}G\\Phi+\\tfrac{\\lambda}{\\beta}I\\right)W=\\Phi^{\\top}R^{\\top}X",
        symbols:
          "Φ: 마디마다의 기저 값, G: 마디가 맡은 양을 대각에 둔 행렬, R: 맡은 양, λ: 뻣뻣함",
        meaning: "λ가 크면 무게가 0으로 끌려 격자가 덜 휩니다.",
        derivation: [
          "기대 로그우도는 맡은 양을 무게로 한 거리 제곱의 합입니다.",
          "여기에 무게 제곱의 벌점 λ‖W‖²/2를 더해 W로 미분하면 선형 방정식 하나가 됩니다.",
        ],
      },
    ],
    numerical: {
      title: "점 하나의 몫과 3×3 격자 읽기",
      steps: [
        "마디가 0과 2에 있고 분산이 1일 때 점 0.5까지의 거리 제곱은 0.25와 2.25입니다.",
        "두 마디의 몫의 비는 e^(−0.125) : e^(−1.125) = e : 1이므로 첫 마디가 0.731, 둘째가 0.269를 맡습니다.",
        "3×3 격자의 마디가 차례로 5, 4, 0 / 0, 0, 0 / 0, 3, 6을 맡았다면 평균은 18/9 = 2입니다. 빈 마디 기준이 0.1이면 0.2보다 적은 다섯 마디가 비어 있습니다.",
        "남은 마디는 첫 줄의 앞 두 개와 셋째 줄의 뒤 두 개이고 서로 이어지지 않으므로 군집은 둘입니다.",
      ],
    },
    parameters: [
      {
        key: "densityThreshold",
        effect:
          "크면 성긴 자리에서도 격자가 끊겨 군집이 늘고, 작으면 다리 하나로 이어진 집단이 합쳐집니다.",
        experiment: "0.1과 0.5에서 군집 수를 비교하세요.",
      },
      {
        key: "gridBins",
        effect: "많으면 격자가 잘게 휘어 좁은 굽이도 따라갑니다.",
        experiment: "2와 6에서 초승달을 따라가는 모습을 비교하세요.",
      },
      {
        key: "lambda",
        effect:
          "크면 격자가 평평하게 남고, 작으면 점의 우연한 흩어짐까지 좇습니다.",
        experiment: "0.001과 10을 비교하세요.",
      },
      {
        key: "grid",
        effect: "마디가 많으면 빈틈을 세밀하게 읽지만 계산이 늘어납니다.",
        experiment: "5와 15에서 빈 마디가 어디에 생기는지 보세요.",
      },
      {
        key: "minSize",
        effect: "외딴 점 몇 개가 따로 군집이 되는 일을 막습니다.",
        experiment: "1로 낮추어 작은 덩어리가 생기는지 보세요.",
      },
    ],
    complexity: {
      theory: "O(E(nQp + QM² + M³))",
      implementation:
        "Q는 마디 수, M은 기저 수, E는 반복 수입니다. 마디 수는 한 변의 제곱입니다.",
      space: "O(nQ + QM)",
      cost: "점마다 모든 마디까지의 거리를 구하는 일이 대부분입니다.",
    },
    implementation: [
      "GTM은 본래 자료를 평면에 펼쳐 보는 방법이고 군집을 내놓지 않습니다. 빈 마디로 격자를 끊어 군집을 읽는 규칙은 이 프로그램이 덧붙인 것입니다.",
      "점은 비어 있지 않은 마디 가운데 자기를 가장 많이 맡은 마디의 군집을 따릅니다. 점이 최소 크기보다 적은 군집은 지우고 다시 읽습니다.",
      "기저 함수의 폭은 이웃한 기저 사이의 간격과 같게 두었습니다. 반복은 최대 100번입니다.",
    ],
    comparison: [
      {
        other: "SOM",
        difference:
          "SOM은 점을 하나씩 보며 이길 마디와 이웃을 당기고, 줄일 목적함수가 뚜렷하지 않습니다. GTM은 모든 점을 함께 써서 로그우도를 키웁니다.",
      },
      {
        other: "GMM",
        difference:
          "GMM의 중심은 서로 상관없이 움직이지만 GTM의 중심은 하나의 매끄러운 면에 묶여 있습니다. 두 초승달은 GMM으로도 나뉠 때가 있습니다.",
      },
      {
        other: "K-Means",
        difference:
          "K-평균은 초승달을 직선으로 자르지만 GTM은 휜 격자의 빈 곳에서 자릅니다. 둥근 군집이라면 K-평균이 더 간단하고 안정적입니다.",
      },
    ],
    references: [
      {
        title:
          "Bishop, Svensén & Williams (1998), GTM: The Generative Topographic Mapping",
        url: "https://research.aston.ac.uk/en/publications/gtm-the-generative-topographic-mapping",
        note: "원 논문",
      },
      {
        title:
          "Svensén (1998), GTM: The Generative Topographic Mapping (학위 논문)",
        url: "https://publications.aston.ac.uk/id/eprint/1245/1/NCRG_98_024.pdf",
        note: "유도와 실험을 자세히 담은 글",
      },
    ],
    preset: "moons",
    events: ["initialize", "expectation", "maximization", "finish"],
    advanced: [
      "군집 수는 빈 마디 기준에 민감합니다. 네 모퉁이의 집단처럼 격자가 고루 덮는 자료에서는 사이의 마디도 점을 조금씩 맡아 한 덩어리로 이어질 수 있습니다.",
      "점을 격자 위의 평균 자리로 옮기면 여러 특성의 자료를 평면 그림으로 볼 수 있습니다. 이것이 GTM의 본래 쓰임입니다.",
      "첫 격자를 놓는 방향이 자료의 굽은 모양과 맞지 않으면 격자가 접힌 채로 멈출 수 있습니다.",
    ],
  },
  "NMF Clustering": {
    purpose:
      "표를 몇 가지 부분의 합으로 풀어 행을 묶습니다. 부분도 섞는 양도 0 이상이라 빼는 일이 없고, 행마다 가장 많이 든 부분이 군집이 됩니다.",
    analogy:
      "장바구니 영수증을 몇 가지 요리의 재료로 풀어내는 일과 같습니다. 요리마다 재료 목록이 있고 장바구니는 요리 몇 인분의 합입니다.",
    operations: [
      {
        title: "무작위로 채우기",
        input: "0 이상의 표 V, 부분의 수 K",
        calculation: "섞는 양 W와 부분의 무늬 H를 작은 양수로 채웁니다.",
        output: "첫 W와 H",
      },
      {
        title: "섞는 양 고치기",
        input: "V, W, H",
        calculation:
          "표가 어림보다 크면 곱하는 값이 1보다 커지고, 작으면 1보다 작아집니다. 무늬는 그대로 둡니다.",
        output: "새 W",
      },
      {
        title: "무늬 고치기",
        input: "V, 새 W, H",
        calculation: "같은 곱셈 규칙을 열 쪽에 씁니다.",
        output: "새 H",
      },
      {
        title: "군집 읽기",
        input: "W와 H",
        calculation:
          "무늬의 길이를 모두 1로 맞추고 그만큼 섞는 양을 바꾼 뒤, 행마다 가장 큰 값을 고릅니다.",
        output: "행의 군집",
      },
    ],
    equations: [
      {
        title: "부분의 합",
        tex: "V\\approx WH,\\qquad W\\ge 0,\\;H\\ge 0",
        symbols:
          "V: n행 m열 표, W: 행마다 섞는 양 (n×K), H: 부분마다의 무늬 (K×m)",
        meaning:
          "음수를 쓸 수 없어 서로 지우지 못하므로, 부분은 자료에 정말 함께 나타나는 열을 담게 됩니다.",
        derivation: [
          "행 하나는 무늬 K개에 양을 곱해 더한 것입니다.",
          "K를 행과 열의 수보다 작게 두면 여러 행이 같은 무늬를 나누어 써야 합니다.",
        ],
      },
      {
        title: "제곱 오차의 갱신",
        tex: "W\\leftarrow W\\odot\\frac{VH^{\\top}}{WHH^{\\top}},\\qquad H\\leftarrow H\\odot\\frac{W^{\\top}V}{W^{\\top}WH}",
        symbols: "⊙와 분수: 칸마다 하는 곱셈과 나눗셈, ⊤: 행과 열을 바꾼 행렬",
        meaning: "양수에 양수를 곱하므로 저절로 0 이상으로 남습니다.",
        derivation: [
          "½‖V−WH‖²를 W로 미분하면 WHHᵀ − VHᵀ입니다.",
          "이동 폭을 W / WHHᵀ로 잡으면 빼는 항이 지워지고 곱셈만 남습니다.",
          "이 폭에서 오차가 늘지 않음은 위에서 누르는 보조 함수로 증명합니다.",
        ],
      },
      {
        title: "KL 오차의 갱신",
        tex: "W_{ic}\\leftarrow W_{ic}\\,\\frac{\\sum_j H_{cj}\\,V_{ij}/(WH)_{ij}}{\\sum_j H_{cj}}",
        symbols: "i: 행, j: 열, c: 부분, (WH)ᵢⱼ: 지금의 어림값",
        meaning:
          "칸마다 표와 어림의 비를 무늬의 무게로 평균 냅니다. 비가 모두 1이면 멈춥니다.",
        derivation: [
          "Σ V log(V/WH) − V + WH를 W로 미분하면 Σ H − Σ H·V/(WH)입니다.",
          "두 항의 비를 곱하면 기울기가 0인 곳에서 값이 바뀌지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "2×2 표를 부분 하나로",
      steps: [
        "V의 두 행은 (2, 1)과 (4, 2)입니다. W = (1, 1), H = (1, 1)에서 시작하면 제곱 오차의 절반은 (1+0+9+1)/2 = 5.5입니다.",
        "W를 고칩니다. 첫 행은 (2+1)/2 = 1.5, 둘째 행은 (4+2)/2 = 3이 되고 오차는 (0.25+0.25+1+1)/2 = 1.25로 줄어듭니다.",
        "H를 고칩니다. 분모는 1.5²+3² = 11.25이므로 (1.5×2+3×4)/11.25 = 4/3, (1.5×1+3×2)/11.25 = 2/3입니다.",
        "WH는 (2, 1)과 (4, 2)로 표와 똑같습니다. 둘째 행은 첫 행의 두 배일 뿐이라 부분 하나로 충분합니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "적으면 다른 무늬가 한 부분에 합쳐지고, 많으면 한 무늬가 여러 부분으로 쪼개집니다.",
        experiment: "3과 6에서 블록이 어떻게 바뀌는지 보세요.",
      },
      {
        key: "metric",
        effect:
          "제곱 오차는 큰 칸을 맞추는 데 힘을 쓰고, KL 오차는 작은 칸의 비율도 살핍니다.",
        experiment: "행의 크기가 크게 다른 표에서 둘을 비교하세요.",
      },
      restarts,
    ],
    complexity: {
      theory: "O(R·E·nmK)",
      implementation: "R은 시작 횟수, E는 반복 수, m은 열 수입니다.",
      space: "O(nm + (n+m)K)",
      cost: "어림 WH를 반복마다 두 번 다시 만드는 일이 대부분입니다.",
    },
    implementation: [
      "시작은 무작위 양수이고 여러 번 풀어 오차가 가장 작은 것을 보여 줍니다. 특잇값 분해로 시작하는 방법은 넣지 않았습니다.",
      "무늬의 길이를 1로 맞춘 뒤 가장 큰 계수를 읽는 규칙은 원 논문이 아니라 문서 군집화 연구에서 온 것입니다.",
      "열은 자기를 가장 많이 쓰는 부분의 블록에 그려집니다. 이는 보기 위한 것이며 군집 결과에 영향을 주지 않습니다.",
      "모든 칸이 0인 행은 어느 부분도 쓰지 않으므로 군집에 넣지 않습니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-평균은 값의 크기에 끌려 큰 행끼리 묶기 쉽습니다. NMF는 무늬와 양을 나누어 보므로 크기가 달라도 같은 부분을 찾습니다.",
      },
      {
        other: "Spherical K-Means",
        difference:
          "행의 길이를 1로 맞추면 K-평균도 이 자료를 똑같이 나눕니다. NMF의 이점은 한 행에 여러 부분이 얼마씩 섞였는지까지 알려 준다는 데 있습니다.",
      },
      {
        other: "Spectral Co-Clustering",
        difference:
          "스펙트럼 공동 군집화는 행과 열을 겹치지 않는 블록으로 나누지만, NMF에서는 한 행이나 한 열이 여러 부분에 걸칠 수 있습니다.",
      },
    ],
    references: [
      {
        title:
          "Lee & Seung (1999), Learning the parts of objects by non-negative matrix factorization",
        url: "https://www.doi.org/10.1038/44565",
        note: "원 논문",
      },
      {
        title:
          "Lee & Seung (2001), Algorithms for Non-negative Matrix Factorization",
        url: "https://papers.nips.cc/paper/1861-algorithms-for-non-negative-matrix-factorization",
        note: "두 곱셈 규칙과 오차가 늘지 않는다는 증명",
      },
      {
        title:
          "Xu, Liu & Gong (2003), Document clustering based on non-negative matrix factorization",
        url: "https://www.doi.org/10.1145/860435.860485",
        note: "계수를 군집으로 읽는 방법",
      },
    ],
    preset: "tiny",
    experimentDataset: {
      kind: "matrix",
      values: [
        [4, 5, 0, 1],
        [8, 9, 1, 0],
        [2, 2, 0, 0],
        [0, 1, 6, 5],
        [1, 0, 3, 3],
        [0, 1, 9, 8],
      ],
    },
    events: ["initialize", "assign", "prototype", "finish"],
    advanced: [
      "답은 하나가 아닙니다. 부분에 어떤 수를 곱하고 섞는 양을 그만큼 나누어도 곱이 같으므로, 읽기 전에 길이를 맞추어야 합니다.",
      "한 번 0이 된 칸은 곱셈으로 되살아나지 않습니다. 시작값에 0을 넣지 않는 까닭입니다.",
      "두 부분을 비슷하게 쓴 행은 가장 큰 계수 하나로 읽으면 정보가 사라집니다. 섞는 양 전체를 함께 보세요.",
    ],
  },
  "Archetypal Analysis": {
    purpose:
      "자료를 몇 개의 극단을 섞은 것으로 나타냅니다. 원형은 평균이 아니라 구름의 바깥 끝으로 나가고, 점마다 어느 원형을 얼마나 섞었는지 구합니다.",
    analogy:
      "운동선수를 평균 선수에 견주지 않고 가장 빠른 사람, 가장 힘센 사람, 가장 오래 버티는 사람을 섞은 것으로 말하는 일입니다.",
    operations: [
      {
        title: "첫 원형 뽑기",
        input: "점, 원형 수 K",
        calculation: "서로 다른 점 K개를 무작위로 고릅니다.",
        output: "첫 원형",
      },
      {
        title: "섞는 비율 구하기",
        input: "점, 원형",
        calculation:
          "원형을 이은 도형 안에서 점과 가장 가까운 자리를 찾습니다. 비율은 0 이상이고 합이 1입니다.",
        output: "점마다 비율 K개",
      },
      {
        title: "원형 옮기기",
        input: "비율, 나머지 원형",
        calculation:
          "한 원형만 풀어 두고 오차가 가장 작아지는 자리를 구한 뒤, 점들을 섞어 닿을 수 있는 가장 가까운 곳에 놓습니다.",
        output: "바깥으로 나간 원형",
      },
      {
        title: "군집 읽기",
        input: "섞는 비율",
        calculation: "비율이 가장 큰 원형을 고릅니다.",
        output: "점마다 군집",
      },
    ],
    equations: [
      {
        title: "목적함수",
        tex: "\\min_{A,B}\\;\\lVert X-ABX\\rVert_F^2,\\qquad a_{ik}\\ge0,\\;\\sum_k a_{ik}=1,\\;\\;b_{ki}\\ge0,\\;\\sum_i b_{ki}=1",
        symbols:
          "X: 점을 모은 행렬, A: 점마다 원형을 섞는 비율, B: 원형마다 점을 섞는 비율, Z = BX: 원형",
        meaning:
          "원형은 점들의 혼합이고 점은 원형들의 혼합입니다. 그래서 원형이 자료 밖으로 나가지 못합니다.",
        derivation: [
          "원형으로 만든 도형 밖에 있는 점만 오차를 냅니다.",
          "도형이 클수록 오차가 줄므로 원형은 자료를 감싼 테두리로 밀려납니다.",
        ],
      },
      {
        title: "한 원형의 새 자리",
        tex: "t_k=\\frac{\\sum_i a_{ik}\\left(x_i-\\sum_{l\\ne k}a_{il}z_l\\right)}{\\sum_i a_{ik}^2},\\qquad z_k=\\arg\\min_{z\\in\\mathrm{conv}(X)}\\lVert z-t_k\\rVert^2",
        symbols:
          "z_l: 다른 원형, t_k: 제약이 없을 때의 가장 좋은 자리, conv(X): 점들을 섞어 닿을 수 있는 영역",
        meaning: "제약 없이 풀고 자료의 테두리 안으로 되돌립니다.",
        derivation: [
          "다른 것을 모두 멈추면 오차는 z_k의 이차식이고 가운데가 t_k입니다.",
          "이차항의 크기가 모든 방향에서 같으므로, 영역 안에서 가장 좋은 자리는 t_k와 가장 가까운 자리입니다.",
        ],
      },
    ],
    numerical: {
      title: "원형이 (0,0), (4,0), (0,4)일 때",
      steps: [
        "점 (1, 1)은 0.5×(0,0) + 0.25×(4,0) + 0.25×(0,4)이므로 오차 없이 나타나고, 가장 큰 원형은 첫째입니다.",
        "점 (3, 3)은 도형 밖입니다. 가장 가까운 자리는 빗변의 가운데 (2, 2)이고 비율은 0, 0.5, 0.5입니다.",
        "이 점의 오차는 (3−2)² + (3−2)² = 2입니다.",
        "원형이 하나뿐이면 비율이 모두 1이라 새 자리는 평균입니다. 점이 이 세 꼭짓점이라면 (4/3, 4/3)입니다. 극단은 원형이 둘 이상일 때 나타납니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "원형의 수입니다. 자료의 꼭짓점보다 많으면 남는 원형이 테두리의 가운데로 갑니다.",
        experiment: "세 꼭짓점 자료에서 2, 3, 5를 비교하세요.",
      },
      restarts,
      {
        key: "iterations",
        effect: "작으면 원형이 바깥에 닿기 전에 멈춥니다.",
        experiment: "2로 낮추어 원형의 자리를 보세요.",
      },
    ],
    complexity: {
      theory: "O(R·E·nK·s)",
      implementation:
        "R은 시작 횟수, E는 반복 수, s는 가장 가까운 혼합을 찾을 때 거치는 단계 수입니다.",
      space: "O(nK)",
      cost: "점마다 제약이 있는 작은 최소제곱 문제를 풀어야 해서 K-평균보다 느립니다.",
    },
    implementation: [
      "비율은 울프의 최근접점 방법으로 정확히 구합니다. 원 논문은 합이 1이라는 제약을 큰 벌점으로 바꾼 비음수 최소제곱을 씁니다.",
      "특성의 단위를 맞추지 않고 그대로 씁니다. 단위가 다른 특성이 있다면 먼저 표준화해야 합니다.",
      "가장 큰 비율을 군집으로 읽는 것은 덧붙인 규칙입니다. 방법이 내놓는 답은 비율 전체입니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-평균의 중심은 군집의 한가운데에, 원형은 구름의 끝에 놓입니다. 또렷이 떨어진 집단을 나누는 일이라면 K-평균이 더 낫습니다. 세모꼴 추천 데이터에서는 두 방법의 나누기가 거의 같고, 대표가 놓이는 자리만 다릅니다.",
      },
      {
        other: "Fuzzy C-Means",
        difference:
          "두 방법 모두 여러 군집에 걸친 몫을 주지만, 퍼지 C-평균의 몫은 거리로 정하고 원형 분석의 몫은 그대로 섞으면 점이 다시 나오는 비율입니다.",
      },
      {
        other: "NMF Clustering",
        difference:
          "NMF는 0 이상의 표를 부분의 합으로 풀고 합의 크기에 제한이 없습니다. 원형 분석은 음수도 다루며 비율의 합이 1입니다.",
      },
    ],
    references: [
      {
        title: "Cutler & Breiman (1994), Archetypal Analysis",
        url: "https://www.stat.cmu.edu/technometrics/90-00/vol-36-04/v3604338.pdf",
        note: "원 논문",
      },
      {
        title:
          "Eugster & Leisch (2009), From Spider-Man to Hero — Archetypal Analysis in R",
        url: "https://www.jstatsoft.org/article/view/v030i08",
        note: "R 패키지 archetypes의 논문",
      },
    ],
    preset: "four",
    events: ["initialize", "assign", "prototype", "finish"],
    advanced: [
      "가운데에 모인 집단은 원형을 얻지 못합니다. 다른 원형을 섞으면 이미 잘 나타나므로 원형을 하나 더 두어도 그쪽으로 가지 않습니다.",
      "외딴 점 하나가 원형을 끌어갈 수 있습니다. 극단을 찾는 방법이라 평균보다 외딴 점에 약합니다.",
      "원형을 하나 늘린 풀이가 앞의 원형을 그대로 품지는 않습니다. K마다 새로 풀어 오차가 줄어드는 정도를 비교합니다.",
    ],
  },
} satisfies Record<string, Lesson>;
