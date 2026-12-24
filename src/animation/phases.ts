import type { EventKind, Trace } from "../engine/types";

/** Names of the operations a trace can record, as a learner would say them. */
export const phaseNames: Record<EventKind, string> = {
  typicality: "전형성",
  walk: "무작위 보행",
  clique: "클리크 찾기",
  percolate: "이어 붙이기",
  defer: "미루기",
  residue: "잔차",
  mask: "가리기",
  align: "정렬",
  test: "검정",
  refine: "다듬기",
  aggregate: "묶어 줄이기",
  decay: "감쇠",
  prune: "정리",
  inflate: "강화",
  "expand-matrix": "흐름 확산",
  dimension: "차원 고르기",
  grid: "격자",
  graph: "그래프",
  laplacian: "라플라시안",
  eigen: "고유벡터",
  embedding: "임베딩",
  messages: "메시지",
  density: "밀도",
  representatives: "대표점",
  rank: "순위",
  connect: "연결",
  initialize: "초기화",
  distance: "거리",
  assign: "배정",
  move: "중심 이동",
  neighbors: "이웃 찾기",
  core: "핵심점",
  expand: "확장",
  merge: "병합",
  split: "분할",
  prototype: "대표 갱신",
  expectation: "소속 확률",
  maximization: "분포 갱신",
  insert: "넣기",
  "tree-split": "노드 분할",
  mst: "최소 신장 트리",
  condense: "트리 압축",
  stability: "안정성",
  extract: "군집 추출",
  visit: "방문",
  swap: "교환",
  finish: "완료",
};
/** Distinct operations in the order they first happen. */
export const tracePhases = (trace: Trace): EventKind[] => [
  ...new Set(trace.steps.map((step) => step.kind)),
];
/** Position just after the next step of this kind, going round at the end. */
export function nextOfKind(trace: Trace, kind: EventKind, position: number) {
  const from = Math.ceil(position);
  const later = trace.steps.findIndex((s, i) => i >= from && s.kind === kind);
  return (
    (later >= 0 ? later : trace.steps.findIndex((s) => s.kind === kind)) + 1
  );
}
