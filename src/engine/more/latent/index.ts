import type { MoreEngines } from "../spec";
import { acedec } from "./acedec";
import { clustergan } from "./clustergan";
import { contrastive } from "./contrastive";
import { dcn } from "./dcn";
import { deepdpm } from "./deepdpm";
import { dipencoder } from "./dipencoder";
import { shade } from "./shade";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const latentEngines = {
  DCN: dcn,
  DipEncoder: dipencoder,
  "ACe/DeC": acedec,
  SHADE: shade,
  DeepDPM: deepdpm,
  ClusterGAN: clustergan,
  "Contrastive Clustering": contrastive,
} satisfies MoreEngines<"latent">;
