import type { Algorithm, Params } from "../engine/types";
import { fields } from "../engine/parameters";
import { NumberField } from "./NumberField";
export function Settings({
  algorithm,
  value,
  onChange,
}: {
  algorithm: Algorithm;
  value: Params;
  onChange: (o: Params) => void;
}) {
  return (
    <>
      {fields[algorithm]
        .filter(
          (f) =>
            !f.visibleWhen ||
            String(value[f.visibleWhen.key]) === f.visibleWhen.value,
        )
        .map((f) =>
          f.options ? (
            <label className="field" key={f.key}>
              <span>{f.label}</span>
              <select
                aria-label={f.label}
                value={String(value[f.key])}
                onChange={(e) =>
                  onChange({ ...value, [f.key]: e.target.value })
                }
              >
                {f.options.map((x) => (
                  <option key={x} value={x}>
                    {f.optionLabels?.[x] ?? x}
                  </option>
                ))}
              </select>
              <small>{f.hint}</small>
            </label>
          ) : (
            <NumberField
              key={f.key}
              label={f.label}
              hint={f.hint}
              min={f.min}
              max={f.max}
              step={f.step ?? 1}
              value={Number(value[f.key])}
              allowAny={f.key === "bandwidth"}
              onClear={
                f.key === "bandwidth"
                  ? () => onChange({ ...value, bandwidth: NaN })
                  : undefined
              }
              onChange={(n) => onChange({ ...value, [f.key]: n })}
            />
          ),
        )}
      {algorithm === "BIRCH" && (
        <label className="check">
          <input
            type="checkbox"
            checked={value.finalClustering}
            onChange={(e) =>
              onChange({ ...value, finalClustering: e.target.checked })
            }
          />
          최종 CF 가중 Ward 병합
        </label>
      )}
      {algorithm !== "Mean Shift" && (
        <details>
          <summary>재현성 설정</summary>
          <label className="field">
            <span>알고리즘 난수 시드</span>
            <input
              type="number"
              value={value.seed}
              onChange={(e) => onChange({ ...value, seed: +e.target.value })}
            />
          </label>
        </details>
      )}
    </>
  );
}
