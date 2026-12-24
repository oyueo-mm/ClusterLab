import type { Field } from "../../parameters";
import type { MoreSpecs } from "../spec";

const k = (hint: string, label = "군집 수 K", min = 1): Field => ({
  key: "k",
  label,
  min,
  max: 12,
  hint,
});
const runs: Field = {
  key: "runs",
  label: "모을 분할 수",
  min: 1,
  max: 60,
  hint: "K-Means를 무작위 시작으로 이만큼 돌립니다.",
};
const baseClusters: Field = {
  key: "maxClusters",
  label: "분할마다 쓸 K",
  min: 2,
  max: 40,
  hint: "마지막 군집 수와 달라도 됩니다.",
};
const view: Field = {
  key: "selection",
  label: "분할이 보는 것",
  options: ["all", "direction"],
  optionLabels: { all: "모든 좌표", direction: "무작위 방향 하나" },
  hint: "한 방향만 보면 분할 하나하나가 훨씬 부정확해집니다.",
};
const slack: Field = {
  key: "fraction",
  label: "허용 불균형",
  min: 0,
  max: 1,
  step: 0.05,
  hint: "군집 크기가 평균보다 이 비율만큼 커질 수 있습니다.",
};
const paper = "https://www.jmlr.org/papers/v3/strehl02a.html";
const metis = "https://doi.org/10.1137/S1064827595287997";

