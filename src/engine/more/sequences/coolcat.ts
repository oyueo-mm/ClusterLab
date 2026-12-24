/**
 * COOLCAT: D. Barbará, Y. Li & J. Couto (2002), COOLCAT: An Entropy-Based Algorithm for
 * Categorical Clustering. CIKM, 582–589.
 * Keeps the expected entropy Σ |C|/n · H(C) low, H(C) being the sum of the attribute entropies.
 * The first K records are chosen from a sample to be as unlike as possible; the others join
 * one by one where the expected entropy rises least; after every batch the worst-fitting
 * share is taken out and placed again. Read next to the R package clbustos/coolcat-r.
 * Choices made here: records come in the given order; the taken-out records leave their
 * clusters together before the first one returns; ties go to the earlier cluster.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { compactLabels, narrator, shuffle, UNSEEN, wholeK } from "../kit";
import { pacer, whole } from "../density/common";
import { membersOf, namesOf, recordsOf, typicalTable } from "../records/common";

const part = (x: number) => (x > 1 ? x * Math.log2(x) : 0);
/** Value counts of one cluster. `load` is |C|·H(C) in bits. */
export class Counts {
  size = 0;
  readonly tables: Map<string, number>[];
  load = 0;
  constructor(columns: number) {
    this.tables = Array.from({ length: columns }, () => new Map());
  }
  /** Rise of |C|·H(C) if the record joined. */
  rise(row: string[]) {
    let v = row.length * (part(this.size + 1) - part(this.size));
    row.forEach((x, j) => {
      const c = this.tables[j].get(x) ?? 0;
      v -= part(c + 1) - part(c);
    });
    return v;
  }
  add(row: string[]) {
    this.load += this.rise(row);
    this.size++;
    row.forEach((x, j) =>
      this.tables[j].set(x, (this.tables[j].get(x) ?? 0) + 1),
    );
  }
  remove(row: string[]) {
    this.size--;
    row.forEach((x, j) => this.tables[j].set(x, this.tables[j].get(x)! - 1));
    this.load -= this.rise(row);
  }
  /** Product over the attributes of the share of records with the same value. */
  fit(row: string[]) {
    return row.reduce(
      (p, x, j) => (p * (this.tables[j].get(x) ?? 0)) / this.size,
      1,
    );
  }
}
/** Entropy of two records together: one bit for every attribute that differs. */
export const pairEntropy = (a: string[], b: string[]) =>
  a.reduce((s, v, j) => s + (v === b[j] ? 0 : 1), 0);
