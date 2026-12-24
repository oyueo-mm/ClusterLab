/** Shared by the models group. */
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const sum = (x: ArrayLike<number>) => {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i];
  return s;
};
/**
 * New number of every component: those that own rows at the end come first, so the final
 * labels have no gaps and nothing is recoloured at the last step.
 */
export function ranking(last: number[], k: number): number[] {
  const owned = [...new Set(last)].filter((l) => l >= 0).sort((a, b) => a - b),
    order = [...owned, ...range(k).filter((j) => !owned.includes(j))],
    rank = Array(k).fill(0) as number[];
  order.forEach((j, at) => (rank[j] = at));
  return rank;
}
/** Number of rows whose label changed. */
export const changes = (a: number[], b: number[]) =>
  a.reduce((n, l, i) => n + +(l !== b[i]), 0);
/** Early turns in full, then sparser ones; the last is always kept. */
export const keeps = (t: number, last: number) =>
  t <= 10 || t === last || (t < 60 ? t % 5 === 0 : t % 20 === 0);
