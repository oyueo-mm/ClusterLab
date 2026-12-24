/**
 * SkinnyDip: Maurus & Plant (2016), Skinny-dip: clustering in a sea of noise.
 * UniDip searches one axis: while the dip test finds more than one mode, it zooms into the modal
 * interval (the steepest part of the empirical distribution); once one mode is left it keeps that
 * interval and looks on both sides for further modes. SkinnyDip runs UniDip on the first axis,
 * then on the next axis inside every interval found, and so on, which leaves axis-parallel boxes.
 * Follows ClustPy 0.0.3's UniDip step by step (read, not copied), including the mirrored sample
 * that sharpens the interval of a one-mode part and the final merging of neighbours whose union
 * is unimodal. The dip p-value comes from this repository's seeded table (400 uniform samples per
 * size, interpolated on √n·dip), so p-values below 1/400 are not told apart.
 * SkinnyDip looks only along the given axes; no rotation, no TailoredDip extension.
 */
import type { MoreEngine } from "../spec";
import { compactLabels, NOISE, projector, rowsOf, UNSEEN } from "../kit";
import { dipTable } from "../deep/dipdeck";
import { modalInterval, teller } from "./common";

type Span = [start: number, end: number];
interface Probe {
  span: Span;
  p: number;
  kind: "zoom" | "found" | "more" | "none";
  found: Span[];
}
/** Larger dip of the sample mirrored at its left or right end, with the interval mapped back. */
function mirrored(x: number[], low: number, high: number): Span {
  const n = x.length,
    first = x[0],
    last = x[n - 1],
    left = modalInterval([
      ...x
        .slice(1)
        .reverse()
        .map((v) => 2 * first - v),
      ...x,
    ]),
    right = modalInterval([
      ...x,
      ...x
        .slice(0, -1)
        .reverse()
        .map((v) => 2 * last - v),
    ]);
  const useLeft = left.dip > right.dip,
    { low: a, high: b } = useLeft ? left : right;
  // An interval across the mirror says nothing new: keep the plain one.
  if (a < n && b >= n) return [low, high];
  const top = n - 1;
  if (useLeft) return a >= n ? [a - top, b - top] : [top - b, top - a];
  return b < n ? [a, b] : [2 * top - b, 2 * top - a];
}
/** Intervals [start, end) of the sorted values that hold one mode each. */
export function unidip(
  x: number[],
  alpha: number,
  pValue: (values: number[]) => number,
  watch?: (probe: Probe) => void,
): Span[] {
  const found: Span[] = [],
    test = (span: Span) => {
      const part = x.slice(...span),
        { low, high } = modalInterval(part);
      return { part, low, high, p: pValue(part) };
    },
    tell = (kind: Probe["kind"], span: Span, p: number) =>
      watch?.({ kind, span, p, found: [...found] });
  const todo: { span: Span; fresh: boolean; room: Span }[] = [
    { span: [0, x.length], fresh: true, room: [0, x.length] },
  ];
  while (todo.length) {
    const {
        span: [start, end],
        fresh,
        room: [from, to],
      } = todo.shift()!,
      { part, low, high, p } = test([start, end]);
    if (p < alpha) {
      if (low !== high) {
        const inner: Span = [start + low, start + high + 1];
        tell("zoom", inner, p);
        // The same interval again would never end; ranks cannot shrink any further.
        if (inner[0] === start && inner[1] === end) found.push(inner);
        else todo.unshift({ span: inner, fresh: false, room: [from, to] });
      }
      continue;
    }
    const [a, b] = fresh ? mirrored(part, low, high) : [0, part.length - 1],
      cluster: Span = [start + a, start + b + 1],
      own = found.push(cluster) - 1;
    tell("found", cluster, p);
    // Right side first, so that the left side is handled next.
    const [left, right] = cluster;
    for (const side of [
      right === to
        ? undefined
        : { span: [left, to] as Span, rest: [right, to] as Span },
      left === from
        ? undefined
        : { span: [from, right] as Span, rest: [from, left] as Span },
    ]) {
      if (!side) continue;
      const v = test(side.span);
      if (v.p < alpha) {
        tell("more", side.rest, v.p);
        todo.unshift({ span: side.rest, fresh: true, room: side.rest });
      } else {
        const [c, e] = mirrored(v.part, v.low, v.high);
        found[own] = [
          Math.min(side.span[0] + c, found[own][0]),
          Math.max(side.span[0] + e + 1, found[own][1]),
        ];
        tell("none", side.rest, v.p);
      }
    }
  }
  found.sort((a, b) => a[0] - b[0]);
  return mergeNeighbours(x, found, alpha, pValue);
}
/** Joins an inner interval with a neighbour when both together look like one mode. */
function mergeNeighbours(
  x: number[],
  found: Span[],
  alpha: number,
  pValue: (values: number[]) => number,
): Span[] {
  const spans = [...found],
    size = (s: Span) => s[1] - s[0];
  // A much larger neighbour lends only as many points as twice the smaller one.
  const together = (a: Span, b: Span) =>
    pValue(
      x.slice(
        Math.max(a[0], a[1] - 2 * size(b)),
        Math.min(b[1], b[0] + 2 * size(a)),
      ),
    );
  for (let i = 1; i < spans.length - 1;) {
    const left = together(spans[i - 1], spans[i]),
      right = together(spans[i], spans[i + 1]);
    if (left >= right && left >= alpha)
      spans.splice(i - 1, 2, [spans[i - 1][0], spans[i][1]]);
    else if (right > left && right >= alpha)
      spans.splice(i, 2, [spans[i][0], spans[i + 1][1]]);
    else i++;
  }
  return spans;
}

