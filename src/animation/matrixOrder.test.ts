import { expect, it } from "vitest";
import { matrixOrder } from "./matrixOrder";
it("puts the rows and columns of one block side by side", () => {
  const { rows, columns } = matrixOrder(5, 4, [
    { rows: [1, 3], columns: [0, 2] },
    { rows: [0, 3], columns: [1] },
  ]);
  expect(rows).toEqual([2, 0, 3, 1, 4]);
  expect(columns).toEqual([0, 2, 1, 3]);
});
it("leaves a table without blocks alone", () => {
  expect(matrixOrder(3, 2)).toEqual({ rows: [0, 1, 2], columns: [0, 1] });
});
