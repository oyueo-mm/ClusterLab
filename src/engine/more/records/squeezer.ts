/**
 * Squeezer: Z. He, X. Xu & S. Deng (2002), Squeezer: An Efficient Algorithm for
 * Clustering Categorical Data. J. Comput. Sci. & Technol. 17(5), 611–624.
 * One pass. A cluster is kept as the count of every attribute value; a record joins the
 * most similar cluster, or founds a new one when no similarity reaches the threshold.
 * Sim(C, t) = Σ_i Sup(t_i) / Σ_{a in C_i} Sup(a), all attribute weights equal to 1.
 * Not included: d-Squeezer (summaries on disk) and the removal of small clusters.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { narrator, shuffle } from "../kit";
import { pacer } from "../density/common";
import { membersOf, namesOf, recordsOf, typicalTable } from "./common";

export interface Summary {
  size: number;
  counts: Map<string, number>[];
}
export const summaryOf = (row: string[]): Summary => ({
  size: 1,
  counts: row.map((v) => new Map([[v, 1]])),
});
export function addRecord(c: Summary, row: string[]) {
  c.size++;
  row.forEach((v, j) => c.counts[j].set(v, (c.counts[j].get(v) ?? 0) + 1));
}
/** Every record fills every attribute, so each denominator is the cluster size. */
export const similarity = (c: Summary, row: string[]) =>
  row.reduce((s, v, j) => s + (c.counts[j].get(v) ?? 0) / c.size, 0);

export const squeezer: MoreEngine = (points, o, r, input) => {
  const rows = recordsOf(points, input),
    n = rows.length,
    m = rows[0].length,
    names = namesOf(m, input),
    s = o.threshold,
    say = narrator(r);
  if (!Number.isFinite(s) || s < 0)
    throw new Error("유사도 기준은 0 이상이어야 합니다.");
  const inOrder = rows.map((_, i) => i),
    order =
      o.selection === "shuffle" ? shuffle(inOrder, random(o.seed)) : inOrder;
  const clusters: Summary[] = [],
    labels = rows.map(() => -2),
    shown = pacer(n, 90, 8);
  say(
    "initialize",
    "start",
    `기록 ${n}개를 한 번만 읽습니다. 닮음은 0에서 ${m} 사이입니다.`,
    { labels },
    { facts: { "읽은 기록": 0, 군집: 0, "유사도 기준": s } },
  );
  order.forEach((i, step) => {
    const sims = clusters.map((c) => similarity(c, rows[i]));
    let best = 0;
    sims.forEach((v, c) => {
      if (v > sims[best]) best = c;
    });
    const joins = sims.length > 0 && sims[best] >= s,
      visible = shown(step) || (!joins && n <= 300),
      facts = {
        "읽은 기록": step + 1,
        군집: clusters.length,
        "유사도 기준": s,
      },
      bars = {
        title: "이 기록과 군집마다의 닮음",
        values: sims,
        labels: sims.map((_, c) => c),
        threshold: s,
      };
    if (visible && sims.length && (step < 8 || !joins))
      say(
        "distance",
        "compare",
        `${step + 1}번째 기록과 가장 닮은 군집은 ${best + 1}번입니다. 닮음 ${sims[best].toFixed(2)}`,
        { focus: [i] },
        { facts, bars },
      );
    if (joins) addRecord(clusters[best], rows[i]);
    else {
      best = clusters.length;
      clusters.push(summaryOf(rows[i]));
    }
    labels[i] = best;
    if (visible)
      say(
        joins ? "assign" : "expand",
        joins ? "join" : "create",
        joins
          ? `기준 이상으로 닮아 ${best + 1}번 군집에 넣고 값의 개수를 고칩니다. 닮음 ${sims[best].toFixed(2)}`
          : step
            ? `기준에 닿는 군집이 없어 ${best + 1}번 군집을 새로 만듭니다.`
            : "첫 기록으로 군집 하나를 만듭니다.",
        { labels, focus: [i] },
        { facts: { ...facts, 군집: clusters.length }, bars },
      );
  });
  say(
    "finish",
    "done",
    `한 번 읽어 군집 ${clusters.length}개를 만들었습니다.`,
    { labels, focus: [] },
    { bars: undefined, table: typicalTable(rows, membersOf(labels), names) },
    { clusters: clusters.length },
  );
};
