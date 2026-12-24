/**
 * CLINK: D. Defays (1977), An efficient algorithm for a complete link method.
 * The Computer Journal 20(4), 364–366.
 * Steps 1–8 of the paper on the pointer representation of SLINK. It finds one
 * complete-link hierarchy that depends on input order; it is not the greedy
 * farthest-neighbour dendrogram of AGNES. No simplification is made.
 */
import { pointerEngine, type PointerUpdate } from "./pointer";

export const clinkUpdate: PointerUpdate = ({ pi, lambda }, m, i) => {
  const last = i - 1;
  if (last < 0) return;
  // Farthest member: distances climb to the cluster each point has joined.
  for (let j = 0; j < i; j++)
    if (lambda[j] < m[j]) {
      m[pi[j]] = Math.max(m[pi[j]], m[j]);
      m[j] = Infinity;
    }
  // Lowest cluster that can take the point without breaking an existing merge.
  let a = last;
  for (let j = last; j >= 0; j--)
    if (lambda[j] >= m[pi[j]]) {
      if (m[j] < m[a]) a = j;
    } else m[j] = Infinity;
  let b = pi[a],
    c = lambda[a];
  pi[a] = i;
  lambda[a] = m[a];
  if (a < last) {
    while (b < last) {
      const d = pi[b],
        e = lambda[b];
      pi[b] = i;
      lambda[b] = c;
      b = d;
      c = e;
    }
    if (b === last) {
      pi[b] = i;
      lambda[b] = c;
    }
  }
  for (let j = 0; j < i; j++)
    if (pi[pi[j]] === i && lambda[j] >= lambda[pi[j]]) pi[j] = i;
};
export const clink = pointerEngine(clinkUpdate, "점마다 합쳐지는 높이 Λ");
