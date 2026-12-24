/**
 * Bayesian hierarchical clustering: K. A. Heller, Z. Ghahramani (2005), ICML, 297–304.
 * Each merge compares "all of this is one Gaussian" with "it splits as its subtrees do"
 * and takes the pair with the largest posterior r = π p(D|H1) / p(D|T). The tree is cut
 * wherever r < 0.5, so the number of clusters is not given.
 *
 * Gaussian likelihood with a normal-inverse-Wishart prior set from the data: mean m0 =
 * data mean, ν0 = d + 2, expected covariance = (share)² · per-column variance (floored),
 * κ0 = share², so cluster means spread as widely as the data. Hyperparameters are fixed,
 * not optimised as the paper also proposes. Pairs are compared by log posterior odds,
 * which rank like r but do not saturate at 1.
 */
import type { MoreEngine } from "../spec";
import { meanOf, narrator, rowsOf } from "../kit";
import { dendrogram, steadyLabels, thinned } from "../hierarchy/common";
import { cholesky, logDetOf, logGamma } from "../mixture/common";
import { above, range } from "./common";

export interface Prior {
  mean: number[];
  kappa: number;
  nu: number;
  /** Diagonal of the inverse-Wishart scale matrix. */
  scale: number[];
}
export interface Stats {
  n: number;
  sum: number[];
  /** Σ (x−m0)(x−m0)ᵀ */
  outer: number[][];
}
export function priorOf(rows: number[][], share: number): Prior {
  const d = rows[0].length,
    mean = meanOf(
      rows,
      rows.map((_, i) => i),
    ),
    variance = mean.map(
      (m, j) => rows.reduce((s, row) => s + (row[j] - m) ** 2, 0) / rows.length,
    ),
    floor = Math.max(...variance) * 1e-3 || 1e-12;
  return {
    mean,
    kappa: share ** 2,
    nu: d + 2,
    // E[Σ] = S0 / (ν0 − d − 1) = S0
    scale: variance.map((v) => share ** 2 * Math.max(v, floor)),
  };
}
export const statsOf = (row: number[], prior: Prior): Stats => {
  const x = row.map((v, j) => v - prior.mean[j]);
  return { n: 1, sum: x, outer: x.map((a) => x.map((b) => a * b)) };
};
export const pooled = (a: Stats, b: Stats): Stats => ({
  n: a.n + b.n,
  sum: a.sum.map((v, j) => v + b.sum[j]),
  outer: a.outer.map((row, i) => row.map((v, j) => v + b.outer[i][j])),
});
/** log ∫ Π N(x|μ,Σ) NIW(μ,Σ) dμ dΣ */
export function logMarginal(s: Stats, prior: Prior): number {
  const d = s.sum.length,
    kappa = prior.kappa + s.n,
    nu = prior.nu + s.n,
    scale = s.outer.map((row, i) =>
      row.map(
        (v, j) =>
          v + (i === j ? prior.scale[i] : 0) - (s.sum[i] * s.sum[j]) / kappa,
      ),
    );
  let out =
    (-s.n * d * Math.log(Math.PI)) / 2 +
    (d / 2) * Math.log(prior.kappa / kappa) +
    (prior.nu / 2) * prior.scale.reduce((t, v) => t + Math.log(v), 0) -
    (nu / 2) * logDetOf(cholesky(scale));
  for (let j = 0; j < d; j++)
    out += logGamma((nu - j) / 2) - logGamma((prior.nu - j) / 2);
  return out;
}
const logAdd = (a: number, b: number) =>
  Math.max(a, b) + Math.log1p(Math.exp(-Math.abs(a - b)));

