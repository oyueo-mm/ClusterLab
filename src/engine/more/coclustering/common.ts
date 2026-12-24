/** Shared by the coclustering group. */
import type { Bicluster } from "../../matrixTypes";
import { bicluster, orderGroups } from "../graph/common";

export interface Box {
  rows: number[];
  columns: number[];
}
export const boxesOf = (values: number[][], list: Box[]): Bicluster[] =>
  list.map((b, id) => bicluster(values, id, b.rows, b.columns));
/**
 * Final numbering: boxes that own a row colour come first, so labels have no gaps.
 * `labels` holds box numbers, −1 for rows outside every box.
 */
export function settle(values: number[][], list: Box[], labels: number[]) {
  const { order, labels: next } = orderGroups(
    list.map((b) => b.rows),
    labels,
  );
  return {
    labels: next,
    biclusters: boxesOf(
      values,
      order.map((c) => list[c]),
    ),
  };
}
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
