import type { Field } from "../../parameters";
import type { MoreSpec, MoreSpecs } from "../spec";

const clusters: Field = {
  key: "k",
  label: "군집 수 K",
  min: 1,
  max: 12,
  hint: "잠재 공간에 놓을 중심의 수입니다.",
};
const hidden: Field = {
  key: "hidden",
  label: "은닉층 크기",
  min: 2,
  max: 64,
  hint: "클수록 더 굽은 구조를 담지만 느려집니다.",
};
const pretraining: Field = {
  key: "pretrainEpochs",
  label: "사전 학습 횟수",
  min: 0,
  max: 500,
  hint: "군집을 만들기 전에 복원만 연습하는 횟수입니다.",
};
const training: Field = {
  key: "epochs",
  label: "군집 학습 횟수",
  min: 1,
  max: 300,
  hint: "군집 목적까지 넣어 자료 전체를 훑는 횟수입니다.",
};
const rate: Field = {
  key: "learningRate",
  label: "학습률",
  min: 0.0001,
  max: 0.1,
  step: 0.0001,
  hint: "한 번에 신경망을 고치는 크기입니다.",
};
const bytes: MoreSpec["workingBytes"] = (n, o) =>
  n * (o.hidden * 6 + 200) * 8 + o.hidden * (o.hidden + 200) * 64;
/** Fields every spec of the group shares. */
const shared = {
  inputs: ["numeric" as const],
  seeded: true,
  // Judged in the original features, a learned space would be scored unfairly.
  silhouette: false,
  workingBytes: bytes,
};
const flat = { params: { k: 4 }, limitParams: { k: 2 }, count: 120 };

