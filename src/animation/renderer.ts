import { palette } from "./palette";
import type { LabelFlow } from "./labelFlow";
import { ease } from "../engine/trace";
import type { Point, State, Algorithm, Center, Edge } from "../engine/types";
import { projectedCenters } from "../engine/ndMath";
import { isMore } from "../engine/more/ids";
import { moreSpecs } from "../engine/more/specs";
import type { StepsAnalysis } from "../engine/more/stepsTypes";
export function interpolateCenters(
  from: Center[],
  to: Center[],
  progress: number,
  stableIds = false,
): Center[] {
  const t = ease(progress);
  return to.map((c, i) => {
    const a =
      (stableIds && c.id !== undefined
        ? from.find((old) => old.id === c.id)
        : from[i]) ?? c;
    return {
      ...c,
      x: a.x + (c.x - a.x) * t,
      y: a.y + (c.y - a.y) * t,
      cov: c.cov?.map(
        (v, j) => (a.cov?.[j] ?? v) + (v - (a.cov?.[j] ?? v)) * t,
      ) as [number, number, number] | undefined,
    };
  });
}
/** Every plotting surface is one pale sheet; each `palette` colour keeps 3:1 on it. */
export const field = {
  ground: "#eef2f8",
  grid: "#dce3ee",
  axis: "#626a7c",
  text: "#14171f",
  signal: "#14171f",
  edge: "#8e98ab",
  noise: "#7b8496",
  unassigned: "#7b8496",
  warn: "#a35200",
  alert: "#c2183f",
} as const;
export { palette };
const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const blend = (a: string, b: string, t: number) => {
  const aa = rgb(a),
    bb = rgb(b);
  return `rgb(${aa.map((v, i) => Math.round(v + (bb[i] - v) * t)).join(",")})`;
};
const color = (label: number) =>
  label === -1
    ? field.noise
    : label < 0
      ? field.unassigned
      : palette[label % palette.length];
const tints = new Map<string, string>();
/** Opaque pastel of a cluster colour, so overlapping discs never build up. */
const tint = (hex: string, amount: number) => {
  const key = hex + amount;
  let value = tints.get(key);
  if (!value) tints.set(key, (value = blend(field.ground, hex, amount)));
  return value;
};
export interface TerritoryPoint {
  x: number;
  y: number;
  from: number;
  to: number;
  /** Own progress of this point, when it differs from the shared one. */
  at?: number;
}
/**
 * Political-map regions around assigned points, in pixels. Large discs are painted
 * first and small ones last, so contested ground goes to the nearer cluster.
 * This decorates real labels; it is not a decision boundary the algorithm computed.
 */
