import type { Algorithm } from "../src/engine/types";
import { algorithmDetails } from "../src/engine/algorithmDetails";
import { isMore, moreIds, type MoreGroup } from "../src/engine/more/ids";
import { moreDetails } from "../src/engine/more/details";
import candidates from "../src/data/candidates.json";
import { lessons } from "../src/data/lessons";
import type { CatalogEntry } from "../src/data/metadata";
import type { CategoryId } from "../src/navigation/categories";

/** The first letter of a family in candidates.json. */
const master: Record<string, CategoryId> = {
  A: "centroid",
  B: "fuzzy",
  C: "density",
  D: "hierarchy",
  E: "graph",
  F: "subspace",
  G: "mixture",
  H: "neural",
  I: "special",
};
const single: Record<string, CategoryId> = {
  "K-Means": "centroid",
  PAM: "centroid",
  DBSCAN: "density",
  HDBSCAN: "density",
  OPTICS: "density",
  "Mean Shift": "density",
  AGNES: "hierarchy",
  DIANA: "hierarchy",
  BIRCH: "hierarchy",
  ROCK: "hierarchy",
  GMM: "mixture",
  SOM: "neural",
  LVQ: "neural",
  "Power Iteration Clustering": "graph",
  "Self-Tuning Spectral Clustering": "graph",
  SpecialK: "graph",
  "Co-Regularized Spectral Clustering": "graph",
  "NR-Kmeans": "subspace",
  ClusTree: "density",
  STREAM: "density",
  DBSTREAM: "density",
  "Fuzzy C-Shells": "fuzzy",
  "NMF Clustering": "special",
  "Archetypal Analysis": "centroid",
  "Border-Peeling": "density",
  "Blurring Mean Shift": "density",
  "Robust Continuous Clustering": "density",
  ClusterONE: "graph",
};
const groups: Partial<Record<MoreGroup, CategoryId>> = {
  partition: "centroid",
  fuzzy: "fuzzy",
  coclustering: "special",
  modes: "density",
  linkage: "hierarchy",
  community: "graph",
  subspace: "subspace",
  records: "special",
  consensus: "hierarchy",
  latent: "neural",
  prototypes: "centroid",
  models: "mixture",
  cuts: "graph",
  sequences: "special",
};
const byEngine = new Map(candidates.map((c) => [c.engine as string, c.family]));
function categoryFor(id: Algorithm): CategoryId {
  const family = byEngine.get(id);
  const group = (Object.keys(moreIds) as MoreGroup[]).find((g) =>
    (moreIds[g] as readonly string[]).includes(id),
  );
  const found =
    single[id] ??
    (family ? master[family[0]] : undefined) ??
    (group ? groups[group] : undefined);
  if (!found) throw new Error(`${id}: 도감의 어느 갈래인지 정해 주세요.`);
  return found;
}
const validationOf = (id: Algorithm) =>
  isMore(id)
    ? moreDetails[id].validation
    : (algorithmDetails[id]?.validation ??
      (id === "Fuzzy C-Means" || id === "Bisecting K-Means"
        ? "analytical-tests"
        : "v0.6-regression"));
export const catalogEntry = (id: Algorithm): CatalogEntry => ({
  summary: lessons[id].purpose,
  related: lessons[id].comparison.map((item) => item.other),
  category: categoryFor(id),
  validation: validationOf(id),
});
