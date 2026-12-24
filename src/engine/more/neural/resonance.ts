/**
 * The adaptive resonance loop shared by ART 1 and Fuzzy ART: category choice, vigilance
 * test, reset with search, and learning. Both papers use the same steps; ART 1 is the
 * binary case, where min(I, w) is the intersection of two sets of lit features.
 *   choice   T_j = |min(I, w_j)| / (α + |w_j|)
 *   match    r_j = |min(I, w_j)| / |I|  ≥ ρ
 *   learning w_j ← β min(I, w_j) + (1 − β) w_j
 * A free node has all weights 1 and competes with the same T, as in the papers.
 * The differential equations are replaced by their fast-learning equilibrium values.
 */
import type { Params } from "../../types";
import type { Recorder } from "../../trace";
import type { StepsAnalysis } from "../stepsTypes";
import { narrator } from "../kit";

export const size = (v: number[]) => v.reduce((s, x) => s + x, 0);
export const meet = (a: number[], b: number[]) =>
  a.map((v, i) => Math.min(v, b[i]));
/** Rounding slack for real-valued inputs; far below any displayed digit. */
const SLACK = 1e-12;

export interface Resonance {
  inputs: number[][];
  /** Learning rate β after a category's first input; the first is always learned fully. */
  rate: number;
  /** What a category looks like when it learns, in one Korean clause. */
  learned: string;
  view: (
    weights: number[][],
    input: number,
    labels: number[],
  ) => Partial<StepsAnalysis>;
}
export function resonate(r: Recorder, o: Params, model: Resonance) {
  const { inputs, rate } = model,
    n = inputs.length,
    rho = o.vigilance,
    alpha = o.alpha,
    limit = Math.max(1, Math.trunc(o.maxClusters)),
    say = narrator(r);
  if (!(rho >= 0 && rho <= 1))
    throw new Error("경계값은 0과 1 사이여야 합니다.");
  if (!(alpha > 0)) throw new Error("선택 파라미터는 0보다 커야 합니다.");
  const weights: number[][] = [];
  let labels = Array(n).fill(-2) as number[];
  const facts = (epoch: number) => ({
    범주: weights.length,
    "학습 회차": epoch,
    경계값: rho,
  });
  const show = (i: number) => model.view(weights, i, labels);
  say(
    "initialize",
    "ready",
    "아직 범주가 없습니다. 입력을 하나씩 보여 줍니다.",
    {},
    { ...show(0), facts: facts(0) },
  );
  const stride = Math.ceil(n / 300);
  let epoch = 0,
    stable = false;
  while (epoch < o.epochs && !stable) {
    epoch++;
    stable = true;
    for (let i = 0; i < n; i++) {
      const input = inputs[i],
        total = size(input),
        detailed = epoch === 1 && i < 30;
      if (!total) {
        // No feature is lit, so nothing reaches the category layer.
        if (labels[i] !== -1) {
          labels = [...labels];
          labels[i] = -1;
          say(
            "assign",
            "blank",
            "켜진 특성이 없는 입력이라 어느 범주도 반응하지 않습니다.",
            { labels, focus: [i] },
            show(i),
          );
        }
        continue;
      }
      const overlap = weights.map((w) => size(meet(input, w)));
      const choice = overlap.map((v, j) => v / (alpha + size(weights[j])));
      const match = overlap.map((v) => v / total);
      const free = total / (alpha + input.length);
      const order = choice
        .map((_, j) => j)
        .sort((a, b) => choice[b] - choice[a] || a - b);
      const candidates = order.filter(
        (j) => weights.length >= limit || choice[j] >= free,
      );
      const passed = candidates.findIndex((j) => match[j] >= rho - SLACK);
      const winner = passed < 0 ? -1 : candidates[passed];
      const rejected = passed < 0 ? candidates : candidates.slice(0, passed);
      const contest: Partial<StepsAnalysis> = weights.length
        ? {
            bars: {
              title: "범주별 일치도와 경계값",
              values: match,
              labels: match.map((_, j) => j),
              threshold: rho,
            },
            table: {
              title: "찾아본 순서",
              columns: ["범주", "선택값", "일치도", "판정"],
              rows: candidates
                .slice(0, passed < 0 ? undefined : passed + 1)
                .map((j) => [
                  j + 1,
                  choice[j],
                  match[j],
                  j === winner ? "통과" : "탈락",
                ]),
            },
          }
        : {};
      if (detailed && candidates.length)
        say(
          "distance",
          "choice",
          `입력 ${i + 1}에 가장 크게 반응한 범주는 ${candidates[0] + 1}입니다.`,
          { focus: [i] },
          { ...show(i), ...contest, facts: facts(epoch) },
        );
      if (detailed)
        for (const j of rejected)
          say(
            "test",
            "reset",
            `범주 ${j + 1}의 일치도 ${match[j].toFixed(2)}가 경계값 ${rho}보다 낮아 제외합니다.`,
            { focus: [i] },
          );
      let next = winner,
        kind: "insert" | "prototype" | "assign" = "assign",
        text = `입력 ${i + 1}을 범주 ${winner + 1}에 넣습니다. 일치도 ${(match[winner] ?? 0).toFixed(2)}`;
      if (winner >= 0) {
        const old = weights[winner],
          target = meet(input, old),
          learned = old.map((v, k) => v + rate * (target[k] - v));
        if (learned.some((v, k) => Math.abs(v - old[k]) > SLACK)) {
          weights[winner] = learned;
          stable = false;
          kind = "prototype";
          text = `범주 ${winner + 1}에 넣고 ${model.learned}`;
        }
      } else if (weights.length < limit) {
        next = weights.push([...input]) - 1;
        stable = false;
        kind = "insert";
        text = rejected.length
          ? `맞는 범주가 없어 범주 ${next + 1}을 새로 만듭니다.`
          : `입력 ${i + 1}로 범주 ${next + 1}을 만듭니다.`;
      } else text = `맞는 범주도 빈자리도 없어 입력 ${i + 1}을 남겨 둡니다.`;
      const moved = labels[i] !== next;
      if (moved) {
        labels = [...labels];
        labels[i] = next;
        stable = false;
      }
      const due = kind === "insert" || i % stride === 0 || i === n - 1;
      if (moved || kind !== "assign")
        if (due || epoch > 1)
          say(
            kind,
            "resonance",
            text,
            { labels, focus: [i] },
            { ...show(i), ...contest, facts: facts(epoch) },
          );
    }
    say(
      "stability",
      "epoch",
      stable
        ? `${epoch}회차에는 바뀐 것이 없습니다. 학습이 안정되었습니다.`
        : `${epoch}회차를 마쳤습니다. 범주는 ${weights.length}개입니다.`,
      {
        labels,
        focus: [],
        metric: [...r.state.metric, weights.length],
        metricName: "범주 수",
      },
      { facts: facts(epoch) },
    );
  }
  // A category may have lost every input; leave no gaps in the final numbering.
  const used = weights.map((_, j) => j).filter((j) => labels.includes(j));
  const kept = used.map((j) => weights[j]);
  labels = labels.map((l) => (l < 0 ? -1 : used.indexOf(l)));
  say(
    "finish",
    "done",
    stable
      ? `입력을 ${kept.length}개 범주로 나누었습니다.`
      : `정한 회차에서 멈췄습니다. 범주는 ${kept.length}개이고 아직 바뀔 수 있습니다.`,
    { labels, focus: [] },
    {
      ...model.view(kept, -1, labels),
      bars: undefined,
      table: undefined,
      facts: { ...facts(epoch), 범주: kept.length },
    },
    { categories: kept.length, stable: stable ? "예" : "아니요" },
  );
}
