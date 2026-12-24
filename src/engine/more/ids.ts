import { partitionIds } from "./partition/ids";
import { fuzzyIds } from "./fuzzy/ids";
import { coclusteringIds } from "./coclustering/ids";
import { modesIds } from "./modes/ids";
import { linkageIds } from "./linkage/ids";
import { communityIds } from "./community/ids";
import { subspaceIds } from "./subspace/ids";
import { recordsIds } from "./records/ids";
import { consensusIds } from "./consensus/ids";
import { latentIds } from "./latent/ids";
import { prototypesIds } from "./prototypes/ids";
import { modelsIds } from "./models/ids";
import { cutsIds } from "./cuts/ids";
import { sequencesIds } from "./sequences/ids";
/** The second volume of the encyclopedia, grouped by the module that implements it. */
export const moreIds = {
  centroid: [
    "Spherical K-Means",
    "Kernel K-Means",
    "Balanced K-Means",
    "K-Means--",
    "K-Center",
    "Hartigan–Wong K-Means",
    "PAMSIL",
    "PAMMEDSIL",
    "Constrained Spectral Clustering",
  ],
  density: [
    "SNN Clustering",
    "DENCLUE",
    "LSDBC",
    "DeLiClu",
    "Generalized DBSCAN",
    "GriDBSCAN",
    "ST-DBSCAN",
    "D-Stream",
    "CluStream",
    "StreamKM++",
    "Support Vector Clustering",
  ],
  hierarchy: [
    "CHAMELEON",
    "FINCH",
    "HACAM",
    "COBWEB",
    "SLINK",
    "CLINK",
    "NN-Chain HAC",
    "Evidence Accumulation Clustering",
    "Leader",
    "Canopy",
  ],
  graph: [
    "Chinese Whispers",
    "Infomap",
    "BigCLAM",
    "Stochastic Block Model",
    "OSLOM",
    "Spectral Co-Clustering",
    "Spectral Biclustering",
    "Plaid Model",
  ],
  grid: [
    "STING",
    "WaveCluster",
    "BANG",
    "ORCLUS",
    "SUBCLU",
    "PreDeCon",
    "DOC",
    "P3C",
  ],
  correlation: ["DiSH", "HiSC", "4C", "CASH", "LMCLUS", "COPAC", "ERiC"],
  mixture: [
    "Bayesian GMM / DP-GMM",
    "Student-t Mixture",
    "Mixture of Factor Analyzers",
    "von Mises–Fisher Mixture",
    "Latent Class Analysis",
    "Gaussian–Uniform Mixture",
    "Beta Mixture",
    "Mixture of Probabilistic PCA",
  ],
  neural: ["ART1", "Fuzzy ART", "SOM-SC", "SyncNet", "HSyncNet", "Sync-SOM"],
  deep: [
    "DEC",
    "IDEC",
    "VaDE",
    "DeepCluster",
    "Deep K-Means (DKM)",
    "N2D",
    "DipDECK",
    "DeepECT",
  ],
  partition: partitionIds,
  fuzzy: fuzzyIds,
  coclustering: coclusteringIds,
  modes: modesIds,
  linkage: linkageIds,
  community: communityIds,
  subspace: subspaceIds,
  records: recordsIds,
  consensus: consensusIds,
  latent: latentIds,
  prototypes: prototypesIds,
  models: modelsIds,
  cuts: cutsIds,
  sequences: sequencesIds,
} as const;
export type MoreGroup = keyof typeof moreIds;
export type MoreId<G extends MoreGroup = MoreGroup> =
  (typeof moreIds)[G][number];
export const moreAlgorithms = Object.values(moreIds).flat() as MoreId[];
const members = new Set<string>(moreAlgorithms);
export const isMore = (id: string): id is MoreId => members.has(id);
