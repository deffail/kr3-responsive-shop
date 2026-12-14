import React, { useEffect, useRef, useState } from "react";
import { Actions, readLocal, saveLocal } from "./store";
import { prints, money } from "./prints";
import { PrintStudio } from "./print-studio";
import { QuickOrder } from "./quick-order";

function Art({ product, detail = false }) {
  const { src, alt, id } = product;
  const img = (
    <img
      src={src}
      width="800"
      height="600"
      alt={alt}
      loading={detail ? "eager" : "lazy"}
      fetchPriority={detail ? "high" : "auto"}
    />
  );
  if (src.endsWith("svg")) return img;
  const sizes = detail
    ? "(min-width: 1280px) 680px, (min-width: 768px) 55vw, 100vw"
    : "(min-width: 1280px) 314px, (min-width: 1024px) 26vw, 46vw";
  return (
    <picture>
      <source
        type="image/webp"
        srcSet={[480, 800, 1200]
          .map((w) => "images/" + id + "-" + w + ".webp " + w + "w")
          .join(", ")}
        sizes={sizes}
      />
      {img}
    </picture>
  );
}

export function PrintLink({ product }) {
  return (
    <a href={product.slug + ".html"}>
      <Art product={product} />
      <small>
        ЛИСТ 0{Number(product.id) + 1} / 09 · {product.format}
      </small>
      <div className="card-line">
        <h3>{product.name}</h3>
        <b>{money(product.price)}</b>
      </div>
    </a>
  );
}

export function ProductGrid({ featured = false, items = prints }) {
  const [chosen, setChosen] = useState(null);
  const [message, setMessage] = useState("");
  const status = useRef(null);
  return (
    <>
      <div className="products-grid">
        {(featured ? items.slice(0, 4) : items).map((p) => (
          <article key={p.id} className="product-card" data-format={p.format}>
            <PrintLink product={p} />
            <button
              type="button"
              className="product-card__button quick"
              aria-haspopup="dialog"
              aria-label={"Быстрый заказ: " + p.name}
              data-product={p.name}
              onClick={() => {
                setChosen(p);
                setMessage("");
              }}
            >
              Быстрый заказ
            </button>
            <Actions product={p} />
          </article>
        ))}
      </div>
      <p ref={status} id="success-message" role="status">
        {message}
      </p>
      {chosen && (
        <QuickOrder
          product={chosen}
          close={() => setChosen(null)}
          success={() => {
            setMessage(
              "Учебная заявка на «" + chosen.name + "» сохранена в истории.",
            );
            requestAnimationFrame(() =>
              status.current?.scrollIntoView({ block: "nearest" }),
            );
          }}
        />
      )}
    </>
  );
}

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

function ProductReviews({ slug }) {
  const key = slug + ".html";
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => setReviews(readLocal().reviews?.[key] || []), [key]);
  function add(e) {
    e.preventDefault();
    const field = e.currentTarget.elements.review;
    const text = field.value.trim();
    if (!text) {
      setError("Введите текст отзыва.");
      field.focus();
      return;
    }
    const data = readLocal();
    data.reviews ??= {};
    const items = [text, ...(data.reviews[key] || [])];
    data.reviews[key] = items;
    try {
      saveLocal(data);
      setReviews(items);
      field.value = "";
      setError("");
    } catch {
      setError("Не удалось сохранить отзыв в браузере.");
    }
  }
  return (
    <section>
      <h2>Отзывы о листе</h2>
      <ul id="reviews">
        {reviews.length ? (
          reviews.map((text, i) => <li key={i}>{text}</li>)
        ) : (
          <li>У этого листа пока нет отзывов.</li>
        )}
      </ul>
      <form id="review-form" className="checkout" onSubmit={add}>
        <label className="wide">
          Ваш отзыв
          <textarea name="review" required maxLength={500} rows="2" />
        </label>
        <button className="button">Сохранить в этом браузере</button>
      </form>
      <p role="status">{error}</p>
    </section>
  );
}

export function Product({ product: p }) {
  const dialog = useRef(null);
  const number = Number(p.id) + 1;
  return (
    <>
      <a href="catalog.html">← Каталог</a>
      <div className="detail">
        <Art product={p} detail />
        <div>
          <small>СЕРИЯ 01 / ЛИСТ 0{number}</small>
          <h1>{p.name}</h1>
          <p>{p.description}</p>
          <p>
            {p.format} · {p.size}
          </p>
          <h2>{money(p.price)}</h2>
          <a className="button" href={"order.html?print=" + number}>
            Заказать постер ↗
          </a>
          <Actions product={p}>
            <button
              type="button"
              className="quick"
              aria-haspopup="dialog"
              onClick={() => dialog.current.showModal()}
            >
              Примерить на стене
            </button>
          </Actions>
        </div>
      </div>
      <div
        className="table-wrapper"
        tabIndex="0"
        role="region"
        aria-label="Характеристики постера"
      >
        <table>
          <caption>Характеристики листа</caption>
          <thead>
            <tr>
              <th scope="col">Параметр</th>
              <th scope="col">Значение</th>
              <th scope="col">Подробности</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Формат</th>
              <td>{p.format}</td>
              <td>{p.size}</td>
            </tr>
            <tr>
              <th scope="row">Бумага</th>
              <td>Немелованная</td>
              <td>240 г/м²</td>
            </tr>
            <tr>
              <th scope="row">Печать</th>
              <td>Ризография</td>
              <td>Послойное нанесение краски</td>
            </tr>
            <tr>
              <th scope="row">Комплектация</th>
              <td>Один лист</td>
              <td>Без рамы</td>
            </tr>
          </tbody>
        </table>
      </div>
      <PrintStudio product={p} dialog={dialog} />
      <ProductReviews slug={p.slug} />
    </>
  );
}
