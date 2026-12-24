import { centroidDetails } from "./centroid/details";
import { densityDetails } from "./density/details";
import { hierarchyDetails } from "./hierarchy/details";
import { graphDetails } from "./graph/details";
import { gridDetails } from "./grid/details";
import { correlationDetails } from "./correlation/details";
import { mixtureDetails } from "./mixture/details";
import { neuralDetails } from "./neural/details";
import { deepDetails } from "./deep/details";
import { partitionDetails } from "./partition/details";
import { fuzzyDetails } from "./fuzzy/details";
import { coclusteringDetails } from "./coclustering/details";
import { modesDetails } from "./modes/details";
import { linkageDetails } from "./linkage/details";
import { communityDetails } from "./community/details";
import { subspaceDetails } from "./subspace/details";
import { recordsDetails } from "./records/details";
import { consensusDetails } from "./consensus/details";
import { latentDetails } from "./latent/details";
import { prototypesDetails } from "./prototypes/details";
import { modelsDetails } from "./models/details";
import { cutsDetails } from "./cuts/details";
import { sequencesDetails } from "./sequences/details";
import type { AlgorithmDetail } from "../algorithmDetails";
import type { MoreId } from "./ids";
export const moreDetails: Record<MoreId, AlgorithmDetail> = {
  ...centroidDetails,
  ...densityDetails,
  ...hierarchyDetails,
  ...graphDetails,
  ...gridDetails,
  ...correlationDetails,
  ...mixtureDetails,
  ...neuralDetails,
  ...deepDetails,
  ...partitionDetails,
  ...fuzzyDetails,
  ...coclusteringDetails,
  ...modesDetails,
  ...linkageDetails,
  ...communityDetails,
  ...subspaceDetails,
  ...recordsDetails,
  ...consensusDetails,
  ...latentDetails,
  ...prototypesDetails,
  ...modelsDetails,
  ...cutsDetails,
  ...sequencesDetails,
};
