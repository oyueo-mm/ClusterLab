import type { Algorithm } from "../engine/types";
import { moreAlgorithms } from "../engine/more/ids";
import { moreSpecs } from "../engine/more/specs";
export const algorithmAliases: Partial<Record<Algorithm, string>> = {
  ...Object.fromEntries(
    moreAlgorithms
      .filter((id) => moreSpecs[id])
      .map((id) => [id, moreSpecs[id].aliases]),
  ),
  "Fuzzy Possibilistic C-Means": "FPCM 퍼지 가능성 혼합 씨 평균 mixed c means",
  "Possibilistic C-Means": "PCM 가능성 전형성 씨 평균 possibilistic c means",
  MPCKMeans: "Metric Pairwise Constrained K-Means 메트릭 학습 대각 제약 평균",
  PCKMeans: "Pairwise Constrained K-Means 쌍별 제약 벌점 K 평균",
  "K-Means": "kmeans Lloyd k averages 케이 평균",
  DBSCAN: "Density Based Spatial Clustering of Applications with Noise",
  HDBSCAN: "Hierarchical Density Based Spatial Clustering",
  AGNES: "Agglomerative Nesting HAC 응집 군집화",
  DIANA: "Divisive Analysis 분할 군집화",
  PAM: "Partitioning Around Medoids k medoids",
  CLARA: "Clustering Large Applications",
  CLARANS: "Clustering Large Applications based on Randomized Search",
  BIRCH: "Balanced Iterative Reducing and Clustering using Hierarchies",
  ROCK: "Robust Clustering using links",
  CURE: "Clustering Using Representatives",
  GMM: "Gaussian Mixture Model Expectation Maximization EM 가우시안 혼합",
  "Fuzzy C-Means": "FCM fuzzy c means 퍼지 씨 평균",
  "Spectral Clustering":
    "normalized cuts spectral Laplacian embedding 고유벡터",
  "Affinity Propagation": "AP exemplar 메시지 전파",
  SOM: "Self Organizing Map 자기 조직화 지도",
  LVQ: "Learning Vector Quantization 학습 벡터 양자화",
  "Neural Gas": "NG 경쟁 학습",
  "Growing Neural Gas": "GNG 성장 신경 가스",
  "Markov Clustering (MCL)": "MCL Markov expansion inflation",
  "Greedy Modularity (CNM)": "Clauset Newman Moore",
  "Clique Percolation": "CPM overlapping communities 중첩 커뮤니티",
  "K-Shape": "kshape Shape Based Distance SBD NCC 위상 정렬",
  BSAS: "Basic Sequential Algorithmic Scheme",
  MBSAS: "Modified Basic Sequential Algorithmic Scheme",
  TTSAS: "Two Threshold Sequential Algorithmic Scheme",
};
export const normalizeSearch = (text: string) =>
  text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
