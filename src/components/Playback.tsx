import {
  Play,
  Pause,
  ChevronsLeft,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Repeat,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ActivityStrip } from "./ActivityStrip";
import { speedMultiplier } from "../engine/trace";
import type { Experiment } from "../animation/useExperiment";
const rate = (speed: number) => {
  const value = speedMultiplier(speed);
  return value < 10 ? +value.toFixed(1) : Math.round(value);
};
export function Playback({
  lab,
  compact = false,
  shortcuts = false,
  quiet = false,
}: {
  lab: Experiment;
  compact?: boolean;
  /** Space plays and the arrow keys step, as in any media player. */
  shortcuts?: boolean;
  /** The input is still being made, so its error needs no retry button. */
  quiet?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  // Most runs finish before a cancel button could be read; show it only for slow ones.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!lab.busy) return;
    const timer = setTimeout(() => setSlow(true), 500);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [lab.busy]);
  const { trace, position, seek } = lab,
    max = trace?.steps.length ?? 0;
  const action = (v: number) => {
    lab.setPlaying(false);
    seek(Math.min(max, Math.max(0, v)));
  };
  const toggle = () => {
    if (!trace || lab.busy) return;
    if (position >= max) seek(0);
    lab.setPlaying(!lab.playing);
  };
  const command = useRef<(key: string) => void>(() => {});
  command.current = (key) => {
    if (key === " ") toggle();
    else if (key === "ArrowRight") action(Math.floor(position) + 1);
    else action(Math.ceil(position) - 1);
  };
  useEffect(() => {
    if (!shortcuts) return;
    const key = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        ![" ", "ArrowLeft", "ArrowRight"].includes(event.key) ||
        (event.target as HTMLElement).closest?.(
          "input,select,textarea,button,a,summary,dialog,[role=separator],[role=dialog],[contenteditable=true]",
        ) ||
        !root.current?.getClientRects().length ||
        root.current.closest("[inert]")
      )
        return;
      event.preventDefault();
      command.current(event.key);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [shortcuts]);
  return (
    <div ref={root} className={`playback ${compact ? "compact" : ""}`}>
      <div className="timeline-track">
        <ActivityStrip trace={trace} position={position} />
        <input
          className="timeline"
          type="range"
          aria-label="타임라인"
          title="색 띠는 그 순간 각 군집에 속한 점의 비율입니다"
          min="0"
          max={max || 1}
          step="0.01"
          value={position}
          onChange={(e) => action(+e.target.value)}
        />
      </div>
      <div className="transport">
        {lab.busy && slow && (
          <button aria-label="계산 취소" onClick={lab.cancel}>
            계산 취소
          </button>
        )}
        {!lab.busy && lab.error && !quiet && (
          <button onClick={lab.retry}>다시 실행</button>
        )}
        <button
          title="처음으로"
          aria-label="처음으로"
          disabled={!trace}
          onClick={() => action(0)}
        >
          <ChevronsLeft size={20} />
        </button>
        <button
          title="한 단계 뒤로"
          aria-label="한 단계 뒤로"
          disabled={!trace}
          onClick={() => action(Math.ceil(position) - 1)}
        >
          <ChevronLeft size={20} />
        </button>
        <button
          className="primary play"
          disabled={!trace || lab.busy}
          aria-label={lab.playing ? "일시정지" : "재생"}
          onClick={toggle}
        >
          {lab.playing ? <Pause size={22} /> : <Play size={22} />}
        </button>
        <button
          title="한 단계 앞으로"
          aria-label="한 단계 앞으로"
          disabled={!trace}
          onClick={() => action(Math.floor(position) + 1)}
        >
          <ChevronRight size={20} />
        </button>
        <button
          title="마지막으로"
          aria-label="마지막으로"
          disabled={!trace}
          onClick={() => action(max)}
        >
          <ChevronsRight size={20} />
        </button>
        <span className="step-counter">
          {Math.floor(position)} <span>/ {max}</span>
        </span>
        <button
          title="실험 초기화"
          aria-label="실험 초기화"
          onClick={lab.reset}
        >
          <RotateCcw size={20} />
        </button>
      </div>
      <div className="playback-options">
        <label>
          속도{" "}
          <input
            aria-label="재생 속도"
            type="range"
            min="1"
            max="200"
            value={lab.speed}
            onChange={(e) => lab.setSpeed(+e.target.value)}
          />
          <b>{rate(lab.speed)}×</b>
        </label>
        <button
          className={lab.loop ? "active" : ""}
          aria-label="반복 재생"
          aria-pressed={lab.loop}
          onClick={() => lab.setLoop(!lab.loop)}
        >
          <Repeat size={15} />
        </button>
      </div>
    </div>
  );
}
