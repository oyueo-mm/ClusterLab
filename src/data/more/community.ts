import type { DatasetDefinition } from "../recommendations";
import type { GraphDataset } from "../../engine/dataset";
import type { Point } from "../../engine/types";
import { random } from "../../engine/math";
import { shuffle } from "../../engine/more/kit";

type Rng = () => number;
/** Units of about `size` nodes: big networks get more communities, not bigger ones. */
const units = (count: number, size: number, least: number) => {
  const k = Math.max(least, Math.round(count / size));
  return Array.from({ length: k }, (_, u) =>
    Array.from({ length: count }, (_, i) => i).filter(
      (i) => Math.min(k - 1, Math.floor((i * k) / count)) === u,
    ),
  );
};
/** Middle points of k units: on a circle while they fit, on a square grid beyond that. */
function middles(k: number): { at: Point[]; reach: number } {
  if (k <= 6) {
    const reach = [0.3, 0.3, 0.15, 0.17, 0.15, 0.13, 0.12][k];
    return {
      at: Array.from({ length: k }, (_, u) => ({
        x: 0.5 + 0.29 * Math.cos((2 * Math.PI * (u + 0.5)) / k - Math.PI / 2),
        y: 0.5 + 0.29 * Math.sin((2 * Math.PI * (u + 0.5)) / k - Math.PI / 2),
      })),
      reach,
    };
  }
  const side = Math.ceil(Math.sqrt(k));
  return {
    // Every other row runs backwards, so neighbours in number stay neighbours in place.
    at: Array.from({ length: k }, (_, u) => {
      const row = Math.floor(u / side),
        step = u % side;
      return {
        x: (0.5 + (row % 2 ? side - 1 - step : step)) / side,
        y: (0.5 + row) / side,
      };
    }),
    reach: 0.36 / side,
  };
}
/** Evenly spread seats in a disc, in random order. */
function seats(center: Point, count: number, reach: number, rng: Rng): Point[] {
  const turn = 2 * Math.PI * rng();
  return shuffle(
    Array.from({ length: count }, (_, i) => {
      const r = reach * Math.sqrt((i + 0.5) / count),
        angle = turn + i * 2.39996;
      return {
        x: center.x + r * Math.cos(angle),
        y: center.y + r * Math.sin(angle),
      };
    }),
    rng,
  );
}
function network(
  count: number,
  provenance: GraphDataset["provenance"],
  build: (
    place: (i: number, p: Point) => void,
    link: (a: number, b: number) => void,
  ) => void,
): GraphDataset {
  const position = Array.from({ length: count }, () => ({ x: 0.5, y: 0.5 })),
    seen = new Set<string>(),
    edges: GraphDataset["edges"] = [];
  build(
    (i, p) => (position[i] = p),
    (a, b) => {
      const key = `${Math.min(a, b)},${Math.max(a, b)}`;
      // A tiny network may have an empty group: then there is nobody to link.
      if (!(a >= 0 && b >= 0) || a === b || seen.has(key)) return;
      seen.add(key);
      edges.push({ source: `v${a}`, target: `v${b}`, weight: 1 });
    },
  );
  return {
    kind: "graph",
    nodes: position.map((p, i) => ({ id: `v${i}`, position: p })),
    edges,
    directed: false,
    provenance,
  };
}
/** Links a group with probability p on top of a ring, so that it never falls apart. */
function dense(
  own: number[],
  p: number,
  rng: Rng,
  link: (a: number, b: number) => void,
) {
  own.forEach((i, x) => {
    if (own.length > 1) link(i, own[(x + 1) % own.length]);
    for (let y = x + 1; y < own.length; y++) if (rng() < p) link(i, own[y]);
  });
}
const between = (a: Point, b: Point, t: number): Point => ({
  x: a.x + t * (b.x - a.x),
  y: a.y + t * (b.y - a.y),
});
const define = (
  id: string,
  name: string,
  nameEn: string,
  description: string,
  build: (
    seed: number,
    count: number,
    make: (
      parameters: Record<string, number>,
      draw: Parameters<typeof network>[2],
    ) => GraphDataset,
  ) => GraphDataset,
): DatasetDefinition => ({
  id,
  name,
  nameEn,
  description,
  kind: "graph",
  seed: 42,
  count: 48,
  dimensions: 2,
  generator: id,
  generate: (seed, count) =>
    build(seed, count, (parameters, draw) =>
      network(
        count,
        { generator: id, seed, parameters: { count, ...parameters } },
        draw,
      ),
    ),
});
/** A ring of groups; the last two nodes of each also belong to the next one. */
const sharedRing = (
  id: string,
  name: string,
  nameEn: string,
  description: string,
  inside: number,
  size: number,
  shared: number,
) =>
  define(id, name, nameEn, description, (seed, count, make) =>
    make({ inside, shared }, (place, link) => {
      const rng = random(seed),
        all = units(count, size, 3),
        { at, reach } = middles(all.length);
      // The last two nodes of a unit also belong to the next unit.
      const both = all.map((unit) =>
        unit.length >= 6 ? unit.slice(-shared) : [],
      );
      all.forEach((unit, u) => {
        const next = (u + 1) % all.length,
          own = unit.filter((i) => !both[u].includes(i));
        seats(at[u], own.length, reach * 0.8, rng).forEach((p, x) =>
          place(own[x], p),
        );
        both[u].forEach((i, x) => {
          const middle = between(at[u], at[next], 0.5),
            span = Math.hypot(at[next].x - at[u].x, at[next].y - at[u].y) || 1,
            off = (x - (shared - 1) / 2) * reach * 0.5;
          place(i, {
            x: middle.x + (off * (at[next].y - at[u].y)) / span,
            y: middle.y - (off * (at[next].x - at[u].x)) / span,
          });
        });
        dense(
          [...unit, ...both[(u + all.length - 1) % all.length]],
          inside,
          rng,
          link,
        );
      });
    }),
  );
