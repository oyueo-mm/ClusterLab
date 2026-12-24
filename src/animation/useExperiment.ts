import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Algorithm, Point, Params, Trace } from "../engine/types";
import { advance } from "../engine/trace";
import { tracePace } from "./pace";
import type { Dataset } from "../engine/dataset";
/**
 * Set when someone picks an algorithm: they asked to see it run, so it does.
 * Opening one particular step instead means standing still on that step.
 */
let arriving = false;
export const playOnArrival = (play = true) => {
  arriving = play;
};
/** Edited points keep most of their objects; a different dataset shares none. */
const sameData = (before: Point[], after: Point[]) => {
  if (before === after) return true;
  const known = new Set(before);
  return (
    !after.length ||
    after.filter((p) => known.has(p)).length * 2 >= before.length
  );
};
type Follow = "result" | "replay" | null;
export function useExperiment(
  algorithm: Algorithm,
  points: Point[],
  params: Params,
  options: {
    active?: boolean;
    uiInterval?: number;
    dataset?: Dataset;
    /** Start on arrival, and answer edits with the new result straight away. */
    responsive?: boolean;
    /** Points are being drawn: always show the result, never replay. */
    live?: boolean;
  } = {},
) {
  const active = options.active ?? true,
    uiInterval = options.uiInterval ?? 0;
  const input = options.dataset;
  const [trace, setTrace] = useState<Trace | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [playing, setPlaying] = useState(false),
    [position, setPosition] = useState(0),
    [speed, setSpeed] = useState(50),
    [loop, setLoop] = useState(false);
  const [progress, setProgress] = useState("");
  const [attempt, setAttempt] = useState(0);
  const worker = useRef<Worker | null>(null),
    positionRef = useRef(0);
  const serial = useRef(0);
  const responsive = options.responsive ?? false;
  const wasPlaying = useRef(false);
  wasPlaying.current = playing;
  const follow = useRef<Follow>(null);
  const live = useRef(false);
  live.current = options.live ?? false;
  const completed = useRef<{
    algorithm: Algorithm;
    points: Point[];
    params: Params;
    trace: Trace;
    input?: Dataset;
  } | null>(null);
  const seek = useCallback((value: number) => {
    positionRef.current = value;
    setPosition(value);
  }, []);
  useEffect(() => {
    if (!active) {
      setBusy(false);
      return;
    }
    const cache = completed.current;
    if (
      cache &&
      cache.algorithm === algorithm &&
      cache.points === points &&
      cache.params === params &&
      cache.input === input
    ) {
      setTrace(cache.trace);
      if (responsive && arriving) {
        arriving = false;
        if (positionRef.current === 0) setPlaying(true);
      }
      return;
    }
    const tweaked =
      responsive &&
      cache?.algorithm === algorithm &&
      cache.input === input &&
      sameData(cache.points, points);
    if (live.current) follow.current = "result";
    else if (!tweaked) follow.current = null;
    else if (positionRef.current > 0 && !follow.current)
      follow.current = wasPlaying.current
        ? "replay"
        : positionRef.current >= cache.trace.steps.length
          ? "result"
          : null;
    // Keep the last drawing while the same points are recomputed: no grey flash.
    if (!(follow.current === "result" && cache?.points === points)) {
      setTrace(null);
      seek(0);
    }
    setPlaying(false);
    setError("");
    setProgress("입력 검사 대기");
    setBusy(true);
    const w = new Worker(new URL("../engine/worker.ts", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    let cancelled = false;
    const requestId = ++serial.current;
    w.onmessage = (e) => {
      if (cancelled || e.data.id !== requestId) return;
      if (e.data.progress) {
        setProgress(
          `전체 데이터 계산 중 · 실제 이벤트 ${e.data.progress.events ?? 0}개 기록`,
        );
        return;
      }
      setBusy(false);
      if (e.data.error) setError(e.data.error);
      else {
        completed.current = {
          algorithm,
          points,
          params,
          trace: e.data.trace,
          input,
        };
        setTrace(e.data.trace);
        const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (follow.current === "result") seek(e.data.trace.steps.length);
        else if (follow.current === "replay") {
          seek(0);
          setPlaying(true);
        } else if (responsive && arriving && !still) setPlaying(true);
        follow.current = null;
        if (responsive) arriving = false;
      }
      w.terminate();
    };
    w.onerror = (e) => {
      if (cancelled) return;
      setError(e.message || "Worker 실행 오류");
      setBusy(false);
    };
    const timer = setTimeout(
      () =>
        w.postMessage({
          id: requestId,
          algorithm,
          points: input ? [] : points,
          params,
          ...(input ? { dataset: input } : {}),
        }),
      140,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
      w.terminate();
    };
  }, [algorithm, points, params, seek, active, attempt, input, responsive]);
  const pace = useMemo(() => trace && tracePace(trace), [trace]);
  useEffect(() => {
    if (!playing || !trace || !active) return;
    let frame = 0,
      last = 0,
      shown = 0;
    const tick = (now: number) => {
      if (last) {
        const dt = document.hidden ? 0 : Math.min(100, now - last),
          next = advance(positionRef.current, dt, speed, trace, pace!);
        positionRef.current = next;
        if (
          now - shown >= Math.max(uiInterval, speed >= 120 ? 33 : 0) ||
          next >= trace.steps.length
        ) {
          setPosition(next);
          shown = now;
        }
        if (next >= trace.steps.length) {
          if (loop) seek(0);
          else {
            setPlaying(false);
            return;
          }
        }
      }
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setPosition(positionRef.current);
    };
  }, [playing, trace, pace, speed, loop, seek, active, uiInterval]);
  const traceIsCurrent =
    !!trace &&
    completed.current?.trace === trace &&
    completed.current.algorithm === algorithm &&
    completed.current.points === points &&
    completed.current.params === params &&
    completed.current.input === input;
  return {
    trace: traceIsCurrent ? trace : null,
    traceIsCurrent,
    /** What to draw: the current trace, or the previous one while it is recomputed. */
    drawn:
      traceIsCurrent ||
      (trace &&
        completed.current?.algorithm === algorithm &&
        completed.current.points === points &&
        completed.current.input === input)
        ? trace
        : null,
    /** Edited points keep their last colours until the new result is in. */
    holding: busy && follow.current === "result",
    error,
    busy,
    progress,
    cancel: () => {
      ++serial.current;
      worker.current?.terminate();
      worker.current = null;
      setBusy(false);
      setPlaying(false);
      setError("실행 취소: Worker 계산을 종료했습니다.");
    },
    retry: () => setAttempt((n) => n + 1),
    playing,
    setPlaying,
    position,
    seek,
    speed,
    setSpeed,
    clock: positionRef,
    loop,
    setLoop,
    reset: () => {
      setPlaying(false);
      seek(0);
    },
  };
}
export type Experiment = ReturnType<typeof useExperiment>;
