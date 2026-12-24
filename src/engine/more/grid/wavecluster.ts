/**
 * WaveCluster: Sheikholeslami, Chatterjee & Zhang (1998), WaveCluster: A
 * Multi-Resolution Clustering Approach for Very Large Spatial Databases.
 * Quantise, 2D discrete wavelet transform, drop weak average coefficients, label
 * connected units, map them back through the lookup table.
 * Choices left open by the paper: Cohen–Daubechies–Feauveau (2,2) filters scaled to
 * unit gain, empty space (zeros) outside the grid, 8-neighbour connection and a
 * threshold given as a multiple of the mean positive coefficient.
 */
import type { MoreEngine } from "../spec";
import { narrator } from "../kit";
import { cellIndex, square, type Cell } from "./common";

export const lowPass = [-1 / 8, 2 / 8, 6 / 8, 2 / 8, -1 / 8];
export const highPass = [-1 / 2, 1, -1 / 2];
/** One analysis step: averages at even positions, details at odd positions. */
export function transform(signal: number[]) {
  const at = (i: number) => signal[i] ?? 0,
    low: number[] = [],
    high: number[] = [];
  for (let i = 0; i < signal.length; i += 2) {
    low.push(lowPass.reduce((s, h, t) => s + h * at(i + t - 2), 0));
    high.push(highPass.reduce((s, h, t) => s + h * at(i + t), 0));
  }
  return { low, high };
}
export const transpose = (a: number[][]) =>
  a[0].map((_, j) => a.map((row) => row[j]));
