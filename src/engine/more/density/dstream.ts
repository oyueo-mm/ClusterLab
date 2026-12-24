/**
 * D-Stream: Chen & Tu (2007), Density-Based Clustering for Real-Time Stream Data.
 * Grid density fades by λ per time unit; grids are dense, transitional or sparse; every
 * `gap` the sporadic grids are marked and later removed, and grids are clustered.
 * Reduced: at each inspection the clusters are rebuilt from the same definition (connected
 * dense grids plus the transitional grids touching them) instead of the paper's incremental
 * adjustment, and the bounds of the space are read from the whole input beforehand.
 */
import type { MoreEngine } from "../spec";
import { compactLabels, narrator, NOISE, UNSEEN } from "../kit";
import { ndBounds } from "../../ndMath";
import { keepNumbers, pacer, streamOf, whole } from "./common";

export interface DensityGrid {
  key: string;
  index: number[];
  /** Density at time `seen`. */
  density: number;
  /** Last arrival; the paper's t_g. */
  seen: number;
  sporadic: boolean;
  /** Arrivals since the mark; a marked grid without any is removed. */
  fed: boolean;
  label: number;
}
export class DStreamModel {
  grids = new Map<string, DensityGrid>();
  readonly total: number;
  readonly dense: number;
  readonly sparse: number;
  readonly gap: number;
  /** The paper's t_m: when a grid was last removed as sporadic. */
  private removed = new Map<string, number>();
  constructor(
    readonly bins: number,
    readonly dims: number,
    readonly fade: number,
    readonly upper: number,
    readonly lower: number,
    readonly patience = 0.3,
  ) {
    if (!(fade > 0 && fade < 1))
      throw new Error("감쇠 계수는 0보다 크고 1보다 작아야 합니다.");
    if (!(lower > 0 && lower < 1 && upper > 1))
      throw new Error("하한 계수는 0과 1 사이, 상한 계수는 1보다 커야 합니다.");
    this.total = bins ** dims;
    if (!(this.total > upper) || !Number.isFinite(this.total))
      throw new Error("전체 칸 수가 상한 계수보다 많아야 합니다.");
    const share = 1 / (this.total * (1 - fade));
    this.dense = upper * share;
    this.sparse = lower * share;
    this.gap = Math.max(
      1,
      Math.floor(
        Math.log(
          Math.max(lower / upper, (this.total - upper) / (this.total - lower)),
        ) / Math.log(fade),
      ),
    );
  }
  densityAt(g: DensityGrid, time: number) {
    return g.density * this.fade ** (time - g.seen);
  }
  /** The least density a grid seen at t_g should have by now if data still came. */
  floor(seen: number, time: number) {
    return (
      (this.lower * (1 - this.fade ** (time - seen + 1))) /
      (this.total * (1 - this.fade))
    );
  }
  insert(index: number[], time: number) {
    const key = index.join(",");
    let g = this.grids.get(key);
    if (!g) {
      g = {
        key,
        index,
        density: 0,
        seen: time,
        sporadic: false,
        fed: false,
        label: NOISE,
      };
      this.grids.set(key, g);
    }
    g.density = this.densityAt(g, time) + 1;
    g.seen = time;
    g.fed = true;
    return g;
  }
  /** Removes grids marked last time that stayed empty, then marks sporadic ones. */
  inspect(time: number) {
    const gone: string[] = [];
    for (const g of [...this.grids.values()]) {
      if (g.sporadic && !g.fed) {
        this.grids.delete(g.key);
        this.removed.set(g.key, time);
        gone.push(g.key);
        continue;
      }
      const last = this.removed.get(g.key);
      g.sporadic =
        this.densityAt(g, time) < this.floor(g.seen, time) &&
        (last === undefined || time >= (1 + this.patience) * last);
      g.fed = false;
    }
    return gone;
  }
  neighbours(g: DensityGrid) {
    return g.index.flatMap((v, j) =>
      [v - 1, v + 1].flatMap((next) => {
        const other = this.grids.get(
          g.index.map((u, q) => (q === j ? next : u)).join(","),
        );
        return other ? [other] : [];
      }),
    );
  }
  /** Connected dense grids, with the transitional grids at their outside. */
  cluster(time: number) {
    const live = [...this.grids.values()],
      before = new Map(live.map((g) => [g.key, g.label])),
      level = new Map(live.map((g) => [g.key, this.densityAt(g, time)]));
    live.forEach((g) => (g.label = NOISE));
    const groups: DensityGrid[][] = [];
    for (const start of live) {
      if (start.label >= 0 || level.get(start.key)! < this.dense) continue;
      const group = [start];
      start.label = groups.length;
      for (let q = 0; q < group.length; q++)
        for (const other of this.neighbours(group[q]))
          if (other.label < 0 && level.get(other.key)! >= this.dense) {
            other.label = start.label;
            group.push(other);
          }
      groups.push(group);
    }
    for (const g of live) {
      const v = level.get(g.key)!;
      if (g.label >= 0 || v >= this.dense || v <= this.sparse) continue;
      // A transitional grid follows the largest neighbouring cluster.
      const best = this.neighbours(g)
        .filter((h) => h.label >= 0 && level.get(h.key)! >= this.dense)
        .reduce(
          (a, h) =>
            a < 0 || groups[h.label].length > groups[a].length ? h.label : a,
          -1,
        );
      g.label = best;
    }
    const names = keepNumbers(
      groups.map((group) => group.map((g) => before.get(g.key)!)),
    );
    for (const g of live) if (g.label >= 0) g.label = names[g.label];
    return groups.length;
  }
}
export const dstream: MoreEngine = (points, o, r, input) => {
  const { rows, times, project } = streamOf(points, input),
    n = rows.length,
    bins = whole(o.gridBins, 2, "칸 수"),
    d = rows[0].length,
    bounds = ndBounds(rows),
    say = narrator(r);
  const model = new DStreamModel(
    bins,
    d,
    o.damping,
    o.upperThreshold,
    o.fraction,
  );
  const indexOf = (row: number[]) =>
    row.map((v, j) => {
      const [lo, hi] = bounds[j];
      return hi > lo
        ? Math.min(bins - 1, Math.floor((bins * (v - lo)) / (hi - lo)))
        : 0;
    });
  const where = rows.map((row) => indexOf(row).join(","));
  let labels = rows.map(() => UNSEEN);
  // Time starts at 1 so that the first inspection comes one gap after the first arrival.
  const clock = times.map((t) => t - times[0] + 1);
  const cells = (time: number) =>
    d > 2
      ? undefined
      : [...model.grids.values()].map((g) => {
          const corner = (step: number) =>
              bounds.map(
                ([lo, hi], j) => lo + ((hi - lo) * (g.index[j] + step)) / bins,
              ),
            a = project(corner(0)),
            b = project(corner(1));
          return {
            x: a.x,
            y: a.y,
            w: b.x - a.x,
            h: d > 1 ? b.y - a.y : 0.05,
            ...(g.label >= 0
              ? { label: g.label }
              : {
                  weight: Math.min(1, model.densityAt(g, time) / model.dense),
                }),
          };
        });
  const facts = (time: number) => {
    const level = [...model.grids.values()].map((g) =>
      model.densityAt(g, time),
    );
    return {
      시각: times[0] + time - 1,
      "보관한 칸": level.length,
      "조밀한 칸": level.filter((v) => v >= model.dense).length,
      "조밀 기준": model.dense,
      "성긴 기준": model.sparse,
      "점검 간격": model.gap,
    };
  };
  /** Every past point is shown with the state its cell has now. */
  const refresh = (count: number) => {
    labels = where.map((key, i) =>
      i < count ? (model.grids.get(key)?.label ?? NOISE) : UNSEEN,
    );
  };
  say(
    "initialize",
    "seed",
    `공간을 ${bins ** d}칸으로 나누고 칸마다 밀도만 기억합니다.`,
    { labels },
    { facts: facts(1) },
  );
  const shown = pacer(n, 90, 8);
  let checked = 0,
    clusters = 0;
  const check = (time: number, count: number) => {
    const gone = model.inspect(time);
    clusters = model.cluster(time);
    const old = labels;
    refresh(count);
    if (gone.length)
      say(
        "prune",
        "sporadic",
        `한동안 비어 있던 칸 ${gone.length}개를 지웁니다.`,
        { labels, focus: [] },
        { cells: cells(time), facts: facts(time) },
      );
    else if (labels.some((l, i) => l !== old[i]))
      say(
        "connect",
        "cluster",
        `맞닿은 조밀한 칸을 묶어 군집 ${clusters}개로 고칩니다.`,
        { labels, focus: [] },
        { cells: cells(time), facts: facts(time) },
      );
  };
  rows.forEach((row, i) => {
    const time = clock[i],
      now = Math.floor(time / model.gap);
    // Between two inspections without data only marking and removal can happen,
    // so of a long silence the last two are enough.
    for (let c = Math.max(checked + 1, now - 1); c <= now; c++)
      if (c * model.gap < time) check(c * model.gap, i);
    const g = model.insert(indexOf(row), time);
    labels = [...labels];
    labels[i] = g.label;
    if (shown(i))
      say(
        "insert",
        "arrive",
        `점 ${i + 1}이 들어와 그 칸의 밀도가 ${g.density.toFixed(2)}이 됩니다.`,
        { labels, focus: [i] },
        { cells: cells(time), facts: facts(time) },
      );
    if (now > checked && now * model.gap === time) check(time, i + 1);
    checked = now;
  });
  const end = clock[n - 1];
  say(
    "decay",
    "fade",
    "새 점이 오지 않는 칸은 계속 옅어집니다. 마지막 시각의 밀도로 맞춥니다.",
    { focus: [] },
    { cells: cells(end), facts: facts(end) },
  );
  clusters = model.cluster(end);
  refresh(n);
  const plain = compactLabels(labels),
    name = new Map(labels.map((l, i) => [l, plain[i]]));
  for (const g of model.grids.values()) g.label = name.get(g.label) ?? NOISE;
  labels = plain;
  say(
    "finish",
    "done",
    `지금 살아 있는 군집은 ${clusters}개입니다. 사라진 칸의 옛 점은 노이즈로 둡니다.`,
    { labels, focus: [] },
    { cells: cells(end), facts: facts(end) },
    { clusters, grids: model.grids.size },
  );
};
