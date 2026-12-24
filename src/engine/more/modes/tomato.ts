/**
 * ToMATo: Chazal, Guibas, Oudot & Skraba (2013), Persistence-based clustering in Riemannian
 * manifolds. Points are visited from dense to sparse on a neighbourhood graph. A point with no
 * denser neighbour opens a cluster (a peak); any other point joins its densest neighbour, and
 * clusters that meet there are merged when the lower peak rises less than τ above the meeting
 * point. A first pass with τ = ∞ records how much every peak rises, which is what τ is read from.
 * GUDHI's implementation was read (not copied) and is the oracle of the tests.
 * Density: Gaussian kernel estimate divided by its maximum, so τ lies between 0 and 1. Graph: all
 * pairs within δ (Rips graph). Clusters whose peak is itself below τ are noise, as in the paper.
 */
import type { MoreEngine } from "../spec";
import { compactLabels, NOISE, projector, rowsOf, UNSEEN } from "../kit";
import {
  fixed,
  kernelDensity,
  pacer,
  positive,
  teller,
  withinRadius,
} from "./common";

export const tomato: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    delta = positive(o.epsilon, "이웃 반경 δ"),
    width = positive(o.bandwidth, "커널 폭"),
    tau = o.threshold,
    project = projector(points, rows),
    say = teller(r);
  if (!(tau >= 0)) throw new Error("돌출 기준 τ는 0 이상이어야 합니다.");
  const labels = rows.map(() => UNSEEN);
  say(
    "initialize",
    "seed",
    "점마다 밀도를 재고, 가장 촘촘한 점의 밀도를 1로 둡니다.",
    { labels: [...labels] },
  );
  const f = kernelDensity(rows, width),
    order = rows.map((_, i) => i).sort((a, b) => f[b] - f[a] || a - b),
    rank = rows.map(() => 0);
  order.forEach((i, q) => (rank[i] = q));
  const graph = withinRadius(rows, delta),
    /** Denser neighbours, densest first. */
    above = graph.map((ids, i) =>
      ids.filter((j) => rank[j] < rank[i]).sort((a, b) => rank[a] - rank[b]),
    );
  say(
    "density",
    "height",
    "밀도를 높이로 보고 높은 점부터 줄을 세웁니다.",
    { focus: [order[0]] },
    { bars: { title: "밀도, 높은 점부터", values: order.map((i) => f[i]) } },
  );
  const all = above.flatMap((ids, a) => ids.map((b) => ({ a, b })));
  say(
    "graph",
    "rips",
    `${fixed(delta)} 안에 있는 점끼리 잇습니다. 연결 ${all.length}개`,
    { edges: all, focus: [] },
  );

  /** One sweep from dense to sparse; roots are the peaks. */
  const sweep = (
    limit: number,
    visit?: (i: number, met: { peak: number; into: number }[]) => void,
  ) => {
    const up = rows.map((_, i) => i),
      find = (i: number) => {
        while (up[i] !== i) i = up[i] = up[up[i]];
        return i;
      },
      fallen: { peak: number; rise: number }[] = [];
    for (const i of order) {
      const met: { peak: number; into: number }[] = [];
      if (above[i].length) {
        up[i] = find(above[i][0]);
        for (const j of above[i]) {
          const a = find(i),
            b = find(j);
          if (a === b) continue;
          const [high, low] = rank[a] < rank[b] ? [a, b] : [b, a];
          if (!(f[low] - f[i] < limit)) continue;
          up[low] = high;
          fallen.push({ peak: low, rise: f[low] - f[i] });
          met.push({ peak: low, into: high });
        }
      }
      visit?.(i, met);
    }
    return { find, fallen };
  };
  const free = sweep(Infinity),
    rise = new Map(free.fallen.map((v) => [v.peak, v.rise]));
  for (const i of order) if (free.find(i) === i) rise.set(i, f[i]);
  const peaks = [...rise].sort((a, b) => b[1] - a[1] || a[0] - b[0]),
    top = peaks.slice(0, 60);
  const chart = () => ({
    title: "봉우리가 솟은 높이, 큰 것부터",
    values: top.map((v) => v[1]),
    labels: top.map((v) => labels[v[0]]),
    threshold: tau,
  });
  const kept = peaks.filter((v) => v[1] >= tau).length;
  say(
    "stability",
    "persistence",
    `봉우리 ${peaks.length}개 가운데 ${fixed(tau)} 이상 솟은 것은 ${kept}개입니다.`,
    { focus: peaks.slice(0, kept).map((v) => v[0]), edges: [] },
    { bars: chart(), facts: { 봉우리: peaks.length, "τ 이상": kept } },
  );

  const names = new Map<number, number>(),
    links: { a: number; b: number }[] = [],
    alive: number[] = [],
    shown = pacer(n, 170, 6);
  const centers = () =>
    alive.map((i) => ({ ...project(rows[i]), id: i, label: names.get(i)! }));
  let visited = 0;
  const { find } = sweep(tau, (i, met) => {
    if (!above[i].length) {
      names.set(i, names.size);
      alive.push(i);
      labels[i] = names.get(i)!;
      // Lone points are peaks too; only the early ones are told one by one.
      if (alive.length <= 12 || shown(visited))
        say(
          "core",
          "peak",
          `점 ${i + 1}은 이웃 가운데 가장 높아 새 봉우리입니다.`,
          { labels: [...labels], centers: centers(), focus: [i] },
          { bars: chart() },
        );
    } else {
      const to = above[i][0];
      links.push({ a: i, b: to });
      labels[i] = labels[to];
      for (const { peak, into } of met) {
        const from = names.get(peak)!,
          target = names.get(into)!;
        labels.forEach((l, q) => {
          if (l === from) labels[q] = target;
        });
        alive.splice(alive.indexOf(peak), 1);
        say(
          "merge",
          "merge",
          `점 ${i + 1}에서 두 봉우리가 만납니다. 낮은 쪽이 ${fixed(f[peak] - f[i])}만 솟아 합칩니다.`,
          {
            labels: [...labels],
            centers: centers(),
            edges: [...links],
            focus: [i, peak, into],
          },
          { bars: chart() },
        );
      }
      if (!met.length && shown(visited))
        say(
          "expand",
          "climb",
          `점 ${i + 1}은 가장 높은 이웃 ${to + 1}의 군집에 들어갑니다.`,
          { labels: [...labels], edges: [...links], focus: [i, to] },
          { bars: chart() },
        );
    }
    visited++;
  });
  const low = alive.filter((i) => f[i] < tau);
  if (low.length) {
    rows.forEach((_, i) => {
      if (f[find(i)] < tau) labels[i] = NOISE;
    });
    for (const i of low) alive.splice(alive.indexOf(i), 1);
    say(
      "prune",
      "low",
      `높이가 ${fixed(tau)}에 못 미치는 봉우리 ${low.length}개는 노이즈로 둡니다.`,
      { labels: [...labels], centers: centers(), focus: low },
      { bars: chart() },
    );
  }
  const final = compactLabels(labels);
  final.forEach((l, i) => (labels[i] = l));
  alive.forEach((i) => names.set(i, final[i]));
  say(
    "finish",
    "done",
    `뚜렷하게 솟은 봉우리 ${alive.length}개가 군집입니다.`,
    { labels: final, centers: centers(), edges: [...links], focus: [] },
    { bars: chart() },
    { clusters: alive.length, noise: final.filter((l) => l < 0).length },
  );
};
