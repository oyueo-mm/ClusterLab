import { Eraser, LocateFixed, Pencil } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Algorithm, Edge, Point, Trace } from "../engine/types";
import { emptyState } from "../engine/types";
import { ease, stateAt } from "../engine/trace";
import { draw, unproject, type View } from "../animation/renderer";
import {
  between,
  latentFrame,
  latentPlace,
  learnedSpaceName,
  learnsSpace,
} from "../animation/latent";
import { LabelFlow } from "../animation/labelFlow";
import { traceIdentity } from "../animation/identity";
import { PointStroke } from "../editor/stroke";
import { TypicalityInspector } from "./TypicalityInspector";
/** Frame the data instead of the unit square, so it fills the stage. */
function fitView(
  points: Point[],
  w: number,
  h: number,
  marginX: number,
  marginY: number,
): View {
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y),
    left = Math.min(...xs),
    right = Math.max(...xs),
    bottom = Math.min(...ys),
    top = Math.max(...ys),
    base = Math.min(w - 70, h - 60),
    zoom = Math.max(
      0.5,
      Math.min(
        2,
        (w - marginX) / Math.max(0.1, right - left) / base,
        (h - marginY) / Math.max(0.1, top - bottom) / base,
      ),
    );
  return {
    zoom,
    panX: base * zoom * (0.5 - (left + right) / 2),
    panY: base * zoom * ((bottom + top) / 2 - 0.5),
  };
}
interface Gesture {
  mode:
    | "moving-point"
    | "drawing-points"
    | "deleting-point"
    | "selecting"
    | "panning";
  pointerId: number;
  buttons: number;
  x: number;
  y: number;
  point: number;
  original: Point[];
  pan: View;
  data?: Point[];
  stroke?: PointStroke;
  label?: number;
}
interface Props {
  nativeAxes?: [number, number];
  constraintLines?: "original" | "violated" | "none";
  algorithm: Algorithm;
  /** Links of a graph dataset. */
  network?: Edge[];
  points: Point[];
  trace: Trace | null;
  position: number;
  clock?: { current: number };
  minimal?: boolean;
  /** Keep the last labels of points that are still there while recomputing. */
  hold?: boolean;
  /** The point-drawing switch, when this canvas offers one. */
  onDraw?: (drawing: boolean) => void;
  drawing?: boolean;
  active?: boolean;
  edit?: boolean;
  tool?: string;
  selected?: number[];
  onSelect?: (ids: number[]) => void;
  onChange?: (p: Point[]) => void;
  label?: number;
}
export function Canvas(props: Props) {
  const [inspectedRow, setInspectedRow] = useState<number | null>(null);
  const inspectionPointer = useRef<{ x: number; y: number } | null>(null);
  const inspection =
    props.algorithm === "Possibilistic C-Means" &&
    inspectedRow !== null &&
    props.trace
      ? stateAt(props.trace, Math.floor(props.position)).analysis
      : null;
  const [constraintLines, setConstraintLines] = useState<
    "original" | "violated" | "none"
  >("original");
  const [space, setSpace] = useState<"latent" | "given">("latent");
  const latent = learnsSpace(props.algorithm) && space === "latent";
  const ref = useRef<HTMLCanvasElement>(null),
    latest = useRef<Props & { latent?: boolean }>(props),
    view = useRef<View>({ zoom: 1, panX: 0, panY: 0 }),
    drag = useRef<Gesture | null>(null),
    preview = useRef<Point[] | null>(null),
    /** The person zoomed or panned: keep their view until they ask to refit. */
    touched = useRef(false),
    pointers = useRef(new Map<number, { x: number; y: number }>()),
    pinch = useRef(0);
  latest.current = { ...props, constraintLines, latent };
  const finish = useCallback((commit: boolean, release = true) => {
    const gesture = drag.current;
    drag.current = null;
    preview.current = null;
    const canvas = ref.current;
    if (canvas) {
      canvas.dataset.gesture = "idle";
      canvas.style.cursor = "";
      if (gesture && release && canvas.hasPointerCapture(gesture.pointerId))
        canvas.releasePointerCapture(gesture.pointerId);
    }
    if (gesture?.data && commit) latest.current.onChange?.(gesture.data);
  }, []);
  const cancelInput = useCallback(() => {
    finish(false);
    const canvas = ref.current;
    for (const id of pointers.current.keys()) {
      if (canvas?.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    }
    pointers.current.clear();
    pinch.current = 0;
  }, [finish]);
  useEffect(() => {
    cancelInput();
    const visibility = () => {
      if (document.hidden) cancelInput();
    };
    window.addEventListener("resize", cancelInput);
    window.addEventListener("blur", cancelInput);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("resize", cancelInput);
      window.removeEventListener("blur", cancelInput);
      document.removeEventListener("visibilitychange", visibility);
      cancelInput();
    };
  }, [props.points, props.tool, props.edit, props.active, cancelInput]);
  useEffect(() => {
    if (props.active === false) return;
    const canvas = ref.current!;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    // A precomputed home trace can arrive before ResizeObserver's first callback.
    // Never render its Gaussian with a placeholder 1x1 viewport (negative radii).
    let w = 0,
      h = 0,
      frame = 0;
    let cache: {
      trace: Trace | null;
      points: Point[];
      index: number;
      from: ReturnType<typeof emptyState>;
      to: ReturnType<typeof emptyState>;
    } | null = null;
    const flow = new LabelFlow();
    let shown: { points: Point[]; labels: number[] } | null = null;
    let identity: ReturnType<typeof traceIdentity> = null;
    let identified: Trace | null = null;
    let fitted: { points: Point[]; w: number; h: number } | null = null;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0].contentRect;
      if (w && (w !== rect.width || h !== rect.height)) cancelInput();
      w = rect.width;
      h = rect.height;
    });
    observer.observe(canvas);
    const tick = (now: number) => {
      if (
        w <= 70 ||
        h <= 60 ||
        document.hidden ||
        latest.current.active === false
      ) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const p = latest.current,
        points = preview.current ?? p.points,
        position = p.clock?.current ?? p.position,
        index = Math.floor(position),
        // While a stroke or drag is unfinished, the trace describes older points.
        trace = preview.current ? null : p.trace;
      // Apply size changes once per animation frame, including display DPR changes.
      const pixelWidth = Math.round(w * devicePixelRatio),
        pixelHeight = Math.round(h * devicePixelRatio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      if (
        !cache ||
        cache.trace !== trace ||
        (!trace && cache.points !== points) ||
        cache.index !== index ||
        cache.from.labels.length !== points.length
      ) {
        const held =
          !trace && (p.hold || preview.current) && shown
            ? new Map(shown.points.map((v, i) => [v, shown!.labels[i]]))
            : undefined;
        const from = trace
            ? stateAt(trace, index)
            : {
                ...emptyState(points.length),
                labels: points.map((v) => held?.get(v) ?? v.label ?? -2),
              },
          to = trace ? stateAt(trace, index + 1) : from;
        cache = { trace, points, index, from, to };
      }
      if (identified !== trace) {
        identified = trace;
        identity = trace ? traceIdentity(trace) : null;
      }
      const target = position > index ? index + 1 : index;
      flow.update(
        identity?.(target) ?? (position > index ? cache.to : cache.from).labels,
        now,
        reducedMotion.matches,
      );
      if (trace && points === p.points)
        shown = { points, labels: cache.to.labels };
      const framed = p.latent ? latentFrame : points;
      if (touched.current) fitted = null;
      if (
        (p.minimal || (!p.edit && !touched.current)) &&
        points.length &&
        (fitted?.points !== framed || fitted.w !== w || fitted.h !== h)
      ) {
        fitted = { points: framed, w, h };
        view.current = p.minimal
          ? fitView(
              framed,
              w,
              h,
              Math.min(104, w * 0.36),
              Math.min(112, h * 0.44),
            )
          : fitView(framed, w, h, 128, Math.min(156, h * 0.34));
      }
      const t = reducedMotion.matches ? 0 : position - index;
      let places = points,
        { from, to } = cache;
      if (reducedMotion.matches) to = from;
      const end = p.latent ? latentPlace(to) : null;
      if (end) {
        // Points travel from where they were to where the network now puts them.
        const start = latentPlace(from);
        places = between(start?.points ?? points, end.points, ease(t));
        from = {
          ...from,
          centers: start?.centers ?? [],
        };
        to = { ...to, centers: end.centers };
      }
      const ctx = canvas.getContext("2d")!;
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      draw(ctx, w, h, places, from, to, t, {
        algorithm: p.algorithm,
        view: view.current,
        selected: p.selected ?? [],
        time: now,
        decision: true,
        minimal: p.minimal,
        nativeAxes: p.nativeAxes,
        constraintLines: p.constraintLines,
        flow,
        network: p.network,
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelInput();
      touched.current = true;
      const previous = view.current.zoom;
      view.current.zoom = Math.max(
        0.5,
        Math.min(6, view.current.zoom * Math.exp(-e.deltaY * 0.001)),
      );
      const rect = canvas.getBoundingClientRect(),
        ratio = view.current.zoom / previous;
      const x = e.clientX - rect.left - w / 2,
        y = e.clientY - rect.top - h / 2;
      view.current.panX = x - (x - view.current.panX) * ratio;
      view.current.panY = y - (y - view.current.panY) * ratio;
    };
    canvas.addEventListener("wheel", wheel, { passive: false });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("wheel", wheel);
    };
  }, [props.active, cancelInput]);
  const pointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      w: rect.width,
      h: rect.height,
    };
  };
  return (
    <div className="canvas-wrap">
      {["PCKMeans", "MPCKMeans"].includes(props.algorithm) && (
        <select
          className="canvas-constraint-options"
          aria-label="제약선 표시"
          value={constraintLines}
          onChange={(e) =>
            setConstraintLines(e.target.value as typeof constraintLines)
          }
        >
          <option value="original">원래 ML/CL</option>
          <option value="violated">위반된 원래 관계</option>
          <option value="none">제약선 숨김</option>
        </select>
      )}
      {learnsSpace(props.algorithm) && !props.minimal && (
        <div className="space-switch segmented" role="group" aria-label="좌표">
          <button
            aria-pressed={space === "latent"}
            onClick={() => setSpace("latent")}
          >
            {learnedSpaceName(props.algorithm)}
          </button>
          <button
            aria-pressed={space === "given"}
            onClick={() => setSpace("given")}
          >
            원본
          </button>
        </div>
      )}
      <canvas
        ref={ref}
        onPointerDownCapture={(e) => {
          inspectionPointer.current =
            e.isPrimary && e.button === 0
              ? { x: e.clientX, y: e.clientY }
              : null;
        }}
        onClick={(e) => {
          const origin = inspectionPointer.current;
          inspectionPointer.current = null;
          if (
            props.algorithm !== "Possibilistic C-Means" ||
            props.edit ||
            !origin ||
            Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 6
          )
            return;
          const rect = e.currentTarget.getBoundingClientRect(),
            q = unproject(
              e.clientX - rect.left,
              e.clientY - rect.top,
              rect.width,
              rect.height,
              view.current,
            ),
            scale =
              Math.min(rect.width - 70, rect.height - 60) * view.current.zoom;
          let best = -1,
            distance = 12 / scale;
          props.points.forEach((p, i) => {
            const d = Math.hypot(p.x - q.x, p.y - q.y);
            if (d < distance) {
              best = i;
              distance = d;
            }
          });
          setInspectedRow(best >= 0 ? best : null);
        }}
        aria-label={`${props.algorithm} 데이터 및 실제 연산 시각화`}
        role="img"
        data-gesture="idle"
        onContextMenu={(e) => {
          e.preventDefault();
        }}
        onPointerDown={(e) => {
          const right =
            e.pointerType === "mouse" && e.button === 2 && e.buttons === 2;
          if (
            !right &&
            (e.button !== 0 || (e.pointerType === "mouse" && e.buttons !== 1))
          )
            return;
          const q = pointer(e);
          if (q.w <= 70 || q.h <= 60) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, q);
          if (pointers.current.size > 1) {
            finish(false, false);
            const [a, b] = [...pointers.current.values()];
            pinch.current = Math.hypot(a.x - b.x, a.y - b.y);
            return;
          }
          const world = unproject(q.x, q.y, q.w, q.h, view.current),
            scale = Math.min(q.w - 70, q.h - 60) * view.current.zoom;
          let nearest = -1,
            best = 12 / scale;
          props.points.forEach((p, i) => {
            const d = Math.hypot(p.x - world.x, p.y - world.y);
            if (d < best) {
              nearest = i;
              best = d;
            }
          });
          const mode =
            right ||
            !props.edit ||
            props.tool === "pan" ||
            (props.tool === "move" && nearest < 0)
              ? "panning"
              : props.tool === "add"
                ? "drawing-points"
                : props.tool === "delete"
                  ? "deleting-point"
                  : props.tool === "select"
                    ? "selecting"
                    : "moving-point";
          const gesture: Gesture = {
            mode,
            pointerId: e.pointerId,
            buttons: right ? 2 : 1,
            x: q.x,
            y: q.y,
            point: props.edit && props.tool === "move" ? nearest : -1,
            original: props.points,
            pan: { ...view.current },
          };
          if (mode === "drawing-points") {
            gesture.stroke = new PointStroke(q);
            gesture.label = props.label;
            {
              gesture.data = [
                ...props.points,
                {
                  ...world,
                  ...(props.label !== undefined ? { label: props.label } : {}),
                },
              ];
            }
          } else if (mode === "deleting-point" && nearest >= 0) {
            gesture.data = props.points.filter((_, i) => i !== nearest);
          }
          drag.current = gesture;
          preview.current = gesture.data ?? null;
          e.currentTarget.dataset.gesture = mode;
          if (mode === "panning") e.currentTarget.style.cursor = "grabbing";
        }}
        onPointerMove={(e) => {
          const q = pointer(e);
          if (pointers.current.has(e.pointerId))
            pointers.current.set(e.pointerId, q);
          if (pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()],
              d = Math.hypot(a.x - b.x, a.y - b.y);
            touched.current = true;
            if (pinch.current)
              view.current.zoom = Math.max(
                0.5,
                Math.min(6, (view.current.zoom * d) / pinch.current),
              );
            pinch.current = d;
            return;
          }
          const d = drag.current;
          if (!d || d.pointerId !== e.pointerId) return;
          if (e.pointerType === "mouse" && e.buttons !== d.buttons) {
            // Chorded/released mouse buttons cancel an unfinished edit.
            cancelInput();
            return;
          }
          if (d.mode === "drawing-points") {
            const samples = d.stroke!.advance(q, Infinity);
            if (samples.length) {
              d.data ??= [...d.original];
              for (const sample of samples)
                d.data.push({
                  ...unproject(sample.x, sample.y, q.w, q.h, view.current),
                  ...(d.label !== undefined ? { label: d.label } : {}),
                });
              preview.current = d.data;
            }
          } else if (d.mode === "moving-point" && d.point >= 0) {
            if (q.x === d.x && q.y === d.y) {
              d.data = undefined;
              preview.current = null;
              return;
            }
            const scale = Math.min(q.w - 70, q.h - 60) * d.pan.zoom;
            const original = d.original[d.point];
            const point = {
              x: original.x + (q.x - d.x) / scale,
              y: original.y - (q.y - d.y) / scale,
            };
            d.data ??= [...d.original];
            d.data[d.point] = { ...original, ...point };
            preview.current = d.data;
          } else if (d.mode === "selecting") {
            const a = unproject(d.x, d.y, q.w, q.h, view.current),
              b = unproject(q.x, q.y, q.w, q.h, view.current);
            props.onSelect?.(
              props.points
                .map((p, i) =>
                  p.x >= Math.min(a.x, b.x) &&
                  p.x <= Math.max(a.x, b.x) &&
                  p.y >= Math.min(a.y, b.y) &&
                  p.y <= Math.max(a.y, b.y)
                    ? i
                    : -1,
                )
                .filter((i) => i >= 0),
            );
          } else if (d.mode === "panning") {
            touched.current = true;
            view.current.panX = d.pan.panX + q.x - d.x;
            view.current.panY = d.pan.panY + q.y - d.y;
          }
        }}
        onPointerUp={(e) => {
          if (drag.current?.pointerId === e.pointerId) finish(true);
          pointers.current.delete(e.pointerId);
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
          pinch.current = 0;
        }}
        onPointerCancel={cancelInput}
        onLostPointerCapture={(e) => {
          if (drag.current?.pointerId === e.pointerId) finish(false, false);
          pointers.current.delete(e.pointerId);
          pinch.current = 0;
        }}
      />
      {props.algorithm === "Possibilistic C-Means" && !props.minimal && (
        <button
          className="typicality-open"
          onClick={() => setInspectedRow(0)}
          aria-label="표본 전형성 검사"
        >
          전형성 검사
        </button>
      )}
      {inspection?.kind === "possibilistic" &&
        inspectedRow !== null &&
        inspectedRow < props.points.length && (
          <TypicalityInspector
            analysis={inspection}
            row={inspectedRow}
            onRow={setInspectedRow}
            onClose={() => setInspectedRow(null)}
          />
        )}
      {props.onDraw && (
        <div className="draw-tools">
          <button
            aria-pressed={!!props.drawing}
            onClick={() => props.onDraw!(!props.drawing)}
          >
            <Pencil size={18} aria-hidden="true" />
            {props.drawing ? "그만 찍기" : "점 찍기"}
          </button>
          {props.drawing && (
            <button
              disabled={!props.points.length}
              onClick={() => props.onChange?.([])}
            >
              <Eraser size={18} aria-hidden="true" />
              모두 지우기
            </button>
          )}
        </div>
      )}
      {!props.minimal && (
        <button
          className="view-reset"
          onClick={() => {
            cancelInput();
            touched.current = false;
            view.current = { zoom: 1, panX: 0, panY: 0 };
          }}
          title="화면에 맞추기"
          aria-label="화면에 맞추기"
        >
          <LocateFixed size={20} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
