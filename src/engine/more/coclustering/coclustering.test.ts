import { describe, expect, it } from "vitest";
import { run } from "../../run";
import { stateAt } from "../../trace";
import { algorithmDefaults, type Params } from "../../types";
import { random } from "../../math";
import type { MatrixAnalysis } from "../../matrixTypes";
import { meanSquaredResidue } from "../../algorithms/matrixCommon";
import { generateRecommended } from "../../../data/recommendations";
import { coclusteringLessons } from "../../../data/lessons/more/coclustering";
import { moreIds, type MoreId } from "../ids";
import { range } from "./common";
import { Block, gainOf, weightedOrder } from "./floc";
import { normalizeTables, signatureStep, threshold } from "./isa";
import { blockMass, mutualInformation, rowDivergence, solveItcc } from "./itcc";
import { binomialTail, growMotif, statesOf } from "./xmotifs";
import reference from "./fixtures/isa.json";

type Id = MoreId<"coclustering">;
const solve = (id: Id, values: number[][], o: Partial<Params> = {}) => {
  const trace = run(
      id,
      [],
      { ...algorithmDefaults(id), ...o },
      { kind: "matrix", values },
    ),
    end = stateAt(trace, trace.steps.length);
  return {
    trace,
    end,
    boxes: (end.analysis as MatrixAnalysis).biclusters,
    result: trace.steps.at(-1)!.result!,
  };
};
const lesson = (id: Id) => {
  const data = coclusteringLessons[id].experimentDataset!;
  if (data.kind !== "matrix") throw new Error("matrix expected");
  return data.values;
};
const drawn = (id: string, count = 24) => {
  const data = generateRecommended(id, { count });
  if (data.kind !== "matrix") throw new Error("matrix expected");
  return data.values;
};
const noise = (n: number, m: number, seed: number) => {
  const rng = random(seed);
  return range(n).map(() => range(m).map(() => 10 * rng()));
};
const subsets = (m: number) =>
  range(2 ** m).map((bits) => range(m).filter((j) => (bits >> j) & 1));

