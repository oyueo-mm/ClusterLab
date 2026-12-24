import { centroidDatasets } from "./centroid";
import { densityDatasets } from "./density";
import { hierarchyDatasets } from "./hierarchy";
import { graphDatasets } from "./graph";
import { gridDatasets } from "./grid";
import { correlationDatasets } from "./correlation";
import { mixtureDatasets } from "./mixture";
import { neuralDatasets } from "./neural";
import { deepDatasets } from "./deep";
import { partitionDatasets } from "./partition";
import { fuzzyDatasets } from "./fuzzy";
import { coclusteringDatasets } from "./coclustering";
import { modesDatasets } from "./modes";
import { linkageDatasets } from "./linkage";
import { communityDatasets } from "./community";
import { subspaceDatasets } from "./subspace";
import { recordsDatasets } from "./records";
import { consensusDatasets } from "./consensus";
import { latentDatasets } from "./latent";
import { prototypesDatasets } from "./prototypes";
import { modelsDatasets } from "./models";
import { cutsDatasets } from "./cuts";
import { sequencesDatasets } from "./sequences";
export const moreDatasets = [
  ...centroidDatasets,
  ...densityDatasets,
  ...hierarchyDatasets,
  ...graphDatasets,
  ...gridDatasets,
  ...correlationDatasets,
  ...mixtureDatasets,
  ...neuralDatasets,
  ...deepDatasets,
  ...partitionDatasets,
  ...fuzzyDatasets,
  ...coclusteringDatasets,
  ...modesDatasets,
  ...linkageDatasets,
  ...communityDatasets,
  ...subspaceDatasets,
  ...recordsDatasets,
  ...consensusDatasets,
  ...latentDatasets,
  ...prototypesDatasets,
  ...modelsDatasets,
  ...cutsDatasets,
  ...sequencesDatasets,
];
