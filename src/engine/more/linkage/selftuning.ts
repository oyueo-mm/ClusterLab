/**
 * Self-tuning spectral clustering: L. Zelnik-Manor, P. Perona (2004), NIPS 17.
 * Every point has its own scale σᵢ, the distance to its s-th neighbour, so the affinity
 * is exp(−d²/(σᵢσⱼ)). For each K the leading K eigenvectors are rotated to line up with the
 * axes; the largest K among the best aligned ones wins, and each point goes to the axis on
 * which it is largest.
 *
 * Choices: the alignment cost J = Σᵢⱼ Zᵢⱼ²/maxⱼZᵢⱼ² is lowered one Givens plane at a time
 * with a bracketed line search instead of gradient descent, so it never rises. As in the
 * paper the rotation for K starts from the one found for K−1. Quality is
 * 1 − (J/n − 1)/K, and values within 0.001 of the best count as ties, as I remember it from
 * the authors' MATLAB code, which could not be re-read here.
 */
import type { MoreEngine } from "../spec";
import { narrator, rowsOf, UNSEEN } from "../kit";
import { groupsOf, steadyLabels } from "../hierarchy/common";
import { nearest } from "../density/common";
import {
  distanceMatrix,
  heaviest,
  integer,
  leading,
  range,
  symmetricNormalized,
} from "./common";

