import type { Lesson } from "../types";
import { sequencesDatasets } from "../../more/sequences";
const sample = (id: string, count: number) => {
  const found = sequencesDatasets.find((d) => d.id === id)!;
  return found.generate(found.seed, count, found.dimensions);
};
/** Lessons on orders, categories and overlapping complexes. */
export const patternLessons = {
  OPSM: {
    purpose:
      "몇몇 열에서 값이 같은 순서로 커지는 행을 묶습니다. 값의 크기와 폭이 달라도 순서만 같으면 됩니다.",
    analogy:
      "점수를 후하게 주는 사람과 짜게 주는 사람이라도, 음료 다섯 가지를 좋아하는 순서가 같다면 같은 입맛으로 보는 것과 같습니다.",
    operations: [
      {
        title: "순위로 바꾸기",
        input: "행과 열로 된 표",
        calculation: "행마다 값을 순위로 바꿉니다.",
        output: "순위표",
      },
      {
        title: "양 끝 정하기",
        input: "열의 모든 순서쌍",
        calculation:
          "가장 작은 열과 가장 큰 열을 정하고, 완성된 순서를 따를 행의 비율 p를 추정해 높은 후보 ℓ개를 남깁니다.",
        output: "열 두 개짜리 후보",
      },
      {
        title: "안쪽 채우기",
        input: "남은 후보",
        calculation:
          "작은 쪽과 큰 쪽을 번갈아 한 열씩 안으로 채우고, 다시 p가 높은 후보만 남깁니다.",
        output: "열 s개의 순서",
      },
      {
        title: "크기 고르기",
        input: "s마다 가장 좋은 순서",
        calculation:
          "무작위 표에서 그런 순서가 나올 확률의 한도를 구해 가장 작은 것을 고릅니다.",
        output: "행과 열의 묶음 하나",
      },
      {
        title: "빼고 되풀이",
        input: "남은 행",
        calculation: "묶음의 행을 빼고 한도를 넘을 때까지 다시 찾습니다.",
        output: "묶음 여러 개",
      },
    ],
    equations: [
      {
        title: "우연히 나올 확률의 한도",
        tex: "U(s,k)=\\frac{m!}{(m-s)!}\\sum_{i=k}^{n}\\binom{n}{i}\\left(\\frac{1}{s!}\\right)^{i}\\left(1-\\frac{1}{s!}\\right)^{n-i}",
        symbols:
          "n: 행 수, m: 열 수, s: 순서에 든 열 수, k: 순서를 따르는 행 수",
        meaning:
          "무작위 표에 k행 이상이 따르는 s열짜리 순서가 하나라도 있을 확률은 이 값을 넘지 않습니다.",
        derivation: [
          "무작위 행 하나가 정해진 순서를 따를 확률은 1/s!입니다.",
          "n행 가운데 k행 이상이 따를 확률은 이항분포의 꼬리입니다.",
          "열을 골라 늘어놓는 방법이 m!/(m−s)!가지이므로 그만큼 곱합니다.",
        ],
      },
      {
        title: "순서를 따르는 행의 비율",
        tex: "\\sum_{i}\\frac{A_i}{pA_i+(1-p)B}=n,\\qquad A_i=\\frac{\\binom{g_i}{s-f}}{\\binom{m}{s}},\\quad B=\\frac{1}{\\binom{m}{f}\\,f!}",
        symbols:
          "p: 완성된 순서를 따르는 행의 비율, f: 이미 정한 열 수, gᵢ: 행 i에서 정한 양쪽 열 사이에 남은 순위 수. 정한 열의 순서를 어긴 행은 합에서 빠집니다.",
        meaning:
          "남은 열이 들어갈 자리가 넓은 행이 많을수록 p가 커집니다. 완성되기 전의 후보를 이 값으로 견줍니다.",
        derivation: [
          "순서를 따르는 행에서 지금의 모습이 나올 확률이 A, 무작위 행에서 나올 확률이 B입니다.",
          "행마다 순서를 따르는 쪽일 확률을 구해 평균을 내면 다시 p가 되어야 합니다.",
          "이 등식을 정리하면 위의 식이 되고, 뉴턴 방법으로 풉니다.",
        ],
      },
    ],
    numerical: {
      title: "행 (1,5,9), (2,3,8), (7,1,4), (10,20,30)",
      steps: [
        "순위로 바꾸면 첫째, 둘째, 넷째 행이 모두 1 < 2 < 3입니다. 값의 폭은 상관없습니다.",
        "1열 < 2열 < 3열을 따르는 행은 4개 가운데 3개입니다.",
        "무작위 행이 이 순서를 따를 확률은 1/3! = 1/6입니다.",
        "3행 이상이 따를 확률은 4·(1/6)³·(5/6)+(1/6)⁴ = 21/1296 = 0.0162입니다.",
        "순서가 3! = 6가지이므로 한도는 0.097입니다. 이 정도면 우연히도 나올 수 있습니다.",
      ],
    },
    parameters: [
      {
        key: "maxNeighbors",
        effect:
          "단계마다 남기는 후보 수입니다. 작으면 빠르지만 끝에 가서 좋아질 순서를 놓칠 수 있습니다.",
        experiment: "1과 100에서 찾은 열과 행의 수를 비교하세요.",
      },
      {
        key: "significance",
        effect: "작으면 우연이라고 보기 어려운 묶음만 남습니다.",
        experiment: "순서가 없는 표에서 1로 올리면 무엇이 묶이는지 보세요.",
      },
      {
        key: "biclusterCount",
        effect: "되풀이할 횟수의 한도입니다.",
        experiment: "1로 줄이면 가장 뚜렷한 묶음 하나만 남습니다.",
      },
      {
        key: "minSize",
        effect: "이보다 적은 행이 따르는 순서는 살피지 않습니다.",
        experiment: "20으로 올려 작은 묶음이 사라지는지 보세요.",
      },
    ],
    complexity: {
      theory:
        "s 하나에 O(n·m²+n·m·ℓ·s)입니다. s를 모두 살피면 묶음마다 O(ℓ·n·m³)입니다.",
      implementation:
        "후보마다 순서를 지킨 행만 남겨 두고 새 열을 견주므로 뒤로 갈수록 가벼워집니다.",
      space: "O(n·(m²+ℓ·m))",
      cost: "열의 수에 가장 민감합니다.",
    },
    implementation: [
      "크기마다 가장 좋은 순서 가운데 한도가 가장 작은 것을 고릅니다.",
      "찾은 행을 빼고 되풀이하는 것은 이 구현의 선택입니다. 그래서 한 행은 한 묶음에만 듭니다.",
      "행의 값이 같으면 커진 것으로 보지 않습니다.",
    ],
    comparison: [
      {
        other: "Cheng–Church Biclustering",
        difference:
          "쳉-처치는 행마다 더한 값만 다른 묶음을 찾습니다. OPSM은 순서만 보므로 행마다 폭이 달라도 찾지만, 값이 얼마나 다른지는 보지 않습니다.",
      },
      {
        other: "xMOTIFs",
        difference:
          "xMOTIFs는 열마다 값이 거의 같은 행을 찾습니다. OPSM에서는 값이 전혀 달라도 순서가 같으면 됩니다.",
      },
    ],
    references: [
      {
        title:
          "Ben-Dor, Chor, Karp & Yakhini (2003), Discovering Local Structure in Gene Expression Data: The Order-Preserving Submatrix Problem",
        url: "https://pubmed.ncbi.nlm.nih.gov/12935334/",
        note: "방법을 제안한 논문의 초록입니다.",
      },
      {
        title: "OPSM 논문 원고",
        url: "https://www.cs.tau.ac.il/research/benny.chor//OPSM.pdf",
        note: "저자가 공개한 원고입니다.",
      },
    ],
    preset: "categorical",
    events: ["initialize", "expand", "test", "extract", "finish"],
    advanced: [
      "가장 많은 행이 따르는 순서를 찾는 문제는 NP-난해하므로 후보를 줄여 가는 근사를 씁니다.",
      "행마다 평균과 폭을 맞춘 뒤 K-평균을 쓰는 방법도 순서를 어느 정도 살립니다. 순서가 일부 열에만 있을수록 차이가 벌어집니다.",
    ],
    experimentDataset: sample("sequences-ratings", 32),
    experimentParams: { biclusterCount: 4, maxNeighbors: 50 },
  },
  COOLCAT: {
    purpose:
      "범주형 기록을 섞임이 가장 적게 느는 군집에 넣습니다. 섞임은 속성마다의 엔트로피로 재고, 잘 안 맞는 기록은 꺼내 다시 넣습니다.",
    analogy:
      "책을 꽂을 때마다 서가의 분류가 가장 덜 흐트러지는 칸을 고르고, 가끔 어색한 책을 뽑아 다시 꽂는 것과 같습니다.",
    operations: [
      {
        title: "처음 기록 고르기",
        input: "무작위 표본, 군집 수 K",
        calculation:
          "가장 다른 두 기록을 고른 뒤, 이미 고른 기록과의 최소 차이가 가장 큰 기록을 더합니다.",
        output: "기록 하나씩을 가진 군집 K개",
      },
      {
        title: "하나씩 넣기",
        input: "다음 기록",
        calculation:
          "군집마다 넣어 보고 기대 엔트로피가 가장 적게 느는 곳에 넣습니다.",
        output: "기록의 군집",
      },
      {
        title: "안 맞는 기록 꺼내기",
        input: "방금 넣은 묶음",
        calculation:
          "속성마다 군집에서 같은 값의 비율을 구해 곱하고, 가장 작은 기록을 정한 비율만큼 꺼냅니다.",
        output: "다시 넣을 기록",
      },
      {
        title: "다시 넣기",
        input: "꺼낸 기록, 지금의 군집",
        calculation: "같은 기준으로 차례로 다시 넣습니다.",
        output: "고친 군집",
      },
    ],
    equations: [
      {
        title: "기대 엔트로피",
        tex: "\\bar H=\\sum_{c}\\frac{|C_c|}{n}H(C_c),\\qquad H(C)=-\\sum_{j}\\sum_{v}p_{jv}\\log_2p_{jv}",
        symbols:
          "C_c: c번 군집, p_jv: 군집에서 j번째 속성이 값 v인 비율, n: 넣은 기록 수",
        meaning:
          "군집 안에서 값이 한결같으면 0이고, 여러 값이 고르게 섞일수록 커집니다.",
        derivation: [
          "속성이 서로 독립이라고 보면 기록의 엔트로피는 속성마다의 엔트로피의 합입니다.",
          "큰 군집의 섞임이 더 중요하므로 크기로 무게를 둡니다.",
        ],
      },
      {
        title: "넣을 때 느는 양",
        tex: "\\Delta_c=|C_c\\cup\\{r\\}|\\,H(C_c\\cup\\{r\\})-|C_c|\\,H(C_c)",
        symbols: "r: 넣을 기록, C_c: 받아들일 군집",
        meaning:
          "이 값이 가장 작은 군집에 넣으면 기대 엔트로피가 가장 작아집니다.",
        derivation: [
          "기록 하나는 군집 하나만 바꾸므로 나머지 군집의 항은 그대로입니다.",
          "n은 어디에 넣든 같으므로 차이만 견주면 됩니다.",
          "|C|·H(C)는 값의 개수만으로 구할 수 있어 기록을 다시 읽지 않습니다.",
        ],
      },
      {
        title: "두 기록의 차이",
        tex: "2H(\\{a,b\\})=2\\,\\#\\{j:a_j\\ne b_j\\}",
        symbols: "a, b: 기록 두 개, #: 값이 다른 속성의 수",
        meaning:
          "두 기록만 있는 군집의 엔트로피는 다른 속성의 수와 같습니다. 처음 기록을 고를 때 씁니다.",
        derivation: [
          "값이 같은 속성의 엔트로피는 0입니다.",
          "값이 다르면 두 값이 반씩이므로 1비트입니다.",
        ],
      },
    ],
    numerical: {
      title:
        "A = {(빨강, 원), (빨강, 원)}, B = {(파랑, 네모)}에 (빨강, 네모)를 넣을 때",
      steps: [
        "넣기 전에는 두 군집 모두 값이 한 가지라 엔트로피가 0입니다.",
        "A에 넣으면 색은 그대로이고 모양은 2:1로 섞입니다. 3·H(1/3) = 2.755비트가 늡니다.",
        "B에 넣으면 모양은 같고 색이 1:1로 섞입니다. 2·1 = 2비트가 늡니다.",
        "B가 덜 늘므로 B에 넣습니다. 기대 엔트로피는 2/4 = 0.5비트입니다.",
        "A에 넣었다면 2.755/4 = 0.689비트였습니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "군집 수입니다. 처음에 고르는 기록의 수이기도 합니다.",
        experiment: "3으로 줄이면 어떤 군집이 합쳐지는지 보세요.",
      },
      {
        key: "sampleSize",
        effect:
          "표본이 크면 서로 다른 기록을 고르기 쉽습니다. 이상한 기록이 뽑힐 가능성도 커집니다.",
        experiment: "4와 100에서 처음 고른 기록을 비교하세요.",
      },
      {
        key: "fraction",
        effect:
          "다시 넣을 기록의 비율입니다. 0이면 한 번 넣은 기록은 옮기지 않습니다.",
        experiment: "0과 0.4에서 마지막 엔트로피를 비교하세요.",
      },
      {
        key: "batchSize",
        effect: "작으면 군집이 아직 작을 때부터 자주 다시 봅니다.",
        experiment: "10과 50에서 자리를 바꾼 기록의 수를 비교하세요.",
      },
    ],
    complexity: {
      theory:
        "처음 고르기에 O(s²·m), 넣기에 O(n·K·m)입니다. s는 표본 크기, m은 속성 수입니다.",
      implementation: "속성마다 값의 개수만 고쳐 느는 양을 구합니다.",
      space: "O(n+K·m·V). V는 속성마다 값의 수입니다.",
      cost: "기록은 한 번 읽고, 묶음마다 일부만 다시 넣습니다.",
    },
    implementation: [
      "기록은 놓인 순서대로 넣고, 느는 양이 같으면 앞의 군집에 넣습니다.",
      "꺼낼 기록은 한꺼번에 군집에서 뺀 뒤 차례로 다시 넣습니다.",
      "엔트로피는 속성끼리 독립이라고 보고 더합니다.",
    ],
    comparison: [
      {
        other: "K-Modes",
        difference:
          "K-모드는 군집의 최빈값 하나와 비교합니다. COOLCAT은 모든 값의 비율을 보므로, 한 군집에서 두 값이 반반씩 나와도 둘 다 맞는 값으로 여깁니다.",
      },
      {
        other: "LIMBO",
        difference:
          "LIMBO는 기록을 요약한 뒤 정보 손실이 적은 쌍부터 합칩니다. COOLCAT은 K를 먼저 정하고 기록을 하나씩 넣습니다. 더 가볍지만 처음 고른 기록에 흔들려, 여기 쓴 주문 기록에서는 LIMBO가 대체로 더 정확합니다.",
      },
      {
        other: "Squeezer",
        difference:
          "스퀴저는 기준에 못 미치면 군집을 새로 만들고 옮기지 않습니다. COOLCAT은 군집 수가 정해져 있고 안 맞는 기록을 다시 넣습니다.",
      },
    ],
    references: [
      {
        title:
          "Barbará, Li & Couto (2002), COOLCAT: An Entropy-Based Algorithm for Categorical Clustering",
        url: "https://dl.acm.org/doi/10.1145/584792.584888",
        note: "방법을 제안한 논문입니다.",
      },
      {
        title: "clbustos/coolcat-r",
        url: "https://github.com/clbustos/coolcat-r",
        note: "공개된 R 구현입니다.",
      },
    ],
    preset: "categorical",
    events: ["initialize", "prototype", "assign", "defer", "refine", "finish"],
    advanced: [
      "한 군집이 전체의 대부분을 차지하면 처음 고른 기록 둘이 그 군집에서 함께 나올 수 있습니다. 시드를 바꾸어 견주는 것이 좋습니다.",
      "기대 엔트로피를 줄이는 것은 군집과 속성 사이의 상호정보량의 합을 키우는 것과 같습니다.",
    ],
    experimentDataset: sample("sequences-orders-unequal", 60),
    experimentParams: { k: 4, sampleSize: 30, batchSize: 15, fraction: 0.2 },
  },
  ClusterONE: {
    purpose:
      "연결망에서 서로 겹치는 단백질 복합체를 찾습니다. 노드 하나에서 시작해 안쪽 연결의 몫이 커지는 동안 이웃을 넣고 뺍니다.",
    analogy:
      "모임의 중심인물에게서 시작해, 들어오면 모임이 더 끈끈해지는 사람만 부르고 겉도는 사람은 내보내는 것과 같습니다.",
    operations: [
      {
        title: "시작 노드 고르기",
        input: "아직 어느 복합체에도 없는 노드",
        calculation: "이웃이 가장 많은 노드를 고릅니다.",
        output: "노드 하나짜리 모임",
      },
      {
        title: "넣고 빼기",
        input: "모임과 그 이웃",
        calculation:
          "이웃을 넣거나 안의 노드를 뺐을 때의 응집도를 모두 견주어 가장 많이 오르는 쪽을 고릅니다. 더 오르지 않으면 멈춥니다.",
        output: "응집도가 가장 높은 모임",
      },
      {
        title: "거르기",
        input: "다 자란 모임",
        calculation: "노드가 너무 적거나 안쪽 연결이 성긴 모임을 버립니다.",
        output: "복합체 후보",
      },
      {
        title: "겹친 후보 합치기",
        input: "복합체 후보의 모든 쌍",
        calculation: "겹침 점수가 기준 이상인 후보를 이어 하나로 합칩니다.",
        output: "겹칠 수 있는 복합체",
      },
    ],
    equations: [
      {
        title: "응집도",
        tex: "f(V)=\\frac{w_{in}(V)}{w_{in}(V)+w_{bound}(V)+p|V|}",
        symbols:
          "w_in: 모임 안 간선의 가중치 합, w_bound: 모임과 바깥을 잇는 간선의 가중치 합, p: 노드 벌점, |V|: 노드 수",
        meaning:
          "모임에 닿은 모든 연결 가운데 안쪽의 몫입니다. 1에 가까울수록 안으로 뭉쳐 있습니다.",
        derivation: [
          "p = 0이면 안쪽 연결과 바깥 연결만의 비율입니다.",
          "노드마다 아직 관측되지 않은 연결이 p만큼 있다고 보아 분모에 더합니다.",
          "그래서 약한 연결 하나로 붙은 노드는 분모를 더 키워 들어오지 못합니다.",
        ],
      },
      {
        title: "겹침 점수",
        tex: "\\omega(A,B)=\\frac{|A\\cap B|^2}{|A||B|}",
        symbols: "A, B: 복합체 후보, |·|: 노드 수",
        meaning:
          "두 후보가 같으면 1, 겹치지 않으면 0입니다. 기준 이상이면 같은 복합체로 봅니다.",
        derivation: [
          "겹친 노드가 A에서 차지하는 비율은 |A∩B|/|A|입니다.",
          "B에서의 비율은 |A∩B|/|B|입니다.",
          "두 비율을 곱하므로, 큰 후보 안에 작은 후보가 들어 있을 때는 점수가 낮습니다.",
        ],
      },
    ],
    numerical: {
      title: "가중치 1인 삼각형 a, b, c와 c에 0.2로 이어진 d, 벌점 p = 2",
      steps: [
        "이웃이 셋인 c에서 시작합니다. 안쪽 연결이 없어 응집도는 0입니다.",
        "a나 b를 넣으면 1/(1+2.2+4) = 0.139로 같으므로 둘을 함께 넣습니다.",
        "{a, b, c}의 응집도는 3/(3+0.2+6) = 0.326입니다.",
        "d까지 넣으면 3.2/(3.2+0+8) = 0.286으로 떨어지므로 넣지 않습니다.",
        "p = 0이면 3/3.2 = 0.938에서 1로 올라 d도 들어옵니다.",
      ],
    },
    parameters: [
      {
        key: "cost",
        effect:
          "크면 약하게 붙은 노드가 들어오지 못합니다. 0이면 매달린 노드가 모두 따라 들어옵니다.",
        experiment: "0과 2에서 밖에 남는 노드의 수를 비교하세요.",
      },
      {
        key: "densityThreshold",
        effect:
          "안쪽 연결의 가중치 합을 가능한 쌍의 수로 나눈 값의 하한입니다. 높이면 빽빽한 복합체만 남습니다.",
        experiment: "0.3과 0.8에서 남는 복합체를 비교하세요.",
      },
      {
        key: "threshold",
        effect:
          "낮추면 조금만 겹쳐도 합쳐집니다. 높이면 거의 같은 복합체가 여럿 남을 수 있습니다.",
        experiment: "1로 올려 겹친 후보가 몇 개 남는지 보세요.",
      },
      {
        key: "minSize",
        effect: "작은 복합체를 버리는 기준입니다.",
        experiment: "2로 낮추면 노드 둘짜리 모임이 남는지 보세요.",
      },
    ],
    complexity: {
      theory:
        "한 걸음에 경계의 노드와 안의 노드를 한 번씩 살핍니다. 전체는 시작 노드의 수와 모임의 크기에 달려 있습니다.",
      implementation:
        "모임으로 향한 가중치의 합을 노드마다 들고 있습니다. 뺄 노드마다 모임이 끊기는지 다시 확인합니다.",
      space: "O(n+e). 찾은 모임의 크기만큼 더 듭니다.",
      cost: "후보가 많으면 모든 쌍의 겹침 점수를 구하는 비용이 커집니다.",
    },
    implementation: [
      "응집도를 똑같이 올리는 노드는 함께 넣거나 뺍니다.",
      "빼면 모임이 둘로 끊기는 노드는 빼지 않습니다.",
      "넣기와 빼기의 이득이 같으면 빼기를 고릅니다.",
      "노드가 넷 이상이면 넣은 뒤 최소 밀도에 못 미치는 노드는 받지 않습니다.",
      "이웃을 덧붙이거나 다듬는 후처리와 복합체의 p값은 넣지 않았습니다.",
    ],
    comparison: [
      {
        other: "LFM",
        difference:
          "LFM도 노드 하나에서 모임을 넓히지만 모든 노드가 어딘가에 들어갈 때까지 되풀이합니다. ClusterONE은 노드 벌점과 밀도로 약하게 붙은 노드를 밖에 남깁니다.",
      },
      {
        other: "MCODE",
        difference:
          "MCODE는 이웃의 빽빽함으로 노드에 점수를 매기고 점수가 비슷한 이웃을 잇습니다. ClusterONE은 모임 전체의 안과 밖을 견주며, 한 노드가 여러 복합체에 들 수 있습니다.",
      },
    ],
    references: [
      {
        title:
          "Nepusz, Yu & Paccanaro (2012), Detecting overlapping protein complexes in protein-protein interaction networks",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3543700/",
        note: "방법을 제안한 논문입니다.",
      },
      {
        title: "ntamas/cl1",
        url: "https://github.com/ntamas/cl1",
        note: "저자가 공개한 자바 코드입니다.",
      },
    ],
    preset: "blobs",
    events: [
      "graph",
      "initialize",
      "expand",
      "prune",
      "extract",
      "merge",
      "finish",
    ],
    advanced: [
      "시작 노드가 다른 모임에도 들 수 있으므로 거의 같은 후보가 여러 번 나옵니다. 합치기 단계가 이를 정리합니다.",
      "안쪽 연결이 성기면 모임이 도중에 멈추어 한 복합체가 여러 조각으로 나올 수 있습니다.",
    ],
    experimentDataset: sample("sequences-complexes", 48),
    experimentParams: {
      cost: 2,
      densityThreshold: 0.3,
      minSize: 3,
      threshold: 0.8,
    },
  },
} satisfies Record<string, Lesson>;
