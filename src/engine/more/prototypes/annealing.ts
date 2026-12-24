/**
 * Deterministic Annealing: Rose (1998), Deterministic annealing for clustering,
 * compression, classification, regression, and related optimization problems,
 * Proceedings of the IEEE 86(11); mass-constrained version. At temperature T
 *   p(j|x) = p_j exp(−|x−y_j|²/T) / Σ_h …,  p_j = mean of p(j|x),  y_j = weighted mean.
 * A center splits when T falls below 2·λmax of the covariance of its own share.
 * T starts one step above the first critical temperature and is multiplied by α.
 * Written from the published equations; two open implementations (SMILE, MEP) were read
 * for the order of the steps. Both variants of the split test are known: SMILE keeps a
 * perturbed twin of every center, here the critical temperature is computed.
 * Choices made here: a new pair is set apart by 5% of the standard deviation along the
 * principal axis, once T is 2% below the critical temperature; one center splits at a time, the most overdue first; pairs that fall
 * together again are joined; cooling ends at a given share of the first critical
 * temperature, followed by one step at T = 0 (nearest center, then the mean).
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { milestone, narrator, projector, rowsOf, sqDist } from "../kit";
import { homes, closeGaps } from "../partition/common";
import { means } from "../centroid/common";
import { screen, weightedScatter } from "../mixture/common";
import { symmetricEigen } from "../../linalg";
import { argmax } from "../fuzzy/common";

/**
 * A center splits once T is this share below its critical temperature. Right at the
 * critical point the pair needs thousands of turns to part, so the split waits for the
 * next temperature.
 */
