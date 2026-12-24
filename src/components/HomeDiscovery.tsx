import { registry } from "../engine/registry";
import {
  categories,
  categoryCount,
  categoryOf,
} from "../navigation/categories";
import { CategoryGlyph } from "./CategoryGlyph";

export function HomeDiscovery() {
  return (
    <section className="families" aria-labelledby="families-title">
      <div className="section-heading">
        <h2 id="families-title">아홉 갈래로 나눈 57가지</h2>
        <a href="#/catalog">도감 전체 보기</a>
      </div>
      <div className="category-grid">
        {categories.map((c) => (
          <a
            key={c.id}
            href={`#/catalog?category=${c.id}`}
            className="category-card"
          >
            <CategoryGlyph id={c.id} />
            <h3>
              {c.name} <span>{categoryCount(c.id)}</span>
            </h3>
            <p>{c.description}</p>
            <small>
              {Object.values(registry)
                .filter((a) => categoryOf(a.id) === c.id)
                .slice(0, 3)
                .map((a) => a.name)
                .join(", ")}
            </small>
          </a>
        ))}
      </div>
    </section>
  );
}
