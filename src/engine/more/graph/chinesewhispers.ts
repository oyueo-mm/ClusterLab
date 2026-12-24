/**
 * Chinese Whispers: Biemann (2006), Chinese Whispers – an Efficient Graph
 * Clustering Algorithm and its Application to Natural Language Processing Problems.
 * Every node starts in its own class; in random order each node takes the class with
 * the largest edge weight in its neighbourhood, at once, ties broken at random.
 * The run also stops early once a whole pass changes nothing.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import { shuffled } from "../../algorithms/communityCommon";
import { compactLabels } from "../kit";
import { graphIntro, openGraph, pacer } from "./common";

export const chineseWhispers: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    rng = random(o.seed),
    labels = points.map((_, i) => i),
    vote = graph.degrees.map((d) =>
      o.affinity === "linear"
        ? 1 / Math.max(1, d)
        : o.affinity === "log"
          ? 1 / Math.log(2 + d)
          : 1,
    ),
    show = pacer(n, 90);
  const classes = () => new Set(labels).size;
  const facts = (pass: number, changed: number) => ({
    회차: pass,
    "바뀐 노드": changed,
    "남은 이름": classes(),
  });
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  say(
    "initialize",
    "own-class",
    "노드마다 서로 다른 이름을 붙입니다.",
    { labels },
    { facts: facts(0, 0) },
  );
  let quiet = false;
  for (let pass = 1; pass <= o.iterations && !quiet; pass++) {
    let changed = 0;
    for (const i of shuffled(n, rng)) {
      const support = new Map<number, number>();
      graph.adjacency[i].forEach((w, j) => {
        if (j !== i)
          support.set(labels[j], (support.get(labels[j]) ?? 0) + w * vote[j]);
      });
      if (!support.size) continue;
      const top = Math.max(...support.values()),
        tied = [...support].filter(([, w]) => w >= top * (1 - 1e-12)),
        [next] = tied[tied.length > 1 ? Math.floor(rng() * tied.length) : 0];
      if (next === labels[i]) continue;
      labels[i] = next;
      changed++;
      if (show())
        say(
          "assign",
          "whisper",
          tied.length > 1
            ? `${i + 1}번 노드의 이웃 이름이 비겨 하나를 뽑습니다. 무게 ${top.toFixed(2)}`
            : `${i + 1}번 노드가 이웃에서 가장 무거운 이름을 따릅니다. 무게 ${top.toFixed(2)}`,
          { labels, focus: [i] },
          { facts: facts(pass, changed) },
        );
    }
    quiet = changed === 0;
    say(
      "visit",
      "pass",
      quiet
        ? `${pass}번째 회차에는 아무도 이름을 바꾸지 않았습니다.`
        : `${pass}번째 회차를 마칩니다. ${changed}개가 바뀌어 이름이 ${classes()}개 남았습니다.`,
      {
        labels,
        focus: [],
        metric: [...r.state.metric, changed],
        metricName: "회차별 바뀐 노드",
      },
      { facts: facts(pass, changed) },
    );
  }
  const final = compactLabels(labels);
  say(
    "finish",
    "done",
    quiet
      ? `이름이 같은 노드끼리 묶어 군집 ${classes()}개를 얻습니다.`
      : `정한 회차가 끝났습니다. 군집은 ${classes()}개이며 아직 바뀔 수 있습니다.`,
    { labels: final, focus: [] },
    {},
    { clusters: classes(), settled: String(quiet) },
  );
};