const MARGIN = 0.02;
export interface Soft {
  centers: number[][];
  /** Share of all rows held by each center. */
  mass: number[];
}
/** Probabilities at temperature T and the free energy −T·mean(log Σ p_j e^(−d/T)). */
export function associate(
  rows: number[][],
  { centers, mass }: Soft,
  T: number,
) {
  const k = centers.length,
    d = rows[0].length,
    prior = mass.map(Math.log);
  let sum = 0;
  const p = rows.map((row) => {
    const w = Array(k).fill(0) as number[];
    let top = -Infinity,
      z = 0;
    for (let j = 0; j < k; j++) {
      const c = centers[j];
      let s = 0;
      for (let a = 0; a < d; a++) s += (row[a] - c[a]) ** 2;
      w[j] = prior[j] - s / T;
      if (w[j] > top) top = w[j];
    }
    for (let j = 0; j < k; j++) z += w[j] = Math.exp(w[j] - top);
    for (let j = 0; j < k; j++) w[j] /= z;
    sum += top + Math.log(z);
    return w;
  });
  return { p, energy: (-T * sum) / rows.length };
}
/** Masses and centers that follow from the probabilities. */
export function condense(rows: number[][], p: number[][], old: Soft): Soft {
  const n = rows.length,
    k = old.centers.length,
    d = rows[0].length,
    total = Array(k).fill(0) as number[],
    sums = old.centers.map(() => Array(d).fill(0) as number[]);
  p.forEach((share, i) => {
    for (let j = 0; j < k; j++) {
      total[j] += share[j];
      for (let a = 0; a < d; a++) sums[j][a] += share[j] * rows[i][a];
    }
  });
  return {
    mass: total.map((v) => Math.max(v / n, 1e-300)),
    centers: sums.map((s, j) =>
      total[j] > 1e-12 ? s.map((v) => v / total[j]) : old.centers[j],
    ),
  };
}
/** 2·λmax and its axis for the share of the rows held by center j. */
export function critical(
  rows: number[][],
  p: number[][],
  j: number,
  center: number[],
) {
  const w = p.map((row) => row[j]),
    total = w.reduce((a, b) => a + b, 0),
    cov = weightedScatter(rows, w, center, Math.max(total, 1e-300)),
    { values, vectors } = symmetricEigen(cov),
    top = argmax(values);
  return {
    temperature: 2 * Math.max(0, values[top]),
    axis: vectors.map((row) => row[top]),
    cov,
  };
}
export const annealing: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    most = Math.min(o.maxClusters, n),
    rate = o.alpha,
    limit = Math.max(1, o.iterations);
  if (!(rate > 0 && rate < 1))
    throw new Error("냉각 비율 α는 0과 1 사이여야 합니다.");
  if (!(o.threshold > 0))
    throw new Error("끝낼 온도의 비율은 0보다 커야 합니다.");
  if (!Number.isSafeInteger(most) || most < 1)
    throw new Error("군집 수의 상한은 1 이상의 정수여야 합니다.");
  const project = projector(points, rows),
    view = screen(points, rows, project),
    say = narrator(r);
  const together = rows.map(() => 0);
  let soft: Soft = {
      centers: means(rows, together, [rows[0]]),
      mass: [1],
    },
    p = rows.map(() => [1]),
    trails: Point[][] = [[project(soft.centers[0])]];
  const first = critical(rows, p, 0, soft.centers[0]).temperature,
    scale = first / 2,
    energies: number[] = [];
  let T = first / rate;
  const label = () => p.map(argmax);
  let marks = soft.centers.map((c, j) => critical(rows, p, j, c));
  const look = () => {
    marks = soft.centers.map((c, j) => critical(rows, p, j, c));
  };
  const state = () => ({
    labels: label(),
    responsibilities: p,
    centers: soft.centers.map((c, j) => ({
      ...view.center(c, marks[j].cov, soft.mass[j]),
      id: j,
      label: j,
    })),
  });
  const extra = () => ({
    curves: trails.flatMap((points, j) =>
      points.length > 1 ? [{ points, label: j }] : [],
    ),
    bars: {
      title: "중심마다 갈라지는 온도와 지금 온도(점선)",
      values: marks.map((m) => m.temperature),
      labels: marks.map((_, j) => j),
      threshold: T,
    },
    facts: {
      온도: T,
      "첫 임계 온도에 대한 비율": first > 0 ? T / first : 0,
      중심: soft.centers.length,
    },
  });
  say(
    "initialize",
    "hot",
    first > 0
      ? `뜨거울 때는 중심이 하나입니다. 온도가 ${first.toPrecision(3)} 아래로 내려가면 갈라집니다.`
      : "모든 점이 한자리에 있어 갈라질 중심이 없습니다.",
    state(),
    extra(),
  );
  /** Fixed point at the present temperature. */
  const settle = (watch?: (t: number, moved: number) => void) => {
    let energy = 0;
    for (let t = 1; t <= limit; t++) {
      const next = associate(rows, soft, T);
      energy = next.energy;
      p = next.p;
      const to = condense(rows, p, soft),
        moved = Math.max(
          ...to.centers.map((c, j) => sqDist(c, soft.centers[j])),
        );
      soft = to;
      watch?.(t, moved);
      if (moved <= 1e-13 * scale) break;
    }
    energies.push(energy);
  };
  const track = () =>
    (trails = trails.map((path, j) => {
      const at = project(soft.centers[j]),
        last = path[path.length - 1];
      return Math.hypot(at.x - last.x, at.y - last.y) > 1e-4
        ? [...path, at]
        : path;
    }));
  /** Joins centers that ended in the same place. */
  const join = () => {
    let joined = 0;
    for (let a = 0; a < soft.centers.length; a++)
      for (let b = soft.centers.length - 1; b > a; b--)
        if (sqDist(soft.centers[a], soft.centers[b]) < 1e-6 * scale) {
          soft.mass[a] += soft.mass[b];
          p = p.map((row) =>
            row.flatMap((v, j) => (j === b ? [] : [j === a ? v + row[b] : v])),
          );
          soft = {
            centers: soft.centers.filter((_, j) => j !== b),
            mass: soft.mass.filter((_, j) => j !== b),
          };
          trails = trails.filter((_, j) => j !== b);
          joined++;
        }
    return joined;
  };
  const stop = o.threshold * first;
  while (first > 0 && T * rate >= stop * (1 - 1e-9)) {
    T *= rate;
    settle();
    join();
    look();
    track();
    const metric = { metric: [...energies], metricName: "자유 에너지" };
    const next = Math.max(...marks.map((m) => m.temperature));
    say(
      "decay",
      "cool",
      soft.centers.length >= most
        ? `온도를 ${T.toPrecision(3)}까지 식힙니다. 상한에 이르러 더 갈라지지 않습니다.`
        : next > T * (1 + MARGIN)
          ? `온도를 ${T.toPrecision(3)}까지 식힙니다. 임계 온도 ${next.toPrecision(3)}을 지났습니다.`
          : next > T
            ? `온도를 ${T.toPrecision(3)}까지 식힙니다. 임계 온도 ${next.toPrecision(3)}에 막 닿았습니다.`
            : `온도를 ${T.toPrecision(3)}까지 식힙니다. 다음에 갈라질 온도는 ${next.toPrecision(3)}입니다.`,
      { ...state(), ...metric, focus: [], activeCenter: -1 },
      extra(),
    );
    for (let tries = 0; tries < most && soft.centers.length < most; tries++) {
      const overdue = argmax(marks.map((m) => m.temperature));
      if (!(marks[overdue].temperature > T * (1 + MARGIN))) break;
      const { axis, temperature } = marks[overdue],
        step = 0.05 * Math.sqrt(temperature / 2),
        c = soft.centers[overdue],
        half = soft.mass[overdue] / 2,
        size = soft.centers.length + 1;
      soft = {
        centers: [
          ...soft.centers.map((v, j) =>
            j === overdue ? c.map((x, a) => x - step * axis[a]) : v,
          ),
          c.map((x, a) => x + step * axis[a]),
        ],
        mass: [...soft.mass.map((v, j) => (j === overdue ? half : v)), half],
      };
      trails = [...trails, [project(c)]];
      ({ p } = associate(rows, soft, T));
      look();
      say(
        "split",
        "critical",
        `${overdue + 1}번 중심의 임계 온도 ${temperature.toPrecision(3)}보다 차가워졌습니다. 가장 퍼진 방향으로 둘로 가릅니다.`,
        { ...state(), activeCenter: overdue },
        extra(),
      );
      let shown = soft.centers;
      settle((t) => {
        // Only turns in which a center visibly moved.
        const far = Math.max(
          ...soft.centers.map((v, j) => sqDist(v, shown[j])),
        );
        if (!milestone(t, 2) || far < 1e-3 * scale) return;
        shown = soft.centers;
        look();
        track();
        say(
          "move",
          "part",
          "갈라진 두 중심이 서로 멀어지며 점을 나눠 가집니다.",
          state(),
          extra(),
        );
      });
      const joined = join();
      look();
      track();
      say(
        joined ? "merge" : "assign",
        joined ? "rejoin" : "settled",
        joined
          ? "갈라진 중심이 다시 한곳에 모여 하나로 합칩니다."
          : `이 온도에서 중심 ${size}개가 자리를 잡습니다.`,
        {
          ...state(),
          activeCenter: -1,
          metric: [...energies],
          metricName: "자유 에너지",
        },
        extra(),
      );
      if (joined) break;
    }
  }
  const { kept, labels } = closeGaps(homes(rows, soft.centers)),
    centers = means(
      rows,
      labels,
      kept.map((j) => soft.centers[j]),
    );
  say(
    "finish",
    "frozen",
    `온도를 0으로 두고 가장 가까운 중심에 넣습니다. 군집은 ${kept.length}개입니다.`,
    {
      labels,
      responsibilities: [],
      centers: centers.map((c, j) => ({ ...project(c), id: j, label: j })),
      focus: [],
      activeCenter: -1,
    },
    {
      curves: kept.flatMap((j, label) =>
        trails[j].length > 1 ? [{ points: trails[j], label }] : [],
      ),
    },
    { clusters: kept.length, temperature: T },
  );
};
