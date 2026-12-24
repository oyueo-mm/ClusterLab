import { waveLanes } from "../animation/waveLanes";
import { matrixOrder } from "../animation/matrixOrder";
import { displayPoints, type Dataset } from "../engine/dataset";
import { palette, field } from "../animation/renderer";
import type { Center } from "../engine/types";
import type { Bicluster } from "../engine/matrixTypes";
export function DatasetPreview({
  data,
  labels,
  caption,
  centers,
  biclusters,
}: {
  data: Dataset;
  labels?: number[];
  caption?: string;
  centers?: Center[];
  biclusters?: Bicluster[];
}) {
  const color = (i: number) =>
    labels
      ? labels[i] < 0
        ? labels[i] === -1
          ? field.noise
          : field.unassigned
        : palette[labels[i] % palette.length]
      : field.unassigned;
  const points = ["matrix", "timeseries", "categorical"].includes(data.kind)
    ? []
    : displayPoints(data);
  const categoricalGroups =
    data.kind === "categorical" && labels
      ? [...new Set(labels.filter((label) => label >= 0))]
          .sort((a, b) => a - b)
          .slice(0, 4)
      : [];
  let view;
  if (data.kind === "matrix") {
    const rows = data.values.slice(0, 24).map((row) => row.slice(0, 32)),
      cols = rows[0].length;
    const max = Math.max(1, ...rows.flat().map(Math.abs));
    const shown = Math.min(cols, 32),
      place = matrixOrder(rows.length, shown, biclusters);
    view = rows.map((row, i) => (
      <g
        key={i}
        className="record"
        style={{
          transform: `translateY(${10 + (place.rows[i] * 130) / rows.length}px)`,
        }}
      >
        {row.map((v, j) => {
          const block =
            biclusters?.findIndex(
              (b) => b.rows.includes(i) && b.columns.includes(j),
            ) ?? -1;
          return (
            <rect
              key={j}
              className="record"
              style={{
                transform: `translateX(${10 + (place.columns[j] * 280) / shown}px)`,
              }}
              width={280 / shown - 1}
              height={130 / rows.length - 1}
              fill={block < 0 ? color(i) : palette[block % palette.length]}
              opacity={0.1 + (0.9 * Math.abs(v)) / max}
            />
          );
        })}
      </g>
    ));
  } else if (data.kind === "timeseries") {
    const series = data.series.slice(0, 36),
      max = Math.max(1, ...series.flatMap((s) => s.values.map(Math.abs)));
    const lane = waveLanes(labels?.slice(0, series.length));
    view = series.map((s, i) => {
      const { middle, height } = lane(labels?.[i]);
      return (
        <polyline
          key={s.id}
          className="record"
          fill="none"
          stroke={color(i)}
          opacity=".65"
          strokeWidth="1.4"
          vectorEffect="non-scaling-stroke"
          style={{
            transform: `translateY(${10 + 130 * middle}px) scaleY(${height})`,
          }}
          points={s.values
            .map(
              (v, j) =>
                `${10 + (280 * j) / Math.max(1, s.values.length - 1)},${(-v / max) * 60}`,
            )
            .join(" ")}
        />
      );
    });
  } else if (data.kind === "categorical") {
    // One line per record; its place follows its cluster, its shades are the values.
    const rows = data.values.slice(0, 180),
      columns = Math.min(12, rows[0].length);
    const shades = Array.from({ length: columns }, (_, j) => [
      ...new Set(rows.map((row) => row[j])),
    ]);
    const rank = (i: number) => {
      const label = labels?.[i] ?? -1;
      return label < 0 ? Infinity : label;
    };
    const place: number[] = [];
    rows
      .map((_, i) => i)
      .sort((a, b) => (rank(a) === rank(b) ? a - b : rank(a) - rank(b)))
      .forEach((row, at) => (place[row] = at));
    const height = 124 / rows.length;
    view = rows.map((row, i) => (
      <g
        key={i}
        className="record"
        fill={color(i)}
        style={{ transform: `translateY(${16 + place[i] * height}px)` }}
      >
        {row.slice(0, columns).map((value, j) => (
          <rect
            key={j}
            x={10 + (j * 280) / columns}
            width={280 / columns - 1}
            height={Math.max(0.6, height - 0.35)}
            opacity={1 - (0.75 * shades[j].indexOf(value)) / shades[j].length}
          >
            <title>{`${i + 1}행 · ${value}`}</title>
          </rect>
        ))}
      </g>
    ));
  } else if (data.kind === "stream") {
    const rows = data.samples,
      start = rows[0].time,
      duration = Math.max(1, rows.at(-1)!.time - start);
    const vals = rows.map((s) => s.values[0]),
      low = Math.min(...vals),
      span = Math.max(0.01, Math.max(...vals) - low);
    view = rows
      .slice(0, 120)
      .map((s, i) => (
        <circle
          key={i}
          cx={10 + ((s.time - start) / duration) * 280}
          cy={135 - ((s.values[0] - low) / span) * 120}
          r="2.8"
          fill={color(i)}
        />
      ));
  } else {
    view = (
      <>
        {data.kind === "graph" &&
          data.edges.slice(0, 240).map((e, i) => {
            const a = points[data.nodes.findIndex((n) => n.id === e.source)],
              b = points[data.nodes.findIndex((n) => n.id === e.target)];
            return (
              <line
                key={i}
                x1={10 + a.x * 280}
                y1={140 - a.y * 130}
                x2={10 + b.x * 280}
                y2={140 - b.y * 130}
                stroke={field.edge}
                strokeWidth=".8"
              />
            );
          })}
        {points.slice(0, 160).map((p, i) => (
          <circle
            key={i}
            cx={10 + p.x * 280}
            cy={140 - p.y * 130}
            r={data.kind === "graph" ? 4 : 2.7}
            fill={color(i)}
            opacity=".85"
          />
        ))}
      </>
    );
  }
  const description =
    caption ??
    {
      numeric: "원본 첫 두 축의 2D 표시",
      mixed: "수치 특성의 첫 두 축",
      categorical: "행마다 한 줄, 진하기는 범주 값",
      graph: "실제 노드·간선",
      matrix: "원본 행렬 히트맵",
      timeseries: "원본 시계열 파형",
      stream: "시간에 따른 첫 번째 특성",
      constrained: "수치 특성과 제약 데이터",
    }[data.kind];
  return (
    <figure className="dataset-preview">
      <svg viewBox="0 0 300 150" role="img" aria-label={description}>
        {view}
        {categoricalGroups.map((label, i) => (
          <text
            key={label}
            x={10 + i * 72}
            y="10"
            fontSize="8"
            fill={palette[label % palette.length]}
          >
            군집 {label + 1}:{" "}
            {labels!.filter((value) => value === label).length}행
          </text>
        ))}
        {data.kind === "numeric" &&
          data.display &&
          centers
            ?.filter((c) => c.cov)
            .map((c, i) => {
              const [xx, xy, yy] = c.cov!,
                disc = Math.sqrt((xx - yy) ** 2 + 4 * xy ** 2);
              const a = Math.sqrt(Math.max(0, (xx + yy + disc) / 2)),
                b = Math.sqrt(Math.max(0, (xx + yy - disc) / 2));
              const angle = (Math.atan2(2 * xy, xx - yy) * 90) / Math.PI;
              return (
                <g
                  key={i}
                  transform={`translate(${10 + c.x * 280} ${140 - c.y * 130}) scale(280 -130) rotate(${angle})`}
                >
                  <ellipse
                    rx={a * 2}
                    ry={b * 2}
                    fill="none"
                    stroke={palette[i % palette.length]}
                    strokeWidth=".004"
                    opacity=".6"
                  />
                </g>
              );
            })}
      </svg>
      <figcaption>
        {description}
        {data.kind === "matrix"
          ? ` · 표시 ${Math.min(24, data.values.length)}행×${Math.min(32, data.values[0].length)}열`
          : data.kind === "timeseries"
            ? ` · 표시 ${Math.min(36, data.series.length)}개 파형`
            : data.kind === "categorical"
              ? ` · ${Math.min(180, data.values.length)}행`
              : ""}
      </figcaption>
    </figure>
  );
}
