import React, { useEffect, useRef, useState } from "react";
import { prints } from "../shop/prints";
import { ProductGrid } from "../components/ProductCards";

export function Catalog() {
  const [format, setFormat] = useState("all");
  const [sort, setSort] = useState("original");
  const panel = useRef(null);
  useEffect(() => {
    panel.current.open = matchMedia("(min-width: 768px)").matches;
  }, []);
  const items = prints.filter((p) => format === "all" || p.format === format);
  if (sort !== "original")
    items.sort((a, b) => (a.price - b.price) * (sort === "low" ? 1 : -1));
  return (
    <>
      <small>СЕРИЯ 01</small>
      <h1>Форма и ритм</h1>
      <p>Девять авторских листов в двух форматах.</p>
      <div className="catalog-layout">
        <aside>
          <details className="catalog-filters" ref={panel}>
            <summary>Фильтры и сортировка</summary>
            <fieldset id="filters">
              <legend>Формат листа</legend>
              {[
                ["all", "Все форматы"],
                ["A4", "A4 · 210 × 297 мм"],
                ["A3", "A3 · 297 × 420 мм"],
              ].map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="format"
                    value={value}
                    checked={format === value}
                    onChange={() => setFormat(value)}
                  />{" "}
                  {label}
                </label>
              ))}
            </fieldset>
            <div className="catalog-tools">
              <label htmlFor="sort">Сортировка</label>
              <select
                id="sort"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="original">По серии</option>
                <option value="low">Сначала дешевле</option>
                <option value="high">Сначала дороже</option>
              </select>
              <button
                className="quick"
                id="reset-filter"
                type="button"
                onClick={() => {
                  setFormat("all");
                  setSort("original");
                }}
              >
                Сбросить фильтры
              </button>
            </div>
          </details>
        </aside>
        <section aria-labelledby="catalog-products-title">
          <h2 className="visually-hidden" id="catalog-products-title">
            Постеры серии
          </h2>
          <p id="count" role="status">
            Показано {items.length} из {prints.length}
          </p>
          <ProductGrid items={items} />
        </section>
      </div>
    </>
  );
}
