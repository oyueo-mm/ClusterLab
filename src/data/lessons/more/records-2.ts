import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
import { recordsDatasets } from "../../more/records";
const sample = (id: string, count: number) => {
  const found = recordsDatasets.find((d) => d.id === id)!;
  return found.generate(found.seed, count, found.dimensions);
};
/** Stream methods and the time-series method of the records group. */
export const recordStreamLessons = {
  STREAM: {
    purpose:
      "끝없이 오는 점을 묶음으로 끊어 무게를 단 중앙점만 남깁니다. 점은 버리지만 중앙점이 몇 개를 대신하는지 기억해, 지나간 무리도 마지막 답에 들어갑니다.",
    analogy:
      "투표소마다 후보별 표 수만 적어 보내면, 투표용지를 모두 모으지 않고도 전체 결과를 낼 수 있는 것과 같습니다.",
    operations: [
      {
        title: "묶음 읽기",
        input: "차례로 오는 점, 묶음 크기 m",
        calculation: "점 m개가 모일 때까지 담아 둡니다.",
        output: "점 m개",
      },
      {
        title: "중앙점 고르기",
        input: "묶음, 중앙점 하나의 값 z",
        calculation:
          "점을 새 중앙점으로 열어 줄어드는 거리와 닫을 수 있는 중앙점의 값을 견주고, 이득이면 바꿉니다. 중앙점이 K~2K개가 되도록 z를 조절합니다.",
        output: "중앙점 K~2K개",
      },
      {
        title: "무게로 줄이기",
        input: "중앙점과 소속된 점",
        calculation:
          "소속된 점의 수를 중앙점의 무게로 적고 점을 버립니다. 모인 중앙점이 m개를 넘으면 같은 방법으로 다시 줄입니다.",
        output: "층마다 무게를 단 중앙점",
      },
      {
        title: "마지막 답 구하기",
        input: "남은 중앙점 전체, K",
        calculation: "무게를 단 점으로 보고 중앙점을 K개까지 줄입니다.",
        output: "군집 K개",
      },
    ],
    equations: [
      {
        title: "값이 있는 중앙점 문제",
        tex: "\\min_{C}\\ \\sum_{i}w_i\\min_{c\\in C}d(x_i,c)+z\\,|C|",
        symbols:
          "xᵢ: 점, wᵢ: 점의 무게, C: 연 중앙점의 집합, z: 중앙점 하나의 값, d: 거리",
        meaning:
          "거리의 합과 중앙점의 수를 함께 줄입니다. z가 크면 중앙점을 적게 엽니다.",
        derivation: [
          "중앙점의 수를 K로 정해 두는 대신, 하나를 열 때마다 값 z를 내게 합니다.",
          "z를 키우면 중앙점이 줄고 낮추면 늘어나므로, 반씩 좁혀 가며 원하는 수에 맞춥니다.",
        ],
      },
      {
        title: "점 x를 열 때의 이득",
        tex: "\\mathrm{gain}(x)=\\sum_i w_i\\bigl[d(x_i,c_i)-d(x_i,x)\\bigr]_+-z+\\sum_{c}\\bigl[z-e_c\\bigr]_+",
        symbols:
          "cᵢ: 점 i의 지금 중앙점, e_c: 중앙점 c에 남은 점을 x로 옮길 때 늘어나는 거리, [·]₊: 음수면 0",
        meaning:
          "가까워진 점의 이득에서 새 중앙점의 값을 빼고, 닫아서 돌려받는 값을 더합니다.",
        derivation: [
          "x가 더 가까운 점은 모두 x로 옮겨 거리를 줄입니다.",
          "중앙점 c를 닫으면 z를 아끼는 대신 남은 점이 멀어집니다. 아끼는 쪽이 클 때만 닫습니다.",
        ],
      },
    ],
    numerical: {
      title: "직선 위의 점 0, 1, 10, 11, z=5",
      steps: [
        "중앙점이 0 하나일 때 거리의 합은 0+1+10+11 = 22입니다.",
        "10을 열면 점 10과 11이 옮겨 거리가 10씩, 모두 20 줄어듭니다.",
        "새 중앙점의 값 5를 빼면 이득은 15입니다. 0을 닫으면 점 0과 1이 멀어져 더 늘어나므로 그대로 둡니다.",
        "거리의 합은 22에서 2로 줄고, 두 중앙점의 무게는 2씩입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect:
          "마지막 중앙점의 수입니다. 묶음마다 남기는 수도 K~2K개로 함께 바뀝니다.",
        experiment: "실제 무리보다 작게 두어 어느 무리가 합쳐지는지 보세요.",
      },
      {
        key: "batchSize",
        effect:
          "크면 묶음마다의 답이 정확해지고, 작으면 담아 두는 점이 줄지만 여러 번 요약합니다.",
        experiment: "20과 100에서 층의 수를 비교하세요.",
      },
    ],
    complexity: {
      theory:
        "점의 수 n에 비례합니다. 묶음마다 O(m·K log K)번 거리를 구합니다.",
      implementation:
        "z를 최대 40번 바꾸고, 그때마다 뽑아 둔 후보를 차례로 열어 봅니다.",
      space:
        "층마다 중앙점 m개까지이며, 층의 수는 log(n/m)/log(m/K)에 비례합니다.",
      cost: "묶음을 끝낼 때마다 계산이 몰립니다. 점 하나를 읽는 일은 가볍습니다.",
    },
    implementation: [
      "거리는 유클리드 거리를 그대로 쓰며 제곱하지 않습니다.",
      "탐색이 끝나도 중앙점이 너무 많으면 비용이 가장 적게 느는 것부터 닫습니다.",
      "묶음마다의 군집은 화면을 위해 따로 구하며, 다음 계산에는 쓰지 않습니다.",
      "점에 색을 칠하려고 중앙점이 대신하는 점의 번호를 기억합니다.",
    ],
    comparison: [
      {
        other: "StreamKM++",
        difference:
          "StreamKM++은 묶음을 대표 표본으로 줄이고 제곱 거리를 씁니다. 스트림은 중앙점으로 줄이고 거리를 그대로 써서 먼 점에 덜 끌립니다.",
      },
      {
        other: "CluStream",
        difference:
          "CluStream은 원하는 기간의 군집을 구할 수 있습니다. 스트림은 처음부터 지금까지의 모든 점을 똑같이 봅니다.",
      },
    ],
    references: [
      {
        title:
          "Guha, Mishra, Motwani & O'Callaghan (2000), Clustering Data Streams",
        url: "https://cs.emory.edu/~cheung/Courses/584/Syllabus/papers/Clustering/2000-Guha-clustering.pdf",
        note: "나누어 줄이는 틀",
      },
      {
        title:
          "O'Callaghan et al. (2002), Streaming-Data Algorithms for High-Quality Clustering",
        url: "https://ieeexplore.ieee.org/document/994785",
        note: "중앙점을 여닫는 지역 탐색",
      },
    ],
    preset: "blobs",
    experimentDataset: sample("records-stream-turns", 80),
    experimentParams: { k: 4, batchSize: 20 },
    events: ["insert", "representatives", "swap", "aggregate", "extract"],
    advanced: [
      "묶음마다의 답이 가장 좋은 답의 상수 배 안에 들면, 중앙점을 다시 묶은 답도 상수 배 안에 듭니다. 층이 늘수록 그 상수는 커집니다.",
      "중앙점 후보는 무게에 비례해 뽑은 표본으로 제한합니다. 묶음이 아주 작으면 좋은 후보가 빠져 답이 나빠질 수 있습니다.",
    ],
  },
  ClusTree: {
    purpose:
      "점이 몰려와도 멈추지 않고 요약을 나무에 넣습니다. 시간이 모자란 점은 중간에 맡겨 두고, 나중에 같은 길을 지나는 점이 데리고 내려갑니다.",
    analogy:
      "바쁜 시간에는 택배를 층마다 놓인 보관함에 두었다가, 다음에 올라가는 사람이 함께 들고 가는 것과 같습니다.",
    operations: [
      {
        title: "흐려지게 하기",
        input: "마디의 요약, 지난 시간",
        calculation: "마지막으로 본 뒤 지난 시간만큼 무게를 줄입니다.",
        output: "지금의 무게",
      },
      {
        title: "가까운 쪽으로 내려가기",
        input: "새 점, 마디의 요약들",
        calculation: "중심이 가장 가까운 요약에 점을 더하고 그 아래로 갑니다.",
        output: "한 층 아래의 마디",
      },
      {
        title: "맡기거나 데려가기",
        input: "남은 시간, 기다리는 묶음",
        calculation:
          "시간이 다하면 점을 그 자리에 맡깁니다. 시간이 있으면 기다리던 묶음을 데리고 내려가다가, 길이 갈리는 곳에 다시 맡깁니다.",
        output: "기다리는 묶음 또는 함께 내려간 묶음",
      },
      {
        title: "잎에 넣기",
        input: "점과 데려온 묶음, 잎",
        calculation:
          "빈자리나 거의 잊힌 자리가 있으면 넣습니다. 가득 차면 마디를 나누고, 시간이나 자리가 없으면 가장 가까운 둘을 합칩니다.",
        output: "미소군집",
      },
      {
        title: "미소군집 묶기",
        input: "잎의 미소군집과 기다리는 묶음, K",
        calculation: "무게를 단 점으로 보고 K-평균을 구합니다.",
        output: "군집 K개",
      },
    ],
    equations: [
      {
        title: "흐려지는 요약",
        tex: "\\mathrm{CF}(t+\\Delta t)=2^{-\\lambda\\Delta t}\\,\\bigl(n,\\ \\mathrm{LS},\\ \\mathrm{SS}\\bigr)",
        symbols:
          "n: 무게, LS: 점의 합, SS: 제곱의 합, λ: 감쇠율, Δt: 지난 시간",
        meaning: "시간이 1/λ 지날 때마다 무게가 절반이 됩니다.",
        derivation: [
          "모든 점의 무게가 같은 비율로 줄므로, 합에 그 비율을 한 번만 곱하면 됩니다.",
          "중심 LS/n은 분자와 분모가 함께 줄어 바뀌지 않습니다.",
        ],
      },
      {
        title: "위 요약은 아래의 합",
        tex: "\\mathrm{CF}_{e}=\\sum_{s\\in\\mathrm{child}(e)}\\mathrm{CF}_{s}+\\mathrm{buffer}_{e}",
        symbols:
          "e: 안쪽 마디의 요약, s: 그 아래 마디의 요약, buffer: 기다리는 묶음",
        meaning:
          "점이 아직 내려가지 못했어도 위쪽 요약에는 이미 들어 있습니다.",
        derivation: [
          "점은 지나는 길의 모든 요약에 더해집니다.",
          "멈춘 자리에서는 아래 대신 기다리는 묶음에 더하므로 합이 그대로 맞습니다.",
        ],
      },
    ],
    numerical: {
      title: "높이가 1인 나무, λ=1",
      steps: [
        "시각 0에 1, 3, 20, 40이 옵니다. 자리는 셋이므로 가장 가까운 1과 3을 합쳐 무게 2, 중심 2인 미소군집을 만듭니다.",
        "시각 1이 되면 모든 무게가 절반이 됩니다. 이 미소군집은 무게 1, 합 2가 되고 중심은 그대로 2입니다.",
        "점 5가 옵니다. 자리가 넘쳐 가장 가까운 2와 5를 합칩니다. 무게는 1+1 = 2입니다.",
        "중심은 (2+5)/2 = 3.5입니다. 옛 점 둘이 새 점 하나와 같은 힘을 냅니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "미소군집을 묶는 수입니다. 나무에는 영향이 없습니다.",
        experiment: "K만 바꾸었을 때 미소군집이 그대로인지 확인하세요.",
      },
      {
        key: "level",
        effect: "크면 미소군집이 늘어 요약이 자세해집니다.",
        experiment: "1과 4에서 미소군집의 크기를 비교하세요.",
      },
      {
        key: "walkSteps",
        effect:
          "작으면 점이 위쪽에서 기다리는 일이 잦아지고, 그동안 다른 무리의 점과 한 묶음으로 섞일 수 있습니다.",
        experiment: "1과 10에서 마지막 군집의 경계를 비교하세요.",
      },
      {
        key: "decayRate",
        effect: "크면 옛 점을 빨리 잊고, 0이면 모든 점을 똑같이 봅니다.",
        experiment: "0.1로 키워 처음 온 점이 언제 잊히는지 보세요.",
      },
    ],
    complexity: {
      theory:
        "점 하나에 O(h·d)입니다. h는 나무의 높이이며, 어느 층에서든 멈출 수 있습니다.",
      implementation:
        "마디마다 요약이 셋이므로 한 층에서 거리를 세 번, 데려온 묶음이 있으면 여섯 번 구합니다.",
      space: "O(3ʰ·d)",
      cost: "점이 빨리 오면 얕은 곳에서 멈추고, 천천히 오면 잎까지 내려갑니다.",
    },
    implementation: [
      "점에 주는 시간은 다음 점이 올 때까지의 간격에 내려가는 속도를 곱해 정합니다.",
      "마디마다 요약은 셋까지입니다.",
      "나무가 한도까지 자라도 위쪽 마디에 자리가 있으면 잎을 나눕니다.",
      "무게가 0.05보다 작아진 미소군집의 자리는 새 점에 줍니다.",
      "도중의 군집은 화면을 위해 구하며 나무에는 영향을 주지 않습니다.",
    ],
    comparison: [
      {
        other: "BIRCH",
        difference:
          "둘 다 요약을 나무에 넣습니다. BIRCH는 점을 언제나 잎까지 보내고 잊지 않으며, 클러스트리는 도중에 멈출 수 있고 옛 점을 잊습니다.",
      },
      {
        other: "CluStream",
        difference:
          "CluStream은 모든 미소군집과 거리를 견줍니다. 클러스트리는 나무를 따라 내려가므로 미소군집이 많아도 비교가 적습니다.",
      },
    ],
    references: [
      {
        title:
          "Kranen, Assent, Baldauf & Seidl (2011), The ClusTree: Indexing Micro-Clusters for Anytime Stream Mining",
        url: "https://moa.cms.waikato.ac.nz/the-clustree-indexing-micro-clusters-for-anytime-stream-mining/",
        note: "논문 소개",
      },
      {
        title: "streamMOA · DSC_ClusTree",
        url: "https://search.r-project.org/CRAN/refmans/streamMOA/html/DSC_ClusTree.html",
        note: "공개 구현의 문서",
      },
    ],
    preset: "blobs",
    experimentDataset: sample("records-stream-bursts", 80),
    experimentParams: { k: 3 },
    events: [
      "insert",
      "defer",
      "merge",
      "tree-split",
      "maximization",
      "extract",
    ],
    advanced: [
      "언제 멈춰도 그때까지의 답을 쓸 수 있는 방법을 애니타임 알고리즘이라고 합니다. 시간이 더 있으면 답이 자세해집니다.",
      "가장 가까운 요약 하나만 따라 내려가므로, 잎에서 가장 가까운 미소군집을 찾는다는 보장은 없습니다.",
    ],
  },
  DBSTREAM: {
    purpose:
      "작은 원으로 스트림을 요약하면서, 두 원이 겹친 곳에 온 점도 함께 셉니다. 겹친 곳이 비어 있으면 원이 붙어 있어도 다른 군집으로 봅니다.",
    analogy:
      "두 마을의 경계가 맞닿아 있어도, 경계에 사는 사람이 거의 없다면 서로 다른 마을로 보는 것과 같습니다.",
    operations: [
      {
        title: "원 안에 넣기",
        input: "새 점, 반지름 r",
        calculation:
          "점을 품은 모든 미소군집의 무게를 1 늘립니다. 하나도 없으면 그 자리에 새로 만듭니다.",
        output: "고친 미소군집",
      },
      {
        title: "중심 옮기기",
        input: "점을 품은 미소군집",
        calculation:
          "가까울수록 많이, 점 쪽으로 중심을 당깁니다. 두 중심이 너무 가까워지면 옮기지 않습니다.",
        output: "새 중심",
      },
      {
        title: "겹친 점 세기",
        input: "점을 함께 품은 미소군집 쌍",
        calculation: "쌍마다 공유 무게를 1 늘립니다.",
        output: "공유 밀도",
      },
      {
        title: "약한 것 지우기",
        input: "정리 간격, 감쇠율",
        calculation:
          "정한 간격마다 무게가 흐려져 약해진 미소군집과 쌍을 지웁니다.",
        output: "남은 요약",
      },
      {
        title: "이어서 군집 만들기",
        input: "강한 미소군집, 공유 밀도, α",
        calculation:
          "공유 무게가 두 무게 평균의 α배 이상인 쌍을 잇고, 이어진 것끼리 묶습니다.",
        output: "군집과 노이즈",
      },
    ],
    equations: [
      {
        title: "연결의 세기",
        tex: "c_{ij}=\\frac{s_{ij}}{(w_i+w_j)/2}\\ \\ge\\ \\alpha",
        symbols:
          "sᵢⱼ: 두 원에 함께 든 점의 무게, wᵢ: 미소군집의 무게, α: 공유 밀도 기준",
        meaning: "겹친 곳이 원 안에 견주어 얼마나 붐비는지 잽니다.",
        derivation: [
          "점이 고르게 퍼져 있으면 겹친 곳의 점은 겹친 넓이에 비례합니다.",
          "무게로 나누면 붐비는 군집과 한산한 군집을 같은 기준으로 볼 수 있습니다.",
        ],
      },
      {
        title: "중심 옮기기",
        tex: "m_i\\leftarrow m_i+h(x,m_i)\\,(x-m_i),\\qquad h=\\exp\\!\\left(-\\frac{(3\\lVert x-m_i\\rVert/r)^2}{2}\\right)",
        symbols: "x: 새 점, mᵢ: 미소군집의 중심, r: 반지름, h: 당기는 정도",
        meaning:
          "중심에 가까운 점은 세게, 가장자리의 점은 거의 당기지 않습니다.",
        derivation: [
          "반지름을 표준편차의 세 배로 보고 정규분포 모양의 무게를 씁니다.",
          "가장자리에서는 exp(−4.5) ≈ 0.011이라 중심이 거의 움직이지 않습니다.",
        ],
      },
    ],
    numerical: {
      title: "무게가 6과 4인 두 미소군집, α=0.3",
      steps: [
        "두 무게의 평균은 5이므로, 이으려면 공유 무게가 0.3×5 = 1.5 이상이어야 합니다.",
        "겹친 곳에 점이 하나 왔다면 1/5 = 0.2라서 잇지 않습니다. 군집은 둘입니다.",
        "점이 둘 왔다면 2/5 = 0.4라서 잇습니다. 군집은 하나입니다.",
      ],
    },
    parameters: [
      {
        key: "epsilon",
        effect:
          "크면 미소군집이 적어지고, 틈보다 크면 두 군집을 한 원이 덮습니다.",
        experiment: "0.05와 0.2에서 두 띠가 나뉘는지 비교하세요.",
      },
      {
        key: "alpha",
        effect: "크면 겹친 곳이 붐벼야 이어지므로 군집이 잘게 나뉩니다.",
        experiment: "0.01과 0.3에서 이어지는 선의 수를 비교하세요.",
      },
      {
        key: "minWeight",
        effect: "크면 한산한 곳의 점이 노이즈가 됩니다.",
        experiment: "0으로 두면 잡음도 군집이 되는지 보세요.",
      },
      {
        key: "decayRate",
        effect: "크면 옛 점을 빨리 잊어 최근의 모양만 남습니다.",
        experiment: "0.02로 키워 미소군집이 지워지는 것을 보세요.",
      },
      {
        key: "maxAge",
        effect: "짧으면 약한 미소군집을 자주 지웁니다.",
        experiment: "20과 200에서 남은 미소군집의 수를 비교하세요.",
      },
    ],
    complexity: {
      theory:
        "점 하나에 가까운 미소군집을 찾고, 겹친 p개의 쌍 p²개를 고칩니다.",
      implementation:
        "가까운 미소군집을 찾을 때 모두와 거리를 구하므로 O(M·d+p²)입니다.",
      space: "O(M·d+겹친 쌍의 수). M은 미소군집의 수입니다.",
      cost: "2차원에서는 한 점이 겹치는 원이 많지 않아 쌍을 세는 비용이 작습니다. 차원이 높으면 늘어납니다.",
    },
    implementation: [
      "도착 시각의 차이로 무게를 줄입니다. 처음 만든 구현은 점의 순번을 시각으로 씁니다.",
      "두 중심이 반지름의 0.9배보다 가까워지면 그 점에서는 어느 중심도 옮기지 않습니다.",
      "거리는 유클리드 거리만 씁니다.",
      "점의 소속은 도착했을 때 가장 가까웠던 미소군집으로 정합니다.",
    ],
    comparison: [
      {
        other: "DenStream",
        difference:
          "DenStream은 미소군집의 중심이 가까우면 잇습니다. DB스트림은 사이에 점이 있었는지를 세어 좁은 틈도 가릅니다.",
      },
      {
        other: "D-Stream",
        difference:
          "D-Stream은 정해진 칸의 밀도를 보고, DB스트림은 데이터를 따라 움직이는 원의 밀도를 봅니다.",
      },
    ],
    references: [
      {
        title:
          "Hahsler & Bolaños (2016), Clustering Data Streams Based on Shared Density between Micro-Clusters",
        url: "https://dblp.org/rec/journals/tkde/HahslerB16.html",
        note: "논문의 서지 정보",
      },
      {
        title: "R stream · DSC_DBSTREAM",
        url: "https://search.r-project.org/CRAN/refmans/stream/html/DSC_DBSTREAM.html",
        note: "저자의 구현 문서",
      },
    ],
    preset: "blobs",
    experimentDataset: sample("records-stream-banks", 300),
    experimentParams: { epsilon: 0.1, alpha: 0.06 },
    events: ["insert", "expand", "connect", "prune", "finish"],
    advanced: [
      "2차원에서 점이 고르고 두 중심이 반지름만큼 떨어져 있으면 겹친 넓이는 원의 약 39%입니다. 이보다 훨씬 작은 α를 쓰면 조금 한산한 연결도 받아들입니다.",
      "중심을 옮길 때 서로 너무 가까워지지 않게 막지 않으면, 붐비는 곳으로 모든 원이 모여 같은 점을 거듭 세게 됩니다.",
    ],
  },
  "Soft-DTW K-Means": {
    purpose:
      "빠르기가 달라도 모양이 같은 시계열을 묶습니다. 시간을 늘이고 줄이는 모든 정렬을 부드럽게 섞어, 중심 시계열을 기울기로 옮길 수 있게 합니다.",
    analogy:
      "같은 노래를 빠르게도 느리게도 부른 녹음을 박자에 맞춰 겹쳐 듣고, 모두와 가장 비슷한 한 곡을 만드는 것과 같습니다.",
    operations: [
      {
        title: "크기 맞추기",
        input: "시계열",
        calculation: "저마다 평균을 0, 표준편차를 1로 맞춥니다.",
        output: "모양만 남은 시계열",
      },
      {
        title: "부드럽게 정렬하기",
        input: "시계열과 중심",
        calculation:
          "두 시각의 차이를 표로 만들고, 왼쪽 위에서 오른쪽 아래까지 가는 길의 비용을 부드러운 최솟값으로 쌓습니다.",
        output: "soft-DTW 값",
      },
      {
        title: "배정하기",
        input: "중심마다의 값",
        calculation: "값이 가장 작은 중심에 넣습니다.",
        output: "소속",
      },
      {
        title: "중심 고치기",
        input: "소속 시계열",
        calculation:
          "정렬을 거꾸로 훑어 기울기를 구하고, 값의 평균이 줄도록 중심을 옮깁니다.",
        output: "새 중심 시계열",
      },
      {
        title: "되풀이하기",
        input: "새 중심",
        calculation: "소속이 바뀌지 않을 때까지 배정과 고치기를 되풀이합니다.",
        output: "군집 K개",
      },
    ],
    equations: [
      {
        title: "부드러운 최솟값",
        tex: "\\mathrm{dtw}_\\gamma(x,y)=-\\gamma\\log\\sum_{A}\\exp\\!\\left(-\\frac{\\langle A,\\Delta(x,y)\\rangle}{\\gamma}\\right)",
        symbols:
          "A: 정렬 하나, Δ: 시각 쌍마다의 제곱 차이, ⟨A,Δ⟩: 정렬이 지나는 비용의 합, γ: 부드러움",
        meaning:
          "비용이 작은 정렬일수록 크게 반영합니다. γ가 0에 가까우면 가장 좋은 정렬 하나의 비용이 됩니다.",
        derivation: [
          "보통의 DTW는 모든 정렬 가운데 최솟값을 고릅니다.",
          "최솟값을 −γ log Σ exp(−비용/γ)로 바꾸면 모든 곳에서 미분할 수 있습니다.",
          "합이 가장 큰 항보다 크므로 값은 DTW보다 작거나 같고, 음수도 될 수 있습니다.",
        ],
      },
      {
        title: "쌓는 식",
        tex: "R_{ij}=\\delta_{ij}+\\min\\nolimits_\\gamma\\{R_{i-1,j},\\,R_{i-1,j-1},\\,R_{i,j-1}\\}",
        symbols:
          "δᵢⱼ: i번째와 j번째 값의 제곱 차이, R: 거기까지의 값, min_γ: 부드러운 최솟값",
        meaning: "정렬을 모두 늘어놓지 않고 표 하나를 채워 값을 구합니다.",
        derivation: [
          "(i, j)에 닿는 길은 위, 왼쪽, 대각선 세 곳에서만 옵니다.",
          "지수의 곱은 비용의 합이 되므로, 세 갈래의 합을 한 번에 묶을 수 있습니다.",
        ],
      },
      {
        title: "중심의 기울기",
        tex: "\\frac{\\partial\\,\\mathrm{dtw}_\\gamma}{\\partial x_i}=2\\sum_j E_{ij}\\,(x_i-y_j)",
        symbols:
          "Eᵢⱼ: 정렬이 칸 (i, j)를 지날 확률, xᵢ: 중심의 값, yⱼ: 시계열의 값",
        meaning: "중심의 값은 함께 정렬되는 시계열의 값 쪽으로 움직입니다.",
        derivation: [
          "정렬마다 exp(−비용/γ)에 비례하는 확률을 줍니다.",
          "값을 비용으로 미분하면 그 칸을 지날 확률이 됩니다. 표를 끝에서부터 훑으면 한 번에 구합니다.",
        ],
      },
    ],
    numerical: {
      title: "두 시계열이 모두 (0, 1), γ=1",
      steps: [
        "칸의 비용은 대각선이 0, 나머지 두 칸이 1입니다. 정렬은 대각선으로 가는 길과 옆 칸을 거치는 두 길, 모두 셋입니다.",
        "세 정렬의 비용은 0, 1, 1입니다. 지수의 합은 1+2e⁻¹ ≈ 1.736입니다.",
        "soft-DTW는 −ln 1.736 ≈ −0.551입니다. 같은 시계열인데도 0보다 작습니다.",
        "옆 칸을 지날 확률은 e⁻¹/1.736 ≈ 0.212씩이고, 양 끝의 칸은 언제나 지나므로 1입니다.",
      ],
    },
    parameters: [
      {
        key: "k",
        effect: "중심 시계열의 수입니다.",
        experiment: "2로 줄이면 어떤 모양끼리 합쳐지는지 보세요.",
      },
      {
        key: "gamma",
        effect:
          "작으면 정렬이 가는 선 하나로 모이고, 크면 넓게 번져 중심이 매끄러워집니다.",
        experiment: "0.1과 10에서 정렬의 번짐을 비교하세요.",
      },
      {
        key: "epochs",
        effect: "크면 중심이 소속 시계열에 더 잘 맞지만 오래 걸립니다.",
        experiment: "1과 20에서 마지막 합을 비교하세요.",
      },
      {
        key: "iterations",
        effect: "배정과 중심 고치기를 되풀이하는 한도입니다.",
        experiment: "1로 두었을 때 결과가 달라지는지 확인하세요.",
      },
    ],
    complexity: {
      theory: "정렬 하나에 O(T²)입니다. T는 시계열의 길이입니다.",
      implementation:
        "반복마다 모든 시계열을 K개의 중심과 견주고, 중심을 옮길 때마다 소속 시계열을 다시 정렬합니다.",
      space: "O(n·T+T²)",
      cost: "길이가 두 배면 네 배 느려집니다. 기울기를 구하는 일이 대부분을 차지합니다.",
    },
    implementation: [
      "변수가 하나인 시계열만 다룹니다.",
      "첫 중심은 서로 잘 맞지 않는 시계열을 뽑습니다. 값이 음수가 될 수 있어, 자기 자신과의 값을 뺀 차이를 씁니다.",
      "중심은 최근 다섯 번의 기울기 변화를 기억하는 L-BFGS로 옮기고, 값이 줄지 않으면 걸음을 반으로 줄입니다.",
      "중심의 길이는 처음 뽑은 시계열의 길이로 고정합니다.",
    ],
    comparison: [
      {
        other: "K-Shape",
        difference:
          "K-Shape은 시계열 전체를 앞뒤로 밀어 맞춥니다. 이 방법은 구간마다 다르게 늘이고 줄일 수 있지만 더 느립니다.",
      },
      {
        other: "K-Means",
        difference:
          "K-평균은 같은 시각의 값끼리만 비교합니다. 봉우리의 시각이 어긋나면 평균에서 봉우리가 뭉개집니다.",
      },
    ],
    references: [
      {
        title:
          "Cuturi & Blondel (2017), Soft-DTW: a Differentiable Loss Function for Time-Series",
        url: "https://proceedings.mlr.press/v70/cuturi17a.html",
        note: "값, 기울기, 중심과 군집화",
      },
      {
        title: "Soft-DTW (arXiv)",
        url: "https://arxiv.org/abs/1703.01541v2",
        note: "논문의 공개본",
      },
    ],
    preset: "blobs",
    experimentDataset: sample("records-gestures", 12),
    experimentParams: { k: 3 },
    events: ["prototype", "assign", "maximization", "finish"],
    advanced: [
      "soft-DTW는 거리가 아닙니다. 같은 시계열끼리의 값이 0이 아니고, 값이 가장 작은 상대가 자기 자신이 아닐 수도 있습니다. 자기 자신과의 값을 빼면 이 치우침을 줄일 수 있습니다.",
      "중심을 구하는 문제는 볼록하지 않습니다. γ를 키우면 골이 완만해져 나쁜 곳에 덜 갇힙니다.",
    ],
  },
} satisfies Partial<Record<MoreId<"records">, Lesson>>;
