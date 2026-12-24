import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { Algorithm } from "../engine/types";
import { registry } from "../engine/registry";
import { searchAlgorithms } from "../data/search";
import { categories, categoryOf } from "../navigation/categories";

const starters: Algorithm[] = [
  "K-Means",
  "DBSCAN",
  "HDBSCAN",
  "GMM",
  "AGNES",
  "Louvain",
];
export function CommandSearch({
  onChoose,
  onClose,
}: {
  onChoose: (algorithm: Algorithm) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState(""),
    [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const found = useMemo(
    () => (query.trim() ? searchAlgorithms(query) : starters),
    [query],
  );
  const shown = found.slice(0, 7);
  useEffect(() => {
    const node = dialog.current!;
    if (!node.open) node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="command"
      aria-label="알고리즘 찾기"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="command-box">
        <div className="command-input">
          <Search size={20} aria-hidden="true" />
          <input
            autoFocus
            role="combobox"
            aria-label="전체 알고리즘 검색"
            aria-expanded="true"
            aria-controls="command-results"
            aria-activedescendant={
              shown.length ? `command-${active}` : undefined
            }
            placeholder="이름, 약어, 계열로 찾기"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                if (shown.length)
                  setActive(
                    (active +
                      (event.key === "ArrowDown" ? 1 : shown.length - 1)) %
                      shown.length,
                  );
              } else if (event.key === "Enter" && shown[active])
                onChoose(shown[active]);
            }}
          />
          <button aria-label="검색 닫기" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <p className="command-hint" role="status">
          {query.trim()
            ? found.length
              ? `${found.length}개 찾음${found.length > shown.length ? ` · 가까운 ${shown.length}개 표시` : ""}`
              : "맞는 알고리즘이 없습니다. 약어나 한국어 이름으로 찾아보세요."
            : "처음이라면 이 여섯 개부터"}
        </p>
        <ul id="command-results" role="listbox" aria-label="검색 결과">
          {shown.map((id, i) => (
            <li
              key={id}
              id={`command-${i}`}
              role="option"
              aria-selected={i === active}
              onPointerMove={() => setActive(i)}
              onClick={() => onChoose(id)}
            >
              <b>{id}</b>
              <span>{registry[id].koreanName}</span>
              <small>
                {categories.find((c) => c.id === categoryOf(id))?.name}
              </small>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
