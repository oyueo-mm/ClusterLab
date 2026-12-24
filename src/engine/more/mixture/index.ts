import type { MoreEngines } from "../spec";
import { dpgmm } from "./dpgmm";
import { studentt } from "./studentt";
import { factoranalyzers } from "./factoranalyzers";
import { vonmisesfisher } from "./vonmisesfisher";
import { latentclass } from "./latentclass";
import { gaussianuniform } from "./gaussianuniform";
import { betamixture } from "./beta";
import { mixtureppca } from "./ppca";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const mixtureEngines: MoreEngines<"mixture"> = {
  "Bayesian GMM / DP-GMM": dpgmm,
  "Student-t Mixture": studentt,
  "Mixture of Factor Analyzers": factoranalyzers,
  "von Mises–Fisher Mixture": vonmisesfisher,
  "Latent Class Analysis": latentclass,
  "Gaussian–Uniform Mixture": gaussianuniform,
  "Beta Mixture": betamixture,
  "Mixture of Probabilistic PCA": mixtureppca,
};