export const TIE = 0.001;
export function localAffinity(rows: number[][], neighbors: number) {
  const n = rows.length,
    d = distanceMatrix(rows),
    s = Math.min(neighbors, n - 1),
    near = nearest(rows, s),
    // Duplicates can make σ zero; the smallest positive distance stands in.
    floor =
      d.reduce(
        (m, row) => row.reduce((b, v) => (v > 0 && v < b ? v : b), m),
        Infinity,
      ) || 1,
    scale = near.map(({ radius }) =>
      Math.max(radius, Number.isFinite(floor) ? floor : 1),
    ),
    w = d.map((row, i) =>
      Array.from(row, (v, j) =>
        i === j ? 0 : Math.exp((-v * v) / (scale[i] * scale[j])),
      ),
    );
  return { w, scale };
}
/** J: n when every row points along one axis, larger otherwise. */
export function alignmentCost(z: number[][]): number {
  let total = 0;
  for (const row of z) {
    let top = 0,
      s = 0;
    for (const v of row) {
      s += v * v;
      top = Math.max(top, v * v);
    }
    total += top > 0 ? s / top : row.length;
  }
  return total;
}
const quality = (cost: number, n: number, k: number) => 1 - (cost / n - 1) / k;
/** One pass over all planes; returns the rotated copy. Cost never increases. */
export function alignPass(z: number[][]): number[][] {
  const out = z.map((row) => [...row]),
    k = z[0].length,
    n = z.length,
    rest = new Float64Array(n),
    norm = z.map((row) => row.reduce((s, v) => s + v * v, 0));
  for (let a = 0; a < k; a++)
    for (let b = a + 1; b < k; b++) {
      for (let i = 0; i < n; i++) {
        let top = 0;
        for (let j = 0; j < k; j++)
          if (j !== a && j !== b) top = Math.max(top, out[i][j] ** 2);
        rest[i] = top;
      }
      const cost = (angle: number) => {
        const c = Math.cos(angle),
          s = Math.sin(angle);
        let total = 0;
        for (let i = 0; i < n; i++) {
          const x = c * out[i][a] - s * out[i][b],
            y = s * out[i][a] + c * out[i][b],
            top = Math.max(rest[i], x * x, y * y);
          total += top > 0 ? norm[i] / top : k;
        }
        return total;
      };
      // The cost repeats every quarter turn.
      const slots = 24,
        width = Math.PI / 2 / slots;
      let best = 0,
        low = cost(0);
      for (let i = 1; i < slots; i++) {
        const v = cost(i * width);
        if (v < low - 1e-12) {
          low = v;
          best = i * width;
        }
      }
      let lo = best - width,
        hi = best + width;
      for (let i = 0; i < 24; i++) {
        const p = lo + (hi - lo) * 0.382,
          q = lo + (hi - lo) * 0.618;
        if (cost(p) <= cost(q)) hi = q;
        else lo = p;
      }
      const fine = (lo + hi) / 2,
        angle = cost(fine) < low ? fine : best;
      if (angle === 0) continue;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      for (const row of out) {
        const x = row[a],
          y = row[b];
        row[a] = c * x - s * y;
        row[b] = s * x + c * y;
      }
    }
  return out;
}
export const selfTuning: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    neighbors = integer(o.neighbors, 1, "척도용 이웃 순번은"),
    most = Math.min(integer(o.maxClusters, 2, "살펴볼 최대 K는"), n),
    say = narrator(r);
  const { w, scale } = localAffinity(rows, neighbors),
    order = range(n).sort((a, b) => scale[a] - scale[b]);
  say("initialize", "start", "점마다 주변이 얼마나 붐비는지 잽니다.");
  for (const [i, text] of [
    [order[0], "붐비는 곳의 점은 척도가 작습니다."],
    [order[n >> 1], "점마다 자기 이웃까지의 거리를 척도로 씁니다."],
    [order[n - 1], "한산한 곳의 점은 척도가 큽니다."],
  ] as [number, string][])
    say(
      "neighbors",
      "scale",
      `${text} σ=${scale[i].toFixed(3)}`,
      { focus: [i], radius: input ? 0 : scale[i] },
      {
        bars: {
          title: "작은 것부터 나열한 점별 척도",
          values: order
            .filter((_, j) => j % Math.ceil(n / 120) === 0)
            .map((j) => scale[j]),
        },
      },
    );
  say(
    "graph",
    "affinity",
    "두 점의 척도를 함께 써서 연결 세기를 정합니다.",
    { edges: heaviest(w, 3 * n), focus: [], radius: 0 },
    { bars: undefined },
  );
  const { values, vectors } = leading(symmetricNormalized(w), most);
  say(
    "eigen",
    "spectrum",
    "연결 행렬에서 큰 고유벡터를 구합니다. 좌표마다 뭉친 무리가 드러납니다.",
    {},
    { bars: { title: "큰 고유값", values } },
  );
  let z = rows.map((_, i) => [vectors[0][i]]);
  const tried: { k: number; quality: number; labels: number[] }[] = [];
  /** Each point goes to the axis on which its rotated row is largest. */
  const byAxis = (table: number[][], compact = false) =>
    steadyLabels(
      groupsOf(
        table.map((row) =>
          row.reduce((b, v, j) => (v * v > row[b] ** 2 ? j : b), 0),
        ),
      ),
      r.state.labels,
      compact,
    );
  for (let k = 2; k <= most; k++) {
    z = z.map((row, i) => [...row, vectors[k - 1][i]]);
    let cost = alignmentCost(z);
    for (let pass = 0; pass < 30; pass++) {
      const next = alignPass(z),
        lower = alignmentCost(next),
        gain = cost - lower;
      z = next;
      cost = lower;
      if (pass === 0 || gain > 0.01 * n)
        say(
          "refine",
          "rotate",
          `고유벡터 ${k}개를 돌려 점들을 좌표축에 맞춥니다. 어긋남 ${(cost / n - 1).toFixed(3)}`,
          { labels: byAxis(z), edges: [] },
          { facts: { "시험 중인 K": k, "맞춤 품질": quality(cost, n, k) } },
        );
      if (gain < 1e-6 * n) break;
    }
    const labels = byAxis(z);
    tried.push({ k, quality: quality(cost, n, k), labels });
    say(
      "test",
      "quality",
      `군집 ${k}개일 때 축과 맞는 정도는 ${tried.at(-1)!.quality.toFixed(4)}입니다.`,
      {
        labels,
        metric: tried.map((t) => t.quality),
        metricName: "K=2부터의 맞춤 품질",
      },
      { facts: { "시험 중인 K": k, "맞춤 품질": tried.at(-1)!.quality } },
    );
  }
  const top = Math.max(...tried.map((t) => t.quality)),
    chosen = tried.findLast((t) => t.quality >= top - TIE)!,
    labels = steadyLabels(
      groupsOf(chosen.labels),
      rows.map(() => UNSEEN),
      true,
    );
  say(
    "extract",
    "choose",
    `가장 잘 맞는 K 가운데 큰 ${chosen.k}를 고릅니다. 축마다 군집이 하나입니다.`,
    { labels },
    {
      facts: { "고른 K": chosen.k, "맞춤 품질": chosen.quality },
      table: {
        title: "K마다 맞춤 품질",
        columns: ["K", "품질"],
        rows: tried.map((t) => [t.k, +t.quality.toFixed(5)]),
      },
    },
    { clusters: new Set(labels).size },
  );
};
