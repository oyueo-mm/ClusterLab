import type { Dataset } from "../../engine/dataset";
import { random } from "../../engine/math";
import { normals, shuffle } from "../../engine/more/kit";
import type { DatasetDefinition } from "../recommendations";

type Draw = { rng: () => number; normal: () => number };
const tools = (seed: number): Draw => {
  const rng = random(seed);
  return { rng, normal: normals(rng) };
};
const pick = <T>(items: readonly T[], rng: () => number) =>
  items[Math.floor(rng() * items.length)];

/** Records of text values; `make` returns one row. */
function records(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  featureNames: string[],
  count: number,
  make: (count: number, draw: Draw) => string[][],
): DatasetDefinition {
  return {
    id,
    name,
    nameEn,
    description,
    kind: "categorical",
    seed: 42,
    count,
    dimensions: featureNames.length,
    generator: `${id}-v1`,
    generate: (seed, count): Dataset => ({
      kind: "categorical",
      values: make(count, tools(seed)),
      featureNames,
      provenance: { generator: `${id}-v1`, seed, parameters: { count } },
    }),
  };
}
/** Arrivals in time order; `make` returns the gap before the sample and its place. */
function stream(
  id: string,
  name: string,
  nameEn: string,
  description: string,
  make: (
    i: number,
    count: number,
    draw: Draw,
  ) => { gap?: number; at: [number, number] },
): DatasetDefinition {
  return {
    id,
    name,
    nameEn,
    description,
    kind: "stream",
    seed: 42,
    count: 300,
    dimensions: 2,
    generator: `${id}-v1`,
    generate(seed, count): Dataset {
      const draw = tools(seed);
      let time = 0;
      return {
        kind: "stream",
        samples: Array.from({ length: count }, (_, i) => {
          const { gap = 1, at } = make(i, count, draw);
          time += i ? gap : 0;
          return { time: Math.round(time * 100) / 100, values: at };
        }),
        provenance: { generator: `${id}-v1`, seed, parameters: { count } },
      };
    },
  };
}
const goods = [
  "우유",
  "빵",
  "잼",
  "달걀",
  "맥주",
  "과자",
  "땅콩",
  "음료",
  "기저귀",
  "분유",
  "물티슈",
  "로션",
];
const NONE = "없음";
/** Typical items of each kind of shopper, as positions in `goods`. */
const shoppers = [
  [0, 1, 2, 3],
  [4, 5, 6, 7],
  [8, 9, 10, 11],
];
const basket = (has: (j: number) => boolean) =>
  goods.map((name, j) => (has(j) ? name : NONE));
const trades = {
  지역: ["강남", "서초", "마포", "은평", "해운대", "수영", "유성", "대덕"],
  직업: ["의사", "변호사", "작가", "화가", "어부", "선원", "연구원", "교수"],
  취미: ["골프", "승마", "독서", "영화", "낚시", "서핑", "바둑", "등산"],
  차량: ["세단", "쿠페", "소형", "경차", "트럭", "승합", "전기", "왜건"],
};
const films = {
  감독: ["김", "이", "박", "최", "정", "강", "조", "윤", "장"],
  배우: [
    "하나",
    "두리",
    "세찬",
    "네온",
    "다솜",
    "여름",
    "일곱",
    "여덟",
    "아홉",
  ],
  장르: ["액션", "범죄", "멜로", "가족", "공포", "미스터리"],
  제작사: ["가람", "나래", "다온", "라온", "마루", "바다"],
};
/** Groups that own a block of values in every attribute. */
function blocks(
  domains: Record<string, string[]>,
  groups: number,
  stray: number,
) {
  return (count: number, d: Draw) => {
    const columns = Object.values(domains);
    // Values inside a block are dealt like cards, so that every one turns up.
    const decks = new Map<string, string[]>();
    const deal = (g: number, j: number) => {
      const key = `${g}:${j}`;
      let deck = decks.get(key);
      if (!deck?.length) {
        const size = columns[j].length / groups,
          own = columns[j].slice(g * size, (g + 1) * size);
        deck = shuffle([...own, ...own], d.rng);
        decks.set(key, deck);
      }
      return deck.pop()!;
    };
    return Array.from({ length: count }, (_, i) =>
      i % 15 === 14
        ? columns.map((values) => pick(values, d.rng))
        : columns.map((values, j) =>
            d.rng() < stray ? pick(values, d.rng) : deal(i % groups, j),
          ),
    );
  };
}
const requests = {
  창구: ["전화", "방문", "누리집", "우편"],
  분야: ["요금", "고장", "이사", "칭찬"],
  긴급도: ["보통", "급함", "낮음", "없음"],
  지역: ["동부", "서부", "남부", "북부"],
  시간대: ["아침", "낮", "저녁", "밤"],
  처리: ["환불", "수리", "변경", "회신"],
};
/** Shares of the four kinds of request, as a repeating pattern of ten. */
const share = [0, 1, 0, 2, 1, 0, 3, 1, 0, 2];

const steps = 32;
const bump = (t: number, at: number, width: number) =>
  Math.exp(-(((t - at) / width) ** 2) / 2);
