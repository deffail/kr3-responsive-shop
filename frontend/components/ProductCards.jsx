import React, { useRef, useState } from "react";
import { useShop } from "../shop/store";
import { prints, money } from "../shop/prints";
import { QuickOrder } from "./QuickOrder";

export function Art({ product, detail = false }) {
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

export function Actions({ product, children }) {
  const { cart, favorites, update } = useShop();
  const { id, name } = product;
  const qty = cart[id] || 0,
    fav = favorites.includes(id);
  const addLabel = qty ? "В корзине · " + qty : "В корзину";
  const favLabel = fav ? "В избранном ✓" : "В избранное";
  return (
    <div className="actions">
      <button
        className="quick"
        type="button"
        data-add={id}
        disabled={qty >= 20}
        aria-label={addLabel + ": " + name}
        onClick={() => update({ action: "cart", product: id, delta: 1 })}
      >
        {addLabel}
      </button>
      <button
        className="quick"
        type="button"
        data-fav={id}
        aria-pressed={fav}
        aria-label={favLabel + ": " + name}
        onClick={() => update({ action: "favorite", product: id })}
      >
        {favLabel}
      </button>
      {children}
    </div>
  );
}
