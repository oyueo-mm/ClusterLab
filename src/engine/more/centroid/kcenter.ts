/**
 * K-Center by farthest-first traversal: Gonzalez (1985), Clustering to minimize
 * the maximum intercluster distance. The covering radius is at most twice optimal.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { dist, narrator, projector, rowsOf, wholeK } from "../kit";

export const kcenter: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    project = projector(points, rows),
    say = narrator(r);
  const chosen = [Math.floor(random(o.seed)() * n)];
  const near = rows.map((row) => dist(row, rows[chosen[0]]));
  let labels = rows.map(() => 0);
  const centers = () =>
    chosen.map((i, label) => ({ ...project(rows[i]), id: i, label }));
  const farthest = () =>
    near.reduce((best, d, i) => (d > near[best] ? i : best), 0);
  let radius = near[farthest()];
  const facts = () => ({ 대표점: chosen.length, "최대 반경": radius });
  say(
    "initialize",
    "seed",
    "첫 대표점을 하나 고릅니다.",
    { centers: centers(), labels, focus: [chosen[0]] },
    { facts: facts() },
  );
  while (chosen.length < k) {
    const next = farthest();
    if (!(near[next] > 0)) break;
    say(
      "distance",
      "farthest",
      `대표점에서 가장 먼 점을 찾습니다. 거리 ${near[next].toFixed(3)}`,
      { focus: [next] },
    );
    const label = chosen.push(next) - 1;
    labels = [...labels];
    rows.forEach((row, i) => {
      const d = dist(row, rows[next]);
      if (d < near[i]) {
        near[i] = d;
        labels[i] = label;
      }
    });
    radius = near[farthest()];
    say(
      "assign",
      "cover",
      `그 점을 ${label + 1}번째 대표점으로 삼고, 더 가까워진 점을 옮깁니다.`,
      {
        labels,
        centers: centers(),
        metric: [...r.state.metric, radius],
        metricName: "최대 반경",
      },
      { facts: facts() },
    );
  }
  say(
    "finish",
    "done",
    `모든 점이 대표점에서 ${radius.toFixed(3)} 안에 있습니다.`,
    { focus: [] },
    {},
    { radius },
  );
};
