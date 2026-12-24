import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const linkageDetails = {
  Genie: {
    timeComplexity: "O(n²d + n² log n)",
    spaceComplexity: "O(n)",
    traceKinds: ["initialize", "mst", "merge", "extract"],
    visualizations: ["최소 신장 나무", "덴드로그램", "지니 계수", "군집 크기"],
    validation: "analytical-tests",
    limitations:
      "신장 나무를 모든 쌍의 거리로 구하고, 합칠 간선은 목록을 훑어 찾습니다. genieclust의 잡음점 처리와 건너뛰기 목록은 넣지 않았습니다.",
    references: [
      "https://doi.org/10.1016/j.ins.2016.05.003",
      "https://github.com/gagolews/genieclust",
    ],
  },
  "Zahn MST Clustering": {
    timeComplexity: "O(n²d + n·m)",
    spaceComplexity: "O(n·m)",
    traceKinds: ["initialize", "mst", "connect", "test", "split", "extract"],
    visualizations: ["최소 신장 나무", "간선 주변 비교", "길이 비율"],
    validation: "analytical-tests",
    limitations:
      "양쪽 주변의 평균과 표준편차로 간선을 판정하는 기본 방식만 다룹니다. 논문의 접한 군집용 지름 분석과 밀도 기울기 분석은 넣지 않았습니다. 작은 조각을 잡음으로 두는 설정은 논문에 없는 추가 기능입니다.",
    references: ["https://doi.org/10.1109/T-C.1971.223083"],
  },
  "Minimax Linkage": {
    timeComplexity: "O(n³) 최악",
    spaceComplexity: "O(n²)",
    traceKinds: ["initialize", "merge", "extract"],
    visualizations: ["대표점과 덮는 공", "덴드로그램", "병합 높이"],
    validation: "analytical-tests",
    limitations:
      "최근접 이웃 사슬 대신 가장 가까운 쌍을 직접 찾습니다. 공은 화면의 두 축으로 그리며, 200개가 넘는 데이터는 병합 단계를 솎아 보여 줍니다.",
    references: [
      "https://doi.org/10.1198/jasa.2011.tm10183",
      "https://github.com/cran/protoclust",
    ],
  },
  "Bayesian Hierarchical Clustering": {
    timeComplexity: "O(n²d³) 보통, O(n³d³) 최악",
    spaceComplexity: "O(nd²)",
    traceKinds: ["initialize", "merge", "test", "extract"],
    visualizations: ["덴드로그램", "한 군집일 확률", "로그 증거"],
    validation: "analytical-tests",
    limitations:
      "정규분포 군집과 정규-역위샤트 사전분포만 다룹니다. 사전분포는 데이터에서 한 번 정하고, 논문이 제안한 하이퍼파라미터 최적화는 하지 않습니다.",
    references: [
      "https://icml.cc/Conferences/2005/proceedings/papers/038_Bayesian_HellerGhahramani.pdf",
      "https://github.com/stuartsale/pyBHC",
    ],
  },
  "Convex Clustering": {
    timeComplexity: "O(n²d + LTmd)",
    spaceComplexity: "O(Ln + md)",
    traceKinds: ["initialize", "move", "extract"],
    visualizations: ["움직이는 중심", "중심의 자취", "덴드로그램"],
    validation: "analytical-tests",
    limitations:
      "ℓ₂ 노름만 다루며 λ 경로를 몇십 개의 값에서 풉니다. 값마다 상대 쌍대 간격 1e-5 또는 최대 반복에서 멈추는 근사해입니다. 이웃 그래프가 K보다 많은 조각이면 이웃 수를 자동으로 늘립니다.",
    references: [
      "https://doi.org/10.1080/10618600.2014.948181",
      "https://github.com/cran/cvxclustr",
    ],
  },
  "Power Iteration Clustering": {
    timeComplexity: "O(n²d + Tn²)",
    spaceComplexity: "O(n²)",
    traceKinds: ["graph", "initialize", "eigen", "assign"],
    visualizations: ["유사도 연결", "정렬한 1차원 값", "변화 속도"],
    validation: "analytical-tests",
    limitations:
      "모든 쌍의 RBF 유사도를 쓰므로 희소 그래프에서의 속도 이점은 나타나지 않습니다. 무작위 벡터 여러 개를 쓰는 확장은 넣지 않았습니다.",
    references: [
      "https://icml.cc/Conferences/2010/papers/387.pdf",
      "https://spark.apache.org/docs/latest/mllib-clustering.html",
    ],
  },
  "Self-Tuning Spectral Clustering": {
    timeComplexity: "O(n³ + nK⁴)",
    spaceComplexity: "O(n²)",
    traceKinds: [
      "initialize",
      "neighbors",
      "graph",
      "eigen",
      "refine",
      "test",
      "extract",
    ],
    visualizations: ["점별 척도", "고유값", "K별 맞춤 품질"],
    validation: "analytical-tests",
    limitations:
      "회전각을 경사하강 대신 평면마다 직선 탐색으로 찾습니다. K=1은 시험하지 않으므로 구조가 없는 데이터도 둘 이상으로 나눕니다. 품질 동점 기준 0.001은 원저자 코드를 다시 확인하지 못한 값입니다.",
    references: [
      "https://papers.neurips.cc/paper/2619-self-tuning-spectral-clustering.pdf",
      "https://github.com/kgori/scluster",
    ],
  },
  SpecialK: {
    timeComplexity: "O(n³ + K²·TnD)",
    spaceComplexity: "O(n²)",
    traceKinds: [
      "initialize",
      "graph",
      "embedding",
      "assign",
      "test",
      "extract",
    ],
    visualizations: ["이웃 그래프", "고유값", "군집 쌍 사이 연결", "확률 상한"],
    validation: "analytical-tests",
    limitations:
      "간선 무게를 모두 1로 둡니다. 저자의 공개 코드와 ClustPy는 이웃 그래프의 간선에 거리를 씁니다. 상한이 보수적이라 점이 적거나 임베딩 차원이 작으면 나누지 못합니다.",
    references: [
      "https://arxiv.org/pdf/1907.02343",
      "https://github.com/Sibylse/SpecialK",
    ],
  },
} satisfies MoreDetails<"linkage">;