export const consensusSpecs = {
  CSPA: {
    koreanName: "유사도 분할 합의 군집화",
    family: "앙상블·그래프 분할",
    aliases:
      "CSPA cluster-based similarity partitioning algorithm 합의 앙상블 consensus ensemble Strehl Ghosh METIS 유사도 분할",
    inputs: [],
    fields: [
      k("유사도 그래프를 이 수만큼 비슷한 크기로 자릅니다."),
      runs,
      baseClusters,
      view,
      slack,
    ],
    defaults: {
      k: 2,
      runs: 12,
      maxClusters: 10,
      selection: "all",
      fraction: 0.05,
    },
    seeded: true,
    workingBytes: (n) => 24 * n * n,
    detail: {
      timeComplexity: "O(n²Kr)",
      spaceComplexity: "O(n²)",
      traceKinds: [
        "assign",
        "connect",
        "aggregate",
        "expand",
        "refine",
        "finish",
      ],
      visualizations: ["모은 분할", "함께 묶인 비율", "조각을 다듬는 과정"],
      validation: "independent-numpy",
      limitations:
        "모든 쌍의 유사도를 저장하고, 군집 크기를 비슷하게 맞춥니다. 크기가 크게 다른 군집은 쪼개집니다. METIS 대신 작은 다단계 분할기를 직접 구현했습니다.",
      references: [paper, metis],
    },
    recommend: {
      primary: "moons",
      extra: "five",
      limit: "unequal",
      purpose: "여러 분할에서 함께 묶인 점끼리 모으기",
      observe:
        "분할 하나하나는 초승달을 여러 토막으로 끊지만, 모으면 두 초승달이 나옵니다.",
      params: { k: 2, runs: 12, maxClusters: 10, selection: "all" },
      extraParams: { k: 5, maxClusters: 5 },
      limitParams: { k: 3, maxClusters: 3 },
      count: 120,
    },
    load: () => import("./cspa").then((m) => m.cspa),
  },
  HGPA: {
    koreanName: "하이퍼그래프 분할 합의 군집화",
    family: "앙상블·하이퍼그래프",
    aliases:
      "HGPA hypergraph partitioning algorithm 하이퍼그래프 초그래프 합의 앙상블 consensus ensemble Strehl Ghosh hMETIS",
    inputs: [],
    fields: [
      k("점을 이 수만큼 비슷한 크기로 나눕니다."),
      runs,
      baseClusters,
      view,
      slack,
    ],
    defaults: {
      k: 4,
      runs: 12,
      maxClusters: 6,
      selection: "all",
      fraction: 0.05,
    },
    seeded: true,
    workingBytes: (n, o) => 48 * n * o.runs,
    detail: {
      timeComplexity: "O(nKr)",
      spaceComplexity: "O(nr)",
      traceKinds: [
        "assign",
        "connect",
        "aggregate",
        "expand",
        "refine",
        "finish",
      ],
      visualizations: ["모은 분할", "끈으로 묶인 점", "잘리지 않은 끈"],
      validation: "independent-numpy",
      limitations:
        "끈이 조금 잘렸는지 절반이 잘렸는지는 구별하지 않고, 군집 크기를 비슷하게 맞춥니다. hMETIS 대신 작은 다단계 분할기를 직접 구현했고, 이득이 있는 점을 훑어서 찾으므로 표의 이론값보다 느립니다.",
      references: [paper, metis],
    },
    recommend: {
      primary: "four",
      extra: "moons",
      limit: "circles",
      purpose: "모은 군집을 되도록 자르지 않고 점 나누기",
      observe:
        "분할마다 K가 6이라 네 무리를 제각각 쪼개지만, 끈이 적게 잘리는 곳은 네 무리의 사이입니다.",
      params: { k: 4, runs: 12, maxClusters: 6, selection: "all" },
      extraParams: { k: 2, maxClusters: 10 },
      limitParams: { k: 2, maxClusters: 8 },
      count: 120,
    },
    load: () => import("./hgpa").then((m) => m.hgpa),
  },
  MCLA: {
    koreanName: "메타 군집 합의 군집화",
    family: "앙상블·군집의 군집",
    aliases:
      "MCLA meta clustering algorithm 메타 클러스터링 합의 앙상블 consensus ensemble Strehl Ghosh Jaccard",
    inputs: [],
    fields: [
      k("모은 군집을 이 수의 묶음으로 나눕니다."),
      runs,
      baseClusters,
      view,
    ],
    defaults: { k: 3, runs: 12, maxClusters: 3, selection: "all" },
    seeded: true,
    neurons: true,
    workingBytes: (n, o) =>
      8 * n * o.k + 48 * (o.runs * Math.min(n, o.maxClusters)) ** 2,
    detail: {
      timeComplexity: "O(nK²r²)",
      spaceComplexity: "O(nK + K²r²)",
      traceKinds: [
        "assign",
        "prototype",
        "connect",
        "aggregate",
        "expand",
        "refine",
        "finish",
      ],
      visualizations: ["모은 분할", "군집끼리의 겹침", "점마다 소속 비율"],
      validation: "independent-numpy",
      limitations:
        "분할마다 서로 짝이 되는 군집이 있다고 봅니다. 분할의 K가 크거나 모양이 굽으면 짝이 맞지 않습니다. 점을 얻지 못한 묶음이 사라져 K개보다 적게 남을 수 있습니다. METIS 대신 작은 다단계 분할기를 직접 구현했습니다.",
      references: [paper, metis],
    },
    recommend: {
      primary: "unequal",
      extra: "five",
      limit: "circles",
      purpose: "여러 분할의 군집끼리 먼저 짝짓기",
      observe:
        "크기가 다른 세 무리입니다. 시작이 나빠 잘못 나뉜 분할이 섞여도 짝지은 묶음이 바로잡습니다.",
      params: { k: 3, runs: 12, maxClusters: 3, selection: "all" },
      extraParams: { k: 5, maxClusters: 5 },
      limitParams: { k: 2, maxClusters: 8 },
      count: 120,
      previewCount: 120,
    },
    load: () => import("./mcla").then((m) => m.mcla),
  },
  "NR-Kmeans": {
    koreanName: "비중복 K-평균",
    family: "부분공간·여러 분할",
    aliases:
      "NR-Kmeans NrKmeans non-redundant k-means 비중복 케이민즈 대안 군집 alternative clustering subspace 직교 부분공간 Mautz",
    inputs: ["numeric"],
    fields: [
      k("첫째 공간에서 찾을 군집 수입니다.", "첫째 분할의 K"),
      {
        key: "maxClusters",
        label: "둘째 분할의 K",
        min: 1,
        max: 12,
        hint: "둘째 공간에서 찾을 군집 수입니다.",
      },
      {
        key: "selection",
        label: "남는 공간",
        options: ["none", "noise"],
        optionLabels: { none: "두지 않음", noise: "따로 둠" },
        hint: "어느 분할에도 쓸모없는 축을 모읍니다. 특성이 3개 이상일 때만 둡니다.",
      },
      {
        key: "runs",
        label: "다시 시작하는 횟수",
        min: 1,
        max: 50,
        hint: "오차가 가장 작은 결과를 씁니다.",
      },
      {
        key: "iterations",
        label: "최대 반복",
        min: 1,
        max: 200,
        hint: "소속이 그대로면 그 전에 멈춥니다.",
      },
    ],
    defaults: {
      k: 3,
      maxClusters: 4,
      selection: "none",
      runs: 10,
      iterations: 50,
    },
    seeded: true,
    silhouette: false,
    detail: {
      timeComplexity: "O(RT(nKd² + d³))",
      spaceComplexity: "O(nd + d²)",
      traceKinds: [
        "initialize",
        "rank",
        "assign",
        "eigen",
        "extract",
        "finish",
      ],
      visualizations: ["두 분할의 공간", "축을 나누는 값", "두 분할의 교차표"],
      validation: "independent-numpy",
      limitations:
        "분할은 둘까지, 축이 남는 공간은 하나까지 둡니다. 군집 수는 직접 정합니다. 화면의 색은 한 번에 한 분할만 보여 주고, 마지막에는 첫째 분할을 남깁니다.",
      references: [
        "https://doi.org/10.1145/3219819.3219945",
        "https://github.com/collinleiber/ClustPy",
      ],
    },
    recommend: {
      primary: "consensus-two-groupings",
      extra: "consensus-turned-groupings",
      limit: "numeric-base",
      purpose: "같은 점에서 서로 무관한 두 분할 찾기",
      observe:
        "화면은 특성 1·2입니다. 둘째 분할의 색은 화면에서 뒤섞여 보이지만 자기 공간에서는 네 무리로 갈립니다.",
      params: { k: 3, maxClusters: 4, selection: "none", runs: 10 },
      extraParams: { selection: "noise" },
      limitParams: { k: 3, maxClusters: 3 },
      count: 120,
      limitCount: 48,
    },
    load: () => import("./nrkmeans").then((m) => m.nrkmeans),
  },
  "Co-Regularized Spectral Clustering": {
    koreanName: "공동 정규화 스펙트럼 군집화",
    family: "그래프·다중 시점",
    aliases:
      "co-regularized multi-view spectral clustering 다중 시점 멀티뷰 공동정규화 스펙트럴 Kumar Rai Daume mvlearn",
    inputs: ["numeric"],
    fields: [
      k("시점마다 고유벡터도 이 수만큼 씁니다."),
      {
        key: "lambda",
        label: "맞추는 세기 λ",
        min: 0,
        max: 10,
        step: 0.05,
        hint: "0이면 두 시점을 따로 풉니다.",
      },
      {
        key: "bandwidth",
        label: "커널 폭 배율",
        min: 0.05,
        max: 5,
        step: 0.05,
        hint: "시점마다 거리의 중앙값에 이 값을 곱해 폭으로 씁니다.",
      },
      {
        key: "iterations",
        label: "최대 반복",
        min: 1,
        max: 50,
        hint: "목적함수가 늘지 않으면 그 전에 멈춥니다.",
      },
    ],
    defaults: { k: 4, lambda: 0.5, bandwidth: 1, iterations: 10 },
    seeded: true,
    silhouette: false,
    workingBytes: (n) => 160 * n * n,
    detail: {
      timeComplexity: "O(n²d + Tn³)",
      spaceComplexity: "O(n²)",
      traceKinds: [
        "initialize",
        "graph",
        "eigen",
        "embedding",
        "refine",
        "test",
        "assign",
        "finish",
      ],
      visualizations: ["시점마다의 그래프", "맞추어 가는 좌표", "일치도"],
      validation: "independent-numpy",
      limitations:
        "특성을 앞뒤 절반으로 나눈 두 시점만 다룹니다. 두 시점이 같은 군집을 가리킨다고 가정하므로, 서로 무관한 시점이면 결과가 오히려 나빠질 수 있습니다.",
      references: [
        "https://papers.nips.cc/paper/4360-co-regularized-multi-view-spectral-clustering",
        "https://github.com/mvlearn/mvlearn",
      ],
    },
    recommend: {
      primary: "consensus-quarters",
      extra: "consensus-noisy-views",
      limit: "consensus-two-groupings",
      purpose: "두 시점이 서로 맞는 좌표 찾기",
      observe:
        "시점 1만 보면 위아래를, 시점 2만 보면 좌우를 가르지 못합니다. 서로 맞춘 뒤에야 네 무리가 갈립니다.",
      params: { k: 4, lambda: 0.5, bandwidth: 1, iterations: 10 },
      previewGiven: true,
      extraParams: { k: 3 },
      limitParams: { k: 3 },
      count: 120,
    },
    load: () => import("./coregularized").then((m) => m.coregularized),
  },
} satisfies MoreSpecs<"consensus">;