export const deepSpecs = {
  DEC: {
    ...shared,
    koreanName: "심층 임베딩 군집화",
    family: "심층·소속 강화",
    aliases:
      "deep embedded clustering 딥 임베디드 클러스터링 오토인코더 자기부호화기 KL 딥러닝 신경망",
    fields: [clusters, hidden, pretraining, training, rate],
    defaults: { k: 4, pretrainEpochs: 100, epochs: 40, learningRate: 0.01 },
    recommend: {
      primary: "deep-bent",
      extra: "deep-glyphs",
      limit: "deep-arcs",
      purpose: "확실한 소속을 더 확실하게",
      observe: "점이 중심으로 뭉치고, 둥글지 않은 군집은 잘립니다.",
      ...flat,
    },
    load: () => import("./dec").then((m) => m.dec),
  },
  IDEC: {
    ...shared,
    koreanName: "개선된 심층 임베딩 군집화",
    family: "심층·구조 보존",
    aliases:
      "improved deep embedded clustering local structure preservation 아이덱 오토인코더 자기부호화기 복원 딥러닝",
    fields: [
      clusters,
      {
        key: "gamma",
        label: "군집 손실 비중 γ",
        min: 0,
        max: 5,
        step: 0.01,
        hint: "0이면 복원만 학습합니다.",
      },
      pretraining,
      training,
      rate,
    ],
    defaults: {
      k: 4,
      gamma: 0.1,
      pretrainEpochs: 100,
      epochs: 40,
      learningRate: 0.01,
    },
    recommend: {
      primary: "deep-bent",
      extra: "deep-glyphs",
      limit: "deep-arcs",
      purpose: "복원을 지키며 군집 학습",
      observe: "γ를 키우면 점이 더 뭉치고 복원 오차가 커집니다.",
      ...flat,
    },
    load: () => import("./idec").then((m) => m.idec),
  },
  VaDE: {
    ...shared,
    koreanName: "변분 심층 임베딩",
    family: "심층·생성 모델",
    aliases:
      "variational deep embedding VAE 변분 오토인코더 가우시안 혼합 바데 생성 모델 딥러닝",
    fields: [clusters, hidden, pretraining, training, rate],
    defaults: { k: 4, pretrainEpochs: 100, epochs: 60, learningRate: 0.01 },
    recommend: {
      primary: "deep-bent",
      extra: "deep-glyphs",
      limit: "deep-arcs",
      purpose: "정규분포에서 자료가 생겼다고 보기",
      observe: "군집마다 퍼짐이 다르게 자리 잡습니다.",
      ...flat,
    },
    load: () => import("./vade").then((m) => m.vade),
  },
  DeepCluster: {
    ...shared,
    koreanName: "딥클러스터",
    family: "심층·임시 정답",
    aliases:
      "deep cluster 딥 클러스터 pseudo label 의사 라벨 자기지도 self supervised K-means 분류기 딥러닝",
    fields: [
      clusters,
      {
        key: "latent",
        label: "특징 수",
        min: 1,
        max: 16,
        hint: "신경망이 행마다 내는 수의 개수입니다.",
      },
      {
        key: "iterations",
        label: "군집마다 학습할 횟수",
        min: 1,
        max: 50,
        hint: "다시 묶기 전까지 임시 정답을 배우는 횟수입니다.",
      },
      {
        ...training,
        label: "다시 묶는 횟수",
        hint: "K-평균을 되풀이하는 횟수입니다.",
      },
      rate,
    ],
    defaults: {
      k: 4,
      latent: 4,
      iterations: 5,
      epochs: 20,
      learningRate: 0.005,
    },
    recommend: {
      previewCount: 120,
      primary: "deep-bent",
      extra: "deep-glyphs",
      limit: "deep-arcs",
      purpose: "군집 번호를 정답 삼아 학습",
      observe: "다시 묶을 때마다 소속이 얼마나 흔들리는지 봅니다.",
      ...flat,
    },
    load: () => import("./deepcluster").then((m) => m.deepcluster),
  },
  "Deep K-Means (DKM)": {
    ...shared,
    koreanName: "심층 K-평균",
    family: "심층·부드러운 K-평균",
    aliases:
      "deep k-means DKM 딥 케이민즈 softmax annealing 담금질 오토인코더 자기부호화기 딥러닝",
    fields: [
      clusters,
      {
        key: "lambda",
        label: "군집 손실 비중 λ",
        min: 0,
        max: 10,
        step: 0.01,
        hint: "클수록 복원보다 군집을 중요하게 봅니다.",
      },
      {
        ...pretraining,
        hint: "0이면 무작위에서 시작해 소속을 천천히 굳힙니다.",
      },
      {
        ...training,
        label: "단계마다 학습할 횟수",
        max: 50,
        hint: "소속의 뚜렷함을 40단계로 올리며 단계마다 학습합니다.",
      },
      rate,
    ],
    defaults: {
      k: 4,
      lambda: 0.3,
      pretrainEpochs: 0,
      epochs: 15,
      learningRate: 0.01,
    },
    recommend: {
      primary: "deep-bent",
      extra: "deep-glyphs",
      limit: "deep-sheet",
      purpose: "신경망과 중심을 한 번에",
      observe: "흐릿하던 소속이 굳습니다. 집단이 없는 자료도 K개로 나눕니다.",
      params: { k: 4 },
      count: 120,
    },
    load: () => import("./dkm").then((m) => m.dkm),
  },
  N2D: {
    ...shared,
    koreanName: "너무 깊지 않은 심층 군집화",
    family: "심층·다양체 학습",
    aliases:
      "not too deep clustering UMAP 유맵 manifold 매니폴드 가우시안 혼합 오토인코더 자기부호화기 딥러닝",
    fields: [
      { ...clusters, hint: "평면에 맞출 정규분포의 수입니다." },
      {
        key: "neighbors",
        label: "이웃 수",
        min: 1,
        max: 50,
        hint: "작으면 촘촘한 구조, 크면 큰 모양을 봅니다.",
      },
      {
        key: "latent",
        label: "잠재 차원",
        min: 1,
        max: 16,
        hint: "신경망이 행마다 남기는 수의 개수입니다.",
      },
      pretraining,
      {
        ...training,
        label: "평면 배치 횟수",
        max: 500,
        hint: "이웃을 당기고 나머지를 미는 횟수입니다.",
      },
    ],
    defaults: {
      k: 2,
      neighbors: 15,
      latent: 3,
      pretrainEpochs: 200,
      epochs: 200,
      learningRate: 0.01,
    },
    workingBytes: (n, o) => bytes(n, o) + n * n * 48,
    recommend: {
      previewCount: 120,
      primary: "deep-arcs",
      extra: "deep-bent",
      limit: "deep-sheet",
      purpose: "이웃 관계를 펼친 뒤 묶기",
      observe: "맞물린 초승달이 평면에서 떨어집니다.",
      params: { k: 2 },
      extraParams: { k: 4 },
      limitParams: { k: 4 },
      count: 120,
    },
    load: () => import("./n2d").then((m) => m.n2d),
  },
  DipDECK: {
    ...shared,
    koreanName: "딥 검정 심층 군집화",
    family: "심층·군집 수 추정",
    aliases:
      "dip-based deep embedded clustering with k-estimation 딥덱 하르티건 Hartigan dip test 단봉 봉우리 군집 수 추정",
    autoK: true,
    fields: [
      {
        key: "maxClusters",
        label: "시작 군집 수",
        min: 1,
        max: 30,
        hint: "예상보다 넉넉하게 잡으면 합치며 줄입니다.",
      },
      {
        key: "threshold",
        label: "합치는 p값 기준",
        min: 0.01,
        max: 1,
        step: 0.01,
        hint: "낮을수록 쉽게 합칩니다.",
      },
      pretraining,
      {
        ...training,
        hint: "합치지 않은 채 이만큼 학습하면 끝납니다.",
      },
      rate,
    ],
    defaults: {
      maxClusters: 10,
      threshold: 0.7,
      pretrainEpochs: 100,
      epochs: 30,
      learningRate: 0.005,
    },
    recommend: {
      primary: "deep-bent",
      extra: "deep-glyphs",
      limit: "deep-arcs",
      purpose: "많이 나눈 뒤 한 봉우리끼리 합치기",
      observe: "군집 열 개가 몇 개까지 줄어드는지 봅니다.",
      count: 120,
    },
    load: () => import("./dipdeck").then((m) => m.dipdeck),
  },
  DeepECT: {
    ...shared,
    koreanName: "심층 임베딩 군집 나무",
    family: "심층·분할 계층",
    aliases:
      "deep embedded cluster tree 딥엑트 이진 트리 계층 군집 오토인코더 자기부호화기 projection 딥러닝",
    hierarchical: true,
    fields: [
      { ...clusters, hint: "다 자란 나무에서 남길 가지의 수입니다." },
      {
        key: "maxClusters",
        label: "가장 많은 잎 수",
        min: 1,
        max: 30,
        hint: "나무가 이만큼 갈라지면 더 나누지 않습니다.",
      },
      pretraining,
      training,
      rate,
    ],
    defaults: {
      k: 4,
      maxClusters: 8,
      pretrainEpochs: 100,
      epochs: 40,
      learningRate: 0.01,
    },
    recommend: {
      primary: "deep-bent",
      extra: "deep-glyphs",
      limit: "deep-arcs",
      purpose: "학습하며 나무 키우기",
      observe: "먼저 갈라진 가지가 큰 집단과 맞는지 봅니다.",
      ...flat,
    },
    load: () => import("./deepect").then((m) => m.deepect),
  },
} satisfies MoreSpecs<"deep">;
