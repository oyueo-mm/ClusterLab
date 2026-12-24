/**
 * DBSTREAM: M. Hahsler & M. Bolaños (2016), Clustering Data Streams Based on Shared
 * Density between Micro-Clusters. IEEE TKDE 28(6), 1449–1461.
 * A point feeds every micro-cluster within r and pulls their centres towards itself, unless
 * two would come closer than 0.9 r. Points that fall into two micro-clusters at once are
 * counted as shared density. Weights fade by 2^(−λt); weak entries are removed every gap.
 * Strong micro-clusters whose shared density is at least α of their mean weight are joined.
 * The behaviour follows the reference implementation in the R package `stream`.
 * Omitted: Manhattan and maximum distance, a requested number of macro-clusters and the
 * minimum macro weight. The macro-clusters are also computed on the way, for display.
 */
import type { MoreEngine } from "../spec";
import { compactLabels, disjoint, dist, narrator, NOISE, UNSEEN } from "../kit";
import {
  keepNumbers,
  pacer,
  positive,
  streamOf,
  whole,
} from "../density/common";
import { ringMaker } from "./common";

export interface MicroCluster {
  id: number;
  weight: number;
  centre: number[];
  seen: number;
}
export class SharedDensityModel {
  micros: MicroCluster[] = [];
  /** Shared weight by "low id:high id". */
  shared = new Map<
    string,
    { a: number; b: number; weight: number; seen: number }
  >();
  private nextId = 1;
  private checked = 0;
  readonly weakest: number;
  readonly fade: number;
  constructor(
    readonly radius: number,
    readonly lambda: number,
    readonly gap: number,
    readonly alpha: number,
  ) {
    this.fade = 2 ** -lambda;
    this.weakest = this.fade ** gap;
  }
  weightAt(e: { weight: number; seen: number }, time: number) {
    return e.weight * this.fade ** (time - e.seen);
  }
  /** Removes what stayed too light; runs when `time` reaches a multiple of the gap. */
  clean(time: number): number[] {
    const turn = Math.floor(time / this.gap);
    if (turn === this.checked || this.lambda === 0) return [];
    this.checked = turn;
    const gone = new Set(
      this.micros
        .filter((m) => this.weightAt(m, time) <= this.weakest)
        .map((m) => m.id),
    );
    this.micros = this.micros.filter((m) => !gone.has(m.id));
    for (const [key, s] of this.shared)
      if (
        gone.has(s.a) ||
        gone.has(s.b) ||
        this.weightAt(s, time) < this.weakest * this.alpha
      )
        this.shared.delete(key);
    return [...gone];
  }
  insert(row: number[], time: number) {
    const inside = this.micros
      .map((m) => ({ m, d: dist(row, m.centre) }))
      .filter((v) => v.d <= this.radius);
    if (!inside.length) {
      const m = { id: this.nextId++, weight: 1, centre: [...row], seen: time };
      this.micros.push(m);
      return { id: m.id, fresh: true, moved: false, touched: 1 };
    }
    const next = inside.map(({ m, d }) => {
      // Gaussian neighbourhood: the radius is three standard deviations.
      const pull = Math.exp(-(((3 * d) / this.radius) ** 2) / 2);
      return m.centre.map((v, j) => v + pull * (row[j] - v));
    });
    const moved = next.every((a, i) =>
      next.every((b, j) => j <= i || dist(a, b) >= 0.9 * this.radius),
    );
    inside.forEach(({ m }, i) => {
      m.weight = this.weightAt(m, time) + 1;
      m.seen = time;
      if (moved) m.centre = next[i];
    });
    for (let i = 0; i < inside.length; i++)
      for (let j = i + 1; j < inside.length; j++) {
        const a = inside[i].m.id,
          b = inside[j].m.id,
          key = `${a}:${b}`,
          old = this.shared.get(key);
        this.shared.set(key, {
          a,
          b,
          weight: (old ? this.weightAt(old, time) : 0) + 1,
          seen: time,
        });
      }
    return {
      id: inside.reduce((a, b) => (b.d < a.d ? b : a)).m.id,
      fresh: false,
      moved,
      touched: inside.length,
    };
  }
  /** Strong micro-clusters joined through enough shared density. */
  macro(time: number, strong: number) {
    const live = this.micros.filter((m) => this.weightAt(m, time) >= strong),
      at = new Map(live.map((m, i) => [m.id, i])),
      sets = disjoint(live.length),
      links: { a: MicroCluster; b: MicroCluster; share: number }[] = [];
    for (const s of this.shared.values()) {
      const i = at.get(s.a),
        j = at.get(s.b);
      if (i === undefined || j === undefined) continue;
      const share =
        this.weightAt(s, time) /
        ((this.weightAt(live[i], time) + this.weightAt(live[j], time)) / 2);
      if (share < this.alpha) continue;
      links.push({ a: live[i], b: live[j], share });
      sets.union(i, j);
    }
    const group = compactLabels(live.map((_, i) => sets.find(i)));
    return { live, group, links };
  }
}
export const dbstream: MoreEngine = (points, o, r, input) => {
  const { rows, times, project } = streamOf(points, input),
    n = rows.length,
    radius = positive(o.epsilon, "반지름"),
    strong = o.minWeight,
    ring = ringMaker(points, rows, project),
    say = narrator(r);
  if (!(o.decayRate >= 0) || !Number.isFinite(o.decayRate))
    throw new Error("감쇠율은 0 이상이어야 합니다.");
  if (!(o.alpha > 0 && o.alpha <= 1))
    throw new Error("공유 밀도 기준은 0보다 크고 1 이하여야 합니다.");
  const model = new SharedDensityModel(
      radius,
      o.decayRate,
      whole(o.maxAge, 1, "정리 간격"),
      o.alpha,
    ),
    clock = times.map((t) => t - times[0] + 1),
    owner: number[] = [];
  let labels = rows.map(() => UNSEEN),
    names = new Map<number, number>(),
    links: { a: MicroCluster; b: MicroCluster }[] = [],
    count = 0;
  const regroup = (time: number, read: number) => {
    const found = model.macro(time, strong);
    links = found.links;
    const groups: number[][] = [];
    found.group.forEach((g, i) => (groups[g] ??= []).push(found.live[i].id));
    const kept = keepNumbers(
      groups.map((ids) => {
        const own = new Set(ids);
        return labels.filter((_, i) => i < read && own.has(owner[i]));
      }),
    );
    names = new Map(found.live.map((m, i) => [m.id, kept[found.group[i]]]));
    count = groups.length;
    labels = rows.map((_, i) =>
      i < read ? (names.get(owner[i]) ?? NOISE) : UNSEEN,
    );
  };
  const view = (time: number) => ({
    curves: [
      ...model.micros.map((m) => ({
        points: ring(m.centre, radius),
        label: names.get(m.id),
        dashed: !names.has(m.id),
      })),
      ...links.map(({ a, b }) => ({
        points: [project(a.centre), project(b.centre)],
        label: names.get(a.id),
      })),
    ],
    facts: {
      시각: times[0] + time - 1,
      미소군집: model.micros.length,
      "강한 미소군집": names.size,
      "공유 밀도 연결": links.length,
      군집: count,
    },
  });
  say(
    "initialize",
    "start",
    `반지름 ${radius}의 미소군집으로 요약하고, 겹친 자리에 온 점을 따로 셉니다.`,
    { labels },
  );
  const shown = pacer(n, 100, 8);
  rows.forEach((row, i) => {
    const time = clock[i],
      gone = model.clean(time);
    if (gone.length) {
      regroup(time, i);
      say(
        "prune",
        "clean",
        `오래 점을 받지 못한 미소군집 ${gone.length}개를 지웁니다.`,
        { labels, focus: [] },
        view(time),
      );
    }
    const done = model.insert(row, time),
      before = count;
    owner[i] = done.id;
    regroup(time, i + 1);
    const changed = count !== before && n <= 400;
    if (shown(i) || changed)
      say(
        done.fresh ? "expand" : done.touched > 1 ? "connect" : "insert",
        done.fresh ? "create" : done.touched > 1 ? "share" : "absorb",
        done.fresh
          ? `${i + 1}번째 점 둘레에 미소군집이 없어 새로 만듭니다.`
          : done.touched > 1
            ? `${i + 1}번째 점이 미소군집 ${done.touched}개가 겹친 곳에 와서 공유 밀도를 올립니다.`
            : `${i + 1}번째 점을 미소군집에 더하고 중심을 그쪽으로 당깁니다.`,
        { labels, focus: [i] },
        view(time),
      );
  });
  const end = clock[n - 1],
    plain = compactLabels(labels),
    rename = new Map(labels.map((l, i) => [l, plain[i]]));
  labels = plain;
  const clusters = new Set(plain.filter((l) => l >= 0)).size;
  // A strong micro-cluster can outlive every point that chose it as the nearest.
  for (const [id, l] of names) {
    if (!rename.has(l)) rename.set(l, rename.size + n);
    names.set(id, rename.get(l)!);
  }
  say(
    "finish",
    "done",
    `공유 밀도로 이어진 군집은 ${clusters}개입니다. 약한 미소군집의 점은 노이즈로 둡니다.`,
    { labels, focus: [] },
    view(end),
    { clusters, micro: model.micros.length },
  );
};
