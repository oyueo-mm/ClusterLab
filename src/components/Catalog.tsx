import { useMemo } from "react";
import { Search } from "lucide-react";
import { labHref } from "../router";
import { registry } from "../engine/registry";
import type { Algorithm } from "../engine/types";
import {
  categories,
  categoryCount,
  categoryOf,
} from "../navigation/categories";
import { recommendations } from "../data/recommendations";
import { morphToStage } from "../navigation/morph";
import { AlgorithmPreview } from "./AlgorithmPreview";
import { metadata } from "../data/metadata";
import { algorithmAliases, normalizeSearch } from "../data/aliases";
const validationNames: Record<string, string> = {
  "v0.6-regression": "기준 버전 회귀",
  "analytical-tests": "독립 수치 검산",
  "independent-sklearn": "NumPy·scikit-learn 비교",
  "independent-numpy": "독립 NumPy 비교",
  "independent-networkx": "NumPy·NetworkX 비교",
  "independent-author": "원저자 구현·NumPy 비교",
  "independent-igraph": "NumPy·igraph 비교",
  "independent-pyclustering": "NumPy·PyClustering 비교",
};
/** One line says what it is; the guide says the rest. */
const firstSentence = (text: string) =>
  text.match(/^.*?다\.(?=\s|$)/)?.[0] ?? text;