/** Rows are y, columns are x. */
export function transform2d(grid: number[][]) {
  const rows = grid.map(transform),
    columns = (part: number[][]) => {
      const c = transpose(part).map(transform);
      return {
        low: transpose(c.map((v) => v.low)),
        high: transpose(c.map((v) => v.high)),
      };
    };
  const lowX = rows.map((v) => v.low),
    left = columns(lowX),
    right = columns(rows.map((v) => v.high));
  return { lowX, LL: left.low, LH: left.high, HL: right.low, HH: right.high };
}
export const wavecluster: MoreEngine = (points, o, r) => {
  const bins = o.gridBins,
    box = square(points),
    levels = Math.min(o.level, Math.max(1, Math.floor(Math.log2(bins)) - 1)),
    say = narrator(r);
  if (bins * bins > 1 << 16)
    throw new Error("격자가 너무 촘촘합니다. 축별 칸 수를 256 이하로 두세요.");
  const home = points.map((p) => [
    cellIndex(p.x, box.x, box.side, bins),
    cellIndex(p.y, box.y, box.side, bins),
  ]);
  let grid = Array.from(
    { length: bins },
    () => Array(bins).fill(0) as number[],
  );
  for (const [x, y] of home) grid[y][x]++;
  let labels = points.map(() => -2);
  const unit = box.side / bins;
  const picture = (
    values: number[][],
    sx: number,
    sy: number,
    tag?: (x: number, y: number) => number | undefined,
  ): Cell[] => {
    const most = Math.max(1e-12, ...values.flat());
    return values.flatMap((row, y) =>
      row.flatMap((v, x) => {
        if (v <= 1e-12) return [];
        const label = tag?.(x, y),
          left = box.x + x * sx * unit,
          low = box.y + y * sy * unit;
        return [
          {
            x: left,
            y: low,
            w: Math.min(sx * unit, box.x + box.side - left),
            h: Math.min(sy * unit, box.y + box.side - low),
            weight: v / most,
            ...(label !== undefined && label >= 0 ? { label } : {}),
          },
        ];
      }),
    );
  };
  const occupied = grid.flat().filter((v) => v > 0).length;
  say(
    "initialize",
    "input",
    "점을 평면 위의 신호로 봅니다. 점이 몰린 곳이 높은 값입니다.",
    { labels },
    { facts: { 점: points.length } },
  );
  say(
    "grid",
    "quantize",
    `${bins}×${bins}칸에 점을 나누어 세었습니다. 점이 있는 칸은 ${occupied}개입니다.`,
    {},
    {
      cells: picture(grid, 1, 1),
      facts: { 격자: `${bins}×${bins}`, "점이 있는 칸": occupied },
    },
  );
  let scale = 1;
  for (let level = 1; level <= levels; level++) {
    const t = transform2d(grid);
    say(
      "embedding",
      "rows",
      `가로 방향으로 이웃 칸을 섞어 부드러운 평균과 세부 변화를 나눕니다.`,
      {},
      { cells: picture(t.lowX, scale * 2, scale) },
    );
    scale *= 2;
    grid = t.LL;
    const flip = (a: number[][]) => [...a].reverse();
    say(
      "embedding",
      "columns",
      `세로 방향도 나눕니다. ${grid.length}×${grid.length}칸의 평균만 다음에 씁니다.`,
      {},
      {
        cells: picture(grid, scale, scale),
        facts: {
          "변환 단계": level,
          "평균 격자": `${grid.length}×${grid.length}`,
        },
        matrix: {
          title: "왼쪽 위: 평균, 나머지: 가로·세로·대각선 변화",
          values: [
            ...flip(t.LL).map((row, i) => [...row, ...flip(t.HL)[i]]),
            ...flip(t.LH).map((row, i) => [...row, ...flip(t.HH)[i]]),
          ],
        },
      },
    );
  }
  const size = grid.length,
    positive = grid.flat().filter((v) => v > 1e-12),
    cut =
      (o.densityThreshold * positive.reduce((a, b) => a + b, 0)) /
      Math.max(1, positive.length);
  const strong = grid.map((row) =>
    row.map((v) => (v > 1e-12 && v >= cut ? v : 0)),
  );
  const kept = strong.flat().filter((v) => v > 0).length;
  say(
    "prune",
    "threshold",
    `평균값이 ${cut.toFixed(2)}보다 낮은 칸을 지웁니다. ${positive.length}칸 중 ${kept}칸이 남습니다.`,
    {},
    {
      cells: picture(strong, scale, scale),
      facts: { 문턱값: cut, "남은 칸": kept },
    },
  );
  const component = grid.map((row) => row.map(() => -1)),
    tag = (x: number, y: number) => component[y][x];
  /** The lookup table: original cell → cell of the transformed space. */
  const lookup = home.map(([x, y]) => [
    Math.floor(x / scale),
    Math.floor(y / scale),
  ]);
  const paint = () =>
    (labels = lookup.map(([x, y], i) =>
      component[y][x] >= 0 ? component[y][x] : labels[i],
    ));
  let clusters = 0;
  const every = Math.max(1, Math.ceil(kept / 100));
  let handled = 0;
  for (let y0 = 0; y0 < size; y0++)
    for (let x0 = 0; x0 < size; x0++) {
      if (!strong[y0][x0] || component[y0][x0] >= 0) continue;
      const id = clusters++,
        queue = [[x0, y0]];
      component[y0][x0] = id;
      for (let head = 0; head < queue.length; head++) {
        const [x, y] = queue[head];
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++)
            if (strong[y + dy]?.[x + dx] > 0 && component[y + dy][x + dx] < 0) {
              component[y + dy][x + dx] = id;
              queue.push([x + dx, y + dy]);
            }
        if (++handled % every === 0 || head === queue.length - 1)
          say(
            "connect",
            "components",
            head === queue.length - 1
              ? `${id + 1}번째 덩어리는 서로 붙은 ${queue.length}칸입니다.`
              : `남은 칸 중 맞닿은 칸을 ${id + 1}번째 덩어리로 잇습니다.`,
            { labels: paint() },
            {
              cells: picture(strong, scale, scale, tag),
              facts: { 문턱값: cut, "남은 칸": kept, 덩어리: clusters },
            },
          );
      }
    }
  labels = labels.map((l) => Math.max(l, -1));
  const used = [...new Set(labels.filter((l) => l >= 0))].sort((a, b) => a - b);
  labels = labels.map((l) => (l < 0 ? l : used.indexOf(l)));
  const final = (x: number, y: number) => used.indexOf(component[y][x]);
  say(
    "extract",
    "lookup",
    "점마다 원래 칸이 속한 덩어리를 찾아 군집을 정합니다.",
    { labels },
    { cells: picture(strong, scale, scale, final) },
  );
  say(
    "finish",
    "done",
    `군집 ${used.length}개를 찾았습니다. 지운 칸의 점 ${labels.filter((l) => l < 0).length}개는 노이즈입니다.`,
    {},
    {},
    { clusters: used.length },
  );
};
