import type { ReactNode } from "react";
import { palette, field } from "../animation/renderer";
import type { CategoryId } from "../navigation/categories";

const [green, orange, blue] = palette;
/** The same nine observations, redrawn by what each family looks for. */
const spots = [
  [26, 24, green],
  [40, 36, green],
  [24, 44, green],
  [78, 60, orange],
  [94, 50, orange],
  [96, 68, orange],
  [128, 20, blue],
  [146, 28, blue],
  [132, 38, blue],
] as const;
const Spots = ({ r = 4 }: { r?: number }) =>
  spots.map(([x, y, c]) => (
    <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={c} />
  ));
const lines = (
  pairs: number[][],
  stroke: string = field.edge,
  width = 1.5,
): ReactNode =>
  pairs.map(([a, b]) => (
    <line
      key={`${a}-${b}`}
      x1={spots[a][0]}
      y1={spots[a][1]}
      x2={spots[b][0]}
      y2={spots[b][1]}
      stroke={stroke}
      strokeWidth={width}
    />
  ));
const centers = [
  [30, 35, green],
  [89, 59, orange],
  [135, 29, blue],
] as const;

const drawings: Record<CategoryId, ReactNode> = {
  centroid: (
    <>
      {centers.map(([x, y, c]) => (
        <circle key={c} cx={x} cy={y} r="24" fill={c} opacity=".22" />
      ))}
      {spots.map(([x, y, c], i) => {
        const [cx, cy] = centers[Math.floor(i / 3)];
        return (
          <line key={i} x1={x} y1={y} x2={cx} y2={cy} stroke={c} opacity=".6" />
        );
      })}
      <Spots r={3} />
      {centers.map(([x, y, c]) => (
        <path
          key={x}
          d={`M${x} ${y - 8}l8 8-8 8-8-8z`}
          fill={c}
          stroke="#fff"
          strokeWidth="1.5"
        />
      ))}
    </>
  ),
  density: (
    <>
      {spots.map(([x, y, c]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="15" fill={c} opacity=".28" />
      ))}
      <Spots r={3.5} />
      <path
        d="M58 14l6 6m0-6l-6 6M116 68l6 6m0-6l-6 6"
        stroke={field.unassigned}
        strokeWidth="1.6"
      />
    </>
  ),
  hierarchy: (
    <>
      <path
        d="M22 72V50H46V72M34 50V32H70V72M94 72V56H118V72M106 56V42H142V72M52 32V14H124V42"
        fill="none"
        stroke={field.signal}
        strokeWidth="1.8"
      />
      {[22, 46, 70, 94, 118, 142].map((x, i) => (
        <circle key={x} cx={x} cy="72" r="4" fill={i < 3 ? green : blue} />
      ))}
    </>
  ),
  graph: (
    <>
      {lines([
        [0, 1],
        [1, 2],
        [0, 2],
        [3, 4],
        [4, 5],
        [3, 5],
        [6, 7],
        [7, 8],
        [6, 8],
      ])}
      {lines(
        [
          [1, 3],
          [4, 8],
        ],
        field.edge,
        0.8,
      )}
      <Spots r={5} />
    </>
  ),
  fuzzy: (
    <>
      <circle cx="58" cy="42" r="34" fill={green} opacity=".4" />
      <circle cx="104" cy="42" r="34" fill={orange} opacity=".4" />
      {[
        [40, 34, green],
        [48, 54, green],
        [81, 42, "#a08f3a"],
        [112, 32, orange],
        [118, 52, orange],
      ].map(([x, y, c]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r="4.5"
          fill={String(c)}
          stroke="#fff"
          strokeWidth="1.2"
        />
      ))}
    </>
  ),
  subspace: Array.from({ length: 32 }, (_, i) => {
    const x = i % 8,
      y = Math.floor(i / 8),
      c =
        x < 3 && y < 2
          ? green
          : x > 4 && y > 1
            ? blue
            : x > 2 && x < 5 && y === 2
              ? orange
              : field.grid;
    return (
      <rect
        key={i}
        x={17 + x * 16}
        y={9 + y * 17}
        width="14"
        height="15"
        rx="2"
        fill={c}
      />
    );
  }),
  mixture: (
    <>
      <path
        d="M10 72C36 72 34 18 52 18S68 72 96 72z"
        fill={green}
        opacity=".75"
      />
      <path
        d="M60 72C88 72 90 32 108 32S128 72 152 72z"
        fill={blue}
        opacity=".75"
      />
      <path d="M8 72H154" stroke={field.edge} />
    </>
  ),
  neural: Array.from({ length: 15 }, (_, i) => {
    const at = (n: number) => {
      const x = n % 5,
        y = Math.floor(n / 5);
      return [
        22 + x * 29 + Math.sin(y * 2 + x) * 5,
        16 + y * 25 + Math.cos(x * 1.4) * 6,
      ];
    };
    const [x, y] = at(i);
    return (
      <g key={i}>
        {i % 5 < 4 && (
          <line
            x1={x}
            y1={y}
            x2={at(i + 1)[0]}
            y2={at(i + 1)[1]}
            stroke={field.edge}
          />
        )}
        {i < 10 && (
          <line
            x1={x}
            y1={y}
            x2={at(i + 5)[0]}
            y2={at(i + 5)[1]}
            stroke={field.edge}
          />
        )}
        <circle
          cx={x}
          cy={y}
          r="4"
          fill={i % 5 < 2 ? green : i % 5 < 3 ? orange : blue}
        />
      </g>
    );
  }),
  special: [green, orange, blue].map((c, i) => (
    <path
      key={c}
      d={`M10 ${20 + i * 21}q12-${22 - i * 5} 24 0t24 0 24 0 24 0 24 0 24 0`}
      fill="none"
      stroke={c}
      strokeWidth="2.6"
      strokeLinecap="round"
    />
  )),
};
export function CategoryGlyph({ id }: { id: CategoryId }) {
  return (
    <svg className="category-glyph" viewBox="0 0 164 84" aria-hidden="true">
      {drawings[id]}
    </svg>
  );
}
