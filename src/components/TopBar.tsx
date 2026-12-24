import {
  Database,
  GitCompareArrows,
  House,
  LibraryBig,
  Search,
} from "lucide-react";
import type { Page } from "../router";

const items = [
  { id: "catalog", label: "도감", icon: LibraryBig },
  { id: "compare", label: "비교", icon: GitCompareArrows },
  { id: "data", label: "데이터", icon: Database },
] as const;

/** Four dots, two regions: the whole product in one mark. */
function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M2 2h16l-6 28H2z" fill="#a7d5c6" />
      <path d="M18 2h12v28H12z" fill="#eec09a" />
      <circle cx="8.5" cy="9.5" r="3" fill="#12946d" />
      <circle cx="7.5" cy="21" r="3" fill="#12946d" />
      <circle cx="23.5" cy="11" r="3" fill="#d06200" />
      <circle cx="21" cy="23" r="3" fill="#d06200" />
    </svg>
  );
}

export function TopBar({
  page,
  go,
  onSearch,
}: {
  page: Page;
  go: (page: Page) => void;
  onSearch: () => void;
}) {
  const current = (id: string) =>
    page === id || (id === "catalog" && page === "guide") ? "page" : undefined;
  return (
    <header className="topbar">
      <a className="brand" href="#/" aria-label="ClusterLab 홈">
        <Mark />
        <span>ClusterLab</span>
      </a>
      <nav className="topnav" aria-label="주 메뉴">
        <button
          className="tab-home"
          aria-current={current("home")}
          onClick={() => go("home")}
        >
          <House size={22} aria-hidden="true" />홈
        </button>
        {items.map(({ id, label, icon: Icon }) => (
          <button key={id} aria-current={current(id)} onClick={() => go(id)}>
            <Icon size={22} aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
      <button className="search-trigger" onClick={onSearch}>
        <Search size={18} aria-hidden="true" />
        <span>알고리즘 찾기</span>
        <kbd aria-hidden="true">/</kbd>
      </button>
    </header>
  );
}
