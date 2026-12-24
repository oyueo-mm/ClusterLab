/**
 * PAMSIL and PAMMEDSIL: Van der Laan, Pollard & Bryan (2003), A new partitioning
 * around medoids algorithm, J. Statistical Computation and Simulation 73(8), 575–584.
 * Both start from PAM's BUILD and then exchange one medoid and one other row as long as
 * that raises the average silhouette. PAMSIL uses the full silhouette of Rousseeuw,
 * PAMMEDSIL the medoid silhouette 1 − d₁/d₂ (1 when both distances are 0, following
 * Lenssen & Schubert 2022). Every exchange is evaluated and the best one is taken; the
 * trace keeps, per medoid, the exchanges that beat all earlier ones of the round.
 * Rows equal to a medoid are not tried, and K is lowered to the number of distinct rows.
 */
import type { MoreEngine } from "../spec";
import { dist, narrator, projector, rowsOf, UNSEEN, wholeK } from "../kit";
import { batches, count, named, range } from "./common";

interface Scored {
  labels: number[];
  score: number;
  /** One silhouette per row. */
  each: number[];
}
const label = (row: number[], medoids: number[]) => {
  let best = 0;
  for (let c = 1; c < medoids.length; c++)
    if (row[medoids[c]] < row[medoids[best]]) best = c;
  return best;
};
const average = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / values.length;

export function medoidSilhouette(d: number[][], medoids: number[]): Scored {
  const labels = d.map((row) => label(row, medoids));
  const each = d.map((row, i) => {
    const own = row[medoids[labels[i]]];
    let other = Infinity;
    for (let c = 0; c < medoids.length; c++)
      if (c !== labels[i]) other = Math.min(other, row[medoids[c]]);
    return other > 0 ? 1 - own / other : 1;
  });
  return { labels, each, score: average(each) };
}
/**
 * Average silhouette with distance sums per cluster kept between calls: a changed
 * label costs O(n) instead of recounting all pairs. A singleton scores 0.
 */
export function fullSilhouette(d: number[][], k: number) {
  const n = d.length;
  let kept: { labels: number[]; sums: Float64Array[]; sizes: number[] };
  const add = (sum: Float64Array, row: ArrayLike<number>, sign: number) => {
    for (let i = 0; i < n; i++) sum[i] += sign * row[i];
  };
  const start = (labels: number[]) => {
    const sums = range(k).map(() => new Float64Array(n)),
      sizes = Array(k).fill(0) as number[];
    labels.forEach((l, j) => {
      sizes[l]++;
      add(sums[l], d[j], 1);
    });
    return { labels, sums, sizes };
  };
  const evaluate = (medoids: number[], keep = false): Scored => {
    const labels = d.map((row) => label(row, medoids));
    let now;
    if (keep || !kept) now = start(labels);
    else {
      now = {
        labels,
        sums: kept.sums.map((s) => Float64Array.from(s)),
        sizes: [...kept.sizes],
      };
      for (let j = 0; j < n; j++) {
        const a = kept.labels[j],
          b = labels[j];
        if (a === b) continue;
        now.sizes[a]--;
        now.sizes[b]++;
        add(now.sums[a], d[j], -1);
        add(now.sums[b], d[j], 1);
      }
    }
    if (keep || !kept) kept = now;
    const { sums, sizes } = now;
    const each = labels.map((l, i) => {
      if (sizes[l] < 2) return 0;
      const a = sums[l][i] / (sizes[l] - 1);
      let b = Infinity;
      for (let c = 0; c < k; c++)
        if (c !== l && sizes[c]) b = Math.min(b, sums[c][i] / sizes[c]);
      const top = Math.max(a, b);
      return top > 0 && Number.isFinite(b) ? (b - a) / top : 0;
    });
    return { labels, each, score: average(each) };
  };
  return evaluate;
}

