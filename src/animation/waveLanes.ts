export interface Lane {
  /** Middle of the lane, 0 at the top and 1 at the bottom. */
  middle: number;
  /** Share of the full height. */
  height: number;
}
const whole: Lane = { middle: 0.5, height: 1 };
/** More lanes than this would be too thin to read a wave in. */
const most = 6;

/**
 * One lane per cluster, so waves of different clusters do not cover each other.
 * Unlabelled series share the last lane; many small clusters stay in one drawing.
 */
export function waveLanes(labels: readonly number[] | undefined) {
  const rank = (label: number) => (label < 0 ? Infinity : label),
    groups = [
      ...new Set((labels ?? []).map((label) => (label < 0 ? -1 : label))),
    ].sort((a, b) => (rank(a) > rank(b) ? 1 : -1));
  return (label: number | undefined): Lane => {
    if (label === undefined || groups.length < 2 || groups.length > most)
      return whole;
    const at = groups.indexOf(label < 0 ? -1 : label);
    return at < 0
      ? whole
      : { middle: (at + 0.5) / groups.length, height: 1 / groups.length };
  };
}
