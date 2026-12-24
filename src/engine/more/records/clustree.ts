/**
 * ClusTree: P. Kranen, I. Assent, C. Baldauf & T. Seidl (2011), The ClusTree: Indexing
 * Micro-Clusters for Anytime Stream Mining. Knowledge and Information Systems 29, 249–272.
 * A balanced tree of fading cluster features. A point descends to the nearest entry until
 * its time runs out; then it waits in the buffer of an inner entry, and a later point that
 * passes by takes the buffer along (hitchhiker). In a full leaf a faded entry is reused,
 * the node is split, or, without time or room to grow, the two closest entries are merged.
 * Compared with the implementation in MOA (depth-first insertion, three entries a node).
 * Choices made here: the time of a point is the gap to the next arrival times a speed; a
 * tree of full height still splits a leaf while some node above it has room; the offline
 * step is weighted k-means on leaf entries and waiting buffers, also run on the way.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { compactLabels, dist, narrator, NOISE, sqDist, UNSEEN } from "../kit";
import {
  keepNumbers,
  pacer,
  positive,
  streamOf,
  whole,
} from "../density/common";
import { weightedKMeans } from "../density/clustream";
import { ringMaker } from "./common";

const FANOUT = 3;
const FADED = 0.05;
export interface Feature {
  n: number;
  linear: number[];
  square: number[];
  /** Points behind the feature; only for colouring. */
  ids: number[];
}
export interface Entry {
  data: Feature;
  buffer?: Feature;
  child?: Entry[];
  seen: number;
}
export const single = (row: number[], id: number): Feature => ({
  n: 1,
  linear: [...row],
  square: row.map((v) => v * v),
  ids: [id],
});
const sum = (a: Feature | undefined, b: Feature, sign = 1): Feature =>
  a
    ? {
        n: a.n + sign * b.n,
        linear: a.linear.map((v, j) => v + sign * b.linear[j]),
        square: a.square.map((v, j) => v + sign * b.square[j]),
        ids:
          sign > 0
            ? [...a.ids, ...b.ids]
            : a.ids.filter((id) => !b.ids.includes(id)),
      }
    : b;
export const centreOf = (f: Feature) => f.linear.map((v) => v / f.n);
export const deviationOf = (f: Feature) =>
  Math.sqrt(
    f.linear.reduce(
      (s, v, j) => s + Math.max(0, f.square[j] / f.n - (v / f.n) ** 2),
      0,
    ) / f.linear.length,
  );
