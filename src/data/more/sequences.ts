import type { Dataset, GraphDataset } from "../../engine/dataset";
import type { Point } from "../../engine/types";
import { random } from "../../engine/math";
import { normals } from "../../engine/more/kit";
import type { DatasetDefinition } from "../recommendations";

type Draw = { rng: () => number; normal: () => number };
const tools = (seed: number): Draw => {
  const rng = random(seed);
  return { rng, normal: normals(rng) };
};
const round = (v: number) => Math.round(v * 1000) / 1000;
type About = [id: string, name: string, nameEn: string, description: string];
function define(
  [id, name, nameEn, description]: About,
  kind: Dataset["kind"],
  count: number,
  dimensions: number,
  make: (count: number, draw: Draw) => Dataset,
): DatasetDefinition {
  return {
    id,
    name,
    nameEn,
    description,
    kind,
    seed: 42,
    count,
    dimensions,
    generator: `${id}-v1`,
    generate: (seed, wanted) => ({
      ...make(wanted, tools(seed)),
      provenance: {
        generator: `${id}-v1`,
        seed,
        parameters: { count: wanted },
      },
    }),
  };
}

/** Two sensors around the same level; only the way they move together changes. */
const machine = (about: About, turns: number[], noise: number) =>
  define(about, "stream", 240, 2, (count, { normal }) => {
    const first = Array.from({ length: count + 1 }, normal);
    return {
      kind: "stream",
      samples: Array.from({ length: count }, (_, t) => {
        const state = turns[Math.floor((t * turns.length) / count)],
          x = first[t + 1],
          // Together, against each other, or one step behind.
          y = state === 0 ? x : state === 1 ? -x : first[t];
        return { time: t, values: [round(x), round(y + noise * normal())] };
      }),
    };
  });

/** Rows (x, y, path, time) for paths given as corner points on a 100 × 100 map. */
const paths = (
  about: About,
  steps: number,
  route: (path: number, draw: Draw) => Point[],
) =>
  define(about, "numeric", 16 * steps, 4, (count, draw) => {
    const total = Math.max(1, Math.round(count / steps)),
      values: number[][] = [];
    for (let p = 0; p < total; p++) {
      const size =
          Math.floor(((p + 1) * count) / total) -
          Math.floor((p * count) / total),
        corners = route(p, draw),
        lengths = corners
          .slice(1)
          .map((b, i) => Math.hypot(b.x - corners[i].x, b.y - corners[i].y)),
        whole = lengths.reduce((a, b) => a + b, 0);
      for (let t = 0; t < size; t++) {
        let left = (whole * t) / Math.max(1, size - 1),
          leg = 0;
        while (leg < lengths.length - 1 && left > lengths[leg])
          left -= lengths[leg++];
        const a = corners[leg],
          b = corners[leg + 1],
          share = Math.min(1, left / lengths[leg]);
        values.push([
          round(a.x + share * (b.x - a.x) + 0.5 * draw.normal()),
          round(a.y + share * (b.y - a.y) + 0.5 * draw.normal()),
          p + 1,
          t,
        ]);
      }
    }
    return {
      kind: "numeric",
      values,
      featureNames: ["가로", "세로", "경로", "시각"],
    };
  });
const jitter = (x: number, y: number, by: number, { normal }: Draw): Point => ({
  x: x + by * normal(),
  y: y + by * normal(),
});

const bump = (t: number, at: number, width: number) =>
  Math.exp(-(((t - at) / width) ** 2) / 2);
/** Short marks hidden in a series, for t from 0 to 1. */
const marks: ((t: number) => number)[] = [
  // Two sharp peaks.
  (t) => 3.6 * (bump(t, 0.3, 0.07) + bump(t, 0.7, 0.07)),
  // A sharp peak and a sharp trough.
  (t) => 3.6 * (bump(t, 0.3, 0.07) - bump(t, 0.7, 0.07)),
  // A flat top with steep sides.
  (t) => (t > 0.2 && t < 0.8 ? 3 : 0),
];
const recording = 90,
  markLength = 18;