const search =
  (full: boolean): MoreEngine =>
  (points, o, r, input) => {
    const rows = rowsOf(points, input),
      n = rows.length,
      project = projector(points, rows),
      say = narrator(r);
    if (!Number.isSafeInteger(o.k) || o.k < 2)
      throw new Error(
        "실루엣은 다른 군집이 있어야 하므로 K는 2 이상이어야 합니다.",
      );
    const k = Math.min(wholeK(o, n), new Set(rows.map((v) => v.join())).size);
    const d = rows.map((a) => rows.map((b) => dist(a, b)));
    const medoids: number[] = [];
    let labels = rows.map(() => UNSEEN);
    const drawn = () =>
      medoids.map((i, c) => ({ ...project(rows[i]), id: i, label: c }));
    // BUILD: greedily add the row that lowers the total distance most.
    const near = rows.map(() => Infinity);
    while (medoids.length < k) {
      let pick = -1,
        least = Infinity;
      for (let j = 0; j < n; j++) {
        if (near[j] === 0) continue;
        let total = 0;
        for (let i = 0; i < n; i++) total += Math.min(near[i], d[i][j]);
        if (total < least) {
          least = total;
          pick = j;
        }
      }
      medoids.push(pick);
      const next = d.map((row) => label(row, medoids));
      rows.forEach((_, i) => (near[i] = Math.min(near[i], d[i][pick])));
      say(
        "initialize",
        "build",
        medoids.length > 1
          ? `거리의 합을 가장 많이 줄이는 점을 ${medoids.length}번째 대표점으로 고릅니다.`
          : "모든 점과의 거리 합이 가장 작은 점을 첫 대표점으로 고릅니다.",
        { centers: drawn(), focus: [pick] },
        { facts: { 대표점: medoids.length, "거리의 합": least } },
      );
      const movers = range(n).filter((i) => next[i] !== labels[i]);
      for (const batch of batches(movers, 40)) {
        labels = [...labels];
        for (const i of batch) labels[i] = next[i];
        say(
          "assign",
          "build",
          `${named(batch)} 가장 가까운 대표점에 넣습니다.`,
          { labels, focus: batch },
        );
      }
    }
    if (k < 2) {
      say("finish", "done", "모든 점이 같은 자리에 있어 군집이 하나뿐입니다.", {
        focus: [],
      });
      return;
    }
    const evaluate = full
      ? fullSilhouette(d, k)
      : (m: number[]) => medoidSilhouette(d, m);
    const unit = full ? "평균 실루엣" : "평균 메도이드 실루엣";
    const plot = ({ labels, each }: Scored) => {
      const order = range(n).sort(
        (a, b) => labels[a] - labels[b] || each[b] - each[a] || a - b,
      );
      return {
        title: "점별 실루엣, 군집 순서 (0 아래는 빈칸)",
        values: order.map((i) => each[i]),
        labels: order.map((i) => labels[i]),
        threshold: Math.max(0, average(each)),
      };
    };
    let current = evaluate(medoids, true);
    say(
      "test",
      "score",
      full
        ? `점마다 자기 군집과 이웃 군집까지의 평균 거리를 비교합니다. 평균 실루엣 ${current.score.toFixed(3)}`
        : `점마다 첫째와 둘째로 가까운 대표점까지의 거리를 비교합니다. 평균 ${current.score.toFixed(3)}`,
      { focus: [], metric: [current.score], metricName: unit },
      { bars: plot(current), facts: { 교환: 0, [unit]: current.score } },
    );
    let swaps = 0,
      settled = false;
    while (swaps < o.iterations) {
      let best = current.score + 1e-12,
        swap: [number, number] | undefined;
      for (let c = 0; c < k; c++) {
        const others = medoids.filter((_, q) => q !== c);
        for (let j = 0; j < n; j++) {
          if (j === medoids[c] || others.some((m) => d[m][j] === 0)) continue;
          const trial = [...medoids];
          trial[c] = j;
          const { score } = evaluate(trial);
          if (!(score > best)) continue;
          best = score;
          swap = [c, j];
          say(
            "swap",
            "try",
            `대표점인 점 ${medoids[c] + 1}번 대신 ${j + 1}번을 쓰면 ${unit}이 ${score.toFixed(3)}이 됩니다.`,
            { focus: [medoids[c], j], edges: [{ a: medoids[c], b: j }] },
          );
        }
      }
      if (!swap) {
        settled = true;
        break;
      }
      medoids[swap[0]] = swap[1];
      swaps++;
      current = evaluate(medoids, true);
      const moved = count(current.labels, labels);
      labels = current.labels;
      say(
        "move",
        "exchange",
        `가장 많이 오르는 교환을 합니다. 점 ${moved}개가 옮기고 ${unit}은 ${current.score.toFixed(3)}입니다.`,
        {
          labels,
          centers: drawn(),
          focus: [swap[1]],
          edges: [],
          metric: [...r.state.metric, current.score],
        },
        { bars: plot(current), facts: { 교환: swaps, [unit]: current.score } },
      );
    }
    say(
      "finish",
      "done",
      settled
        ? `어떤 대표점을 바꿔도 ${unit}이 더 오르지 않습니다.`
        : "교환 한도에 이르러 끝냅니다.",
      { focus: [], edges: [] },
      {},
      { silhouette: current.score, swaps },
    );
  };
export const pamsil = search(true);
export const pammedsil = search(false);
