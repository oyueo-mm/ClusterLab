import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const prototypesDetails = {
  "Global K-Means": {
    timeComplexity: "O(n²K²t), 빠른 방식은 O(n²K + nK²t)",
    spaceComplexity: "O(n + K)",
    traceKinds: [
      "initialize",
      "test",
      "rank",
      "insert",
      "move",
      "assign",
      "finish",
    ],
    visualizations: ["후보 자리의 좋고 나쁨", "후보마다 얻은 오차"],
    validation: "independent-sklearn",
    limitations:
      "K가 하나 적은 답에서 출발하므로 진짜 최솟값을 보장하지는 않습니다. 이미 중심이 놓인 자리의 점은 시험하지 않습니다.",
    references: ["https://doi.org/10.1016/S0031-3203(02)00060-2"],
  },
  "Sparse K-Means": {
    timeComplexity: "O(RnKpt)",
    spaceComplexity: "O(np)",
    traceKinds: [
      "initialize",
      "assign",
      "move",
      "dimension",
      "prune",
      "finish",
    ],
    visualizations: ["열마다의 가중치", "열마다 벌어진 정도"],
    validation: "independent-sklearn",
    limitations:
      "한도 s를 순열 검정으로 고르는 절차는 없습니다. sparcl의 하티건–웡 대신 로이드 반복과 K-평균++ 시작을 씁니다.",
    references: ["https://doi.org/10.1198/jasa.2010.tm09415"],
  },
  "Deterministic Annealing": {
    timeComplexity: "O(LtnKd + LKd³), L은 온도 단계 수",
    spaceComplexity: "O(nK)",
    traceKinds: [
      "initialize",
      "decay",
      "split",
      "move",
      "assign",
      "merge",
      "finish",
    ],
    visualizations: ["중심이 갈라진 자취", "중심마다의 임계 온도"],
    validation: "independent-numpy",
    limitations:
      "거리는 제곱 유클리드만 씁니다. 한 번에 중심 하나씩 가르며, 끝낼 온도는 첫 임계 온도에 대한 비율로 줍니다.",
    references: ["https://doi.org/10.1109/5.726788"],
  },
  "Subtractive Clustering": {
    timeComplexity: "O(n²d + Kn)",
    spaceComplexity: "O(n)",
    traceKinds: [
      "initialize",
      "density",
      "prototype",
      "decay",
      "prune",
      "stability",
      "assign",
      "finish",
    ],
    visualizations: ["깎이는 전위의 지형", "후보의 판정"],
    validation: "independent-numpy",
    limitations:
      "원 논문은 중심까지만 구합니다. 점의 소속은 가장 가까운 중심으로 정했습니다. 전위의 지형은 두 열일 때만 그립니다.",
    references: ["https://doi.org/10.3233/IFS-1994-2306"],
  },
  "QT Clustering": {
    timeComplexity: "O(n³)",
    spaceComplexity: "O(n²)",
    traceKinds: ["initialize", "test", "expand", "extract", "prune", "finish"],
    visualizations: ["후보의 테두리와 지름", "점마다 키운 후보의 크기"],
    validation: "independent-numpy",
    limitations:
      "논문의 잭나이프 상관 대신 유클리드 거리를 씁니다. 거리를 모두 저장합니다.",
    references: ["https://doi.org/10.1101/gr.9.11.1106"],
  },
  "Fuzzy C-Shells": {
    timeComplexity: "O(RtnKd)",
    spaceComplexity: "O(nK)",
    traceKinds: ["initialize", "maximization", "assign", "finish"],
    visualizations: ["원 테두리", "소속도에 따른 색"],
    validation: "independent-numpy",
    limitations:
      "원과 구만 찾습니다. 타원으로 넓힌 방법은 넣지 않았습니다. 시작 원을 고르는 방법과 원을 맞추는 반복은 이 구현에서 정했습니다.",
    references: [
      "https://www.sciencedirect.com/science/article/abs/pii/0031320392901345",
    ],
  },
} satisfies MoreDetails<"prototypes">;