const apart = (a: Feature, b: Feature) => dist(centreOf(a), centreOf(b));
const faded = (f: Feature, w: number): Feature => ({
  n: f.n * w,
  linear: f.linear.map((v) => v * w),
  square: f.square.map((v) => v * w),
  ids: f.ids,
});
export interface Outcome {
  kind: "insert" | "wait" | "reuse" | "merge" | "split" | "grow";
  /** Levels descended. */
  depth: number;
  /** Points that travelled along from buffers. */
  carried: number;
}
export class ClusTreeModel {
  root: Entry[] = [];
  height = 1;
  constructor(
    readonly lambda: number,
    readonly maxHeight: number,
  ) {}
  private age(e: Entry, time: number) {
    if (time === e.seen) return;
    const w = 2 ** (-this.lambda * (time - e.seen));
    e.data = faded(e.data, w);
    if (e.buffer) e.buffer = faded(e.buffer, w);
    e.seen = time;
  }
  private nearest(node: Entry[], f: Feature) {
    return node.reduce((a, b) => (apart(b.data, f) < apart(a.data, f) ? b : a));
  }
  /** `budget` is the number of levels the point may still descend. */
  insert(point: Feature, time: number, budget: number): Outcome {
    const path: { node: Entry[]; entry: Entry }[] = [];
    let node = this.root,
      carried: Feature | undefined;
    for (;;) {
      for (const e of node) this.age(e, time);
      if (!node.length || !node[0].child) break;
      const best = this.nearest(node, point);
      best.data = sum(best.data, point);
      if (carried) {
        const other = this.nearest(node, carried);
        other.data = sum(other.data, carried);
        if (budget <= 0 || other !== best) {
          other.buffer = sum(other.buffer, carried);
          carried = undefined;
        }
      }
      if (budget <= 0) {
        best.buffer = sum(best.buffer, point);
        return { kind: "wait", depth: path.length, carried: 0 };
      }
      if (best.buffer) {
        carried = sum(carried, best.buffer);
        best.buffer = undefined;
      }
      path.push({ node, entry: best });
      node = best.child!;
      budget--;
    }
    const depth = path.length,
      along = carried?.ids.length ?? 0,
      fresh = (data: Feature): Entry => ({ data, seen: time }),
      done = (kind: Outcome["kind"]): Outcome => ({
        kind,
        depth,
        carried: along,
      });
    let mine = point;
    if (carried) {
      if (node.length < FANOUT - 1) node.push(fresh(carried));
      else {
        // The hitchhiker must not cost a split: take the cheapest of three mergers.
        const near = this.nearest(node, carried),
          toEntry = apart(near.data, carried),
          toPoint = apart(point, carried),
          pair = node.length === FANOUT ? this.closest(node) : undefined;
        if (pair && pair.gap < toEntry && pair.gap < toPoint) {
          this.join(node, pair.a, pair.b);
          node.push(fresh(carried));
        } else if (toPoint < toEntry) mine = sum(point, carried);
        else near.data = sum(near.data, carried);
      }
    }
    const old = node.find((e) => e.data.n < FADED);
    if (old) {
      // What has faded away also leaves the sums above it.
      for (const { entry } of path) entry.data = sum(entry.data, old.data, -1);
      old.data = mine;
      return done("reuse");
    }
    node.push(fresh(mine));
    if (node.length <= FANOUT) return done("insert");
    const room =
      this.height < this.maxHeight || path.some((p) => p.node.length < FANOUT);
    if (budget <= 0 || !room) {
      const { a, b } = this.closest(node);
      this.join(node, a, b);
      return done("merge");
    }
    let level = node;
    while (level.length > FANOUT) {
      const [left, right] = this.split(level),
        up = path.pop();
      const wrap = (child: Entry[]): Entry => ({
        child,
        data: child.map((e) => e.data).reduce((x, y) => sum(x, y)),
        seen: time,
      });
      if (!up) {
        this.root = [wrap(left), wrap(right)];
        this.height++;
        return done("grow");
      }
      up.entry.child = left;
      up.entry.data = wrap(left).data;
      up.node.push(wrap(right));
      level = up.node;
    }
    return done("split");
  }
  private closest(node: Entry[]) {
    let best = { a: 0, b: 1, gap: Infinity };
    for (let a = 0; a < node.length; a++)
      for (let b = a + 1; b < node.length; b++) {
        const gap = apart(node[a].data, node[b].data);
        if (gap < best.gap) best = { a, b, gap };
      }
    return best;
  }
  private join(node: Entry[], a: number, b: number) {
    node[a].data = sum(node[a].data, node[b].data);
    node.splice(b, 1);
  }
  /** Two and two, so that the distances inside the pairs are smallest. */
  private split(node: Entry[]): [Entry[], Entry[]] {
    const ways = [
        [0, 1, 2, 3],
        [0, 2, 1, 3],
        [0, 3, 1, 2],
      ],
      price = (w: number[]) =>
        apart(node[w[0]].data, node[w[1]].data) +
        apart(node[w[2]].data, node[w[3]].data),
      best = ways.reduce((a, b) => (price(b) < price(a) ? b : a));
    return [
      [node[best[0]], node[best[1]]],
      [node[best[2]], node[best[3]]],
    ];
  }
  /** Leaf entries and waiting buffers with their weight at `time`. */
  summary(time: number) {
    const leaves: Feature[] = [],
      waiting: Feature[] = [];
    const walk = (node: Entry[]) => {
      for (const e of node) {
        const w = 2 ** (-this.lambda * (time - e.seen));
        if (e.buffer) waiting.push(faded(e.buffer, w));
        if (e.child) walk(e.child);
        else leaves.push(faded(e.data, w));
      }
    };
    walk(this.root);
    return { leaves, waiting };
  }
}
const said: Record<Outcome["kind"], string> = {
  insert: "잎에 빈자리가 있어 새 미소군집으로 넣습니다.",
  wait: "다음 점이 와서 멈춥니다. 여기 맡겨 두고 나중에 지나갈 점을 기다립니다.",
  reuse: "거의 잊힌 미소군집의 자리를 새 점에 줍니다.",
  merge: "잎이 가득 차 가장 가까운 두 미소군집을 합칩니다.",
  split: "잎이 넘쳐 가까운 것끼리 두 마디로 나눕니다.",
  grow: "뿌리까지 넘쳐 나무가 한 층 높아집니다.",
};
export const clustree: MoreEngine = (points, o, r, input) => {
  const { rows, times, project } = streamOf(points, input),
    n = rows.length,
    k = whole(o.k, 1, "군집 수 K"),
    speed = positive(o.walkSteps, "내려가는 속도"),
    rng = random(o.seed),
    ring = ringMaker(points, rows, project),
    say = narrator(r);
  if (!(o.decayRate >= 0) || !Number.isFinite(o.decayRate))
    throw new Error("감쇠율은 0 이상이어야 합니다.");
  const model = new ClusTreeModel(
    o.decayRate,
    whole(o.level, 1, "나무 높이의 한도"),
  );
  let labels = rows.map(() => UNSEEN),
    macro: { centers: number[][]; names: number[] } | undefined;
  const nameOf = (f: Feature) => {
    if (!macro) return undefined;
    const c = centreOf(f);
    return macro.names[
      macro.centers.reduce(
        (a, v, j) => (sqDist(c, v) < sqDist(c, macro!.centers[a]) ? j : a),
        0,
      )
    ];
  };
  const view = (time: number) => {
    const { leaves, waiting } = model.summary(time);
    return {
      curves: [
        ...leaves.map((f) => ({
          points: ring(centreOf(f), 2 * deviationOf(f)),
          label: f.n < FADED ? undefined : nameOf(f),
        })),
        ...waiting.map((f) => ({
          points: ring(centreOf(f), 2 * deviationOf(f)),
          dashed: true,
        })),
      ],
      facts: {
        시각: time,
        "나무 높이": model.height,
        미소군집: leaves.length,
        "기다리는 묶음": waiting.length,
        "남은 무게": [...leaves, ...waiting].reduce((s, f) => s + f.n, 0),
      },
    };
  };
  const offline = (count: number, last: boolean) => {
    const time = times[count - 1],
      { leaves, waiting } = model.summary(time),
      micros = [...leaves, ...waiting].filter((f) => f.n >= FADED),
      found = weightedKMeans(
        micros.map(centreOf),
        micros.map((f) => f.n),
        k,
        rng,
      ),
      raw: number[] = rows.map((_, i) => (i < count ? NOISE : UNSEEN));
    micros.forEach((f, i) => f.ids.forEach((id) => (raw[id] = found.owner[i])));
    const names = keepNumbers(
      found.centers.map((_, c) => labels.filter((_, i) => raw[i] === c)),
    );
    labels = raw.map((l) => (l >= 0 ? names[l] : l));
    if (last) {
      const plain = compactLabels(labels),
        rename = new Map(labels.map((l, i) => [l, plain[i]]));
      names.forEach((l, c) => (names[c] = rename.get(l) ?? l));
      labels = plain;
    }
    macro = { centers: found.centers, names };
    say(
      last ? "extract" : "maximization",
      "macro",
      `미소군집 ${micros.length}개를 무게대로 묶어 군집 ${new Set(found.owner).size}개를 얻습니다.`,
      {
        labels,
        focus: [],
        centers: found.centers.map((c, i) => ({
          ...project(c),
          id: names[i],
          label: names[i],
        })),
      },
      view(time),
    );
    return new Set(labels.filter((l) => l >= 0)).size;
  };
  say(
    "initialize",
    "start",
    "빈 나무에서 시작합니다. 점은 다음 점이 올 때까지만 내려갈 수 있습니다.",
    { labels },
  );
  const shown = pacer(n, 90, 8),
    every = Math.max(k + 1, Math.ceil(n / 8));
  let waited = 0;
  rows.forEach((row, i) => {
    // The last point has as long as the one before it.
    const gap =
        i + 1 < n ? times[i + 1] - times[i] : i ? times[i] - times[i - 1] : 1,
      point = single(row, i),
      done = model.insert(point, times[i], Math.floor(speed * gap + 1e-9));
    if (done.kind === "wait") waited++;
    labels = [...labels];
    labels[i] = nameOf(point) ?? NOISE;
    if (shown(i) || (done.kind === "grow" && n <= 600))
      say(
        done.kind === "wait"
          ? "defer"
          : done.kind === "merge"
            ? "merge"
            : done.kind === "split" || done.kind === "grow"
              ? "tree-split"
              : done.kind === "reuse"
                ? "prune"
                : "insert",
        done.kind,
        `${i + 1}번째 점이 ${done.depth}층 내려갔습니다. ${done.carried ? `기다리던 점 ${done.carried}개를 함께 데려갑니다. ` : ""}${said[done.kind]}`,
        { labels, focus: [i] },
        view(times[i]),
      );
    if ((i + 1) % every === 0 && i + 1 < n) offline(i + 1, false);
  });
  const clusters = offline(n, true),
    end = model.summary(times[n - 1]);
  say(
    "finish",
    "done",
    `군집 ${clusters}개입니다. 시간이 모자라 잠시 맡긴 점은 모두 ${waited}개였습니다.`,
    { labels, focus: [] },
    {},
    { clusters, micro: end.leaves.length, waited },
  );
};