/** Expected entropy of a partition, from scratch. */
export function expectedEntropy(rows: string[][], labels: number[]) {
  const all = new Map<number, Counts>();
  rows.forEach((row, i) => {
    if (labels[i] < 0) return;
    if (!all.has(labels[i])) all.set(labels[i], new Counts(row.length));
    all.get(labels[i])!.add(row);
  });
  const total = [...all.values()].reduce((s, c) => s + c.size, 0);
  return [...all.values()].reduce((s, c) => s + c.load, 0) / total;
}
/** Sample positions, each as far as possible from the ones before. */
export function unlike(rows: string[][], sample: number[], k: number) {
  let chosen = [sample[0]],
    most = -1;
  sample.forEach((a, x) =>
    sample.slice(0, x).forEach((b) => {
      const v = pairEntropy(rows[a], rows[b]);
      if (v > most) {
        most = v;
        chosen = [b, a];
      }
    }),
  );
  chosen = chosen.slice(0, k);
  while (chosen.length < Math.min(k, sample.length)) {
    let pick = -1,
      widest = -1;
    for (const i of sample) {
      if (chosen.includes(i)) continue;
      const v = Math.min(...chosen.map((c) => pairEntropy(rows[i], rows[c])));
      if (v > widest) {
        widest = v;
        pick = i;
      }
    }
    chosen.push(pick);
  }
  return chosen;
}
export const coolcat: MoreEngine = (points, o, r, input) => {
  const rows = recordsOf(points, input),
    n = rows.length,
    columns = rows[0].length,
    k = wholeK(o, n),
    batch = whole(o.batchSize, 1, "묶음 크기"),
    size = Math.min(n, Math.max(k, whole(o.sampleSize, 2, "표본 크기"))),
    share = o.fraction,
    names = namesOf(columns, input),
    say = narrator(r);
  if (!(share >= 0 && share < 1))
    throw new Error("다시 넣을 비율은 0 이상 1 미만이어야 합니다.");
  const sample = shuffle(
    rows.map((_, i) => i),
    random(o.seed),
  ).slice(0, size);
  let labels = rows.map(() => UNSEEN);
  const clusters = Array.from({ length: k }, () => new Counts(columns)),
    placed = () => clusters.reduce((s, c) => s + c.size, 0),
    entropy = () => clusters.reduce((s, c) => s + c.load, 0) / placed(),
    metric: number[] = [];
  say(
    "initialize",
    "sample",
    `기록 ${size}개를 무작위로 뽑아 처음 자리를 고릅니다.`,
    { labels, focus: sample, metricName: "기대 엔트로피(비트)" },
  );
  unlike(rows, sample, k).forEach((i, c, all) => {
    clusters[c].add(rows[i]);
    labels = [...labels];
    labels[i] = c;
    const near = c
      ? Math.min(...all.slice(0, c).map((j) => pairEntropy(rows[i], rows[j])))
      : 0;
    say(
      "prototype",
      "seed",
      c
        ? `앞의 기록과 속성 ${near}개 이상이 다른 ${i + 1}번 기록으로 ${c + 1}번 군집을 시작합니다.`
        : `가장 다른 두 기록 가운데 ${i + 1}번으로 첫 군집을 시작합니다.`,
      { labels, focus: [i] },
      { table: typicalTable(rows, membersOf(labels), names) },
    );
  });
  /** Cluster with the smallest rise; the entropy change is the rise over the record count. */
  const place = (i: number) => {
    const rises = clusters.map((c) => c.rise(rows[i])),
      best = rises.indexOf(Math.min(...rises));
    clusters[best].add(rows[i]);
    labels[i] = best;
    return { best, rises };
  };
  const waiting = rows.flatMap((_, i) => (labels[i] < 0 ? [i] : [])),
    show = pacer(waiting.length, 60);
  let relocated = 0;
  for (let from = 0; from < waiting.length; from += batch) {
    const now = waiting.slice(from, from + batch);
    now.forEach((i, q) => {
      labels = [...labels];
      const { best, rises } = place(i);
      if (!show(from + q)) return;
      metric.push(entropy());
      say(
        "assign",
        "place",
        `${i + 1}번 기록은 엔트로피가 가장 적게 느는 ${best + 1}번 군집에 넣습니다.`,
        { labels, focus: [i], metric: [...metric] },
        {
          bars: {
            title: "군집마다 넣었을 때 느는 양 (|C|·H, 비트)",
            values: rises,
            labels: rises.map((_, c) => c),
          },
          facts: { "넣은 기록": placed(), "기대 엔트로피": entropy() },
        },
      );
    });
    const poor = now
      .map((i) => ({ i, p: clusters[labels[i]].fit(rows[i]) }))
      .sort((a, b) => a.p - b.p || a.i - b.i)
      .slice(0, Math.floor(share * now.length));
    if (!poor.length) continue;
    const before = labels;
    labels = [...labels];
    for (const { i } of poor) {
      clusters[labels[i]].remove(rows[i]);
      labels[i] = UNSEEN;
    }
    say(
      "defer",
      "worst",
      `이번 묶음에서 군집과 가장 안 맞는 기록 ${poor.length}개를 꺼냅니다.`,
      { labels, focus: poor.map((v) => v.i) },
      {
        table: {
          title: "꺼낸 기록이 군집에 맞는 정도",
          columns: ["기록", "군집", "맞는 정도"],
          rows: poor.map((v) => [v.i + 1, before[v.i] + 1, v.p]),
        },
      },
    );
    labels = [...labels];
    poor.forEach(({ i }) => place(i));
    const moved = poor.filter(({ i }) => labels[i] !== before[i]).length;
    relocated += moved;
    metric.push(entropy());
    say(
      "refine",
      "again",
      moved
        ? `지금의 군집에 맞춰 다시 넣습니다. ${moved}개가 다른 군집으로 갑니다.`
        : "다시 넣어도 모두 있던 군집으로 돌아갑니다.",
      { labels, metric: [...metric] },
      {
        table: typicalTable(rows, membersOf(labels), names),
        facts: { "자리를 바꾼 기록": relocated, "기대 엔트로피": entropy() },
      },
    );
  }
  const final = compactLabels(labels),
    members = membersOf(final);
  say(
    "finish",
    "done",
    `군집 ${members.length}개의 기대 엔트로피는 ${entropy().toFixed(3)}비트입니다.`,
    { labels: final, focus: [] },
    {
      table: typicalTable(rows, members, names),
      bars: {
        title: "군집마다의 엔트로피 H (비트)",
        values: [...new Set(labels)].map(
          (c) => clusters[c].load / clusters[c].size,
        ),
        labels: members.map((_, c) => c),
      },
    },
    { clusters: members.length, entropy: entropy(), relocated },
  );
};
