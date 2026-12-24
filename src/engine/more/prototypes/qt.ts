/**
 * QT (quality threshold) clustering: Heyer, Kruglyak & Yooseph (1999), Exploring
 * Expression Data, Genome Research 9(11), procedure QT_Clust. From every remaining row
 * a candidate cluster grows by the row that keeps its diameter smallest, as long as the
 * diameter stays within d. The largest candidate becomes a cluster, its rows are taken
 * away, and all candidates are built again.
 * Written from the description of the procedure; the stochastic variant `qtclust` of the
 * R package flexclust was read for comparison and works differently.
 * Different here: Euclidean distance instead of the jackknife correlation of the paper.
 * A candidate that lost no row would grow in exactly the same way again, so only the
 * others are rebuilt; the result is unchanged. Rows left when the largest candidate has
 * fewer than `minSize` rows are noise. Ties go to the first row.
 */
import type { MoreEngine } from "../spec";
import { dist, narrator, NOISE, rowsOf, UNSEEN } from "../kit";
import { hull } from "./common";

export interface Candidate {
  members: number[];
  diameter: number;
}
/** Grows one candidate from `seed` among the rows with `free[i]`. */
export function grow(
  far: Float64Array[],
  free: boolean[],
  seed: number,
  limit: number,
): Candidate {
  const members = [seed],
    // Largest distance from each open row to the present members.
    reach = new Map<number, number>();
  let diameter = 0;
  free.forEach((open, i) => {
    if (open && i !== seed && far[seed][i] <= limit) reach.set(i, far[seed][i]);
  });
  while (reach.size) {
    let pick = -1,
      least = Infinity;
    for (const [i, v] of reach)
      if (v < least) {
        least = v;
        pick = i;
      }
    members.push(pick);
    diameter = Math.max(diameter, least);
    reach.delete(pick);
    for (const [i, v] of reach) {
      const next = Math.max(v, far[pick][i]);
      if (next > limit) reach.delete(i);
      else reach.set(i, next);
    }
  }
  return { members, diameter };
}
export const qtClustering: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    limit = o.epsilon,
    least = Math.max(1, o.minSize);
  if (!(limit >= 0)) throw new Error("지름의 한도는 0 이상이어야 합니다.");
  const far = rows.map((a) => Float64Array.from(rows, (b) => dist(a, b))),
    free = rows.map(() => true),
    say = narrator(r),
    candidates: (Candidate | undefined)[] = rows.map(() => undefined);
  let labels = rows.map(() => UNSEEN);
  const found: Candidate[] = [];
  /** The two rows that set the diameter. */
  const widest = (members: number[]) => {
    let pair = [members[0], members[0]];
    for (const a of members)
      for (const b of members)
        if (far[a][b] > far[pair[0]][pair[1]]) pair = [a, b];
    return pair;
  };
  const outline = (members: number[], label?: number) => [
    { points: hull(members.map((i) => points[i])), label },
    { points: widest(members).map((i) => points[i]), label, dashed: true },
  ];
  const settled = () => found.flatMap((c, label) => outline(c.members, label));
  const bars = () => ({
    title: "점마다 키운 후보의 크기",
    values: candidates.map((c, i) => (free[i] ? (c?.members.length ?? 0) : 0)),
    labels: labels.map((l) => (l < 0 ? NOISE : l)),
    threshold: least,
  });
  say(
    "initialize",
    "open",
    `어느 두 점도 ${limit.toFixed(3)}보다 멀지 않은 무리만 군집으로 인정합니다.`,
    { labels },
    { facts: { "지름 한도": limit, 군집: 0, "남은 점": n } },
  );
  for (;;) {
    let best = -1,
      seen = 0;
    const records: { at: number; seen: number }[] = [];
    for (let i = 0; i < n; i++) {
      if (!free[i]) continue;
      seen++;
      if (!candidates[i]) {
        candidates[i] = grow(far, free, i, limit);
      }
      if (
        best < 0 ||
        candidates[i]!.members.length > candidates[best]!.members.length
      ) {
        best = i;
        records.push({ at: i, seen });
      }
    }
    if (best < 0) break;
    const winner = candidates[best]!,
      round = found.length + 1;
    // The first round in full; later ones show the best candidate only.
    const shown =
      round === 1
        ? records.length > 5
          ? [records[0], ...records.slice(-4)]
          : records
        : records.slice(-1);
    for (const { at, seen: position } of shown) {
      const c = candidates[at]!;
      say(
        "test",
        "candidate",
        round === 1
          ? position === 1
            ? `점 ${at + 1}번에서 키운 후보는 ${c.members.length}개입니다.`
            : `점 ${at + 1}번에서 키운 후보는 ${c.members.length}개로, 지금까지 살핀 ${position}개 가운데 가장 큽니다.`
          : `남은 점에서 후보를 다시 키웁니다. 가장 큰 후보는 점 ${at + 1}번에서 시작한 ${c.members.length}개입니다.`,
        { focus: c.members },
        {
          curves: [...settled(), ...outline(c.members)],
          bars: bars(),
        },
      );
    }
    if (winner.members.length < least) {
      say(
        "prune",
        "small",
        `가장 큰 후보도 ${winner.members.length}개라 최소 크기 ${least}에 못 미칩니다.`,
        { focus: winner.members },
        { curves: [...settled(), ...outline(winner.members)] },
      );
      break;
    }
    if (round === 1) {
      const size = winner.members.length;
      for (const upto of [...new Set([1, 2, 3, 4, 6, 9, 14, 21, 32, 48, size])])
        if (upto <= size) {
          const part = winner.members.slice(0, upto),
            [a, b] = widest(part),
            width = far[a][b];
          say(
            "expand",
            "grow",
            upto === 1
              ? `이 후보가 자란 과정을 봅니다. 점 ${best + 1}번에서 시작합니다.`
              : `지름이 가장 조금 늘어나는 점을 하나씩 더합니다. ${upto}개, 지름 ${width.toFixed(3)}`,
            { focus: part },
            { curves: outline(part) },
          );
        }
    }
    const label = found.push(winner) - 1,
      taken = new Set(winner.members);
    labels = labels.map((l, i) => (taken.has(i) ? label : l));
    for (const i of taken) free[i] = false;
    candidates.forEach((c, i) => {
      if (c && (taken.has(i) || c.members.some((m) => taken.has(m))))
        candidates[i] = undefined;
    });
    const left = free.filter(Boolean).length,
      again = free.filter((open, i) => open && !candidates[i]).length;
    say(
      "extract",
      "take",
      `${label + 1}번째 군집으로 점 ${taken.size}개를 떼어 냅니다. 지름 ${winner.diameter.toFixed(3)}`,
      {
        labels,
        focus: [],
        metric: [...r.state.metric, taken.size],
        metricName: "떼어 낸 군집의 크기",
      },
      {
        curves: settled(),
        bars: bars(),
        facts: {
          "지름 한도": limit,
          군집: found.length,
          "남은 점": left,
          "다시 키울 후보": again,
        },
      },
    );
  }
  const noise = labels.filter((l) => l < 0).length;
  if (noise) labels = labels.map((l) => (l < 0 ? NOISE : l));
  say(
    "finish",
    "done",
    `군집 ${found.length}개를 떼어 냈고 점 ${noise}개는 어디에도 들지 않습니다.`,
    { labels, focus: [] },
    {
      curves: settled(),
      bars: {
        ...bars(),
        values: found.map((c) => c.members.length),
        labels: found.map((_, j) => j),
        title: "군집의 크기",
      },
    },
    { clusters: found.length, noise },
  );
};