/** Datasets that only this group needs; ids start with "community-". */
export const communityDatasets: DatasetDefinition[] = [
  define(
    "community-roles",
    "허브와 이상치가 있는 모임",
    "Hubs and outliers",
    "촘촘한 모임 사이를 잇는 허브와 한 줄로 매달린 노드",
    (seed, count, make) =>
      make({ inside: 0.75 }, (place, link) => {
        const rng = random(seed),
          all = units(count, 16, 2),
          { at, reach } = middles(all.length);
        const parts = all.map((unit) => {
          const extra = unit.length >= 8;
          return {
            members: extra ? unit.slice(0, -3) : unit,
            loose: extra ? unit.slice(-3, -1) : [],
            hub: extra ? unit.slice(-1) : [],
          };
        });
        parts.forEach(({ members, loose, hub }, u) => {
          const next = (u + 1) % all.length;
          seats(at[u], members.length, reach * 0.85, rng).forEach((p, x) =>
            place(members[x], p),
          );
          dense(members, 0.75, rng, link);
          const tie = shuffle(members, rng);
          loose.forEach((i, x) => {
            // Outside the disc, on the side away from the middle of the drawing.
            const out = Math.atan2(at[u].y - 0.5, at[u].x - 0.5) + (x - 0.5);
            place(i, {
              x: at[u].x + reach * 1.25 * Math.cos(out),
              y: at[u].y + reach * 1.25 * Math.sin(out),
            });
            link(i, tie[x]);
          });
          hub.forEach((i) => {
            place(i, between(at[u], at[next], 0.5));
            tie.slice(2, 4).forEach((j) => link(i, j));
            shuffle(parts[next].members, rng)
              .slice(0, 2)
              .forEach((j) => link(i, j));
          });
        });
      }),
  ),
  sharedRing(
    "community-shared",
    "이웃 모임과 회원을 나누는 고리",
    "Shared members",
    "이웃한 두 모임에 똑같이 속한 노드가 둘씩 있는 연결",
    0.75,
    12,
    2,
  ),
  sharedRing(
    "community-cliques",
    "회원을 나누는 클리크 고리",
    "Overlapping cliques",
    "거의 모두 이어진 모임이 이웃 모임과 노드를 하나씩 나누는 연결",
    0.95,
    8,
    1,
  ),
  define(
    "community-complexes",
    "성긴 연결 속 촘촘한 덩어리",
    "Dense complexes",
    "드문드문 이어진 노드 사이에 거의 모두 이어진 작은 덩어리가 숨은 연결",
    (seed, count, make) =>
      make({ inside: 0.95 }, (place, link) => {
        const rng = random(seed),
          all = units(count, 12, 2),
          { at, reach } = middles(all.length),
          loose: { i: number; p: Point }[] = [];
        const cores = all.map((unit) =>
          unit.slice(0, Math.max(2, Math.round(unit.length * 0.58))),
        );
        all.forEach((unit, u) => {
          const spots = seats(at[u], cores[u].length, reach * 0.55, rng);
          cores[u].forEach((i, x) => place(i, spots[x]));
          dense(cores[u], 0.95, rng, link);
          unit.slice(cores[u].length).forEach((i, x, rest) => {
            const angle = 2 * Math.PI * ((x + 0.5 * rng()) / rest.length),
              p = {
                x: at[u].x + reach * 1.3 * Math.cos(angle),
                y: at[u].y + reach * 1.3 * Math.sin(angle),
              };
            place(i, p);
            loose.push({ i, p });
            link(i, cores[u][Math.floor(rng() * cores[u].length)]);
          });
        });
        // Each loose node also knows one other loose node close by.
        loose.forEach(({ i, p }) => {
          const near = loose
            .filter((v) => v.i !== i)
            .sort(
              (a, b) =>
                Math.hypot(a.p.x - p.x, a.p.y - p.y) -
                Math.hypot(b.p.x - p.x, b.p.y - p.y),
            );
          if (near.length && rng() < 0.7)
            link(i, near[Math.floor(rng() * Math.min(4, near.length))].i);
        });
      }),
  ),
  define(
    "community-nested",
    "모임 속의 작은 모임",
    "Nested communities",
    "작은 모임 둘이 큰 모임 하나를 이루는 두 단계 연결",
    (seed, count, make) =>
      make({ inside: 0.9, pair: 0.14 }, (place, link) => {
        const rng = random(seed),
          all = units(count, 16, 2),
          { at, reach } = middles(all.length);
        const halves = all.map((unit) => {
          const cut = Math.ceil(unit.length / 2);
          return [unit.slice(0, cut), unit.slice(cut)];
        });
        halves.forEach((pair, u) => {
          const angle = Math.atan2(at[u].y - 0.5, at[u].x - 0.5) + Math.PI / 2;
          pair.forEach((own, h) => {
            const side = (h ? 1 : -1) * reach * 0.62,
              middle = {
                x: at[u].x + side * Math.cos(angle),
                y: at[u].y + side * Math.sin(angle),
              };
            seats(middle, own.length, reach * 0.45, rng).forEach((p, x) =>
              place(own[x], p),
            );
            dense(own, 0.9, rng, link);
          });
          for (const i of pair[0])
            for (const j of pair[1]) if (rng() < 0.14) link(i, j);
          const next = halves[(u + 1) % halves.length];
          for (let e = 0; e < 2; e++)
            link(
              pair[1][Math.floor(rng() * pair[1].length)],
              next[0][Math.floor(rng() * next[0].length)],
            );
        });
      }),
  ),
  define(
    "community-triangles",
    "삼각형 고리",
    "Ring of triangles",
    "작은 삼각형이 간선 하나씩으로 이어져 만든 고리",
    (seed, count, make) =>
      make({ size: 3 }, (place, link) => {
        const k = Math.max(1, Math.floor(count / 3)),
          rng = random(seed),
          start = 2 * Math.PI * rng();
        const own = (u: number) =>
          Array.from({ length: count }, (_, i) => i).filter(
            (i) => Math.min(k - 1, Math.floor(i / 3)) === u,
          );
        const size = Math.min(0.12, 0.9 / k);
        for (let u = 0; u < k; u++) {
          const angle = start + (2 * Math.PI * u) / k,
            members = own(u);
          members.forEach((i, x) => {
            const turn = angle + (2 * Math.PI * x) / members.length;
            place(i, {
              x: 0.5 + 0.38 * Math.cos(angle) + size * 0.55 * Math.cos(turn),
              y: 0.5 + 0.38 * Math.sin(angle) + size * 0.55 * Math.sin(turn),
            });
            members.slice(x + 1).forEach((j) => link(i, j));
          });
          if (k > 1) link(members[1], own((u + 1) % k).at(-1)!);
        }
      }),
  ),
];
