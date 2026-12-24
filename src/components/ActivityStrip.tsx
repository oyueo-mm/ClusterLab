import { useId, useMemo } from "react";
import type { Trace } from "../engine/types";
import { traceActivity } from "../animation/activity";

/** Bars show how many points changed cluster at each step, like a sound waveform. */
export function ActivityStrip({
  trace,
  position,
}: {
  trace: Trace | null;
  position: number;
}) {
  const id = useId();
  const path = useMemo(() => {
    if (!trace?.steps.length) return "";
    const bars = traceActivity(trace, 160),
      peak = Math.max(1, ...bars),
      width = 1000 / bars.length;
    return bars
      .map((value, i) => {
        const height = 8 + 92 * Math.sqrt(value / peak);
        return `M${(i * width).toFixed(2)} 100v${(-height).toFixed(1)}h${(width * 0.7).toFixed(2)}V100z`;
      })
      .join("");
  }, [trace]);
  const played = trace?.steps.length
    ? (position / trace.steps.length) * 1000
    : 0;
  return (
    <svg
      className="activity"
      viewBox="0 0 1000 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <clipPath id={id}>
        <rect width={played} height="100" />
      </clipPath>
      <path d={path} className="activity-rest" />
      <path d={path} className="activity-played" clipPath={`url(#${id})`} />
    </svg>
  );
}
