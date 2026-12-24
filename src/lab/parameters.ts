import { type Algorithm, type Params } from "../engine/types";
import { recommendations, recommendationParams } from "../data/recommendations";
import { validateParameters } from "../engine/validation";
import { readPreference } from "./storage";
export const recommendedParams = (algorithm: Algorithm): Params =>
  recommendationParams(algorithm, recommendations[algorithm][0]);
export function restoreParams(algorithm: Algorithm): Params {
  const defaults = recommendedParams(algorithm);
  try {
    const saved = readPreference(`params:${algorithm}`, defaults);
    validateParameters(algorithm, saved);
    return saved;
  } catch {
    return defaults;
  }
}
