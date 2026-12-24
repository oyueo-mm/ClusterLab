import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { centroidLessons2 } from "./centroid-2";
import { centroidLessons3 } from "./centroid-3";
export const centroidLessons = {
  ...centroidLessons2,
  ...centroidLessons3,
  "K-Center": {
    purpose:
      "가장 멀리 떨어진 점까지의 거리를 줄이도록 대표점 K개를 고릅니다. 평균이 아니라 최악의 경우를 줄이는 문제라서, 시설 배치나 데이터 요약에 어울립니다.",
    analogy:
      "소방서 K곳을 지을 때, 가장 먼 집까지의 거리를 줄이는 문제와 같습니다. 지금 소방서에서 가장 먼 집 옆에 다음 소방서를 짓습니다.",
    operations: [
      {
        title: "첫 대표점",
        input: "점 전체, 시드",
        calculation: "점 하나를 무작위로 고르고 모든 점과의 거리를 잽니다.",
        output: "각 점의 최근접 거리",
      },
      {
        title: "가장 먼 점 찾기",
        input: "각 점의 최근접 거리",
        calculation: "그 거리가 가장 큰 점을 찾습니다.",
        output: "다음 대표점",
      },
      {
        title: "더 가까운 점 옮기기",
        input: "새 대표점",
        calculation: "새 대표점이 더 가까운 점만 소속과 거리를 바꿉니다.",
        output: "새 소속, 줄어든 최대 반경",
      },
      {
        title: "K개까지 반복",
        input: "대표점 목록",
        calculation: "대표점이 K개가 되거나 모든 점의 거리가 0이면 멈춥니다.",
        output: "군집과 최대 반경",
      },
    ],
    equations: [
      {
        title: "줄이려는 값",
        tex: "r(C)=\\max_{i}\\min_{c\\in C}\\lVert x_i-c\\rVert",
        symbols: "C: 대표점 K개의 집합, xᵢ: i번째 점",
        meaning: "대표점에서 가장 먼 점까지의 거리입니다.",
        derivation: [
          "점마다 가장 가까운 대표점까지의 거리를 구합니다.",
          "그 가운데 가장 큰 값이 최대 반경입니다.",
        ],
      },
      {
        title: "최적의 두 배 이내",
        tex: "r(C_{\\text{greedy}})\\le 2\\,r(C^{*})",
        symbols: "C*: 최적 대표점 집합, C_greedy: 이 방법이 고른 집합",
        meaning:
          "거리가 삼각부등식을 지키면 결과가 최적의 두 배를 넘지 않습니다.",
        derivation: [
          "끝났을 때 반경이 r이면, 대표점 K개와 가장 먼 점까지 K+1개가 서로 r 이상 떨어져 있습니다.",
          "최적 군집은 K개뿐이므로 그중 두 점은 같은 군집에 들어갑니다.",
          "두 점은 같은 중심에서 r* 이내이므로 r ≤ 2r*입니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위 네 점, K=2",
      steps: [
        "점 0, 1, 9, 10에서 0을 첫 대표점으로 둡니다. 거리는 0, 1, 9, 10입니다.",
        "가장 먼 10이 두 번째 대표점입니다. 9는 거리가 9에서 1로 줄어 옮겨 갑니다.",
        "군집은 {0, 1}과 {9, 10}, 최대 반경은 1입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "대표점을 늘리면 최대 반경은 줄거나 그대로입니다.",
        experiment:
          "K를 하나씩 늘리며 최대 반경이 크게 줄다 멈추는 곳을 찾아보세요.",
      },
    ],
    complexity: {
      theory: "O(nKd)",
      implementation: "대표점을 고를 때마다 점 전체와의 거리를 한 번 잽니다.",
      space: "O(n)",
      cost: "K-Means와 달리 반복 수렴 과정이 없습니다.",
    },
    implementation: [
      "거리가 같으면 먼저 나온 점을 고릅니다.",
      "서로 다른 점이 K개보다 적으면 그만큼만 고릅니다.",
    ],
    comparison: [
      {
        other: "K-Means",
        difference:
          "K-Means는 평균 제곱 거리를, K-센터는 가장 먼 거리를 줄입니다.",
      },
      {
        other: "PAM",
        difference: "PAM은 거리의 합을 줄이므로 이상치 하나에 덜 흔들립니다.",
      },
    ],
    references: [
      {
        title:
          "Gonzalez (1985), Clustering to minimize the maximum intercluster distance",
        url: "https://doi.org/10.1016/0304-3975(85)90224-5",
        note: "최원점 탐욕법과 2-근사 증명",
      },
      {
        title: "Metric k-center",
        url: "https://en.wikipedia.org/wiki/Metric_k-center",
        note: "문제 정의와 난해성",
      },
    ],
    preset: "five",
    events: ["initialize", "distance", "assign", "finish"],
    advanced: [
      "P≠NP이면 2보다 작은 근사비를 보장하는 다항 시간 방법은 없습니다.",
      "이상치도 반드시 덮어야 하므로 외딴 점이 대표점을 하나 차지할 수 있습니다.",
    ],
    experimentParams: { k: 3 },
  },
} satisfies Record<MoreId<"centroid">, Lesson>;
