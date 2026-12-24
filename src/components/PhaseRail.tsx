import { useEffect, useMemo, useRef } from "react";
import type { Experiment } from "../animation/useExperiment";
import { nextOfKind, phaseNames, tracePhases } from "../animation/phases";

/** The algorithm's loop, with the operation on screen marked. Click to jump to the next one. */
export function PhaseRail({ lab }: { lab: Experiment }) {
  const { trace, position } = lab,
    root = useRef<HTMLDivElement>(null);
  const phases = useMemo(() => (trace ? tracePhases(trace) : []), [trace]);
  const current =
    trace && position > 0
      ? trace.steps[Math.min(Math.ceil(position), trace.steps.length) - 1]?.kind
      : undefined;
  useEffect(() => {
    const rail = root.current,
      node = rail?.querySelector<HTMLElement>("[aria-current]");
    // Scroll only the rail: scrollIntoView would also move the page.
    if (rail && node && rail.scrollWidth > rail.clientWidth)
      rail.scrollTo({
        left: node.offsetLeft - (rail.clientWidth - node.offsetWidth) / 2,
      });
  }, [current]);
  if (!trace || phases.length < 2) return null;
  return (
    <div ref={root} className="phase-rail" role="group" aria-label="연산 단계">
      {phases.map((kind) => (
        <button
          key={kind}
          aria-current={kind === current ? "step" : undefined}
          title={`다음 ${phaseNames[kind]} 단계로 이동`}
          onClick={() => {
            lab.setPlaying(false);
            lab.seek(nextOfKind(trace, kind, position));
          }}
        >
          {phaseNames[kind]}
        </button>
      ))}
    </div>
  );
}