export default function Catalog({
  onRun,
  onGuide,
  filters = {},
  onFilter = () => {},
}: {
  onRun: (id: Algorithm) => void;
  onGuide: (id: Algorithm) => void;
  filters?: Record<string, string>;
  onFilter?: (filters: Record<string, string>, replace?: boolean) => void;
}) {
  const entries = useMemo(
    () =>
      Object.values(registry).map((a) => ({
        ...a,
        search: `${a.name} ${a.koreanName} ${algorithmAliases[a.id] ?? ""} ${a.family} ${a.input} ${metadata[a.id].summary} ${recommendations[a.id].map((r) => r.purpose).join(" ")}`,
      })),
    [],
  );
  const set = (key: string, value: string, replace = false) =>
    onFilter({ ...filters, [key]: value }, replace);
  const needle = normalizeSearch(filters.q ?? "");
  // Names closest to the query come first; the rest keep the catalog order.
  const distance = (a: (typeof entries)[number]) => {
    const names = [a.name, a.koreanName].map(normalizeSearch);
    return names.includes(needle)
      ? 0
      : names.some((name) => name.startsWith(needle))
        ? 1
        : names.some((name) => name.includes(needle))
          ? 2
          : 3;
  };
  const visible = entries.filter(
    (a) =>
      normalizeSearch(a.search).includes(needle) &&
      (!filters.category || categoryOf(a.name) === filters.category) &&
      (!filters.family || a.family === filters.family) &&
      (!filters.input || a.input === filters.input) &&
      (!filters.validation || a.validation === filters.validation) &&
      (!filters.related ||
        metadata[filters.related as Algorithm]?.related.some(
          (id) => id === a.id,
        )) &&
      (!filters.feature ||
        a.capabilities[filters.feature as "autoK"] === true) &&
      ["autoK", "noiseLabels", "hierarchical", "overlap"].every(
        (key) => !filters[key] || a.capabilities[key as "autoK"] === true,
      ),
  );
  if (needle) visible.sort((a, b) => distance(a) - distance(b));
  const capabilities = [
    ["autoK", "군집 수 자동 결정"],
    ["noiseLabels", "노이즈 지원"],
    ["hierarchical", "계층 구조"],
    ["overlap", "중첩 군집"],
  ];
  const advanced = ["family", "input", "validation", "related"];
  const active = Object.values(filters).some(Boolean);
  // Without any narrowing, a wall of cards reads better as nine shelves.
  const grouped = !active;
  const select = (
    key: string,
    label: string,
    values: string[],
    names: Record<string, string> = {},
  ) => (
    <label>
      {label}
      <select
        aria-label={`도감 ${label}`}
        value={filters[key] ?? ""}
        onChange={(e) => set(key, e.target.value)}
      >
        <option value="">전체</option>
        {values.map((value) => (
          <option key={value} value={value}>
            {names[value] ?? value}
          </option>
        ))}
      </select>
    </label>
  );
  const card = (a: (typeof visible)[number]) => {
    const id = a.id;
    const traits = capabilities
      .filter(([key]) => a.capabilities[key as "autoK"])
      .map(([, label]) => label);
    return (
      <article key={id} className="algorithm-card">
        <AlgorithmPreview algorithm={id} />
        <div className="card-copy">
          <h3>
            <a
              href={labHref(id)}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                morphToStage(
                  event.currentTarget
                    .closest(".algorithm-card")!
                    .querySelector(".algorithm-preview"),
                  () => onRun(id),
                );
              }}
            >
              {id}
            </a>
          </h3>
          <p className="card-name">{a.koreanName}</p>
          <p className="catalog-summary">
            {firstSentence(metadata[id].summary)}
          </p>
          {traits.length > 0 && (
            <p className="card-traits">{traits.join(" · ")}</p>
          )}
          <p className="card-meta">
            <button
              aria-label={`${id} 수학 가이드`}
              onClick={() => onGuide(id)}
            >
              가이드
            </button>
          </p>
        </div>
      </article>
    );
  };
  return (
    <div className="catalog-page">
      <aside className="catalog-side">
        <div className="chips" role="group" aria-label="계열로 좁히기">
          <button
            aria-pressed={!filters.category}
            onClick={() => set("category", "")}
          >
            전체 <small>{Object.keys(registry).length}</small>
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              aria-pressed={filters.category === c.id}
              onClick={() =>
                set("category", filters.category === c.id ? "" : c.id)
              }
            >
              {c.name} <small>{categoryCount(c.id)}</small>
            </button>
          ))}
        </div>
        <div className="capability-filters" role="group" aria-label="특징">
          {capabilities.map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={!!filters[key]}
                onChange={(e) => set(key, e.target.checked ? "1" : "")}
              />
              {label}
            </label>
          ))}
        </div>
        <details
          className="catalog-filter-disclosure"
          open={advanced.some((key) => filters[key]) || undefined}
        >
          <summary>상세 필터</summary>
          <div className="catalog-filters">
            {select("family", "세부 계열", [
              ...new Set(entries.map((a) => a.family)),
            ])}
            {select("input", "입력 유형", [
              ...new Set(entries.map((a) => a.input)),
            ])}
            {select(
              "validation",
              "검증 상태",
              [...new Set(entries.map((a) => a.validation))],
              validationNames,
            )}
            {select("related", "관련 알고리즘", Object.keys(registry))}
          </div>
        </details>
      </aside>
      <div className="catalog-main">
        <header className="catalog-head">
          <h1>군집화 알고리즘 도감</h1>
          <div className="catalog-search">
            <Search size={22} aria-hidden="true" />
            <input
              type="search"
              aria-label="알고리즘 검색"
              placeholder="이름, 약어, 하고 싶은 일로 찾기"
              value={filters.q ?? ""}
              onChange={(e) => set("q", e.target.value, true)}
            />
          </div>
        </header>
        {active && (
          <div className="catalog-count">
            <p role="status">알고리즘 {visible.length}개</p>
            <button onClick={() => onFilter({})}>필터 초기화</button>
          </div>
        )}
        {grouped ? (
          categories.map((c) => (
            <section className="shelf" key={c.id}>
              <header>
                <h2>{c.name}</h2>
                <p>{c.description}</p>
              </header>
              <div className="catalog-grid">
                {visible.filter((a) => categoryOf(a.name) === c.id).map(card)}
              </div>
            </section>
          ))
        ) : (
          <div className="catalog-grid">{visible.map(card)}</div>
        )}
        {visible.length === 0 && (
          <p className="empty">
            조건에 맞는 알고리즘이 없습니다. 검색어를 줄이거나 필터를 초기화해
            보세요.
          </p>
        )}
      </div>
    </div>
  );
}