describe("xMOTIFs", () => {
  it("reproduces the worked example", () => {
    const values = lesson("xMOTIFs"),
      states = values.map((row) => statesOf(row, 0.01, 3));
    expect(states[0]).toEqual([0, 0, 0, -1, -1, -1]);
    expect(growMotif(states, range(6), 0, [1, 2])).toEqual({
      rows: [0, 1, 2],
      columns: [0, 1, 2],
    });
    expect(binomialTail(10, 5, 0.05)).toBeCloseTo(0.0000637, 7);
    const { end, boxes } = solve(
      "xMOTIFs",
      values,
      coclusteringLessons.xMOTIFs.experimentParams,
    );
    expect(end.labels).toEqual([0, 0, 0, 1, 1, 1]);
    expect(boxes.map((b) => b.columns)).toEqual([
      [0, 1, 2],
      [3, 4, 5],
    ]);
  });
  it("finds as many rows as an exhaustive search over column sets", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const rng = random(seed),
        // Three separate values make every repeated value a state of its own.
        values = range(9).map(() => range(7).map(() => Math.floor(3 * rng()))),
        states = values.map((row) => statesOf(row, 0.5, 3));
      let best = 0;
      for (const columns of subsets(7))
        if (columns.length >= 3)
          best = Math.max(
            best,
            states.filter(
              (s) =>
                s[columns[0]] >= 0 &&
                columns.every((j) => s[j] === s[columns[0]]),
            ).length,
          );
      const { boxes } = solve("xMOTIFs", values, {
        fraction: 3 / 7,
        sampleSize: 2,
        maxNeighbors: 200,
        significance: 0.5,
        biclusterCount: 1,
      });
      expect(boxes[0]?.rows.length ?? 0).toBe(best < 2 ? 0 : best);
    }
  });
  it("recovers planted rows and reports nothing in noise", () => {
    const { end } = solve("xMOTIFs", drawn("coclustering-motifs"));
    expect(end.labels).toEqual(
      range(24).map((i) => (i < 8 ? 0 : i < 14 ? 1 : i < 19 ? 2 : -1)),
    );
    expect(solve("xMOTIFs", drawn("coclustering-noise")).boxes).toEqual([]);
  });
});
describe("ISA", () => {
  it("reproduces the worked example", () => {
    const tables = normalizeTables(lesson("ISA"));
    expect(tables.byRow[0][0]).toBeCloseTo(1.291, 3);
    expect(tables.byRow[0][2]).toBeCloseTo(-0.6455, 4);
    const next = signatureStep(tables, [1, 0, 0, 0, 0, 0], 1, 1, false);
    expect(next.columns).toEqual([1, 1, 0, 0, 0, 0]);
    expect(next.rows).toEqual([1, 1, 0, 0, 0, 0]);
    expect(signatureStep(tables, next.rows, 1, 1, false)).toEqual(next);
    expect(threshold([5, 5, 5], 1, false)).toEqual([0, 0, 0]);
  });
  it("matches numpy on real-valued tables", () => {
    const tables = normalizeTables(reference.values);
    for (const wanted of reference.runs) {
      let rows = range(12).map((i) => +wanted.seed.includes(i)),
        columns: number[] = [];
      for (let t = 0; t < wanted.rounds; t++)
        ({ rows, columns } = signatureStep(
          tables,
          rows,
          wanted.rowCut,
          wanted.columnCut,
          wanted.both,
        ));
      rows.forEach((v, i) => expect(v).toBeCloseTo(wanted.rows[i], 8));
      columns.forEach((v, j) => expect(v).toBeCloseTo(wanted.columns[j], 8));
    }
  });
  it("reaches the three planted modules from many starts", () => {
    const { boxes, result } = solve("ISA", drawn("coclustering-modules"));
    expect(boxes).toHaveLength(3);
    expect(boxes.map((b) => b.rows[0]).sort((a, b) => a - b)).toEqual([
      0, 7, 14,
    ]);
    String(result.seeds)
      .split(" ")
      .forEach((v) => expect(Number(v)).toBeGreaterThan(5));
  });
});
describe("FLOC", () => {
  it("reproduces the worked example", () => {
    const block = (values: number[][]) => new Block(values, [0, 1], [0, 1]);
    expect(
      block([
        [1, 3],
        [2, 4],
      ]).residue,
    ).toBe(0);
    expect(
      block([
        [1, 3],
        [2, 6],
      ]).residue,
    ).toBe(0.25);
    expect(
      gainOf({ residue: 4, volume: 12 }, { residue: 1, volume: 9 }, 2),
    ).toBe(2.75);
    expect(
      gainOf({ residue: 1, volume: 12 }, { residue: 1.2, volume: 16 }, 2),
    ).toBeCloseTo(0.2833, 4);
  });
  it("predicts the residue of every toggle", () => {
    const values = noise(7, 6, 3),
      b = new Block(values, [0, 2, 3, 5], [1, 2, 4]);
    for (let at = 0; at < 13; at++) {
      const next = b.after(at);
      b.toggle(at);
      const { rows, columns } = b.box;
      expect(next.residue).toBeCloseTo(
        meanSquaredResidue(values, rows, columns).residue,
        10,
      );
      expect(next.residue).toBeCloseTo(b.residue, 10);
      b.toggle(at);
    }
  });
  it("orders actions as a permutation that favours large gains", () => {
    const rng = random(1),
      gains = range(20).map((i) => i);
    let first = 0;
    for (let t = 0; t < 200; t++) {
      const order = weightedOrder(gains, rng);
      expect([...order].sort((a, b) => a - b)).toEqual(gains);
      first += order.indexOf(19) - order.indexOf(0);
    }
    expect(first).toBeLessThan(0);
  });
  it("stops with every kept bicluster under the limit and impossible to extend", () => {
    for (const seed of [42, 137, 5]) {
      const values = drawn("coclustering-shifted"),
        { boxes, result } = solve("FLOC", values, { seed });
      expect(result.converged).toBe("true");
      for (const box of boxes) {
        expect(
          meanSquaredResidue(values, box.rows, box.columns).residue,
        ).toBeLessThanOrEqual(0.03);
      }
      // One bicluster alone: every action was its own, so no growth may be left.
      const alone = solve("FLOC", values, { seed, biclusterCount: 1 });
      for (const box of alone.boxes) {
        const b = new Block(values, box.rows, box.columns);
        for (let at = 0; at < values.length + values[0].length; at++) {
          const next = b.after(at);
          expect(
            next.rows * next.columns > b.volume && next.residue <= 0.03,
          ).toBe(false);
        }
      }
    }
  });
  it("recovers both shifted blocks", () => {
    const { end, boxes } = solve("FLOC", drawn("coclustering-shifted"));
    expect(boxes.map((b) => [b.rows.length, b.columns.length])).toEqual([
      [10, 8],
      [10, 8],
    ]);
    expect(end.labels.slice(20)).toEqual([-1, -1, -1, -1]);
  });
});
describe("Information-Theoretic Co-Clustering", () => {
  const normal = (values: number[][]) => {
    const all = values.flat().reduce((a, b) => a + b, 0);
    return values.map((row) => row.map((v) => v / all));
  };
  it("reproduces the worked example", () => {
    const p = normal(lesson("Information-Theoretic Co-Clustering")),
      rows = [0, 0, 0, 1],
      columns = [0, 0, 1, 1];
    expect(mutualInformation(p)).toBeCloseTo(1, 12);
    expect(blockMass(p, rows, columns, 2, 2)).toEqual([
      [0.5, 0.25],
      [0, 0.25],
    ]);
    expect(
      mutualInformation(p) -
        mutualInformation(blockMass(p, rows, columns, 2, 2)),
    ).toBeCloseTo(0.6887, 4);
    const d = rowDivergence(p, rows, columns, 2, 2);
    expect(d[2][0]).toBeCloseTo(Math.log2(3), 12);
    expect(d[2][1]).toBeCloseTo(0, 12);
    const { end, result } = solve(
      "Information-Theoretic Co-Clustering",
      lesson("Information-Theoretic Co-Clustering"),
      { k: 2, biclusterCount: 2 },
    );
    expect(end.labels).toEqual([0, 0, 1, 1]);
    expect(result.loss).toBeCloseTo(0, 12);
  });
  const table = (seed: number) => {
    const rng = random(seed);
    return normal(
      range(6).map(() => range(5).map(() => Math.floor(6 * rng()) + 0.1)),
    );
  };
  it("loses what the paper's lemma says: KL between p and q", () => {
    const p = table(9),
      rows = [0, 1, 1, 0, 2, 2],
      columns = [1, 0, 0, 1, 1],
      mass = blockMass(p, rows, columns, 3, 2),
      px = p.map((r) => r.reduce((a, b) => a + b, 0)),
      py = range(5).map((j) => p.reduce((s, r) => s + r[j], 0));
    let kl = 0;
    p.forEach((row, i) =>
      row.forEach((v, j) => {
        const a = rows[i],
          b = columns[j],
          rowMass = mass[a].reduce((x, y) => x + y, 0),
          columnMass = mass.reduce((s, x) => s + x[b], 0);
        kl +=
          v *
          Math.log2(v / ((mass[a][b] * px[i] * py[j]) / rowMass / columnMass));
      }),
    );
    expect(mutualInformation(p) - mutualInformation(mass)).toBeCloseTo(kl, 12);
  });
  /** The least loss over every split into at most two and two groups. */
  const exhaustive = (p: number[][]) => {
    let best = { loss: Infinity, rows: [0], columns: [0] };
    for (const a of subsets(p.length))
      for (const b of subsets(p[0].length)) {
        const rows = p.map((_, i) => +a.includes(i)),
          columns = p[0].map((_, j) => +b.includes(j)),
          loss =
            mutualInformation(p) -
            mutualInformation(blockMass(p, rows, columns, 2, 2));
        if (loss < best.loss - 1e-12) best = { loss, rows, columns };
      }
    return best;
  };
  it("never loses more, never beats the exhaustive optimum, and rests there", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const p = table(seed),
        rng = random(seed),
        best = exhaustive(p);
      for (let t = 0; t < 20; t++) {
        const { stages, settled } = solveItcc(p, 2, 2, 50, rng);
        expect(settled).toBe(true);
        stages
          .slice(1)
          .forEach((s, i) =>
            expect(s.loss).toBeLessThanOrEqual(stages[i].loss + 1e-12),
          );
        expect(stages.at(-1)!.loss).toBeGreaterThanOrEqual(best.loss - 1e-12);
      }
      // Restarts can miss an optimum, but the update must not leave it.
      const d = rowDivergence(p, best.rows, best.columns, 2, 2);
      best.rows.forEach((own, i) =>
        expect(d[i][own]).toBeLessThanOrEqual(d[i][1 - own] + 1e-12),
      );
    }
  });
  it("reaches the exhaustive optimum on a noisy two-by-two block table", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const rng = random(seed),
        p = normal(
          range(6).map((i) =>
            range(5).map((j) => (i < 3 === j < 2 ? 6 : 1) + 2 * rng()),
          ),
        ),
        least = Math.min(
          ...range(20).map(
            () => solveItcc(p, 2, 2, 50, rng).stages.at(-1)!.loss,
          ),
        );
      expect(least).toBeCloseTo(exhaustive(p).loss, 10);
    }
  });
  it("groups documents by proportions, not by length", () => {
    const { end, result } = solve(
      "Information-Theoretic Co-Clustering",
      drawn("coclustering-words"),
    );
    expect(end.labels).toEqual(range(24).map((i) => Math.floor(i / 8)));
    expect(result.columnClusters).toBe(4);
  });
  it("leaves rows without any count outside and rejects negatives", () => {
    const { end } = solve("Information-Theoretic Co-Clustering", [
      [0, 0, 0],
      [3, 0, 1],
      [0, 4, 1],
    ]);
    expect(end.labels[0]).toBe(-1);
    expect(() =>
      solve("Information-Theoretic Co-Clustering", [
        [1, -1],
        [1, 1],
      ]),
    ).toThrow(/0 이상/);
  });
});
describe("every coclustering engine", () => {
  const tables: [string, number[][]][] = [
    ["two rows", noise(2, 3, 1)],
    ["constant table", range(5).map(() => [2, 2, 2, 2])],
    ["duplicates", [...noise(3, 6, 2), ...noise(3, 6, 2), ...noise(3, 6, 2)]],
    ["wide table", noise(6, 40, 3)],
  ];
  for (const id of moreIds.coclustering)
    for (const [name, values] of tables)
      it(`${id}: ${name}`, () => {
        const { end, trace, boxes } = solve(id, values, {
          iterations: 40,
          runs: 5,
        });
        expect(trace.steps.length).toBeGreaterThanOrEqual(3);
        expect(end.labels).toHaveLength(values.length);
        expect(end.labels.every((l) => l >= -1)).toBe(true);
        const used = [...new Set(end.labels.filter((l) => l >= 0))].sort(
          (a, b) => a - b,
        );
        expect(used).toEqual(used.map((_, i) => i));
        for (const b of boxes) {
          expect(b.rows.length).toBeGreaterThan(0);
          expect(b.columns.length).toBeGreaterThan(0);
        }
      });
});
