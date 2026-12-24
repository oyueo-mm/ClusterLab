import type { MoreDetails } from "../spec";

const traceKinds = ["initialize", "assign", "maximization", "finish"] as const;
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const fuzzyDetails = {
  "Gustafson–Kessel": {
    timeComplexity: "O(TK(nd²+d³))",
    spaceComplexity: "O(nK+Kd²)",
    traceKinds: [...traceKinds],
    visualizations: ["군집별 타원", "소속도 색", "목적함수"],
    validation: "independent-numpy",
    limitations:
      "모든 군집의 부피를 같다고 봅니다. 크기가 크게 다르면 큰 군집의 가장자리를 작은 군집이 가져갑니다.",
    references: ["https://doi.org/10.1109/CDC.1978.268028"],
  },
  "Gath–Geva": {
    timeComplexity: "O(TK(nd²+d³))",
    spaceComplexity: "O(nK+Kd²)",
    traceKinds: [...traceKinds],
    visualizations: ["군집별 타원", "몫과 넓이", "소속도 최대 변화"],
    validation: "independent-numpy",
    limitations:
      "거리가 지수로 커져 시작 자리에 민감합니다. 잡음도 한 군집이 떠안습니다. K를 고르는 절차는 넣지 않았습니다.",
    references: ["https://doi.org/10.1109/34.192473"],
  },
  "Fuzzy C-Medoids": {
    timeComplexity: "O(n²d+RTKn²)",
    spaceComplexity: "O(n²)",
    traceKinds: [...traceKinds],
    visualizations: ["실제 대표점", "군집별 비용"],
    validation: "analytical-tests",
    limitations:
      "거리표를 모두 담으므로 큰 데이터에는 무겁습니다. 둥글지 않은 군집은 가르지 못합니다.",
    references: ["https://doi.org/10.1109/91.940971"],
  },
  "Kernel Fuzzy C-Means": {
    timeComplexity: "O(n²d+RTKn²)",
    spaceComplexity: "O(n²)",
    traceKinds: [...traceKinds],
    visualizations: ["휘어진 경계", "소속도 색", "시도별 목적함수"],
    validation: "analytical-tests",
    limitations:
      "가우시안 커널만 씁니다. 평균이 특징 공간에 있어 중심을 그릴 수 없습니다. 동심원에서는 목적함수가 작은 답이 두 원을 반으로 자릅니다.",
    references: ["https://doi.org/10.1016/j.fss.2009.10.021"],
  },
  "Noise Clustering": {
    timeComplexity: "O(RTnKd)",
    spaceComplexity: "O(nK)",
    traceKinds: [...traceKinds],
    visualizations: ["잡음 거리 원", "소속도 색", "목적함수"],
    validation: "independent-numpy",
    limitations:
      "잡음 거리가 하나뿐이라, 넓게 퍼진 군집은 가장자리가 잡음으로 떨어지고 촘촘한 군집은 먼 점까지 받아들입니다.",
    references: ["https://doi.org/10.1016/0167-8655(91)90002-4"],
  },
} satisfies MoreDetails<"fuzzy">;
