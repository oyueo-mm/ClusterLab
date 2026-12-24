/**
 * IDEC — Guo, Gao, Liu & Yin (2017), Improved Deep Embedded Clustering with Local
 * Structure Preservation. Objective: reconstruction error + γ·KL(P‖Q), γ = 0.1 by default;
 * the decoder is kept, so the latent space must still describe the rows.
 * Simplified like DEC here: small tanh network, end-to-end denoising pretraining, P refreshed
 * every epoch, no early stop. The authors also use Adam and a mean squared reconstruction error.
 */
import type { MoreEngine } from "../spec";
import { embeddedClustering } from "./dec";

export const idec: MoreEngine = (points, o, r, input) => {
  if (!(o.gamma >= 0)) throw new Error("군집 손실 비중은 0 이상이어야 합니다.");
  embeddedClustering(points, o, r, input, o.gamma);
};
