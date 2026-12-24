import { useMemo } from "react";
import { Search } from "lucide-react";
import { labHref } from "../router";
import { registry } from "../engine/registry";
import candidates from "../data/candidates.json";
import type { Algorithm } from "../engine/types";
import {
  categories,
  categoryCount,
  categoryOf,
} from "../navigation/categories";
import { recommendations } from "../data/recommendations";
import { AlgorithmPreview } from "./AlgorithmPreview";
import metadata from "../data/catalogMetadata.json";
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
    () => [
      ...Object.values(registry).map((a) => ({
        ...a,
        engine: a.id as string,
        status: "실행 가능",
        search: `${a.koreanName} ${algorithmAliases[a.id] ?? ""} ${a.family} ${a.input} ${metadata[a.id].summary} ${recommendations[a.id].map((r) => r.purpose).join(" ")}`,
      })),
      ...candidates
        .filter((a) => !a.engine)
        .map((a) => ({
          ...a,
          koreanName: "",
          engine: "",
          search: `${a.family} ${a.research ?? ""}`,
          validation: "미검증",
          capabilities: undefined,
        })),
    ],
    [],
  );
  const set = (key: string, value: string, replace = false) =>
    onFilter({ ...filters, [key]: value }, replace);
  const visible = entries.filter(
    (a) =>
      normalizeSearch(`${a.name} ${a.search}`).includes(
        normalizeSearch(filters.q ?? ""),
      ) &&
      (!filters.category || categoryOf(a.name) === filters.category) &&
      (!filters.family || a.family === filters.family) &&
      (!filters.status || a.status === filters.status) &&
      (!filters.input || a.input === filters.input) &&
      (!filters.validation || a.validation === filters.validation) &&
      (!filters.related ||
        metadata[filters.related as Algorithm]?.related.some(
          (id) => id === a.engine,
        )) &&
      (!filters.feature ||
        a.capabilities?.[filters.feature as "autoK"] === true) &&
      ["autoK", "noiseLabels", "hierarchical", "overlap"].every(
        (key) => !filters[key] || a.capabilities?.[key as "autoK"] === true,
      ),
  );
  const runnable = visible.filter((a) => a.engine),
    planned = visible.filter((a) => !a.engine);
  const capabilities = [
    ["autoK", "군집 수 자동 결정"],
    ["noiseLabels", "노이즈 지원"],
    ["hierarchical", "계층 구조"],
    ["overlap", "중첩 군집"],
  ];
  const advanced = ["family", "status", "input", "validation", "related"];
  const active = Object.values(filters).some(Boolean);
  // Without any narrowing, 57 cards are easier to take in as nine short shelves.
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
  const card = (a: (typeof runnable)[number]) => {
    const id = a.engine as Algorithm;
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
                onRun(id);
              }}
            >
              {id}
            </a>
          </h3>
          <p className="card-name">{a.koreanName}</p>
          <p className="catalog-summary">{metadata[id].summary}</p>
          <p className="card-meta">
            <span>
              입력 {a.input}, {validationNames[a.validation] ?? a.validation}
            </span>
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
      <header className="page-intro">
        <h1>도감</h1>
        <p>카드를 누르면 바로 실험실이 열립니다.</p>
      </header>
      <div className="catalog-search">
        <Search size={24} aria-hidden="true" />
        <input
          type="search"
          aria-label="알고리즘 검색"
          placeholder="이름, 약어, 하고 싶은 일로 찾기"
          value={filters.q ?? ""}
          onChange={(e) => set("q", e.target.value, true)}
        />
      </div>
      <div className="chips" role="group" aria-label="계열로 좁히기">
        <button
          aria-pressed={!filters.category}
          onClick={() => set("category", "")}
        >
          전체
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
      <div className="catalog-refine">
        <div className="capability-filters">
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
            {select("status", "구현 상태", [
              ...new Set(entries.map((a) => a.status)),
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
      </div>
      <div className="catalog-count">
        <p role="status">
          실행 가능 {runnable.length}개
          {planned.length > 0 && `, 준비 중 ${planned.length}개`}
        </p>
        {active && <button onClick={() => onFilter({})}>필터 초기화</button>}
      </div>
      {grouped ? (
        categories.map((c) => (
          <section className="shelf" key={c.id}>
            <header>
              <h2>{c.name}</h2>
              <p>{c.description}</p>
            </header>
            <div className="catalog-grid">
              {runnable.filter((a) => categoryOf(a.name) === c.id).map(card)}
            </div>
          </section>
        ))
      ) : (
        <div className="catalog-grid">{runnable.map(card)}</div>
      )}
      {visible.length === 0 && (
        <p className="empty">
          조건에 맞는 알고리즘이 없습니다. 검색어를 줄이거나 필터를 초기화해
          보세요.
        </p>
      )}
      {planned.length > 0 && (
        <details className="planned" open={!runnable.length || undefined}>
          <summary>아직 실행할 수 없는 후보 {planned.length}개</summary>
          <p>
            원문과 입출력 계약을 확인한 뒤 구현할 목록입니다. 실험실에서는 열 수
            없습니다.
          </p>
          <ul>
            {planned.map((a) => (
              <li key={a.name} className="candidate">
                <b>{a.name}</b>
                <span>{a.search}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
