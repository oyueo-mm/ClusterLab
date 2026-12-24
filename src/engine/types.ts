import { moreAlgorithms, isMore, type MoreId } from "./more/ids";
import { moreSpecs } from "./more/specs";
export const legacyAlgorithms = [
  "K-Means",
  "DBSCAN",
  "HDBSCAN",
  "AGNES",
  "DIANA",
  "SOM",
  "LVQ",
  "OPTICS",
  "PAM",
  "ROCK",
  "GMM",
  "BIRCH",
  "Mean Shift",
] as const;
export const firstVolume = [
  ...legacyAlgorithms,
  "Fuzzy C-Means",
  "Possibilistic C-Means",
  "Fuzzy Possibilistic C-Means",
  "Bisecting K-Means",
  "Spectral Clustering",
  "Affinity Propagation",
  "Density Peaks / CFSFDP",
  "CURE",
  "Neural Gas",
  "Growing Neural Gas",
  "K-Medians",
  "Mini-Batch K-Means",
  "CLARA",
  "CLARANS",
  "X-Means",
  "G-Means",
  "Dip-Means",
  "DP-Means",
  "Louvain",
  "Leiden",
  "Label Propagation",
  "Girvan–Newman",
  "Markov Clustering (MCL)",
  "K-Modes",
  "K-Prototypes",
  "CLIQUE",
  "PROCLUS",
  "DenStream",
  "Bimax",
  "Cheng–Church Biclustering",
  "K-Shape",
  "Greedy Modularity (CNM)",
  "Fluid Communities",
  "COP-KMeans",
  "PCKMeans",
  "MPCKMeans",
  "Bernoulli Mixture",
  "Poisson Mixture",
  "Multinomial Mixture",
  "Walktrap",
  "Clique Percolation",
  "BSAS",
  "MBSAS",
  "TTSAS",
] as const;
export type Algorithm = (typeof firstVolume)[number] | MoreId;
export const algorithms: readonly Algorithm[] = [
  ...firstVolume,
  // While a group is being written, only finished entries are listed.
  ...moreAlgorithms.filter((id) => moreSpecs[id]),
];
export interface Point {
  x: number;
  y: number;
  label?: number;
  features?: string[];
}
export interface Center {
  x: number;
  y: number;
  label?: number;
  id?: number;
  cov?: [number, number, number];
  weight?: number;
  path?: Point[];
  converged?: boolean;
  mergedInto?: number;
}
export interface Edge {
  a: number;
  b: number;
  weight?: number;
}
export interface TreeNode {
  id: number;
  parent?: number;
  size: number;
  height: number;
  members?: number[];
  n?: number;
  ls?: [number, number];
  ss?: number;
  stability?: number;
  selected?: boolean;
}
export interface State {
  analysis?: AlgorithmAnalysis;
  labels: number[];
  centers: Center[];
  edges: Edge[];
  focus: number[];
  radius: number;
  activeCenter: number;
  meanTarget: Point | null;
  metric: number[];
  metricName: string;
  order: number[];
  reach: number[];
  core: number[];
  tree: TreeNode[];
  responsibilities: number[][];
  roles: string[];
  learning: { winner: number; radius: number; rate: number; match?: boolean };
}
/** Algorithm state is separate from display points and restored by Recorder patches. */
export type AlgorithmAnalysis =
  | import("./more/stepsTypes").StepsAnalysis
  | import("./autoTypes").AutoAnalysis
  | import("./communityTypes").CommunityAnalysis
  | import("./dataTypes").DataAnalysis
  | import("./streamTypes").StreamAnalysis
  | import("./matrixTypes").MatrixAnalysis
  | import("./timeseriesTypes").TimeSeriesAnalysis
  | import("./constraintTypes").ConstraintAnalysis
  | import("./pairwiseTypes").PairwiseAnalysis
  | import("./metricTypes").MetricAnalysis
  | import("./possibilisticTypes").PossibilisticAnalysis
  | import("./fpcmTypes").FpcmAnalysis
  | import("./mixtureTypes").DiscreteMixtureAnalysis
  | import("./sequentialTypes").SequentialAnalysis
  | {
      kind: "centroid-variant";
      phase: string;
      batch?: number[];
      counts?: number[];
      objective?: number;
      metric: "manhattan" | "squared-euclidean";
    }
  | {
      kind: "medoids";
      phase: string;
      sample: number[];
      trial: number;
      proposals?: number;
      accepted?: boolean;
      fullCost?: number;
    }
  | {
      kind: "spectral";
      phase: string;
      adjacency?: number[][];
      degrees?: number[];
      laplacian?: number[][];
      eigenvalues?: number[];
      eigenvectors?: number[][];
      embedding?: number[][];
      embeddingCenters?: number[][];
      residual?: number;
      components?: number;
      normalized?: boolean;
    }
  | {
      kind: "affinity";
      phase: string;
      similarities?: number[][];
      responsibility?: number[][];
      availability?: number[][];
      exemplars: number[];
      converged?: boolean;
    }
  | {
      kind: "density-peaks";
      phase: string;
      rho: number[];
      delta: number[];
      parent: number[];
      gamma: number[];
      selected: number[];
      cutoff: number;
      halo?: boolean[];
    }
  | {
      kind: "cure";
      phase: string;
      representatives: (Point & { label: number })[];
      selected?: Point[];
      shrink: number;
    }
  | {
      kind: "neural-gas";
      phase: string;
      ranks: number[];
      errors?: number[];
      edgeAges?: { a: number; b: number; age: number }[];
    };
