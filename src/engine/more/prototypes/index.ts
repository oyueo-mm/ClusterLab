import type { MoreEngines } from "../spec";
import { annealing } from "./annealing";
import { fuzzyShells } from "./shells";
import { globalKMeans } from "./globalkmeans";
import { qtClustering } from "./qt";
import { sparseKMeans } from "./sparsekmeans";
import { subtractive } from "./subtractive";
/** Static access for tests and synchronous runs; the product loads each engine lazily. */
export const prototypesEngines = {
  "Global K-Means": globalKMeans,
  "Sparse K-Means": sparseKMeans,
  "Deterministic Annealing": annealing,
  "Subtractive Clustering": subtractive,
  "QT Clustering": qtClustering,
  "Fuzzy C-Shells": fuzzyShells,
} satisfies MoreEngines<"prototypes">;
