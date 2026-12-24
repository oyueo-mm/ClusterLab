import type { Algorithm } from "../../engine/types";
import { isMore, moreIds, type MoreGroup } from "../../engine/more/ids";
import type { Lesson } from "./types";
import { coreLessons } from "./core";

const families: Record<MoreGroup, () => Promise<Record<string, Lesson>>> = {
  centroid: () => import("./more/centroid").then((m) => m.centroidLessons),
  density: () => import("./more/density").then((m) => m.densityLessons),
  hierarchy: () => import("./more/hierarchy").then((m) => m.hierarchyLessons),
  graph: () => import("./more/graph").then((m) => m.graphLessons),
  grid: () => import("./more/grid").then((m) => m.gridLessons),
  correlation: () =>
    import("./more/correlation").then((m) => m.correlationLessons),
  mixture: () => import("./more/mixture").then((m) => m.mixtureLessons),
  neural: () => import("./more/neural").then((m) => m.neuralLessons),
  deep: () => import("./more/deep").then((m) => m.deepLessons),
  partition: () => import("./more/partition").then((m) => m.partitionLessons),
  fuzzy: () => import("./more/fuzzy").then((m) => m.fuzzyLessons),
  coclustering: () =>
    import("./more/coclustering").then((m) => m.coclusteringLessons),
  modes: () => import("./more/modes").then((m) => m.modesLessons),
  linkage: () => import("./more/linkage").then((m) => m.linkageLessons),
  community: () => import("./more/community").then((m) => m.communityLessons),
  subspace: () => import("./more/subspace").then((m) => m.subspaceLessons),
  records: () => import("./more/records").then((m) => m.recordsLessons),
  consensus: () => import("./more/consensus").then((m) => m.consensusLessons),
  latent: () => import("./more/latent").then((m) => m.latentLessons),
  prototypes: () =>
    import("./more/prototypes").then((m) => m.prototypesLessons),
  models: () => import("./more/models").then((m) => m.modelsLessons),
  cuts: () => import("./more/cuts").then((m) => m.cutsLessons),
  sequences: () => import("./more/sequences").then((m) => m.sequencesLessons),
};
const familyOf = (algorithm: string) =>
  (Object.keys(moreIds) as MoreGroup[]).find((group) =>
    (moreIds[group] as readonly string[]).includes(algorithm),
  )!;

/** The lesson if it is already here. */
export const lessonNow = (algorithm: Algorithm): Lesson | undefined =>
  isMore(algorithm) ? undefined : coreLessons[algorithm];
export const loadLesson = async (algorithm: Algorithm): Promise<Lesson> =>
  isMore(algorithm)
    ? (await families[familyOf(algorithm)]())[algorithm]
    : coreLessons[algorithm];
