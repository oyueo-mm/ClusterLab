import { centroidDatasets } from "./centroid";
import { densityDatasets } from "./density";
import { hierarchyDatasets } from "./hierarchy";
import { graphDatasets } from "./graph";
import { gridDatasets } from "./grid";
import { correlationDatasets } from "./correlation";
import { mixtureDatasets } from "./mixture";
import { neuralDatasets } from "./neural";
import { deepDatasets } from "./deep";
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
];
