/**
 * Kernel K-Means with a Gaussian (RBF) kernel and unit weights: Dhillon, Guan &
 * Kulis (2004), Kernel k-means: spectral clustering and normalized cuts, KDD,
 * after Schölkopf, Smola & Müller (1998). Batch updates; distances in feature space
 * come from kernel values only. The start is k-means++ in feature space, repeated
 * `runs` times; every run is computed in full, the best one is recorded.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import {
  compactLabels,
  narrator,
  rowsOf,
  sqDist,
  UNSEEN,
  wholeK,
} from "../kit";
import { batches, count, lowest, named, range, zeroCurves } from "./common";

const SIDE = 40;
interface Run {
  seeds: number[];
  /** Labels after the start and after every pass. */
  history: number[][];
  objectives: number[];
  settled: boolean;
}
/** Squared feature distances to every cluster mean; Infinity for an empty one. */
export function featureDistances(
  kernel: Float64Array[],
  labels: number[],
  k: number,
) {
  const n = labels.length,
    sizes = Array(k).fill(0) as number[],
    inner = Array(k).fill(0) as number[];
  for (const l of labels) sizes[l]++;
  const sums = kernel.map((row) => {
    const s = Array(k).fill(0) as number[];
    for (let j = 0; j < n; j++) s[labels[j]] += row[j];
    return s;
  });
  labels.forEach((l, i) => (inner[l] += sums[i][l]));
  return {
    sizes,
    /** ‖mean of c‖², needed again for points that are not in the data. */
    norms: inner.map((v, c) => v / sizes[c] ** 2),
    distances: sums.map((s, i) =>
      s.map((v, c) =>
        sizes[c]
          ? Math.max(
              0,
              kernel[i][i] - (2 * v) / sizes[c] + inner[c] / sizes[c] ** 2,
            )
          : Infinity,
      ),
    ),
  };
}

