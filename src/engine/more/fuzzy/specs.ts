import type { Field } from "../../parameters";
import type { MoreSpecs } from "../spec";

const k = (hint: string): Field => ({
  key: "k",
  label: "군집 수 K",
  min: 1,
  max: 12,
  hint,
});
const fuzziness = (
  hint = "1에 가까우면 한 군집에 몰리고, 크면 고르게 나뉩니다.",
): Field => ({
  key: "fuzziness",
  label: "퍼지 지수 m",
  min: 1.05,
  max: 5,
  step: 0.05,
  hint,
});
const iterations: Field = {
  key: "iterations",
  label: "최대 반복",
  min: 1,
  max: 300,
  hint: "소속도가 멈추면 먼저 끝납니다.",
};
const warm: Field = {
  key: "warmIterations",
  label: "준비 반복",
  min: 0,
  max: 100,
  hint: "둥근 거리의 퍼지 C-평균으로 시작 자리를 잡는 횟수",
};
const runs: Field = {
  key: "runs",
  label: "시도 횟수",
  min: 1,
  max: 50,
  hint: "시작점을 바꿔 풀고 가장 좋은 풀이를 씁니다.",
};
const traceKinds = ["initialize", "assign", "maximization", "finish"] as const;

export const fuzzySpecs = {
  "Gustafson–Kessel": {
    koreanName: "구스타프슨–케셀",
    family: "퍼지·군집별 거리",
    aliases:
      "Gustafson Kessel GK 구스타프손 케셀 fuzzy covariance 퍼지 공분산 적응 거리 마할라노비스 타원 adaptive norm",
    inputs: [],
    fields: [
      k("군집마다 거리 재는 자를 따로 둡니다."),
      fuzziness(),
      warm,
      iterations,
    ],
    defaults: { k: 3, fuzziness: 2, warmIterations: 10, iterations: 100 },
    seeded: true,
    detail: {
      timeComplexity: "O(TK(nd²+d³))",
      spaceComplexity: "O(nK+Kd²)",
      traceKinds: [...traceKinds],
      visualizations: ["군집별 타원", "소속도 색", "목적함수"],
      validation: "independent-numpy",
      limitations:
        "모든 군집의 부피를 같다고 봅니다. 크기가 크게 다르면 큰 군집의 가장자리를 작은 군집이 가져갑니다.",
      references: ["https://doi.org/10.1109/CDC.1978.268028"],
    },
    workingBytes: (n, o) => n * o.k * o.iterations * 24,
    recommend: {
      primary: "fuzzy-directions",
      extra: "anisotropic",
      limit: "fuzzy-sizes",
      purpose: "군집마다 다른 타원 거리",
      observe: "나란히 붙은 두 타원을 가르며 자의 방향이 어떻게 도는지 봅니다.",
      params: { k: 3 },
      count: 120,
    },
    load: () => import("./gustafsonkessel").then((m) => m.gustafsonKessel),
  },
  "Gath–Geva": {
    koreanName: "가트–게바",
    family: "퍼지·최대우도 거리",
    aliases:
      "Gath Geva GG 개스 게바 fuzzy maximum likelihood FMLE 퍼지 최대우도 지수 거리 exponential distance",
    inputs: [],
    fields: [
      k("군집마다 모양, 크기, 몫을 따로 맞춥니다."),
      fuzziness(),
      warm,
      iterations,
    ],
    defaults: { k: 3, fuzziness: 2, warmIterations: 10, iterations: 100 },
    seeded: true,
    silhouette: false,
    detail: {
      timeComplexity: "O(TK(nd²+d³))",
      spaceComplexity: "O(nK+Kd²)",
      traceKinds: [...traceKinds],
      visualizations: ["군집별 타원", "몫과 넓이", "소속도 최대 변화"],
      validation: "independent-numpy",
      limitations:
        "거리가 지수로 커져 시작 자리에 민감합니다. 잡음도 한 군집이 떠안습니다. K를 고르는 절차는 넣지 않았습니다.",
      references: ["https://doi.org/10.1109/34.192473"],
    },
    workingBytes: (n, o) => n * o.k * o.iterations * 24,
    recommend: {
      primary: "fuzzy-sizes",
      extra: "density",
      limit: "outliers",
      purpose: "크기와 밀도가 다른 군집",
      observe: "큰 무리의 가장자리 점이 작은 무리로 넘어가지 않는지 봅니다.",
      params: { k: 3 },
      count: 120,
    },
    load: () => import("./gathgeva").then((m) => m.gathGeva),
  },
  "Fuzzy C-Medoids": {
    koreanName: "퍼지 C-메도이드",
    family: "퍼지·실제 대표점",
    aliases:
      "fuzzy c medoids FCMdd k medoids 퍼지 메도이드 관계형 relational 대표점 Krishnapuram",
    inputs: [],
    fields: [
      k("데이터 가운데 대표로 세울 점의 수"),
      {
        key: "metric",
        label: "거리",
        options: ["euclidean", "manhattan"],
        optionLabels: { euclidean: "직선 거리", manhattan: "축 방향 거리" },
        hint: "점 사이의 거리만 있으면 되므로 바꿔 쓸 수 있습니다.",
      },
      fuzziness("크면 멀리 있는 점도 대표점 고르기에 끼어듭니다."),
      runs,
      iterations,
    ],
    defaults: {
      k: 3,
      metric: "euclidean",
      fuzziness: 1.5,
      runs: 10,
      iterations: 100,
    },
    seeded: true,
    detail: {
      timeComplexity: "O(n²d+RTKn²)",
      spaceComplexity: "O(n²)",
      traceKinds: [...traceKinds],
      visualizations: ["실제 대표점", "군집별 비용"],
      validation: "analytical-tests",
      limitations:
        "거리표를 모두 담으므로 큰 데이터에는 무겁습니다. 둥글지 않은 군집은 가르지 못합니다.",
      references: ["https://doi.org/10.1109/91.940971"],
    },
    workingBytes: (n) => n * n * 8,
    recommend: {
      primary: "fuzzy-tails",
      extra: "blobs",
      limit: "circles",
      purpose: "실제 점을 대표로 세우기",
      observe: "꼬리가 길어도 대표점이 촘촘한 곳에 머무는지 봅니다.",
      params: { k: 3 },
      limitParams: { k: 2 },
      count: 120,
    },
    load: () => import("./cmedoids").then((m) => m.fuzzyCMedoids),
  },
  "Kernel Fuzzy C-Means": {
    koreanName: "커널 퍼지 C-평균",
    family: "퍼지·커널",
    aliases:
      "kernel fuzzy c means KFCM KFCM-K 커널 퍼지 가우시안 rbf 특징 공간 비선형",
    inputs: [],
    fields: [
      k("특징 공간에 둘 평균의 수"),
      {
        key: "gamma",
        label: "커널 폭 γ",
        min: 0.1,
        max: 1000,
        step: 0.1,
        hint: "클수록 아주 가까운 점만 닮았다고 봅니다.",
      },
      fuzziness(),
      runs,
      iterations,
    ],
    defaults: { k: 2, gamma: 20, fuzziness: 1.5, runs: 10, iterations: 100 },
    seeded: true,
    silhouette: false,
    detail: {
      timeComplexity: "O(n²d+RTKn²)",
      spaceComplexity: "O(n²)",
      traceKinds: [...traceKinds],
      visualizations: ["휘어진 경계", "소속도 색", "시도별 목적함수"],
      validation: "analytical-tests",
      limitations:
        "가우시안 커널만 씁니다. 평균이 특징 공간에 있어 중심을 그릴 수 없습니다. 동심원에서는 목적함수가 작은 답이 두 원을 반으로 자릅니다.",
      references: ["https://doi.org/10.1016/j.fss.2009.10.021"],
    },
    workingBytes: (n) => n * n * 8 + n * 1296 * 8,
    recommend: {
      primary: "moons",
      extra: "crescent",
      limit: "circles",
      purpose: "휘어진 경계와 나뉜 소속",
      observe: "소속도가 반반인 선이 두 초승달 사이로 휘는지 봅니다.",
      params: { k: 2, gamma: 20 },
      extraParams: { gamma: 50 },
      count: 120,
    },
    load: () => import("./kernelfuzzy").then((m) => m.kernelFuzzy),
  },
  "Noise Clustering": {
    koreanName: "잡음 군집화",
    family: "퍼지·잡음 군집",
    aliases:
      "noise clustering NC Davé Dave robust fuzzy c means 잡음 군집 이상치 noise distance 강건 퍼지",
    inputs: [],
    fields: [
      k("잡음 군집은 세지 않습니다."),
      {
        key: "lambda",
        label: "잡음 거리 계수 λ",
        min: 0.001,
        max: 10,
        step: 0.001,
        hint: "작을수록 더 많은 점을 잡음으로 봅니다.",
      },
      {
        key: "epsilon",
        label: "고정 잡음 거리 δ",
        min: 0,
        max: 100,
        step: 0.01,
        hint: "0이면 λ와 평균 거리로 매번 다시 정합니다.",
      },
      fuzziness(),
      runs,
    ],
    defaults: {
      k: 3,
      lambda: 0.2,
      epsilon: 0,
      fuzziness: 2,
      runs: 10,
      iterations: 100,
    },
    noiseLabels: true,
    unassignedLabel: "잡음",
    seeded: true,
    detail: {
      timeComplexity: "O(RTnKd)",
      spaceComplexity: "O(nK)",
      traceKinds: [...traceKinds],
      visualizations: ["잡음 거리 원", "소속도 색", "목적함수"],
      validation: "independent-numpy",
      limitations:
        "잡음 거리가 하나뿐이라, 넓게 퍼진 군집은 가장자리가 잡음으로 떨어지고 촘촘한 군집은 먼 점까지 받아들입니다.",
      references: ["https://doi.org/10.1016/0167-8655(91)90002-4"],
    },
    workingBytes: (n, o) => n * (o.k + 1) * o.iterations * o.runs * 16,
    recommend: {
      primary: "fuzzy-outliers",
      extra: "outliers",
      limit: "density",
      purpose: "먼 점을 맡는 잡음 군집",
      observe: "먼 점들이 중심을 끌어당기지 못하고 잡음으로 남는지 봅니다.",
      params: { k: 3 },
      count: 120,
    },
    load: () => import("./noise").then((m) => m.noiseClustering),
  },
} satisfies MoreSpecs<"fuzzy">;
