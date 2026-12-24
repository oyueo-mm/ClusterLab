import { expect, it } from "vitest";
import { graphLayout } from "./graphLayout";

const cliques = (size: number) => {
  const edges = [{ a: 0, b: size }];
  for (const start of [0, size])
    for (let i = 0; i < size; i++)
      for (let j = i + 1; j < size; j++)
        edges.push({ a: start + i, b: start + j });
  return edges;
};
it("draws linked groups together, inside the canvas, the same way every time", () => {
  const points = graphLayout(16, cliques(8));
  const mean = (inside: boolean) => {
    let sum = 0,
      count = 0;
    points.forEach((p, i) =>
      points.forEach((q, j) => {
        if (i >= j || (i < 8 === j < 8) !== inside) return;
        sum += Math.hypot(p.x - q.x, p.y - q.y);
        count++;
      }),
    );
    return sum / count;
  };
  expect(mean(true) * 1.8).toBeLessThan(mean(false));
  for (const p of points) {
    expect(p.x).toBeGreaterThan(0.1);
    expect(p.x).toBeLessThan(0.9);
    expect(p.y).toBeGreaterThan(0.1);
    expect(p.y).toBeLessThan(0.9);
  }
  expect(graphLayout(16, cliques(8))).toEqual(points);
});
it("survives empty, single and unlinked graphs", () => {
  expect(graphLayout(0, [])).toEqual([]);
  expect(graphLayout(1, [])).toEqual([{ x: 0.5, y: 0.5 }]);
  expect(graphLayout(30, []).every((p) => Number.isFinite(p.x + p.y))).toBe(
    true,
  );
});
