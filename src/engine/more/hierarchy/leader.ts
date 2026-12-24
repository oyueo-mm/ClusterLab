/**
 * Leader algorithm: J. A. Hartigan (1975), Clustering Algorithms, chapter 3.
 * One pass in input order. A point joins the first leader within the threshold and
 * otherwise becomes a leader; leaders never move. "nearest" is the common variant
 * that compares every leader and takes the closest one within the threshold.
 */
import type { MoreEngine } from "../spec";
import { dist, narrator, projector, rowsOf } from "../kit";
import { thinned } from "./common";

export const leader: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    project = projector(points, rows),
    say = narrator(r),
    shown = thinned(n);
  if (!(o.threshold > 0)) throw new Error("임계 거리는 0보다 커야 합니다.");
  // The circle is drawn on the display; equal axes make it exact for 2D points.
  const radius =
    input && input.kind === "numeric" && !input.display ? 0 : o.threshold;
  const leaders: number[] = [],
    labels = [...r.state.labels];
  let compared = 0;
  const centers = () =>
    leaders.map((i, label) => ({ ...project(rows[i]), id: i, label }));
  for (let i = 0; i < n; i++) {
    let choice = -1,
      near = Infinity;
    for (let c = 0; c < leaders.length; c++) {
      const d = dist(rows[i], rows[leaders[c]]);
      compared++;
      if (d <= o.threshold && d < near) {
        near = d;
        choice = c;
        if (o.selection !== "nearest") break;
      }
    }
    const isNew = choice < 0;
    if (isNew) choice = leaders.push(i) - 1;
    labels[i] = choice;
    if (!isNew && !shown(i)) continue;
    say(
      isNew ? "prototype" : "assign",
      isNew ? "new-leader" : "follow",
      isNew
        ? leaders.length === 1
          ? "첫 점이 첫 리더가 됩니다."
          : `임계 거리 안에 리더가 없어 이 점이 ${leaders.length}번째 리더가 됩니다.`
        : `${choice + 1}번째 리더를 따릅니다. 거리 ${near.toFixed(3)}`,
      {
        labels,
        focus: isNew ? [i] : [leaders[choice], i],
        radius,
        centers: centers(),
        edges: isNew ? [] : [{ a: leaders[choice], b: i, weight: near }],
      },
      {
        facts: {
          "읽은 점": i + 1,
          리더: leaders.length,
          "거리 계산": compared,
        },
      },
    );
  }
  say(
    "finish",
    "done",
    `한 번 훑어 리더 ${leaders.length}개를 얻었습니다. 거리 계산 ${compared}번`,
    { labels, focus: [], edges: [], radius: 0 },
    {},
    { clusters: leaders.length, comparisons: compared },
  );
};
