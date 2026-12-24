import { useEffect, useRef, useState } from "react";

/** What the drawing is doing right now, beside the drawing. */
export function StepCaption({
  text,
  kind,
  playing = false,
}: {
  text: string;
  kind?: string;
  playing?: boolean;
}) {
  // Steps can pass faster than anyone reads; while playing, hold each line a moment.
  const [shown, setShown] = useState(text),
    latest = useRef(text);
  latest.current = text;
  useEffect(() => {
    if (!playing) return;
    setShown(latest.current);
    const timer = setInterval(() => setShown(latest.current), 450);
    return () => clearInterval(timer);
  }, [playing]);
  return (
    <p
      className="step-explanation"
      data-event={kind}
      aria-live={playing ? "off" : "polite"}
    >
      {playing ? shown : text}
    </p>
  );
}
