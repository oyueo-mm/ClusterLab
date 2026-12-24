import type { Bicluster } from "../engine/matrixTypes";

/**
 * Where each row and column of a table is drawn, so the members of one block stand
 * together. Lines outside every block keep their order and go last.
 */
export function matrixOrder(
  rows: number,
  columns: number,
  biclusters: readonly Pick<Bicluster, "rows" | "columns">[] = [],
) {
  const place = (size: number, members: (readonly number[])[]) => {
    const first = Array<number>(size).fill(Infinity);
    members.forEach((ids, block) =>
      ids.forEach((id) => {
        if (id < size && first[id] === Infinity) first[id] = block;
      }),
    );
    const places = Array<number>(size);
    first
      .map((_, id) => id)
      .sort((a, b) => (first[a] === first[b] ? a - b : first[a] - first[b]))
      .forEach((id, at) => (places[id] = at));
    return places;
  };
  return {
    rows: place(
      rows,
      biclusters.map((b) => b.rows),
    ),
    columns: place(
      columns,
      biclusters.map((b) => b.columns),
    ),
  };
}
