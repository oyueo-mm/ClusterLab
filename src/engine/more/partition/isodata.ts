/**
 * ISODATA: Ball & Hall (1965), ISODATA, a novel method of data analysis and pattern
 * classification, SRI. The rules follow the usual textbook statement (Tou & Gonzalez
 * 1974): assign, drop small clusters, average, then split wide clusters or merge
 * close ones. K is the number the user wishes for; the result may differ from it.
 *
 * Fixed here: starts from K random rows, split offset γ = 0.5 standard deviations,
 * at most two merges a pass. Rows of a dropped cluster go to the nearest remaining
 * one at once. Stops early after two passes (one that may split, one that may merge)
 * without any change, in addition to the pass limit.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { dist, narrator, projector, rowsOf, wholeK } from "../kit";
import { means } from "../centroid/common";
import { randomRows } from "../mixture/common";
import { closeGaps, firstPass, members } from "./common";

const GAMMA = 0.5,
  MERGES = 2;
interface Cluster {
  id: number;
  center: number[];
}
export const isodata: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    wished = wholeK(o, n),
    place = projector(points, rows),
    say = narrator(r);
  if (!(o.threshold > 0 && o.epsilon >= 0))
    throw new Error("분할 기준은 0보다 크고 병합 거리는 0 이상이어야 합니다.");
  const seeds = randomRows(rows, wished, o.seed);
  let clusters: Cluster[] = seeds.map((i, id) => ({ id, center: rows[i] })),
    labels = rows.map(() => -2);
  const freeId = () => {
    let id = 0;
    while (clusters.some((c) => c.id === id)) id++;
    return id;
  };
  const drawn = () =>
    clusters.map((c) => ({ ...place(c.center), id: c.id, label: c.id }));
  const assign = () =>
    rows.map((row) => {
      let best = clusters[0],
        near = Infinity;
      for (const c of clusters) {
        const d = dist(row, c.center);
        if (d < near) {
          near = d;
          best = c;
        }
      }
      return best.id;
    });
  const facts = (pass: number) => ({
    회차: pass,
    "바라는 군집 수": wished,
    "지금 군집 수": clusters.length,
  });
  say(
    "initialize",
    "seed",
    `점 ${seeds.length}개를 무작위로 골라 첫 중심으로 삼습니다.`,
    { centers: drawn(), focus: seeds },
    { facts: facts(0) },
  );
  let quiet = 0,
    finished = false;
  for (let pass = 1; pass <= o.iterations && !finished; pass++) {
    const before = labels;
    labels = assign();
    if (pass === 1)
      firstPass(labels, (labels, batch) =>
        say("assign", "assign", "점을 가장 가까운 중심에 넣습니다.", {
          labels,
          focus: batch,
        }),
      );
    const moved = labels.filter((l, i) => l !== before[i]).length;
    if (pass > 1)
      say(
        "assign",
        "assign",
        moved
          ? `${pass}회차: 점을 다시 배정합니다. ${moved}개가 바뀝니다.`
          : `${pass}회차: 바뀌는 점이 없습니다.`,
        { labels, focus: [] },
        { curves: [], facts: facts(pass) },
      );
    // Drop clusters that are too small, but never the last one.
    const sizes = new Map(
      clusters.map((c) => [c.id, members(labels, c.id).length]),
    );
    const small = clusters
      .filter((c) => sizes.get(c.id)! < o.minSize)
      .sort((a, b) => sizes.get(a.id)! - sizes.get(b.id)!)
      .slice(0, clusters.length - 1);
    if (small.length) {
      const focus = labels.flatMap((l, i) =>
        small.some((c) => c.id === l) ? [i] : [],
      );
      clusters = clusters.filter((c) => !small.includes(c));
      labels = assign();
      say(
        "prune",
        "discard",
        `점이 ${o.minSize}개보다 적은 군집 ${small.length}개를 없애고 이웃 군집에 넘깁니다.`,
        { labels, centers: drawn(), focus },
        { facts: facts(pass) },
      );
    }
    const place0 = new Map(clusters.map((c, j) => [c.id, j]));
    const updated = means(
      rows,
      labels.map((l) => place0.get(l)!),
      clusters.map((c) => c.center),
    );
    clusters = clusters.map((c, j) => ({ ...c, center: updated[j] }));
    const own = clusters.map((c) => members(labels, c.id)),
      average = clusters.map(
        (c, j) =>
          own[j].reduce((s, i) => s + dist(rows[i], c.center), 0) /
          Math.max(1, own[j].length),
      ),
      overall = own.reduce((s, ids, j) => s + ids.length * average[j], 0) / n;
    // Standard deviation along every axis; the widest axis decides.
    const wide = clusters.map((c, j) => {
      let axis = 0,
        sigma = -1;
      c.center.forEach((m, a) => {
        const s = Math.sqrt(
          own[j].reduce((t, i) => t + (rows[i][a] - m) ** 2, 0) /
            Math.max(1, own[j].length),
        );
        if (s > sigma) {
          sigma = s;
          axis = a;
        }
      });
      return { axis, sigma };
    });
    say(
      "move",
      "mean",
      `중심을 평균으로 옮기고 군집마다 퍼진 정도를 잽니다. 평균 거리 ${overall.toFixed(3)}`,
      {
        centers: drawn(),
        focus: [],
        metric: [...r.state.metric, overall],
        metricName: "중심까지의 평균 거리",
      },
      {
        facts: facts(pass),
        bars: {
          title: "군집마다 가장 넓은 축의 표준편차",
          values: wide.map((w) => w.sigma),
          labels: clusters.map((c) => c.id),
          threshold: o.threshold,
        },
        table: {
          title: "군집 상태",
          columns: ["군집", "점 수", "평균 거리", "최대 표준편차"],
          rows: clusters.map((c, j) => [
            c.id + 1,
            own[j].length,
            average[j],
            wide[j].sigma,
          ]),
        },
        curves: clusters.map((c, j) => ({
          label: c.id,
          points: [-1, 1].map((side): Point =>
            place(
              c.center.map((v, a) =>
                a === wide[j].axis ? v + side * wide[j].sigma : v,
              ),
            ),
          ),
        })),
      },
    );
    const last = pass === o.iterations;
    const count = clusters.length,
      few = count <= wished / 2;
    let changed = false;
    if (!last && (few || (pass % 2 === 1 && count < 2 * wished))) {
      const parents = clusters.filter(
        (_, j) =>
          wide[j].sigma > o.threshold &&
          ((average[j] > overall && own[j].length > 2 * (o.minSize + 1)) ||
            few),
      );
      for (const parent of parents) {
        const { axis, sigma } = wide[place0.get(parent.id)!],
          id = freeId();
        const at = (side: number) =>
          parent.center.map((v, a) =>
            a === axis ? v + side * GAMMA * sigma : v,
          );
        clusters = [
          ...clusters.filter((c) => c !== parent),
          { id: parent.id, center: at(-1) },
          { id, center: at(1) },
        ].sort((a, b) => a.id - b.id);
        const ids = own[place0.get(parent.id)!];
        const two = [at(-1), at(1)];
        labels = [...labels];
        for (const i of ids)
          labels[i] =
            dist(rows[i], two[1]) < dist(rows[i], two[0]) ? id : parent.id;
        changed = true;
        say(
          "split",
          "split",
          `한 군집이 표준편차 ${sigma.toFixed(3)}로 너무 넓어 둘로 나눕니다.`,
          { labels, centers: drawn(), focus: ids },
          { facts: facts(pass), curves: [] },
        );
      }
    }
    if (!last && !changed) {
      const pairs = clusters
        .flatMap((a, i) =>
          clusters
            .slice(i + 1)
            .map((b) => ({ a, b, d: dist(a.center, b.center) })),
        )
        .filter((p) => p.d < o.epsilon)
        .sort((x, y) => x.d - y.d || x.a.id - y.a.id || x.b.id - y.b.id);
      const used = new Set<number>();
      let merges = 0;
      for (const { a, b, d } of pairs) {
        if (merges === MERGES) break;
        if (used.has(a.id) || used.has(b.id)) continue;
        used.add(a.id).add(b.id);
        merges++;
        const x = members(labels, a.id),
          y = members(labels, b.id),
          total = Math.max(1, x.length + y.length),
          into = x.length >= y.length ? a : b,
          gone = into === a ? b : a;
        const center = a.center.map(
          (v, j) => (x.length * v + y.length * b.center[j]) / total,
        );
        const line = {
          label: into.id,
          points: [place(a.center), place(b.center)],
        };
        clusters = clusters
          .filter((c) => c.id !== gone.id)
          .map((c) => (c.id === into.id ? { id: c.id, center } : c));
        labels = labels.map((l) => (l === gone.id ? into.id : l));
        changed = true;
        say(
          "merge",
          "merge",
          `두 중심의 거리가 ${d.toFixed(3)}뿐이라 한 군집으로 합칩니다.`,
          { labels, centers: drawn(), focus: [...x, ...y] },
          { facts: facts(pass), curves: [line] },
        );
      }
    }
    quiet = moved === 0 && !changed && !small.length ? quiet + 1 : 0;
    finished = quiet >= 2;
  }
  // The pass limit ends on an assignment, so labels and centers agree.
  const { kept, labels: final } = closeGaps(labels);
  clusters = kept.map((id, now) => ({
    id: now,
    center: clusters.find((c) => c.id === id)!.center,
  }));
  say(
    "finish",
    "done",
    finished
      ? `나눌 군집도 합칠 군집도 없습니다. 군집은 ${clusters.length}개입니다.`
      : `정한 횟수를 채워 끝냅니다. 군집은 ${clusters.length}개입니다.`,
    { labels: final, centers: drawn(), focus: [] },
    {
      curves: [],
      facts: { "바라는 군집 수": wished, "지금 군집 수": clusters.length },
    },
    { clusters: clusters.length },
  );
};