const recordings = (about: About, kinds: number, blur: number) =>
  define(about, "timeseries", 36, recording, (count, { rng, normal }) => ({
    kind: "timeseries",
    series: Array.from({ length: count }, (_, i) => {
      const kind = kinds ? i % kinds : -1,
        from = Math.floor(rng() * (recording - markLength)),
        swell = [rng(), rng()],
        tide = [1 + rng(), 2.2 + rng()];
      return {
        id: `s${i}`,
        times: Array.from({ length: recording }, (_, j) => j),
        values: Array.from({ length: recording }, (_, j) => {
          const t = (j - from) / (markLength - 1),
            // Every recording drifts in its own way.
            base =
              0.6 *
                Math.sin(2 * Math.PI * ((tide[0] * j) / recording + swell[0])) +
              0.3 *
                Math.sin(2 * Math.PI * ((tide[1] * j) / recording + swell[1]));
          return round(
            base +
              (t >= 0 && t <= 1 && marks[kind] ? marks[kind](t) : 0) +
              blur * normal(),
          );
        }),
      };
    }),
  }));

const goods = [
  "커피",
  "녹차",
  "우유",
  "주스",
  "콜라",
  "맥주",
  "와인",
  "탄산수",
  "코코아",
  "식혜",
];
/** Orders shared by groups of people, as column numbers from least to most liked. */
const tastes = [
  [1, 7, 4, 9, 2, 5],
  [8, 0, 6, 3, 1],
  [5, 2, 0, 7, 9, 3],
];
const ratings = (about: About, planted: boolean) =>
  define(about, "matrix", 60, goods.length, (count, { rng }) => {
    const kindOf = (i: number) =>
      planted ? [0, 1, 2, 0, 1, 2, 0, 3][i % 8] : 3;
    return {
      kind: "matrix",
      values: Array.from({ length: count }, (_, i) => {
        // Some people rate everything high, some use a narrow range.
        const base = 10 * rng(),
          width = 1 + 5 * rng(),
          row = goods.map(() => rng()),
          order = tastes[kindOf(i)];
        if (order) {
          const sorted = order.map((c) => row[c]).sort((a, b) => a - b);
          order.forEach((c, q) => (row[c] = sorted[q]));
        }
        return row.map((v) => round(base + width * v));
      }),
      rowNames: Array.from({ length: count }, (_, i) => `사람${i + 1}`),
      columnNames: goods,
    };
  });