export type EventKind =
  | "typicality"
  | "walk"
  | "clique"
  | "percolate"
  | "defer"
  | "residue"
  | "mask"
  | "align"
  | "test"
  | "refine"
  | "aggregate"
  | "decay"
  | "prune"
  | "inflate"
  | "expand-matrix"
  | "dimension"
  | "grid"
  | "graph"
  | "laplacian"
  | "eigen"
  | "embedding"
  | "messages"
  | "density"
  | "representatives"
  | "rank"
  | "connect"
  | "initialize"
  | "distance"
  | "assign"
  | "move"
  | "neighbors"
  | "core"
  | "expand"
  | "merge"
  | "split"
  | "prototype"
  | "expectation"
  | "maximization"
  | "insert"
  | "tree-split"
  | "mst"
  | "condense"
  | "stability"
  | "extract"
  | "visit"
  | "swap"
  | "finish";
export interface Step {
  analysisDelta?: {
    beforeExists: boolean;
    afterExists: boolean;
    changes: { key: string; before: unknown; after: unknown }[];
  };
  labelChanges?: { index: number; before: number; after: number }[];
  centerChanges?: { index: number; before: Center; after: Center }[];
  kind: EventKind;
  description: string;
  patch: Partial<State>;
  undo: Partial<State>;
  duration: number;
  result?: Record<string, number | string>;
}
export interface Trace {
  recording?: { policy: string; estimatedBytes: number };
  initial: State;
  steps: Step[];
  snapshots: { index: number; state: State }[];
  elapsed: number;
  algorithm: Algorithm;
}
export interface Params {
  alpha: number;
  delta: number;
  fraction: number;
  level: number;
  runs: number;
  epsilon2: number;
  dof: number;
  hidden: number;
  latent: number;
  pretrainEpochs: number;
  vigilance: number;
  outliers: number;
  cost: number;
  weightExponent: number;
  typicalityExponent: number;
  scaleCoefficient: number;
  pcmScaleMode: string;
  pcmScale: number;
  warmIterations: number;
  constraintPenalty: number;
  metricConditioning: number;
  metricTolerance: number;
  upperThreshold: number;
  walkSteps: number;
  cliqueSize: number;
  residueThreshold: number;
  biclusterCount: number;
  deletionThreshold: number;
  inversion: string;
  maxClusters: number;
  significance: number;
  splitViewFraction: number;
  bootstrapSamples: number;
  minSamples: number;
  resolution: number;
  inflation: number;
  expansion: number;
  refinementRandomness: number;
  gridBins: number;
  densityThreshold: number;
  subspaceDimensions: number;
  samplingFactor: number;
  medoidFactor: number;
  decayRate: number;
  beta: number;
  minWeight: number;
  streamInitSize: number;
  batchSize: number;
  sampleSize: number;
  numLocal: number;
  maxNeighbors: number;
  affinity: string;
  neighbors: number;
  gamma: number;
  laplacian: string;
  damping: number;
  preference: number;
  convergenceWindow: number;
  densityKernel: string;
  representatives: number;
  shrink: number;
  lambda: number;
  maxAge: number;
  insertionInterval: number;
  maxNeurons: number;
  fuzziness: number;
  tolerance: number;
  k: number;
  iterations: number;
  epsilon: number;
  minPts: number;
  minSize: number;
  linkage: string;
  metric: string;
  learningRate: number;
  grid: number;
  radius: number;
  epochs: number;
  threshold: number;
  branching: number;
  seed: number;
  initialization: string;
  selection: string;
  covariance: string;
  xi: number;
  extraction?: string;
  finalClustering: boolean;
  bandwidth: number;
}
export const defaults: Params = {
  alpha: 0.5,
  delta: 0.1,
  fraction: 0.1,
  level: 1,
  runs: 10,
  epsilon2: 0.1,
  dof: 4,
  hidden: 16,
  latent: 2,
  pretrainEpochs: 30,
  vigilance: 0.7,
  outliers: 5,
  cost: 1,
  weightExponent: 1,
  typicalityExponent: 2,
  scaleCoefficient: 1,
  pcmScaleMode: "fcm",
  pcmScale: 1,
  warmIterations: 50,
  constraintPenalty: 0.5,
  metricConditioning: 0,
  metricTolerance: 1e-6,
  upperThreshold: 2,
  walkSteps: 4,
  cliqueSize: 3,
  residueThreshold: 0.01,
  biclusterCount: 2,
  deletionThreshold: 1.2,
  inversion: "allow",
  maxClusters: 16,
  significance: 0.0001,
  splitViewFraction: 0.01,
  bootstrapSamples: 200,
  minSamples: 8,
  resolution: 1,
  inflation: 2,
  expansion: 2,
  refinementRandomness: 0.01,
  gridBins: 8,
  densityThreshold: 0.1,
  subspaceDimensions: 2,
  samplingFactor: 10,
  medoidFactor: 10,
  decayRate: 0.01,
  beta: 0.6,
  minWeight: 3,
  streamInitSize: 12,
  batchSize: 32,
  sampleSize: 40,
  numLocal: 3,
  maxNeighbors: 20,
  affinity: "rbf",
  neighbors: 8,
  gamma: 50,
  laplacian: "normalized",
  damping: 0.7,
  preference: -0.1,
  convergenceWindow: 10,
  densityKernel: "gaussian",
  representatives: 5,
  shrink: 0.3,
  lambda: 3,
  maxAge: 30,
  insertionInterval: 30,
  maxNeurons: 20,
  fuzziness: 2,
  tolerance: 0.00001,
  k: 3,
  iterations: 20,
  epsilon: 0.11,
  minPts: 5,
  minSize: 8,
  linkage: "average",
  metric: "euclidean",
  learningRate: 0.2,
  grid: 5,
  radius: 2,
  epochs: 8,
  threshold: 0.055,
  branching: 4,
  seed: 42,
  initialization: "kmeans++",
  selection: "eom",
  covariance: "full",
  xi: 0.05,
  extraction: "epsilon",
  finalClustering: false,
  bandwidth: 0.16,
};
export function algorithmDefaults(algorithm: Algorithm): Params {
  return {
    ...defaults,
    ...(["Possibilistic C-Means", "Fuzzy Possibilistic C-Means"].includes(
      algorithm,
    )
      ? { k: 2, iterations: 100, tolerance: 1e-6 }
      : {}),
    ...(algorithm === "Affinity Propagation" ? { iterations: 200 } : {}),
    ...(algorithm === "MPCKMeans"
      ? { k: 2, constraintPenalty: 0.01, iterations: 30 }
      : {}),
    ...(algorithm === "PAM" ? { initialization: "build" } : {}),
    ...(algorithm === "ROCK" ? { threshold: 0.5 } : {}),
    ...(["X-Means", "G-Means", "Dip-Means"].includes(algorithm)
      ? { k: 1 }
      : {}),
    ...(algorithm === "DP-Means" ? { lambda: 0.04 } : {}),
    ...(["BSAS", "MBSAS", "TTSAS"].includes(algorithm)
      ? { threshold: 1, upperThreshold: 2 }
      : {}),
    ...(algorithm === "K-Prototypes" ? { gamma: 1 } : {}),
    ...(algorithm === "Markov Clustering (MCL)" ? { iterations: 100 } : {}),
    ...(algorithm === "Fluid Communities" ? { iterations: 100 } : {}),
    ...([
      "COP-KMeans",
      "PCKMeans",
      "MPCKMeans",
      "Bernoulli Mixture",
      "Poisson Mixture",
      "Multinomial Mixture",
    ].includes(algorithm)
      ? { k: 2 }
      : {}),
    ...(algorithm === "Bimax" || algorithm === "Cheng–Church Biclustering"
      ? { minSize: 2, minPts: 2 }
      : {}),
    ...(isMore(algorithm) ? moreSpecs[algorithm].defaults : {}),
  };
}
export const isPrototypeAlgorithm = (algorithm: Algorithm) =>
  ["SOM", "Neural Gas", "Growing Neural Gas"].includes(algorithm) ||
  (isMore(algorithm) && !!moreSpecs[algorithm].neurons);