export function drawTerritory(
  ctx: CanvasRenderingContext2D,
  points: TerritoryPoint[],
  progress: number,
  radius: number,
) {
  if (points.length > 1500) return;
  const groups = new Map<number, [number, number, number][]>();
  const add = (label: number, x: number, y: number, size: number) => {
    if (!(label >= 0) || size <= 0) return;
    const group = groups.get(label);
    if (group) group.push([x, y, size]);
    else groups.set(label, [[x, y, size]]);
  };
  for (const p of points) {
    if (p.from === p.to) add(p.to, p.x, p.y, 1);
    else {
      const at = p.at ?? progress;
      add(p.from, p.x, p.y, 1 - at);
      add(p.to, p.x, p.y, at);
    }
  }
  const layer = (grow: number, share: number, amount: number) => {
    for (const [label, discs] of groups) {
      ctx.fillStyle = tint(color(label), amount);
      ctx.beginPath();
      for (const [x, y, size] of discs) {
        const r = radius * share * size + (size > 0.05 ? grow : 0);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  };
  layer(1.5, 1, 0.55);
  for (const share of points.length > 600 ? [1, 0.6] : [1, 0.8, 0.6, 0.4])
    layer(0, share, 0.2);
}
/** Grid cells and curves recorded by an engine; `at` maps data to pixels. */
export function drawOverlay(
  ctx: CanvasRenderingContext2D,
  a: Pick<StepsAnalysis, "cells" | "curves">,
  layer: "cells" | "curves",
  at: (p: Point) => number[],
  thickness = 1.6,
) {
  if (layer === "cells")
    for (const c of a.cells ?? []) {
      const [x, y] = at({ x: c.x, y: c.y + c.h }),
        [x2, y2] = at({ x: c.x + c.w, y: c.y });
      const assigned = c.label !== undefined && c.label >= 0;
      ctx.fillStyle = assigned
        ? tint(color(c.label!), 0.42)
        : // Untouched cells stay clear, so the clusters under a grid keep showing.
          "#14171f" +
          Math.round(77 * Math.min(1, Math.max(0, c.weight ?? 0)))
            .toString(16)
            .padStart(2, "0");
      ctx.fillRect(x, y, x2 - x, y2 - y);
      ctx.strokeStyle = assigned ? color(c.label!) + "88" : "#c3cad7";
      ctx.lineWidth = 0.7;
      ctx.strokeRect(x, y, x2 - x, y2 - y);
    }
  else {
    for (const c of a.curves ?? []) {
      ctx.beginPath();
      c.points.forEach((p, i) => {
        const [x, y] = at(p);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.strokeStyle =
        c.label !== undefined && c.label >= 0 ? color(c.label) : field.signal;
      // Many plain lines are scaffolding (a grid, rays); a few are the result.
      const scaffold = (a.curves?.length ?? 0) > 12 && !(c.label! >= 0);
      ctx.lineWidth = scaffold ? thickness / 2 : thickness;
      ctx.setLineDash(c.dashed ? [5, 4] : []);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
}
export interface View {
  zoom: number;
  panX: number;
  panY: number;
}
export interface DrawOptions {
  algorithm: Algorithm;
  view: View;
  selected: number[];
  time: number;
  decision: boolean;
  minimal?: boolean;
  nativeAxes?: [number, number];
  constraintLines?: "original" | "violated" | "none";
  /** Wall-clock easing of display labels; falls back to the step fraction. */
  flow?: LabelFlow;
  /** Links of the source graph, shown until a step records its own. */
  network?: Edge[];
}
export function draw(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  points: Point[],
  from: State,
  to: State,
  t: number,
  options: DrawOptions,
) {
  // Collapsed/hidden canvases have no drawable coordinate area.
  if (w <= 70 || h <= 60) return;
  const e = ease(t),
    { zoom, panX, panY } = options.view;
  const scale = Math.min(w - 70, h - 60) * zoom,
    ox = w / 2 + panX - scale / 2,
    oy = h / 2 + panY - scale / 2;
  const xy = (p: Point) => [ox + p.x * scale, oy + (1 - p.y) * scale];
  const flow =
    options.flow?.to.length === points.length ? options.flow : undefined;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = field.ground;
  ctx.fillRect(0, 0, w, h);
  drawTerritory(
    ctx,
    points.map((p, i) => {
      const [x, y] = xy(p);
      return flow
        ? {
            x,
            y,
            from: flow.from[i],
            to: flow.to[i],
            at: flow.progress(i, options.time),
          }
        : { x, y, from: from.labels[i], to: to.labels[i] };
    }),
    e,
    scale * (options.minimal ? 0.075 : 0.055),
  );
  ctx.lineWidth = 1;
  ctx.font = "11px Pretendard, sans-serif";
  // Thin the tick labels when the grid is tight, and keep both axes clear of corners.
  const labelEvery = scale < 340 ? 2 : 1;
  for (let i = -10; !options.minimal && i <= 20; i++) {
    const v = i / 10,
      x = ox + v * scale,
      y = oy + v * scale;
    if (x >= 0 && x <= w) {
      ctx.strokeStyle = field.grid;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
      ctx.fillStyle = field.axis;
      if (i % labelEvery === 0 && x > 34)
        ctx.fillText(v.toFixed(1), x + 4, h - 10);
    }
    if (y >= 0 && y <= h) {
      ctx.strokeStyle = field.grid;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.fillStyle = field.axis;
      if (i % labelEvery === 0 && y > 48 && y < h - 26)
        ctx.fillText((1 - v).toFixed(1), 8, y - 5);
    }
  }
  const steps = to.analysis?.kind === "steps" ? to.analysis : undefined;
  if (steps) drawOverlay(ctx, steps, "cells", xy);
  const nativeCenters = (state: State) =>
    (state.analysis?.kind === "pairwise" ||
      state.analysis?.kind === "metric-pairwise" ||
      state.analysis?.kind === "possibilistic" ||
      state.analysis?.kind === "fuzzy-possibilistic") &&
    options.nativeAxes
      ? projectedCenters(
          state.analysis.centroids,
          state.analysis.dimensionBounds,
          options.nativeAxes,
        )
      : state.centers;
  let centers = interpolateCenters(
    nativeCenters(from),
    nativeCenters(to),
    t,
    ["Mean Shift", "Neural Gas", "Growing Neural Gas", "DenStream"].includes(
      options.algorithm,
    ),
  );
  if (
    ["Affinity Propagation", "Density Peaks / CFSFDP", "PROCLUS"].includes(
      options.algorithm,
    )
  )
    centers = centers.map((c) =>
      c.id !== undefined && points[c.id]
        ? { ...c, x: points[c.id].x, y: points[c.id].y }
        : c,
    );
  if (options.algorithm === "LVQ" && options.decision && centers.length) {
    for (let x = 0; x < w; x += 12)
      for (let y = 0; y < h; y += 12) {
        const px = (x - ox) / scale,
          py = 1 - (y - oy) / scale;
        const winner = centers.reduce(
          (b, c, i) =>
            (c.x - px) ** 2 + (c.y - py) ** 2 <
            (centers[b].x - px) ** 2 + (centers[b].y - py) ** 2
              ? i
              : b,
          0,
        );
        ctx.fillStyle = color(centers[winner].label ?? winner);
        ctx.globalAlpha = 0.06;
        ctx.fillRect(x, y, 12, 12);
      }
    ctx.globalAlpha = 1;
  }
  const focus = to.focus[0];
  if (
    options.algorithm !== "Mean Shift" &&
    focus !== undefined &&
    points[focus]
  ) {
    const origin = points[from.focus[0]] ?? points[focus];
    const target = points[focus];
    const [x, y] = xy({
        x: origin.x + (target.x - origin.x) * e,
        y: origin.y + (target.y - origin.y) * e,
      }),
      radius = (from.radius + (to.radius - from.radius) * e) * scale;
    if (radius > 0) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = field.signal + "14";
      ctx.fill();
      ctx.strokeStyle = field.signal;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.beginPath();
    ctx.arc(x, y, 10 + 2 * Math.sin(options.time / 240), 0, Math.PI * 2);
    ctx.strokeStyle = field.text;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  const neuron = options.algorithm === "SOM";
  const networkNeuron =
    neuron ||
    (isMore(options.algorithm) && !!moreSpecs[options.algorithm].neurons) ||
    options.algorithm === "Neural Gas" ||
    options.algorithm === "Growing Neural Gas";
  if (options.algorithm === "Mean Shift") {
    for (const c of centers) {
      const old = from.centers.find((a) => a.id === c.id) ?? c,
        path = old.path ?? [];
      if (path.length > 1) {
        ctx.beginPath();
        path.forEach((p, j) => {
          const [x, y] = xy(p);
          if (j) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        });
        const [x, y] = xy(c);
        ctx.lineTo(x, y);
        ctx.strokeStyle = field.signal + "55";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    const c = centers.find((c) => c.id === to.activeCenter);
    if (c) {
      const [x, y] = xy(c),
        radius = (from.radius + (to.radius - from.radius) * e) * scale;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = field.signal + "14";
      ctx.fill();
      ctx.strokeStyle = field.signal;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (to.meanTarget) {
        const [mx, my] = xy(to.meanTarget);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (mx - x) * t, y + (my - y) * t);
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeRect(mx - 4, my - 4, 8, 8);
      }
    }
  }
  if (
    (networkNeuron || options.algorithm === "LVQ") &&
    focus !== undefined &&
    centers[to.learning.winner]
  ) {
    const winner = to.learning.winner,
      [x, y] = xy(points[focus]),
      [cx, cy] = xy(centers[winner]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (cx - x) * t, y + (cy - y) * t);
    ctx.strokeStyle = to.learning.match === false ? field.alert : field.signal;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (neuron) {
      const g = Math.round(Math.sqrt(centers.length));
      centers.forEach((c, j) => {
        const gd =
            ((j % g) - (winner % g)) ** 2 +
            (Math.floor(j / g) - Math.floor(winner / g)) ** 2,
          h = Math.exp(-gd / (2 * to.learning.radius ** 2)),
          [px, py] = xy(c);
        ctx.beginPath();
        ctx.arc(px, py, 5 + 10 * h, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(20,23,31,${h * 0.55})`;
        ctx.stroke();
      });
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.strokeStyle = field.text;
    ctx.stroke();
  }
  if (options.network && !from.edges.length) {
    const visible = Math.max(1, Math.floor((w * h) / 200)),
      stride = Math.max(1, Math.ceil(options.network.length / visible));
    ctx.strokeStyle = field.edge;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    for (let i = 0; i < options.network.length; i += stride) {
      const a = points[options.network[i].a],
        b = points[options.network[i].b];
      if (!a || !b) continue;
      const [x, y] = xy(a),
        [bx, by] = xy(b);
      ctx.moveTo(x, y);
      ctx.lineTo(bx, by);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const edgeKey = (a: number, b: number, source = from.centers) =>
    networkNeuron ? `${source[a]?.id ?? a}:${source[b]?.id ?? b}` : `${a}:${b}`;
  const unchangedEdges = from.edges === to.edges;
  const previousEdges = unchangedEdges
    ? null
    : new Set(from.edges.map((f) => edgeKey(f.a, f.b)));
  const edgeStride = networkNeuron
    ? 1
    : Math.max(
        1,
        Math.ceil(to.edges.length / Math.max(1, Math.floor((w * h) / 200))),
      );
  for (
    let edgeIndex = 0;
    edgeIndex < to.edges.length;
    edgeIndex += edgeStride
  ) {
    const edge = to.edges[edgeIndex];
    const a = networkNeuron ? centers[edge.a] : points[edge.a],
      b = networkNeuron ? centers[edge.b] : points[edge.b];
    if (!a || !b) continue;
    const [x, y] = xy(a),
      [bx, by] = xy(b);
    const existed =
        unchangedEdges ||
        previousEdges!.has(edgeKey(edge.a, edge.b, to.centers)),
      progress = existed ? 1 : t;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (bx - x) * progress, y + (by - y) * progress);
    ctx.strokeStyle = neuron
      ? "#4b5261"
      : options.algorithm === "HDBSCAN"
        ? "#626a7c"
        : field.edge;
    ctx.lineWidth = neuron ? 1.8 : 1.2;
    ctx.globalAlpha = options.algorithm === "ROCK" ? 0.3 : 0.7;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (edgeStride > 1) {
    ctx.fillStyle = field.text;
    ctx.fillText(
      `간선 표시 ${Math.ceil(to.edges.length / edgeStride)}/${to.edges.length} · 계산은 전체 그래프`,
      14,
      36,
    );
  }
  if (
    (to.analysis?.kind === "constraints" ||
      to.analysis?.kind === "pairwise" ||
      to.analysis?.kind === "metric-pairwise") &&
    options.constraintLines !== "none"
  ) {
    const a = to.analysis,
      total = a.mustLink.length + a.cannotLink.length,
      budget = Math.max(1, Math.floor((w * h) / 200)),
      stride = Math.max(1, Math.ceil(total / budget));
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < total; i += stride) {
      const must = i < a.mustLink.length,
        pair = must ? a.mustLink[i] : a.cannotLink[i - a.mustLink.length];
      if (!points[pair[0]] || !points[pair[1]]) continue;
      const assigned = to.labels[pair[0]] >= 0 && to.labels[pair[1]] >= 0;
      const violated =
        assigned &&
        (must
          ? to.labels[pair[0]] !== to.labels[pair[1]]
          : to.labels[pair[0]] === to.labels[pair[1]]);
      if (options.constraintLines === "violated" && !violated) continue;
      const [x, y] = xy(points[pair[0]]),
        [bx, by] = xy(points[pair[1]]);
      ctx.setLineDash(must ? [] : [5, 4]);
      ctx.strokeStyle = violated ? field.warn : must ? field.text : field.alert;
      ctx.lineWidth = violated ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    if (!options.minimal) {
      ctx.fillStyle = field.text;
      ctx.fillText(
        `${a.kind === "pairwise" ? "원래 ML 실선 · CL 점선 · 주황=위반" : "ML 실선 · CL 점선"}${stride > 1 ? ` · 선 표시 대상 ${Math.ceil(total / stride)}/${total} (계산은 전체 제약)` : ""}`,
        14,
        a.kind === "pairwise" && w < 520 ? 52 : 36,
      );
    }
  }
  if (to.analysis?.kind === "metric-pairwise" && options.nativeAxes) {
    const a = to.analysis,
      [ax, ay] = options.nativeAxes.map((axis) =>
        Math.max(0, Math.min(axis, a.dimensions - 1)),
      );
    if (ax !== ay && a.dimensions > 1)
      centers.forEach((center, h) => {
        const metric = a.metrics[h];
        if (!metric) return;
        const [cx, cy] = xy(center),
          bx = a.dimensionBounds[ax],
          by = a.dimensionBounds[ay];
        const rx =
          (0.8 * scale) / ((bx[1] - bx[0] || 1) * Math.sqrt(metric[ax]));
        const ry =
          (0.8 * scale) / ((by[1] - by[0] || 1) * Math.sqrt(metric[ay]));
        if (![rx, ry].every((v) => Number.isFinite(v) && v > 0)) return;
        ctx.strokeStyle = palette[h % palette.length] + "88";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
    if (!options.minimal) {
      ctx.fillStyle = field.text;
      ctx.fillText("학습 대각 단면 d²=1 · 원본 전체 ND 계산", 14, 68);
    }
  }
  if (to.analysis?.kind === "cure") {
    ctx.strokeStyle = field.text;
    ctx.lineWidth = 1.5;
    for (const point of to.analysis.selected ?? []) {
      const [x, y] = xy(point);
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const point of to.analysis.representatives) {
      const [x, y] = xy(point);
      ctx.fillStyle = palette[point.label % palette.length];
      ctx.fillRect(x - 3, y - 3, 6, 6);
    }
  }
  if (
    (options.algorithm === "K-Means" ||
      options.algorithm === "PCKMeans" ||
      options.algorithm === "MPCKMeans") &&
    centers.length &&
    focus !== undefined &&
    points[focus]
  ) {
    const [x, y] = xy(points[focus]);
    centers.forEach((c, j) => {
      const [cx, cy] = xy(c);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (cx - x) * t, y + (cy - y) * t);
      ctx.strokeStyle = palette[j % palette.length] + "55";
      ctx.stroke();
    });
  }
  if (options.algorithm === "GMM" || steps)
    centers.forEach((c, j) => {
      if (!c.cov) return;
      const [a, b, d] = c.cov,
        delta = Math.sqrt((a - d) ** 2 + 4 * b * b),
        l1 = Math.max(1e-9, (a + d + delta) / 2),
        l2 = Math.max(1e-9, (a + d - delta) / 2),
        angle = 0.5 * Math.atan2(2 * b, a - d);
      const [x, y] = xy(c);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-angle);
      ctx.lineWidth = options.minimal ? 1.6 : 1.2;
      for (let level = 2; level >= 1; level--) {
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          Math.sqrt(l1) * scale * level,
          Math.sqrt(l2) * scale * level,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = palette[j % palette.length] + "0b";
        ctx.strokeStyle =
          palette[j % palette.length] + (level === 1 ? "ff" : "a0");
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    });
  // Display sampling depends on viewport pixel density, not engine input size.
  const stride = Math.max(
    1,
    Math.ceil(points.length / Math.max(1, Math.floor((w * h) / 32))),
  );
  const focusedPoints = new Set(to.focus),
    selectedPoints = new Set(options.selected);
  for (let i = 0; i < points.length; i += stride) {
    const [x, y] = xy(points[i]);
    if (x < -8 || x > w + 8 || y < -8 || y > h + 8) continue;
    let a = color(flow ? flow.from[i] : from.labels[i]),
      b = color(flow ? flow.to[i] : to.labels[i]),
      shade = flow ? flow.progress(i, options.time) : e;
    if (to.responsibilities[i]?.length) {
      const mix = (row: number[]) => {
        const c = [0, 0, 0];
        row.forEach((weight, k) =>
          rgb(palette[k % palette.length]).forEach(
            (v, j) => (c[j] += v * weight),
          ),
        );
        return (
          "#" +
          c
            .map((v) =>
              Math.min(255, Math.max(0, Math.round(v)))
                .toString(16)
                .padStart(2, "0"),
            )
            .join("")
        );
      };
      a = from.responsibilities[i]?.length ? mix(from.responsibilities[i]) : a;
      b = mix(to.responsibilities[i]);
      shade = e;
    }
    ctx.fillStyle = blend(a, b, shade);
    const highlighted = focusedPoints.has(i),
      base =
        points.length > 1500
          ? 3.4
          : points.length > 400 || options.minimal
            ? 4.4
            : Math.max(4.4, Math.min(6.4, scale / 100)),
      r = highlighted ? base + 1 + Math.sin(t * Math.PI) * 1.5 : base;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (
      to.analysis?.kind === "possibilistic" &&
      to.analysis.maxima[i] !== undefined
    ) {
      const next = to.analysis.maxima[i],
        old =
          from.analysis?.kind === "possibilistic"
            ? (from.analysis.maxima[i] ?? next)
            : next;
      ctx.globalAlpha = 0.15 + 0.85 * (old + (next - old) * e);
    }
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    if (to.roles[i] === "core") {
      ctx.beginPath();
      ctx.arc(x, y, r + 2.2, 0, Math.PI * 2);
      ctx.strokeStyle = blend(a, b, shade);
      ctx.stroke();
    }
    if (to.labels[i] === -1) {
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x - 2, y - 2);
      ctx.lineTo(x + 2, y + 2);
      ctx.moveTo(x + 2, y - 2);
      ctx.lineTo(x - 2, y + 2);
      ctx.stroke();
    }
    if (selectedPoints.has(i)) {
      ctx.strokeStyle = field.text;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 8, y - 8, 16, 16);
    }
    if (points[i].label !== undefined && options.algorithm === "LVQ") {
      ctx.fillStyle = field.text;
      ctx.font = "11px Pretendard, sans-serif";
      ctx.fillText(String(points[i].label), x + 6, y - 5);
    }
  }
  if (steps) drawOverlay(ctx, steps, "curves", xy);
  if (stride > 1) {
    ctx.fillStyle = field.text;
    ctx.fillText(
      `화면 표본 표시 1/${stride} · 계산 입력 ${points.length}개 (전체)`,
      14,
      20,
    );
  }
  centers.forEach((c, i) => {
    const previous =
      options.algorithm === "Mean Shift"
        ? from.centers.find((a) => a.id === c.id)
        : from.centers[i];
    ctx.globalAlpha = previous ? 1 : e;
    if (c.mergedInto !== undefined)
      ctx.globalAlpha = previous?.mergedInto === undefined ? 1 - e : 0;
    const [x, y] = xy(c);
    if (from.centers[i] && options.algorithm === "K-Means") {
      const [px, py] = xy(from.centers[i]);
      ctx.strokeStyle = palette[i % palette.length] + "90";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle =
      options.algorithm === "Mean Shift"
        ? blend(
            previous?.label !== undefined
              ? color(previous.label)
              : previous?.id === from.activeCenter
                ? field.signal
                : "#7b8496",
            c.label !== undefined
              ? color(c.label)
              : c.id === to.activeCenter
                ? field.signal
                : "#7b8496",
            e,
          )
        : color(c.label ?? i);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (options.algorithm === "Mean Shift")
      ctx.arc(
        x,
        y,
        c.id === to.activeCenter
          ? 6
          : c.label !== undefined
            ? 7
            : c.converged
              ? 3.5
              : 2.8,
        0,
        Math.PI * 2,
      );
    else if (networkNeuron) ctx.arc(x, y, 5, 0, Math.PI * 2);
    else {
      ctx.moveTo(x, y - 9);
      ctx.lineTo(x + 9, y);
      ctx.lineTo(x, y + 9);
      ctx.lineTo(x - 9, y);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    if (
      !networkNeuron &&
      !options.minimal &&
      (options.algorithm !== "Mean Shift" ||
        c.id === to.activeCenter ||
        (to.activeCenter < 0 && centers.length < 15))
    ) {
      ctx.fillStyle = field.text;
      ctx.font = "11px Pretendard, sans-serif";
      ctx.fillText(
        `${options.algorithm === "Mean Shift" ? "M" : "C"}${(options.algorithm === "Mean Shift" ? (c.id ?? i) : i) + 1}`,
        x + 11,
        y + 3,
      );
    }
    ctx.globalAlpha = 1;
  });
  ctx.globalAlpha = 1;
}
export function unproject(
  x: number,
  y: number,
  w: number,
  h: number,
  view: View,
): Point {
  const scale = Math.min(w - 70, h - 60) * view.zoom;
  return {
    x: (x - w / 2 - view.panX + scale / 2) / scale,
    y: 1 - (y - h / 2 - view.panY + scale / 2) / scale,
  };
}
