import { useId, useMemo } from "react";
import type { Trace } from "../engine/types";
import { field, palette } from "../animation/renderer";
import { traceComposition } from "../animation/activity";

const fills = [...palette, "#717a8c", "#d3dae6"];
/** The run at a glance: each column stacks how many points every cluster holds. */
export function ActivityStrip({
  trace,
  position,
}: {
  trace: Trace | null;
  position: number;
}) {
  const id = useId();
  const bands = useMemo(() => {
    if (!trace?.steps.length) return [];
    const columns = traceComposition(trace, 240),
      width = 1000 / columns.length;
    const paths = fills.map(() => "");
    columns.forEach((shares, i) => {
      let y = 100;
      shares.forEach((share, band) => {
        if (!share) return;
        const height = share * 100;
        // A hair of overlap hides seams between neighbouring columns.
        paths[band] +=
          `M${(i * width).toFixed(2)} ${y.toFixed(2)}v${(-height).toFixed(2)}h${(width + 0.4).toFixed(2)}v${height.toFixed(2)}z`;
        y -= height;
      });
    });
    return paths;
  }, [trace]);
  const played = trace?.steps.length
    ? (position / trace.steps.length) * 1000
    : 0;
  const layer = bands.map(
    (d, i) => d && <path key={i} d={d} fill={fills[i]} />,
  );
  return (
    <svg
      className="activity"
      viewBox="0 0 1000 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect width="1000" height="100" fill={field.ground} />
      <clipPath id={id}>
        <rect width={played} height="100" />
      </clipPath>
      <g opacity=".32">{layer}</g>
      <g clipPath={`url(#${id})`}>{layer}</g>
    </svg>
  );
}
