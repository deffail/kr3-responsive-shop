import React, { useEffect, useRef, useState } from "react";
import { readLocal, saveLocal } from "../shop/store";
import { money } from "../shop/prints";
import { Actions, Art } from "../components/ProductCards";
import { PrintStudio } from "../components/PrintStudio";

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
