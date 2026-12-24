/**
 * A number with a matching slider. The number input stays the accessible control;
 * the slider is a larger pointer target for the same value.
 */
export function NumberField({
  label,
  hint,
  value,
  min,
  max,
  step = 1,
  onChange,
  onClear,
  allowAny = false,
}: {
  label: string;
  hint?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  onClear?: () => void;
  allowAny?: boolean;
}) {
  const change = (raw: string) => {
    if (raw === "") {
      onClear?.();
      return;
    }
    const n = +raw;
    if (
      Number.isFinite(n) &&
      (allowAny || (n >= (min ?? 0) && n <= (max ?? Infinity)))
    )
      onChange(n);
  };
  const slidable = max !== undefined && max - (min ?? 0) <= 1000;
  return (
    <label className="field">
      <span>{label}</span>
      <input
        aria-label={label}
        type="number"
        min={min}
        max={max}
        step={step}
        value={Number.isFinite(value) ? value : ""}
        onChange={(event) => change(event.target.value)}
      />
      {slidable && (
        <input
          type="range"
          aria-hidden="true"
          tabIndex={-1}
          min={min ?? 0}
          max={max}
          step={step}
          value={Number.isFinite(value) ? value : (min ?? 0)}
          onChange={(event) => change(event.target.value)}
        />
      )}
      {hint && <small>{hint}</small>}
    </label>
  );
}