export interface Branch {
  ids: number[];
  stats: Stats;
  /** log d of the Dirichlet process recursion. */
  logD: number;
  /** log p(D|T) */
  evidence: number;
  /** log of π p(D|H1) over the alternative; +∞ for a leaf. */
  odds: number;
  left?: Branch;
  right?: Branch;
}
export const posterior = (b: Branch) => 1 / (1 + Math.exp(-b.odds));
export function leaf(
  row: number[],
  i: number,
  prior: Prior,
  alpha: number,
): Branch {
  const stats = statsOf(row, prior);
  return {
    ids: [i],
    stats,
    logD: Math.log(alpha),
    evidence: logMarginal(stats, prior),
    odds: Infinity,
  };
}
export function join(
  a: Branch,
  b: Branch,
  prior: Prior,
  alpha: number,
): Branch {
  const stats = pooled(a.stats, b.stats),
    one = Math.log(alpha) + logGamma(stats.n),
    apart = a.logD + b.logD,
    logD = logAdd(one, apart),
    whole = one - logD + logMarginal(stats, prior),
    parts = apart - logD + a.evidence + b.evidence;
  return {
    ids: [],
    stats,
    logD,
    evidence: logAdd(whole, parts),
    odds: whole - parts,
    left: a,
    right: b,
  };
}
/** Largest subtrees whose own merge is believed: the cut at r = 0.5. */
export function believed(root: Branch): Branch[] {
  if (!root.left || !root.right || root.odds >= 0) return [root];
  return [...believed(root.left), ...believed(root.right)];
}
export function bhcMerges(rows: number[][], prior: Prior, alpha: number) {
  const n = rows.length,
    slots: (Branch | null)[] = rows.map((row, i) => leaf(row, i, prior, alpha)),
    // The best partner with a larger slot number, as a tentative merge.
    best: ({ to: number; branch: Branch } | null)[] = [],
    merges: { a: number; b: number; branch: Branch }[] = [];
  const look = (a: number) => {
    let pick: (typeof best)[number] = null;
    for (let b = a + 1; b < n; b++) {
      if (!slots[b]) continue;
      const branch = join(slots[a]!, slots[b]!, prior, alpha);
      if (!pick || branch.odds > pick.branch.odds) pick = { to: b, branch };
    }
    best[a] = pick;
  };
  for (let a = 0; a < n; a++) look(a);
  while (merges.length < n - 1) {
    let a = -1;
    for (let c = 0; c < n; c++)
      if (
        slots[c] &&
        best[c] &&
        (a < 0 || best[c]!.branch.odds > best[a]!.branch.odds)
      )
        a = c;
    const { to: b, branch } = best[a]!;
    branch.ids = [...slots[a]!.ids, ...slots[b]!.ids];
    slots[a] = branch;
    slots[b] = null;
    best[b] = null;
    merges.push({ a, b, branch });
    for (let c = 0; c < n; c++) {
      if (!slots[c]) continue;
      if (c === a || best[c]?.to === a || best[c]?.to === b) look(c);
      else if (c < a) {
        const next = join(slots[c]!, branch, prior, alpha);
        if (!best[c] || next.odds > best[c]!.branch.odds)
          best[c] = { to: a, branch: next };
      }
    }
  }
  return merges;
}
export const bhc: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    alpha = above(o.alpha, "집중도 α는"),
    prior = priorOf(rows, above(o.fraction, "예상 군집 폭은")),
    say = narrator(r);
  say(
    "initialize",
    "start",
    "점마다 군집 하나로 두고, 군집은 정규분포에서 나온다고 가정합니다.",
  );
  const merges = bhcMerges(rows, prior, alpha),
    tree = dendrogram(n),
    node = range(n),
    alive = new Map<number, Branch>(),
    shown = thinned(merges.length, 130),
    beliefs: number[] = [];
  merges.forEach(({ a, b, branch }, i) => {
    const r1 = posterior(branch),
      // −ln r, lifted to the children so the drawing has no crossings.
      height = Math.max(
        Math.log1p(Math.exp(-branch.odds)),
        tree.nodes[node[a]].height,
        tree.nodes[node[b]].height,
      );
    node[a] = tree.join(node[a], node[b], height);
    alive.delete(b);
    alive.set(a, branch);
    beliefs.push(r1);
    const doubtful = branch.odds < 0;
    if (!shown(i) && !(doubtful && merges.length - i <= 12)) return;
    say(
      doubtful ? "test" : "merge",
      doubtful ? "doubt" : "believe",
      doubtful
        ? `합칠 근거가 부족합니다. 한 군집일 확률이 ${(100 * r1).toFixed(1)}%라 경계를 남깁니다.`
        : `한 군집일 확률이 가장 높은 두 묶음을 합칩니다. 확률 ${(100 * r1).toFixed(1)}%`,
      {
        labels: steadyLabels(
          [...alive.values()]
            .flatMap(believed)
            .map((g) => g.ids)
            .filter((ids) => ids.length > 1),
          r.state.labels,
        ),
        focus: branch.ids,
        tree: tree.nodes,
        metric: beliefs,
        metricName: "한 군집일 확률 r",
      },
      {
        facts: {
          "한 군집일 확률": r1,
          "남은 묶음": n - i - 1,
          "로그 증거": branch.evidence,
        },
      },
    );
  });
  const root = merges[merges.length - 1].branch,
    groups = believed(root);
  const inside = (b: Branch): number => (b.odds >= 0 ? posterior(b) : 1);
  const labels = steadyLabels(
    groups.map((g) => g.ids),
    r.state.labels,
    true,
  );
  say(
    "extract",
    "cut",
    `확률이 50%보다 낮은 합치기를 되돌려 군집 ${groups.length}개를 얻습니다.`,
    { labels, focus: [] },
    {
      facts: { 군집: groups.length, "로그 증거": root.evidence },
      table: {
        title: "남은 군집",
        columns: ["군집", "크기", "한 군집일 확률"],
        rows: groups
          .map((g) => [
            labels[g.ids[0]] + 1,
            g.ids.length,
            +inside(g).toFixed(4),
          ])
          .sort((x, y) => x[0] - y[0])
          .slice(0, 24),
      },
    },
    { clusters: groups.length, evidence: root.evidence },
  );
};