export const skinnydip: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    dims = rows[0].length,
    alpha = o.significance,
    pValue = dipTable(o.seed),
    project = projector(points, rows),
    say = teller(r);
  if (!(alpha > 0 && alpha < 1))
    throw new Error("유의수준은 0보다 크고 1보다 작아야 합니다.");
  const labels = rows.map(() => UNSEEN),
    names = input?.kind === "numeric" ? input.featureNames : undefined,
    axis = (j: number) =>
      names?.[j] ?? (dims === 2 ? ["가로축", "세로축"][j] : `${j + 1}번째 축`);
  const range = rows[0].map((_, j) => [
    Math.min(...rows.map((v) => v[j])),
    Math.max(...rows.map((v) => v[j])),
  ]);
  interface Box {
    ids: number[];
    sides: number[][];
  }
  let boxes: Box[] = [{ ids: rows.map((_, i) => i), sides: range }];
  const cell = (sides: number[][], label?: number) => {
    const at = (end: number) => project(sides.map((s) => s[end])),
      a = at(0),
      b = at(1),
      flat = dims < 2;
    return {
      x: Math.min(a.x, b.x),
      y: flat ? 0 : Math.min(a.y, b.y),
      w: Math.abs(b.x - a.x),
      h: flat ? 1 : Math.abs(b.y - a.y),
      label,
      ...(label === undefined ? { weight: 0.35 } : {}),
    };
  };
  say(
    "initialize",
    "seed",
    "축 하나씩 점을 눌러 모아, 유난히 몰린 구간을 찾겠습니다.",
    { labels: [...labels] },
  );
  let tested = 0;
  for (let j = 0; j < dims; j++) {
    const next: Box[] = [],
      done: ReturnType<typeof cell>[] = [];
    const waiting = j ? boxes.map((b) => cell(b.sides, labels[b.ids[0]])) : [];
    // Names of this axis start afresh; the first part keeps the name of its parent.
    let free = boxes.length;
    boxes.forEach((box, g) => {
      const ids = [...box.ids].sort((a, b) => rows[a][j] - rows[b][j] || a - b),
        x = ids.map((i) => rows[i][j]),
        [low, high] = [x[0], x[x.length - 1]],
        bins = 40;
      const slot = (v: number) =>
        high > low
          ? Math.min(bins - 1, Math.floor(((v - low) / (high - low)) * bins))
          : 0;
      const heights = new Array<number>(bins).fill(0);
      for (const v of x) heights[slot(v)]++;
      const histogram = (spans: Span[], tags: number[]) => ({
        title: `${axis(j)}에 눌러 모은 점의 수`,
        values: heights,
        labels: heights.map((_, b) => {
          const q = spans.findIndex(
            ([s, e]) => slot(x[s]) <= b && b <= slot(x[e - 1]),
          );
          return q < 0 ? NOISE : tags[q];
        }),
      });
      const inBox = ([s, e]: Span) =>
        box.sides.map((side, q) => (q === j ? [x[s], x[e - 1]] : side));
      const others = waiting.slice(g + 1);
      say(
        "dimension",
        "press",
        boxes.length > 1 || j
          ? `${g + 1}번째 상자 안의 점 ${x.length}개를 ${axis(j)}에 눌러 모읍니다.`
          : `모든 점을 ${axis(j)}에 눌러 모읍니다.`,
        { focus: j ? ids : [] },
        {
          bars: histogram([], []),
          cells: [...done, ...waiting.slice(g)],
        },
      );
      const tag = (q: number) => (q ? free + q - 1 : g),
        early = [...labels];
      const spans = unidip(x, alpha, pValue, (probe) => {
        tested++;
        const { span, p, found } = probe,
          chosen = ids.slice(...span);
        labels.splice(0, labels.length, ...early);
        // While intervals are still being found they are named in the order of discovery.
        found.forEach(([s, e], q) => {
          for (const i of ids.slice(s, e)) labels[i] = tag(q);
        });
        const text = {
          zoom: `봉우리가 여럿입니다. 가장 가파르게 몰린 구간의 점 ${chosen.length}개로 좁힙니다.`,
          found: `구간 안에 봉우리가 하나뿐이라 점 ${chosen.length}개를 한 군집으로 잡습니다.`,
          more: `이 구간 바깥에도 봉우리가 있어 남은 점 ${chosen.length}개를 다시 살핍니다.`,
          none: `바깥쪽 점 ${chosen.length}개에는 다른 봉우리가 없습니다.`,
        }[probe.kind];
        say(
          probe.kind === "found" ? "extract" : "test",
          probe.kind,
          text,
          { labels: [...labels], focus: chosen },
          {
            bars: histogram(
              found,
              found.map((_, q) => tag(q)),
            ),
            cells: [
              ...done,
              ...found.map((s, q) => cell(inBox(s), tag(q))),
              ...(probe.kind === "found" ? [] : [cell(inBox(span))]),
              ...others,
            ],
            facts: { "딥 검정 p값": p, "검정 횟수": tested },
          },
        );
      });
      labels.splice(0, labels.length, ...early);
      for (const i of ids) labels[i] = NOISE;
      spans.forEach((span, q) => {
        const own = ids.slice(...span);
        for (const i of own) labels[i] = tag(q);
        next.push({ ids: own, sides: inBox(span) });
        done.push(cell(inBox(span), tag(q)));
      });
      say(
        "split",
        "close",
        `${axis(j)}에서 구간 ${spans.length}개를 얻고, 나머지 점 ${labels.filter((l, i) => l < 0 && early[i] !== NOISE).length}개는 노이즈로 둡니다.`,
        { labels: [...labels], focus: [] },
        {
          bars: histogram(
            spans,
            spans.map((_, q) => tag(q)),
          ),
          cells: [...done, ...others],
        },
      );
      free += Math.max(0, spans.length - 1);
    });
    // The box that keeps the name g must come first, so labels and order agree.
    boxes = next.sort((a, b) => labels[a.ids[0]] - labels[b.ids[0]]);
    const compact = compactLabels(boxes.map((b) => labels[b.ids[0]]));
    boxes.forEach((b, q) => b.ids.forEach((i) => (labels[i] = compact[q])));
  }
  say(
    "finish",
    "done",
    `상자 ${boxes.length}개가 군집이고, 상자 밖은 노이즈입니다.`,
    { labels: [...labels], focus: [] },
    { cells: boxes.map((b, q) => cell(b.sides, q)) },
    { clusters: boxes.length, noise: labels.filter((l) => l < 0).length },
  );
};
