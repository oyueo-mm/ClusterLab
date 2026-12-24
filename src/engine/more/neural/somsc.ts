/**
 * SOM-SC: a self-organizing map (Kohonen 1982) whose neuron count is the cluster count,
 * as in PyClustering's somsc (no separate paper). The map is a 1×K chain.
 * Differences from PyClustering: the chain is laid along the widest feature instead of
 * the second one, rows are visited in a seeded random order, and the neighbourhood
 * radius is a parameter.
 */
import type { MoreEngine } from "../spec";
import { narrator, projector, rowsOf, wholeK } from "../kit";
import { nearest, som } from "./som";

export const somsc: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    project = projector(points, rows),
    say = narrator(r);
  const map = som(rows, 1, k, o);
  let labels = Array(n).fill(-2) as number[];
  const drawn = (names?: number[]) => {
    const at = map.weights.map(project);
    return {
      centers: at.map((p, i) => ({ ...p, id: i, label: names?.[i] ?? i })),
      chain: [{ points: at, dashed: true }],
    };
  };
  const emit = (
    kind: "initialize" | "prototype" | "assign",
    phase: string,
    text: string,
    focus: number[],
  ) => {
    const { centers, chain } = drawn();
    say(kind, phase, text, { labels, centers, focus }, { curves: chain });
  };
  emit(
    "initialize",
    "chain",
    `뉴런 ${k}개를 한 줄로 이어 데이터 범위에 고르게 놓습니다.`,
    [],
  );
  const stride = Math.ceil(n / 150);
  let shift = Infinity,
    epoch = 0;
  while (epoch < o.epochs && shift >= 1e-3) {
    epoch++;
    const { radius, rate } = map.schedule(epoch);
    let seen = 0;
    const pending = [...labels];
    shift = map.epoch(epoch, (i, winner, before) => {
      pending[i] = winner;
      if (epoch > 1) return;
      if (seen < 6)
        say(
          "distance",
          "winner",
          `이 점에 가장 가까운 뉴런은 ${winner + 1}번입니다. 거리 ${before.toFixed(3)}`,
          { focus: [i] },
        );
      if (seen++ % stride === 0 || seen === n) {
        labels = [...pending];
        emit(
          "prototype",
          "learn",
          `${winner + 1}번 뉴런과 가까운 이웃 뉴런을 이 점 쪽으로 당깁니다.`,
          [i],
        );
      }
    });
    labels = rows.map((x) => nearest(map.weights, x));
    const error = map.error();
    const { centers, chain } = drawn();
    say(
      "assign",
      "epoch",
      `${epoch}회차를 마쳤습니다. 점과 뉴런의 평균 거리는 ${error.toFixed(3)}입니다.`,
      {
        labels,
        centers,
        focus: [],
        metric: [...r.state.metric, error],
        metricName: "점과 뉴런의 평균 거리",
      },
      {
        curves: chain,
        facts: {
          "학습 회차": epoch,
          학습률: rate,
          "이웃 반경": radius,
          "평균 거리": error,
        },
      },
    );
  }
  // Neurons that won nothing leave no gap in the final numbering.
  const winners = map.weights
      .map((_, j) => j)
      .filter((j) => labels.includes(j)),
    names = map.weights.map((_, j) => winners.indexOf(j)),
    final = labels.map((l) => names[l]),
    used = winners.length;
  say(
    "finish",
    "done",
    used < k
      ? `점을 얻은 뉴런 ${used}개가 군집이 됩니다. ${k - used}개는 비었습니다.`
      : `뉴런 ${k}개가 맡은 점들이 군집입니다.`,
    { labels: final, centers: drawn(names).centers, focus: [] },
    {},
    { clusters: used, epochs: epoch },
  );
};
