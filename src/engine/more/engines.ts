import { centroidEngines } from "./centroid";
import { densityEngines } from "./density";
import { hierarchyEngines } from "./hierarchy";
import { graphEngines } from "./graph";
import { gridEngines } from "./grid";
import { correlationEngines } from "./correlation";
import { mixtureEngines } from "./mixture";
import { neuralEngines } from "./neural";
import { deepEngines } from "./deep";
import { partitionEngines } from "./partition";
import { fuzzyEngines } from "./fuzzy";
import { coclusteringEngines } from "./coclustering";
import { modesEngines } from "./modes";
import { linkageEngines } from "./linkage";
import { communityEngines } from "./community";
import { subspaceEngines } from "./subspace";
import { recordsEngines } from "./records";
import { consensusEngines } from "./consensus";
import { latentEngines } from "./latent";
import { prototypesEngines } from "./prototypes";
import { modelsEngines } from "./models";
import { cutsEngines } from "./cuts";
import { sequencesEngines } from "./sequences";
export const moreEngines = {
  ...centroidEngines,
  ...densityEngines,
  ...hierarchyEngines,
  ...graphEngines,
  ...gridEngines,
  ...correlationEngines,
  ...mixtureEngines,
  ...neuralEngines,
  ...deepEngines,
  ...partitionEngines,
  ...fuzzyEngines,
  ...coclusteringEngines,
  ...modesEngines,
  ...linkageEngines,
  ...communityEngines,
  ...subspaceEngines,
  ...recordsEngines,
  ...consensusEngines,
  ...latentEngines,
  ...prototypesEngines,
  ...modelsEngines,
  ...cutsEngines,
  ...sequencesEngines,
};
