/**
 * Sync-SOM: Novikov & Benderskaya (2014), SYNC-SOM: Double-layer oscillatory network for
 * cluster analysis; layer rules follow PyClustering's syncsom. Layer 1 is a square SOM.
 * Neurons that won at least one point become oscillators in layer 2, coupled when any
 * two of their points lie within the radius. Points take the group of their neuron.
 * Differences from PyClustering: points are captured once more after training ends, the
 * neighbourhood reaches every neuron within the radius, and see oscillators.ts.
 */
import type { MoreEngine } from "../spec";
import type { Edge } from "../../types";
import { random } from "../../math";
import { dist, narrator, projector, rowsOf } from "../kit";
import { nearest, som } from "./som";
import { hands, nameGroups, phaseBars, synchronize } from "./oscillators";

const ORDER = 0.998;
export const syncsom: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    project = projector(points, rows),
    say = narrator(r);
  if (!Number.isSafeInteger(o.grid) || o.grid < 1 || o.grid > 20)
    throw new Error("격자 한 변은 1에서 20 사이의 정수여야 합니다.");
  if (!(o.epsilon >= 0)) throw new Error("연결 반경은 0 이상이어야 합니다.");
  const map = som(rows, o.grid, o.grid, o),
    size = map.weights.length;
  const centers = (labels?: number[]) =>
    map.weights.map((w, id) => ({
      ...project(w),
      id,
      label: labels?.[id] ?? -2,
    }));
  say(
    "initialize",
    "map",
    `뉴런 ${size}개를 격자로 이어 데이터 범위에 폅니다.`,
    { centers: centers(), edges: map.edges },
  );
  let shift = Infinity,
    epoch = 0;
  const stride = Math.ceil(n / 60);
  while (epoch < o.epochs && shift >= 1e-3) {
    epoch++;
    const { radius, rate } = map.schedule(epoch);
    let seen = 0;
    shift = map.epoch(epoch, (i, winner) => {
      if (epoch > 1 || (seen++ % stride && seen > 6)) return;
      say(
        "prototype",
        "learn",
        "가장 가까운 뉴런과 그 이웃을 이 점 쪽으로 당깁니다.",
        {
          centers: centers(),
          focus: [i],
          learning: { winner, radius, rate },
        },
      );
    });
    const error = map.error();
    say(
      "prototype",
      "epoch",
      `${epoch}회차를 마쳤습니다. 점과 뉴런의 평균 거리는 ${error.toFixed(3)}입니다.`,
      {
        centers: centers(),
        focus: [],
        learning: { winner: -1, radius: 0, rate: 0 },
        metric: [...r.state.metric, error],
        metricName: "점과 뉴런의 평균 거리",
      },
      { facts: { "학습 회차": epoch, "평균 거리": error } },
    );
  }
  const owner = rows.map((x) => nearest(map.weights, x)),
    winners = [...new Set(owner)].sort((a, b) => a - b),
    caught = winners.map((w) => owner.flatMap((v, i) => (v === w ? [i] : [])));
  const links: Edge[] = [];
  for (let a = 0; a < winners.length; a++)
    for (let b = a + 1; b < winners.length; b++)
      if (
        caught[a].some((i) =>
          caught[b].some((j) => dist(rows[i], rows[j]) <= o.epsilon),
        )
      )
        links.push({ a, b });
  const rng = random(o.seed + 1),
    start = winners.map(() => rng() * 2 * Math.PI),
    at = winners.map((w) => project(map.weights[w])),
    none = winners.map(() => -2);
  say(
    "extract",
    "layer",
    `점을 맡은 뉴런 ${winners.length}개만 진동자로 둘째 층에 올립니다.`,
    { edges: [] },
    {
      curves: hands(at, start, none),
      bars: phaseBars(start, none),
      facts: { 진동자: winners.length, "빈 뉴런": size - winners.length },
    },
  );
  say(
    "connect",
    "couple",
    `맡은 점끼리 반경 ${o.epsilon} 안에 있는 뉴런을 잇습니다. 연결 ${links.length}개`,
    { edges: links.map(({ a, b }) => ({ a: winners[a], b: winners[b] })) },
  );
  const { frames, end } = synchronize(links, start, ORDER, o.iterations, 1.25);
  const last = frames.length - 1,
    names = nameGroups(
      frames.map((f) => f.roots),
      (f) => (f === last ? 1 : 2),
    );
  // Number the final groups by their first point, not by their first neuron.
  const rank = new Map<number, number>();
  for (const w of owner) {
    const name = names[last][winners.indexOf(w)];
    if (!rank.has(name)) rank.set(name, rank.size);
  }
  const groups = rank.size;
  for (const labels of names)
    labels.forEach((l, i) => (labels[i] = l < 0 ? l : (rank.get(l) ?? l)));
  frames.forEach((frame, f) => {
    const labels = names[f],
      byNeuron = Array(size).fill(-2) as number[];
    winners.forEach((w, i) => (byNeuron[w] = labels[i]));
    const changed = owner.some((w, i) => byNeuron[w] !== r.state.labels[i]);
    say(
      changed ? "assign" : "messages",
      changed ? "lock" : "pull",
      changed
        ? `위상이 맞은 뉴런과 맡은 점이 한 무리가 됩니다. 동기화 정도 ${frame.order.toFixed(3)}`
        : `연결된 뉴런이 서로의 위상을 끌어당깁니다. 동기화 정도 ${frame.order.toFixed(3)}`,
      { labels: owner.map((w) => byNeuron[w]), centers: centers(byNeuron) },
      {
        curves: hands(at, frame.theta, labels),
        bars: phaseBars(frame.theta, labels),
        facts: {
          진동자: winners.length,
          "연결 수": links.length,
          "적분 단계": frame.step,
          "동기화 정도": frame.order,
        },
      },
    );
  });
  say(
    "finish",
    "done",
    `${end === "limit" ? "적분 한도에서 멈췄습니다. " : ""}뉴런 ${winners.length}개가 ${groups}개 무리로 묶였습니다.`,
    {},
    {},
    { groups, neurons: winners.length },
  );
};
