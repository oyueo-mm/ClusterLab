/**
 * Canopy clustering: A. McCallum, K. Nigam, L. H. Ungar (2000), Efficient Clustering
 * of High-Dimensional Data Sets with Application to Reference Matching. KDD 2000.
 * The canopy stage: pick a remaining point, put every point within T1 in its canopy and
 * take the points within T2 off the list. Euclidean distance stands in for the cheap
 * metric, and the second stage (an exact method restricted to shared canopies) is not
 * run; the share of pairs it would still have to compare is reported instead.
 * A centre is always its own closest centre, so no canopy ends up without a label.
 * For one colour per point the label is the closest canopy centre covering it.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { random } from "../../math";
import { thinned } from "./common";
import { dist, milestone, narrator, projector, rowsOf } from "../kit";

const ring = (c: Point, radius: number): Point[] =>
  Array.from({ length: 41 }, (_, i) => ({
    x: c.x + radius * Math.cos((i * Math.PI) / 20),
    y: c.y + radius * Math.sin((i * Math.PI) / 20),
  }));
export const canopy: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    loose = o.upperThreshold,
    tight = o.threshold,
    project = projector(points, rows),
    say = narrator(r),
    rng = random(o.seed);
  if (!(tight > 0) || !(loose > tight))
    throw new Error("바깥 거리 T1은 안쪽 거리 T2보다 커야 합니다.");
  const flat = !(input && input.kind === "numeric" && !input.display);
  const remaining = rows.map((_, i) => i),
    centers: number[] = [],
    covers: number[][] = rows.map(() => []),
    near = rows.map(() => Infinity),
    labels = [...r.state.labels],
    canopies: number[][] = [];
  /** Equal parts of every canopy holding the point; drawn as mixed colours. */
  const shares = () =>
    covers.map((c) => {
      const row = Array(Math.max(...c) + 1).fill(0) as number[];
      for (const j of c) row[j] = 1 / c.length;
      return row;
    });
  const overlap = () => covers.filter((c) => c.length > 1).length;
  const marks = () =>
    centers.map((i, label) => ({ ...project(rows[i]), id: i, label }));
  let left = remaining;
  say(
    "initialize",
    "start",
    `점 ${n}개를 모두 후보 목록에 올립니다.`,
    {},
    { facts: { "남은 후보": n, 캐노피: 0 } },
  );
  while (left.length) {
    const c = left[Math.floor(rng() * left.length)],
      label = centers.push(c) - 1,
      d = rows.map((row) => dist(row, rows[c])),
      inside: number[] = [];
    const detail = milestone(label + 1, 24);
    const at = project(rows[c]);
    const older = centers
      .slice(0, -1)
      .map((i, l) => ({ points: ring(project(rows[i]), loose), label: l }));
    if (detail)
      say(
        "prototype",
        "center",
        `남은 후보 ${left.length}개 가운데 하나를 ${label + 1}번째 중심으로 뽑습니다.`,
        { focus: [c], centers: marks() },
        {
          curves: flat
            ? [
                ...older,
                { points: ring(at, loose), label },
                { points: ring(at, tight), label, dashed: true },
              ]
            : [],
        },
      );
    // The first canopies are filled in visible slices of the same scan.
    const slice = thinned(n, label < 8 ? 5 : 1);
    d.forEach((v, i) => {
      if (v <= loose) {
        inside.push(i);
        covers[i].push(label);
        if (v < near[i]) {
          near[i] = v;
          labels[i] = label;
        }
      }
      if (!detail || !slice(i)) return;
      say(
        "assign",
        "loose",
        i < n - 1
          ? `점을 차례로 재며 바깥 원 안이면 담습니다. 지금까지 ${inside.length}개`
          : `바깥 원 안의 점 ${inside.length}개가 이 캐노피에 들었습니다.`,
        { labels, focus: inside },
        {
          facts: {
            "남은 후보": left.length,
            캐노피: label + 1,
            "겹친 점": overlap(),
          },
        },
      );
    });
    canopies.push(inside);
    const before = left.length;
    left = left.filter((i) => d[i] > tight);
    if (detail)
      say(
        "prune",
        "tight",
        `안쪽 원 안의 후보 ${before - left.length}개를 목록에서 뺍니다.`,
        { focus: left },
        {
          facts: {
            "남은 후보": left.length,
            캐노피: label + 1,
            "겹친 점": overlap(),
          },
        },
      );
  }
  let pairs = 0;
  const seen = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    seen.fill(0);
    for (const c of covers[i]) for (const j of canopies[c]) seen[j] = 1;
    for (let j = 0; j < i; j++) pairs += seen[j];
  }
  const share = (100 * pairs) / ((n * (n - 1)) / 2);
  say(
    "finish",
    "done",
    `캐노피 ${centers.length}개, 겹친 점 ${overlap()}개입니다. 정밀 거리는 전체 쌍의 ${share.toFixed(0)}%만 재면 됩니다.`,
    {
      labels,
      focus: [],
      centers: marks(),
      responsibilities: shares(),
    },
    {
      curves: flat
        ? centers.map((i, l) => ({
            points: ring(project(rows[i]), loose),
            label: l,
          }))
        : [],
      facts: {
        캐노피: centers.length,
        "겹친 점": overlap(),
        "비교할 쌍 %": share,
      },
      table: {
        title: "캐노피",
        columns: ["캐노피", "담은 점", "다른 곳과 겹친 점"],
        rows: canopies.map((ids, i) => [
          i + 1,
          ids.length,
          ids.filter((j) => covers[j].length > 1).length,
        ]),
      },
    },
    { canopies: centers.length, overlap: overlap() },
  );
};