/** Three gestures whose tempo differs from one recording to the next. */
function gesture(kind: number, t: number) {
  if (kind === 0) return bump(t, 0.5, 0.08);
  if (kind === 1) return bump(t, 0.3, 0.07) + bump(t, 0.7, 0.07);
  return bump(t, 0.3, 0.07) - bump(t, 0.7, 0.07);
}
/** Datasets that only this group needs; ids start with "records-". */
export const recordsDatasets: DatasetDefinition[] = [
  records(
    "records-baskets",
    "장바구니",
    "Shopping baskets",
    "함께 사는 물건이 다른 세 부류의 장바구니. 사지 않은 물건은 '없음'입니다.",
    goods,
    96,
    (count, { rng }) =>
      Array.from({ length: count }, (_, i) => {
        const usual = shoppers[i % shoppers.length],
          // Half the shoppers forget one thing, a few take something unusual.
          forgotten = rng() < 0.5 ? pick(usual, rng) : -1,
          extra = rng() < 0.06 ? Math.floor(rng() * goods.length) : -1;
        return basket(
          (j) => j === extra || (usual.includes(j) && j !== forgotten),
        );
      }),
  ),
  records(
    "records-baskets-random",
    "아무거나 담은 장바구니",
    "Random baskets",
    "모든 물건을 같은 확률로 담아 함께 사는 묶음이 없는 장바구니",
    goods,
    96,
    (count, { rng }) =>
      Array.from({ length: count }, () => {
        const sure = Math.floor(rng() * goods.length);
        return basket((j) => j === sure || rng() < 0.25);
      }),
  ),
  records(
    "records-members",
    "네 동호회의 회원 명부",
    "Members of four clubs",
    "모임마다 속성별로 두 가지 값이 섞여 나오고, 어디에도 속하지 않는 회원이 드문드문 있습니다.",
    Object.keys(trades),
    180,
    blocks(trades, 4, 0),
  ),
  records(
    "records-films",
    "영화 목록",
    "Film list",
    "세 갈래의 영화. 같은 갈래라도 감독과 배우가 달라 한 줄씩 보면 겹치는 값이 적습니다.",
    Object.keys(films),
    90,
    blocks(films, 3, 0.05),
  ),
  records(
    "records-requests",
    "민원 접수 기록",
    "Service requests",
    "크기가 다른 네 종류의 민원이 뒤섞여 차례로 들어옵니다.",
    Object.keys(requests),
    100,
    (count, d) =>
      Array.from({ length: count }, (_, i) =>
        Object.values(requests).map((values) =>
          d.rng() < 0.1 ? pick(values, d.rng) : values[share[i % 10]],
        ),
      ),
  ),
  records(
    "records-requests-drift",
    "조금씩 바뀌는 접수 기록",
    "Drifting requests",
    "한 종류에서 다른 종류로 속성이 하나씩 바뀌어 가는, 경계가 없는 기록",
    Object.keys(requests),
    100,
    (count, d) =>
      Array.from({ length: count }, (_, i) =>
        Object.values(requests).map((values) =>
          d.rng() < i / Math.max(1, count - 1) ? values[1] : values[0],
        ),
      ),
  ),
  stream(
    "records-stream-turns",
    "교대로 문을 여는 네 매장",
    "Four shops in turn",
    "네 곳에서 차례로 점이 나옵니다. 먼저 나온 곳은 다시 나타나지 않습니다.",
    (i, count, { normal }) => {
      const t = i / count,
        g = t < 0.2 ? 0 : t < 0.5 ? 1 : t < 0.7 ? 2 : 3,
        [x, y] = [
          [0.2, 0.25],
          [0.75, 0.8],
          [0.25, 0.78],
          [0.78, 0.22],
        ][g];
      return { at: [x + 0.055 * normal(), y + 0.055 * normal()] };
    },
  ),
  stream(
    "records-stream-bursts",
    "몰려왔다 뜸해지는 흐름",
    "Bursty stream",
    "세 곳에서 점이 나옵니다. 여유 있게 오다가 때때로 한꺼번에 몰려옵니다.",
    (i, _count, { normal }) => {
      const [x, y] = [
        [0.22, 0.3],
        [0.55, 0.78],
        [0.8, 0.28],
      ][i % 3];
      return {
        gap: i % 40 >= 25 ? 0.2 : 1,
        at: [x + 0.05 * normal(), y + 0.05 * normal()],
      };
    },
  ),
  stream(
    "records-stream-banks",
    "좁은 강을 사이에 둔 두 기슭",
    "Two banks of a narrow river",
    "굽은 띠 둘이 좁은 틈을 두고 나란히 이어지고, 드문드문 잡음이 섞이는 흐름",
    (i, _count, { rng }) => {
      if (i % 25 === 24) return { at: [rng(), rng()] };
      // Golden-ratio steps fill the length evenly.
      const x = 0.08 + 0.84 * ((i * 0.6180339887 + 0.03 * rng()) % 1),
        middle = 0.5 + 0.14 * Math.sin(2 * Math.PI * x),
        side = i % 2 ? 1 : -1;
      return { at: [x, middle + side * (0.1 + 0.1 * (rng() - 0.5))] };
    },
  ),
  {
    id: "records-gestures",
    name: "빠르기가 다른 몸짓",
    nameEn: "Gestures at different tempos",
    description:
      "봉우리 하나, 봉우리 둘, 봉우리와 골의 세 몸짓을 저마다 다른 빠르기로 기록한 시계열",
    kind: "timeseries",
    seed: 42,
    count: 36,
    dimensions: steps,
    generator: "records-gestures-v1",
    generate(seed, count): Dataset {
      const { rng, normal } = tools(seed);
      return {
        kind: "timeseries",
        series: Array.from({ length: count }, (_, i) => {
          // t ↦ t^p stretches one half of the time axis and squeezes the other.
          const power = 2 ** (1.6 * (rng() - 0.5));
          return {
            id: `s${i}`,
            times: Array.from({ length: steps }, (_, j) => j),
            values: Array.from(
              { length: steps },
              (_, j) =>
                gesture(i % 3, (j / (steps - 1)) ** power) + 0.04 * normal(),
            ),
          };
        }),
        provenance: {
          generator: "records-gestures-v1",
          seed,
          parameters: { count, length: steps, kinds: 3 },
        },
      };
    },
  },
];
