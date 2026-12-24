import type { Dataset } from "../../dataset";
import type { Point } from "../../types";
import { scaleOf } from "../density/common";

/** Text records: the values of a categorical dataset or the features of the points. */
export function recordsOf(points: Point[], input?: Dataset): string[][] {
  const rows =
    input?.kind === "categorical"
      ? input.values
      : points.map((p) => p.features);
  if (
    rows.length !== points.length ||
    rows.some((r) => !r?.length || r.length !== rows[0]!.length)
  )
    throw new Error("모든 행에 같은 개수의 범주형 속성이 필요합니다.");
  return rows as string[][];
}
export const namesOf = (columns: number, input?: Dataset) =>
  Array.from(
    { length: columns },
    (_, j) =>
      (input?.kind === "categorical" && input.featureNames?.[j]) ||
      `속성 ${j + 1}`,
  );
/** The most common value of every attribute in each group, with its share. */
export function typicalTable(
  rows: string[][],
  groups: number[][],
  names: string[],
) {
  const shown = names.slice(0, 6);
  return {
    title: "군집마다 가장 흔한 값",
    columns: ["크기", ...shown],
    rows: groups.map((ids) => [
      ids.length,
      ...shown.map((_, j) => {
        const count = new Map<string, number>();
        for (const i of ids)
          count.set(rows[i][j], (count.get(rows[i][j]) ?? 0) + 1);
        const [value, n] = [...count].reduce((a, b) => (b[1] > a[1] ? b : a));
        return `${value} ${Math.round((100 * n) / ids.length)}%`;
      }),
    ]),
  };
}
/** Members of every non-negative label, in label order. */
export function membersOf(labels: number[]): number[][] {
  const groups: number[][] = [];
  labels.forEach((l, i) => {
    if (l >= 0) (groups[l] ??= []).push(i);
  });
  return groups.filter(Boolean);
}
/** Outline of a ball in data units, drawn on the canvas. */
export function ringMaker(
  points: Point[],
  rows: number[][],
  project: (row: number[]) => Point,
) {
  const scale = scaleOf(points, rows);
  return (centre: number[], radius: number): Point[] => {
    const c = project(centre),
      rx = Math.max(0.006, radius * scale.x),
      ry = Math.max(0.006, radius * scale.y);
    return Array.from({ length: 21 }, (_, i) => {
      const a = (i * Math.PI) / 10;
      return { x: c.x + rx * Math.cos(a), y: c.y + ry * Math.sin(a) };
    });
  };
}
