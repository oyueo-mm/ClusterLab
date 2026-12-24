import type { State } from "../engine/types";
import type { StepsAnalysis } from "../engine/more/stepsTypes";
import { field, palette } from "../animation/renderer";
import { Matrix, Scatter } from "./AlgorithmAnalysis";

const show = (v: number | string) =>
  typeof v === "string" || Number.isInteger(v) ? v : v.toPrecision(4);
const colour = (label: number | undefined) =>
  label === undefined
    ? field.signal
    : label < 0
      ? field.noise
      : palette[label % palette.length];
/** One panel for the second volume: whatever the engine recorded, nothing more. */
export function StepsAnalysisView({
  analysis: a,
  state,
}: {
  analysis: StepsAnalysis;
  state: State;
}) {
  const finite = a.bars?.values.filter(Number.isFinite) ?? [];
  const top = Math.max(1e-12, a.bars?.threshold ?? 0, ...finite);
  const low = Math.min(0, a.bars?.threshold ?? 0, ...finite);
  const height = (v: number) => (v / (top - low)) * 105;
  const floor = 120 + height(low);
  const width = 580 / Math.max(1, a.bars?.values.length ?? 1);
  return (
    <div className="algorithm-analysis">
      {a.facts && (
        <dl className="facts">
          {Object.entries(a.facts).map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{show(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {a.embedding && a.embedding.length > 0 && (
        <Scatter
          rows={a.embedding.map((v) => [v[0], v[1] ?? 0])}
          labels={state.labels}
          centers={a.embeddingCenters}
          title={a.embeddingTitle ?? "임베딩"}
          xLabel="축 1"
          yLabel="축 2"
        />
      )}
      {a.bars && a.bars.values.length > 0 && (
        <div className="chart">
          <div className="chart-title">{a.bars.title}</div>
          <svg viewBox="0 0 600 130" role="img" aria-label={a.bars.title}>
            {a.bars.values.map((v, i) => {
              const h = Number.isFinite(v)
                ? Math.max(1, Math.abs(height(v)))
                : 105;
              return (
                <rect
                  key={i}
                  x={10 + i * width}
                  y={v < 0 ? floor : floor - h}
                  width={Math.max(0.5, width - (width > 4 ? 1 : 0))}
                  height={h}
                  fill={colour(a.bars!.labels?.[i])}
                >
                  <title>{`${i + 1}: ${v}`}</title>
                </rect>
              );
            })}
            {a.bars.threshold !== undefined && (
              <path
                d={`M10 ${floor - height(a.bars.threshold)} H590`}
                stroke={field.alert}
                strokeDasharray="5 4"
              />
            )}
          </svg>
        </div>
      )}
      {a.table && (
        <div className="matrix-scroll">
          <table aria-label={a.table.title}>
            <caption>{a.table.title}</caption>
            <thead>
              <tr>
                {a.table.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {a.table.rows.slice(0, 40).map((row, i) => (
                <tr key={i}>
                  {row.map((v, j) => (
                    <td key={j}>{show(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {a.matrix && <Matrix title={a.matrix.title} values={a.matrix.values} />}
    </div>
  );
}
