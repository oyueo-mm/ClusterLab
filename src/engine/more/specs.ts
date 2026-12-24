import { centroidSpecs } from "./centroid/specs";
import { densitySpecs } from "./density/specs";
import { hierarchySpecs } from "./hierarchy/specs";
import { graphSpecs } from "./graph/specs";
import { gridSpecs } from "./grid/specs";
import { correlationSpecs } from "./correlation/specs";
import { mixtureSpecs } from "./mixture/specs";
import { neuralSpecs } from "./neural/specs";
import { deepSpecs } from "./deep/specs";
import { partitionSpecs } from "./partition/specs";
import { fuzzySpecs } from "./fuzzy/specs";
import { coclusteringSpecs } from "./coclustering/specs";
import { modesSpecs } from "./modes/specs";
import { linkageSpecs } from "./linkage/specs";
import { communitySpecs } from "./community/specs";
import { subspaceSpecs } from "./subspace/specs";
import { recordsSpecs } from "./records/specs";
import { consensusSpecs } from "./consensus/specs";
import { latentSpecs } from "./latent/specs";
import { prototypesSpecs } from "./prototypes/specs";
import { modelsSpecs } from "./models/specs";
import { cutsSpecs } from "./cuts/specs";
import { sequencesSpecs } from "./sequences/specs";
import type { MoreId } from "./ids";
import type { MoreSpec } from "./spec";
export const moreSpecs: Record<MoreId, MoreSpec> = {
  ...centroidSpecs,
  ...densitySpecs,
  ...hierarchySpecs,
  ...graphSpecs,
  ...gridSpecs,
  ...correlationSpecs,
  ...mixtureSpecs,
  ...neuralSpecs,
  ...deepSpecs,
  ...partitionSpecs,
  ...fuzzySpecs,
  ...coclusteringSpecs,
  ...modesSpecs,
  ...linkageSpecs,
  ...communitySpecs,
  ...subspaceSpecs,
  ...recordsSpecs,
  ...consensusSpecs,
  ...latentSpecs,
  ...prototypesSpecs,
  ...modelsSpecs,
  ...cutsSpecs,
  ...sequencesSpecs,
};
