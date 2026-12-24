import type { Dataset } from "./dataset";
import type { Edge, Point } from "./types";

/**
 * Display positions for a graph that has none: Fruchterman–Reingold (1991) with a
 * weak pull to the middle, started from a circle so the result is reproducible.
 * Only the drawing uses these; no algorithm reads them.
 */
export function graphLayout(n: number, edges: Edge[]): Point[] {
  const x = Float64Array.from({ length: n }, (_, i) =>
      Math.cos((2 * Math.PI * i) / n),
    ),
    y = Float64Array.from({ length: n }, (_, i) =>
      Math.sin((2 * Math.PI * i) / n),
    );
  const links = edges.filter((e) => e.a !== e.b && e.a < n && e.b < n);
  // Quadratic work: large graphs settle with fewer rounds instead of freezing.
  const rounds = n > 2000 ? 0 : Math.min(400, Math.round(4e7 / (n * n + 1))),
    ideal = 2 / Math.sqrt(Math.max(1, n));
  const dx = new Float64Array(n),
    dy = new Float64Array(n);
  for (let round = 0; round < rounds; round++) {
    dx.fill(0);
    dy.fill(0);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const ex = x[i] - x[j],
          ey = y[i] - y[j],
          push = (ideal * ideal) / Math.max(1e-6, ex * ex + ey * ey);
        dx[i] += ex * push;
        dy[i] += ey * push;
        dx[j] -= ex * push;
        dy[j] -= ey * push;
      }
    for (const { a, b } of links) {
      const ex = x[a] - x[b],
        ey = y[a] - y[b],
        pull = Math.sqrt(ex * ex + ey * ey) / ideal;
      dx[a] -= ex * pull;
      dy[a] -= ey * pull;
      dx[b] += ex * pull;
      dy[b] += ey * pull;
    }
    const heat = 0.2 * (1 - round / rounds) + 0.002;
    for (let i = 0; i < n; i++) {
      dx[i] -= x[i] * 0.35;
      dy[i] -= y[i] * 0.35;
      const length = Math.hypot(dx[i], dy[i]) || 1,
        move = Math.min(length, heat) / length;
      x[i] += dx[i] * move;
      y[i] += dy[i] * move;
    }
  }
  const fit = (v: Float64Array) => {
    let lo = Infinity,
      hi = -Infinity;
    for (const value of v) {
      lo = Math.min(lo, value);
      hi = Math.max(hi, value);
    }
    return { middle: (lo + hi) / 2, span: hi - lo };
  };
  const fx = fit(x),
    fy = fit(y),
    scale = 0.76 / (Math.max(fx.span, fy.span) || 1);
  return Array.from({ length: n }, (_, i) => ({
    x: 0.5 + (x[i] - fx.middle) * scale,
    y: 0.5 + (y[i] - fy.middle) * scale,
  }));
}
type GraphData = Extract<Dataset, { kind: "graph" }>;
const cache = new WeakMap<GraphData, { edges: Edge[]; points: Point[] }>();
/** Links by row number, and positions for the drawing; computed once per dataset. */
export function graphDrawing(data: GraphData) {
  let drawing = cache.get(data);
  if (!drawing) {
    const row = new Map(data.nodes.map((node, i) => [node.id, i])),
      edges = data.edges.flatMap((e) => {
        const a = row.get(e.source),
          b = row.get(e.target);
        return a === undefined || b === undefined
          ? []
          : [{ a, b, weight: e.weight }];
      });
    drawing = { edges, points: graphLayout(data.nodes.length, edges) };
    cache.set(data, drawing);
  }
  return drawing;
}
