import { centroidEngines } from "./centroid";
import { densityEngines } from "./density";
import { hierarchyEngines } from "./hierarchy";
import { graphEngines } from "./graph";
import { gridEngines } from "./grid";
import { correlationEngines } from "./correlation";
import { mixtureEngines } from "./mixture";
import { neuralEngines } from "./neural";
import { deepEngines } from "./deep";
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
};