/** Complexes on a ring; neighbours share proteins, and stray partners hang on by one link. */
const complexes = (
  about: About,
  size: number,
  shared: number,
  inside: number,
  stray: number,
) =>
  define(about, "graph", 48, 2, (count, { rng }) => {
    const core = Math.max(2, Math.round(count * (1 - stray))),
      k = Math.max(1, Math.round(core / size)),
      position = Array.from({ length: count }, () => ({ x: 0.5, y: 0.5 })),
      edges: GraphDataset["edges"] = [],
      seen = new Set<string>();
    const link = (a: number, b: number, low: number, high: number) => {
      const key = `${Math.min(a, b)},${Math.max(a, b)}`;
      if (a === b || seen.has(key)) return;
      seen.add(key);
      edges.push({
        source: `v${a}`,
        target: `v${b}`,
        weight: Math.round(100 * (low + (high - low) * rng())) / 100,
      });
    };
    const start = (u: number) => Math.floor((u * core) / k),
      units = Array.from({ length: k }, (_, u) => {
        const own = Array.from(
          { length: start(u + 1) - start(u) },
          (_, i) => start(u) + i,
        );
        // The first proteins of the next complex work here as well.
        const next = u + 1 < k ? start(u + 1) : k > 2 ? 0 : -1;
        return next < 0
          ? own
          : [...own, ...Array.from({ length: shared }, (_, i) => next + i)];
      }),
      middle = (u: number): Point => {
        const a = (2 * Math.PI * u) / k - Math.PI / 2;
        return k > 1
          ? { x: 0.5 + 0.28 * Math.cos(a), y: 0.5 + 0.28 * Math.sin(a) }
          : { x: 0.5, y: 0.5 };
      };
    const reach = Math.min(0.13, 0.5 / k);
    units.forEach((own, u) => {
      const c = middle(u),
        fresh = start(u + 1) - start(u);
      own.forEach((i, x) => {
        if (x < fresh) {
          const a = 2 * Math.PI * (x / fresh) + u;
          position[i] = {
            x: c.x + reach * Math.cos(a),
            y: c.y + reach * Math.sin(a),
          };
        }
        if (own.length > 1) link(i, own[(x + 1) % own.length], 0.6, 1);
        for (let y = x + 1; y < own.length; y++)
          if (rng() < inside) link(i, own[y], 0.6, 1);
      });
    });
    if (k > 1)
      units.forEach((_, u) => {
        const b = middle(u),
          a = middle((u + k - 1) % k);
        if (k > 2 || u > 0)
          for (let i = 0; i < Math.min(shared, start(u + 1) - start(u)); i++)
            position[start(u) + i] = {
              x: (a.x + b.x) / 2 + 0.05 * (i - (shared - 1) / 2),
              y: (a.y + b.y) / 2 + 0.05 * (i - (shared - 1) / 2),
            };
      });
    for (let i = core; i < count; i++) {
      const to = Math.floor(rng() * core),
        p = position[to],
        dx = p.x - 0.5,
        dy = p.y - 0.5,
        far = Math.hypot(dx, dy) || 1,
        a = Math.atan2(dy, dx) + 0.5 * (rng() - 0.5);
      position[i] = {
        x: 0.5 + (far + 0.12) * Math.cos(a),
        y: 0.5 + (far + 0.12) * Math.sin(a),
      };
      link(i, to, 0.2, 0.5);
    }
    return {
      kind: "graph",
      nodes: position.map((p, i) => ({ id: `v${i}`, position: p })),
      edges,
      directed: false,
    };
  });

const orders = {
  메뉴: ["비빔밥", "냉면", "파스타", "피자", "초밥", "우동", "카레", "쌀국수"],
  음료: ["식혜", "매실차", "와인", "에이드", "녹차", "사케", "라씨", "코코넛"],
  자리: ["온돌", "마루", "창가", "테라스", "바", "다다미", "단체", "평상"],
  결제: ["현금", "계좌", "카드", "간편", "교통", "선불", "쿠폰", "외화"],
  시간: ["점심", "낮", "저녁", "밤", "아침", "오전", "주말", "새벽"],
};
const menus = (about: About, stray: number, unequal: boolean) =>
  define(about, "categorical", 100, 5, (count, { rng }) => ({
    kind: "categorical",
    values: Array.from({ length: count }, (_, i) => {
      const g = unequal ? [0, 0, 0, 0, 0, 0, 1, 1, 2, 3][i % 10] : i % 4;
      return Object.values(orders).map((all) =>
        rng() < stray
          ? all[Math.floor(rng() * all.length)]
          : all[2 * g + Math.floor(rng() * 2)],
      );
    }),
    featureNames: Object.keys(orders),
  }));