export const kernelKMeans: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    say = narrator(r);
  if (!(o.gamma > 0)) throw new Error("커널 폭 γ는 0보다 커야 합니다.");
  const similarity = (a: number[], b: number[]) =>
    Math.exp(-o.gamma * sqDist(a, b));
  const kernel = rows.map((a) =>
    Float64Array.from(rows, (b) => similarity(a, b)),
  );
  const rng = random(o.seed);
  const attempt = (): Run => {
    const seeds = [Math.floor(rng() * n)];
    const near = rows.map((_, i) => 2 - 2 * kernel[i][seeds[0]]);
    while (seeds.length < k) {
      const total = near.reduce((a, b) => a + b, 0);
      if (!(total > 1e-12)) break;
      let left = rng() * total,
        pick = near.findIndex((v) => (left -= v) < 0);
      if (pick < 0) pick = near.indexOf(Math.max(...near));
      seeds.push(pick);
      for (let i = 0; i < n; i++)
        near[i] = Math.min(near[i], 2 - 2 * kernel[i][pick]);
    }
    const history = [
        rows.map((_, i) => lowest(seeds.map((s) => -kernel[i][s]))),
      ],
      objectives: number[] = [];
    for (let pass = 0; ; pass++) {
      const labels = history.at(-1)!,
        { distances } = featureDistances(kernel, labels, seeds.length);
      objectives.push(labels.reduce((s, l, i) => s + distances[i][l], 0));
      const next = distances.map((d, i) =>
        // Staying put on a tie makes every change a strict improvement.
        d[lowest(d)] < d[labels[i]] - 1e-12 ? lowest(d) : labels[i],
      );
      const settled = !count(next, labels);
      if (settled || pass >= o.iterations)
        return { seeds, history, objectives, settled };
      history.push(next);
    }
  };
  const runs = range(Math.max(1, o.runs)).map(attempt),
    chosen = lowest(runs.map((run) => run.objectives.at(-1)!)),
    best = runs[chosen],
    size = best.seeds.length;

  // The boundary in the plane: where two feature-space distances are equal.
  const xs = rows.map((v) => v[0]),
    ys = rows.map((v) => v[1] ?? 0);
  const flat = rows[0].length === 2 && !input;
  const pad =
    0.08 *
    Math.max(
      1e-9,
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
    );
  const x0 = Math.min(...xs) - pad,
    y0 = Math.min(...ys) - pad,
    dx = (Math.max(...xs) + pad - x0) / (SIDE - 1),
    dy = (Math.max(...ys) + pad - y0) / (SIDE - 1);
  const lattice = flat
    ? range(SIDE * SIDE).map((q) =>
        Float64Array.from(rows, (row) =>
          similarity(row, [
            x0 + dx * (q % SIDE),
            y0 + dy * Math.floor(q / SIDE),
          ]),
        ),
      )
    : [];
  const boundary = (labels: number[]) => {
    if (!flat || size < 2) return [];
    const { sizes, norms } = featureDistances(kernel, labels, size);
    const field = lattice.map((row) => {
      const s = Array(size).fill(0) as number[];
      for (let j = 0; j < n; j++) s[labels[j]] += row[j];
      return s.map((v, c) =>
        sizes[c] ? 1 - (2 * v) / sizes[c] + norms[c] : Infinity,
      );
    });
    // The last cluster's border is already drawn as the border of the others.
    return range(size - 1)
      .filter((c) => sizes[c])
      .flatMap((c) => {
        const margin = field.map(
          (d) => Math.min(1e6, ...d.filter((_, e) => e !== c)) - d[c],
        );
        return zeroCurves(
          range(SIDE).map((q) => margin.slice(q * SIDE, (q + 1) * SIDE)),
          x0,
          y0,
          dx,
          dy,
        ).map((points) => ({ points }));
      });
  };

  let labels = rows.map(() => UNSEEN);
  say(
    "initialize",
    "runs",
    runs.length > 1
      ? `시작점을 바꿔 ${runs.length}번 계산했습니다. 목적함수가 가장 작은 ${chosen + 1}번째 계산을 봅니다.`
      : "시작점을 한 번 골라 계산합니다.",
    { labels },
    {
      facts: { "커널 γ": o.gamma, 시도: runs.length },
      table: {
        title: "시도별 목적함수",
        columns: ["시도", "목적함수", "배정 횟수"],
        rows: runs.map((run, i) => [
          i + 1,
          run.objectives.at(-1)!,
          run.history.length,
        ]),
      },
    },
  );
  best.seeds.forEach((seed, c) => {
    say(
      "distance",
      "similarity",
      `${c + 1}번째 시작점과 닮은 점을 잇습니다. 가까울수록 커널 값이 1에 가깝습니다.`,
      {
        focus: [seed],
        edges: range(n)
          .filter((i) => i !== seed && kernel[seed][i] > 0.2)
          .map((i) => ({ a: seed, b: i, weight: kernel[seed][i] })),
      },
    );
  });
  best.history.forEach((next, pass) => {
    if (!pass)
      for (const batch of batches(range(n))) {
        labels = [...labels];
        for (const i of batch) labels[i] = next[i];
        say("assign", "start", `${named(batch)} 가장 닮은 시작점에 넣습니다.`, {
          labels,
          focus: batch,
          edges: [],
        });
      }
    else {
      const moved = count(next, labels);
      labels = next;
      say(
        "assign",
        "assign",
        `점 ${moved}개를 특징 공간에서 평균이 더 가까운 군집으로 옮깁니다.`,
        { labels, focus: [] },
      );
    }
    const objective = best.objectives[pass];
    say(
      "move",
      "distance",
      `점마다 각 군집 평균과의 거리를 커널 값으로 다시 잽니다. 목적함수 ${objective.toFixed(3)}`,
      {
        focus: [],
        metric: [...r.state.metric, objective],
        metricName: "특징 공간 제곱오차",
      },
      {
        curves: boundary(next),
        facts: {
          "커널 γ": o.gamma,
          시도: runs.length,
          배정: pass + 1,
          목적함수: objective,
        },
      },
    );
  });
  say(
    "finish",
    "done",
    best.settled
      ? "옮길 점이 없습니다. 휘어진 선이 두 군집과의 거리가 같은 경계입니다."
      : "반복 한도에 이르러 끝냅니다.",
    { labels: compactLabels(labels), focus: [], edges: [] },
    {},
    { objective: best.objectives.at(-1)! },
  );
};
