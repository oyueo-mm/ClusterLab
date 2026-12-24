/**
 * SLINK: R. Sibson (1973), SLINK: An optimally efficient algorithm for the
 * single-link cluster method. The Computer Journal 16(1), 30–34.
 * The O(n²) time, O(n) memory recurrence of the paper, unchanged. The dendrogram and
 * the K cut are read from the finished pointers; clusters shown while points arrive
 * are the same cut applied to the points inserted so far.
 */
import { pointerEngine, type PointerUpdate } from "./pointer";

export const slinkUpdate: PointerUpdate = ({ pi, lambda }, m, i) => {
  m[i] = Infinity;
  for (let j = 0; j < i; j++) {
    const target = pi[j];
    if (lambda[j] >= m[j]) {
      m[target] = Math.min(m[target], lambda[j]);
      lambda[j] = m[j];
      pi[j] = i;
    } else m[target] = Math.min(m[target], m[j]);
  }
  for (let j = 0; j < i; j++) if (lambda[j] >= lambda[pi[j]]) pi[j] = i;
};
export const slink = pointerEngine(slinkUpdate, "점마다 합쳐지는 높이 Λ");