/** Datasets that only this group needs; ids start with "sequences-". */
export const sequencesDatasets: DatasetDefinition[] = [
  machine(
    [
      "sequences-machine",
      "두 센서의 움직임",
      "Two sensors of a machine",
      "평균과 폭은 그대로이고, 두 센서가 함께, 반대로, 한 박자 늦게 움직이는 세 상태가 번갈아 나옵니다.",
    ],
    [0, 1, 2, 0, 2, 1],
    0.3,
  ),
  machine(
    [
      "sequences-machine-long",
      "두 번 바뀌는 센서",
      "Two sensors, two changes",
      "세 상태가 한 번씩 길게 이어지는 센서 기록",
    ],
    [0, 1, 2],
    0.3,
  ),
  machine(
    [
      "sequences-machine-flicker",
      "자주 바뀌는 센서",
      "Rapidly changing sensors",
      "상태가 여섯 시점쯤마다 바뀌는 센서 기록",
    ],
    Array.from({ length: 40 }, (_, i) => [0, 1, 2, 1][i % 4]),
    0.3,
  ),
  recordings(
    [
      "sequences-marks",
      "짧은 신호가 숨은 기록",
      "Recordings with a hidden mark",
      "제멋대로 출렁이는 기록의 아무 곳에나 봉우리 둘, 봉우리와 골, 평평한 꼭대기 가운데 하나가 숨어 있습니다.",
    ],
    3,
    0.08,
  ),
  recordings(
    [
      "sequences-marks-none",
      "신호가 없는 기록",
      "Recordings without a mark",
      "공통된 짧은 모양이 없이 출렁이기만 하는 기록",
    ],
    0,
    0.08,
  ),
  paths(
    [
      "sequences-routes",
      "한길로 모였다 흩어지는 경로",
      "Paths sharing a road",
      "두 곳에서 온 경로가 가운데 길을 함께 지난 뒤 저마다 다른 쪽으로 흩어집니다.",
    ],
    15,
    (p, draw) => {
      const angle = (draw.rng() - 0.5) * 2.6;
      return [
        p % 2 ? jitter(5, 88, 2, draw) : jitter(5, 12, 2, draw),
        jitter(34, 50, 1.2, draw),
        jitter(68, 50, 1.2, draw),
        {
          x: 68 + 32 * Math.cos(angle),
          y: 50 + 44 * Math.sin(angle),
        },
      ];
    },
  ),
  paths(
    [
      "sequences-twoway",
      "왕복 길",
      "Two-way road",
      "같은 길을 서로 반대 방향으로 지나는 경로와 길을 가로지르는 경로",
    ],
    15,
    (p, draw) => {
      if (p % 3 === 2) {
        const x = 30 + 40 * draw.rng();
        return [jitter(x, 5, 2, draw), jitter(x + 5, 95, 2, draw)];
      }
      const ends = [jitter(4, 40, 1.5, draw), jitter(96, 60, 1.5, draw)];
      return p % 3 ? ends.reverse() : ends;
    },
  ),
  paths(
    [
      "sequences-wide",
      "넓게 퍼진 나란한 경로",
      "Evenly spread paths",
      "길이 따로 없이 넓은 들판을 고르게 나란히 가로지르는 경로",
    ],
    15,
    (p, draw) => {
      const y = 5 + ((p * 0.6180339887) % 1) * 90;
      return [jitter(4, y, 0.8, draw), jitter(96, y, 0.8, draw)];
    },
  ),
  ratings(
    [
      "sequences-ratings",
      "음료 점수표",
      "Drink ratings",
      "점수를 후하게도 짜게도 주는 사람들. 세 무리는 몇몇 음료를 좋아하는 순서가 같습니다.",
    ],
    true,
  ),
  ratings(
    [
      "sequences-ratings-random",
      "순서가 없는 점수표",
      "Random ratings",
      "사람마다 좋아하는 순서가 제각각인 점수표",
    ],
    false,
  ),
  menus(
    [
      "sequences-orders",
      "네 식당의 주문",
      "Orders of four restaurants",
      "식당마다 항목별로 두 가지 값이 반반씩 나오고, 다섯에 하나는 아무 값이나 적혔습니다.",
    ],
    0.2,
    false,
  ),
  menus(
    [
      "sequences-orders-unequal",
      "크기가 다른 네 식당의 주문",
      "Orders of unequal restaurants",
      "주문의 60%가 한 식당에서 나오는 기록",
    ],
    0.1,
    true,
  ),
  complexes(
    [
      "sequences-complexes",
      "단백질을 나누는 복합체",
      "Complexes sharing proteins",
      "이웃한 복합체가 단백질을 둘씩 나누고, 약한 연결 하나로 매달린 단백질이 섞인 그물",
    ],
    10,
    2,
    0.8,
    0.16,
  ),
  complexes(
    [
      "sequences-complexes-blurred",
      "성긴 복합체",
      "Sparse complexes",
      "안쪽 연결이 절반도 안 되는 데다 단백질을 넷씩 나누는 그물",
    ],
    10,
    4,
    0.3,
    0.16,
  ),
];
