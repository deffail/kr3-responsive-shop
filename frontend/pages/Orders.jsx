import React, { useState, useEffect, useRef } from "react";
import { prints, money } from "../shop/prints";
import { useShop } from "../shop/store";
import { PrintLink } from "../components/ProductCards";
import { PaperGuide } from "../components/PaperGuide";

function Delivery() {
  const { nickname, email } = useShop();
  const [name, setName] = useState();
  const [mail, setMail] = useState();
  return (
    <>
      <label>
        Имя
        <input
          name="name"
          autoComplete="given-name"
          required
          pattern=".*\S.*"
          maxLength="80"
          value={name ?? nickname}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        Электронная почта
        <input
          type="email"
          name="email"
          autoComplete="email"
          required
          value={mail ?? email}
          onChange={(e) => setMail(e.target.value)}
        />
      </label>
      <label>
        Получение
        <select name="delivery">
          <option>Самовывоз</option>
          <option>Курьер</option>
        </select>
      </label>
    </>
  );
}

export function Order() {
  const { update, ready } = useShop();
  const [number, setNumber] = useState(1);
  const [quantity, setQuantity] = useState("1");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const n = Number(new URLSearchParams(location.search).get("print"));
    if (prints[n - 1]) setNumber(n);
  }, []);
  const p = prints[number - 1],
    qty = Number(quantity);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await update({
        action: "record",
        text:
          p.name +
          " · " +
          p.format +
          " · " +
          money(p.price) +
          " × " +
          qty +
          " · " +
          e.currentTarget.elements.delivery.value,
      });
      setStatus("Заявка сохранена в истории. " + p.name + " × " + qty + ".");
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <small>ЗАКАЗ ПОСТЕРА</small>
      <h1>Ваша заявка</h1>
      <p>
        Выберите лист и заполните учебную форму. В истории сохраняются постер,
        количество и способ получения.
      </p>
      <form
        className="checkout"
        id="checkout"
        onSubmit={submit}
        onChange={() => setStatus("")}
      >
        <label>
          Постер
          <select
            name="print"
            value={number}
            onChange={(e) => setNumber(Number(e.target.value))}
          >
            {prints.map((p, i) => (
              <option key={p.id} value={i + 1}>
                {p.name} · {p.format} · {money(p.price)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Количество
          <input
            type="number"
            name="qty"
            value={quantity}
            min="1"
            max="20"
            required
            onChange={(e) => setQuantity(e.target.value)}
          />
        </label>
        <Delivery />
        <label className="wide">
          Комментарий к заказу
          <textarea name="comment" rows="3" />
        </label>
        <strong id="total">
          {Number.isInteger(qty) && qty >= 1 && qty <= 20
            ? "Итого " + money(qty * p.price)
            : ""}
        </strong>
        <button disabled={busy || !ready} className="button">
          Оформить заявку
        </button>
      </form>
      <p role="status" id="receipt">
        {status}
      </p>
      <PaperGuide>
        <h2>Подберите пару к постеру</h2>
        <p>
          Для композиции из двух листов выберите работы одинакового формата. В
          корзине можно оформить несколько сюжетов одной заявкой.
        </p>
        <a href="catalog.html">Посмотреть всю серию →</a>
      </PaperGuide>
    </>
  );
}

export function Cart() {
  const { cart, total, ready, update } = useShop();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useRef(null);
  const items = Object.entries(cart);
  const sum =
    total ?? items.reduce((sum, [id, q]) => sum + prints[id].price * q, 0);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await update({
        action: "checkout",
        text: e.currentTarget.elements.delivery.value,
      });
      setStatus("Учебная заявка сохранена в личном кабинете.");
      heading.current.focus();
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }
  function change(product, delta) {
    update({ action: "cart", product, delta })
      .then((next) => {
        if (!next.cart[product]) heading.current.focus();
      })
      .catch(() => {});
  }
  return (
    <>
      <small>МОЙ ЗАКАЗ</small>
      <h1>Корзина</h1>
      <div className="cart-panel">
        <div className="cart-panel__head">
          <h2 ref={heading} id="basket-title" tabIndex="-1">
            Выбранные постеры
          </h2>
          <a href="catalog.html">Продолжить выбор →</a>
        </div>
        <div id="basket">
          {items.map(([id, q]) => {
            const p = prints[id];
            return (
              <div key={id} className="basket-row" data-product={id}>
                <a className="basket-product" href={p.slug + ".html"}>
                  {p.name}
                </a>
                <div
                  className="basket-stepper"
                  role="group"
                  aria-label={"Количество: " + p.name}
                >
                  <button
                    className="quick"
                    disabled={busy}
                    aria-label={
                      (q === 1
                        ? "Удалить из корзины: "
                        : "Уменьшить количество: ") + p.name
                    }
                    onClick={() => change(id, -1)}
                  >
                    −
                  </button>
                  <span className="basket-quantity">{q}</span>
                  <button
                    className="quick"
                    disabled={busy || q >= 20}
                    aria-label={"Увеличить количество: " + p.name}
                    onClick={() => change(id, 1)}
                  >
                    +
                  </button>
                </div>
                <strong className="basket-price">{money(q * p.price)}</strong>
              </div>
            );
          })}
        </div>
        <p id="basket-total" role="status">
          {!ready
            ? "Загрузка…"
            : items.length
              ? "Итого " + money(sum)
              : "Корзина пуста."}
        </p>
      </div>
      {items.length > 0 && (
        <form id="basket-form" className="checkout" onSubmit={submit}>
          <Delivery />
          <button className="button" disabled={busy}>
            Оформить учебную заявку
          </button>
        </form>
      )}
      <p role="status" id="basket-status">
        {status}
      </p>
      {ready && !items.length && (
        <section className="cart-picks" id="cart-picks">
          <h2>С чего начать подборку</h2>
          <div>
            {prints.slice(0, 2).map((p) => (
              <PrintLink key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
      <PaperGuide>
        <h2>Перед оформлением</h2>
        <p>
          Проверьте количество экземпляров каждого листа. Если экземпляр один,
          нажатие «−» удалит постер из корзины.
        </p>
        <a href="order.html">Оформить один лист отдельно →</a>
      </PaperGuide>
    </>
  );
}