export const supportsEuclideanSilhouette = (algorithm: Algorithm) =>
  !isPrototypeAlgorithm(algorithm) &&
  !(isMore(algorithm) && moreSpecs[algorithm].silhouette === false) &&
  ![
    "LVQ",
    "PCKMeans",
    "MPCKMeans",
    "Possibilistic C-Means",
    "Fuzzy Possibilistic C-Means",
    "ROCK",
    "K-Modes",
    "K-Prototypes",
    "BSAS",
    "MBSAS",
    "TTSAS",
    "CLIQUE",
    "PROCLUS",
    "DenStream",
    "Louvain",
    "Leiden",
    "Label Propagation",
    "Girvan–Newman",
    "Markov Clustering (MCL)",
    "Bimax",
    "Cheng–Church Biclustering",
    "K-Shape",
    "Greedy Modularity (CNM)",
    "Fluid Communities",
    "Bernoulli Mixture",
    "Poisson Mixture",
    "Multinomial Mixture",
    "Walktrap",
    "Clique Percolation",
  ].includes(algorithm);
export function clusterCount(state: State) {
  if (state.analysis?.kind === "fuzzy-possibilistic")
    return state.analysis.centroids.length;
  if (state.analysis?.kind === "possibilistic")
    return state.analysis.centroids.length;
  if (state.analysis?.kind === "community" && state.analysis.communities)
    return state.analysis.communities.length;
  return new Set(state.labels.filter((label) => label >= 0)).size;
}
export function emptyState(n: number): State {
  return {
    labels: Array(n).fill(-2),
    centers: [],
    edges: [],
    focus: [],
    radius: 0,
    activeCenter: -1,
    meanTarget: null,
    metric: [],
    metricName: "",
    order: [],
    reach: [],
    core: [],
    tree: [],
    responsibilities: [],
    roles: Array(n).fill("unvisited"),
    learning: { winner: -1, radius: 0, rate: 0 },
  };
}
