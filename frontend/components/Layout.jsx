import React, { useEffect, useRef, useState } from "react";
import { useShop } from "../shop/store";
import { ThemeToggle } from "./ThemeToggle";
export function Header({ page }) {
  const { count } = useShop();
  const menu = useRef(null);
  useEffect(() => {
    const el = menu.current;
    function close(e) {
      if (e.type === "click" && !el.contains(e.target)) el.open = false;
      if (e.key === "Escape" && el.open) {
        el.open = false;
        el.querySelector("summary").focus();
      }
    }
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  const active = (key) => (page === key ? "page" : undefined);
  return (
    <>
      <a className="skip" href="#main">
        К содержанию
      </a>
      <header>
        <div className="wrap mast">
          <a href="index.html" className="brand">
            <i aria-hidden="true">◉</i> Оттиск
          </a>
          <nav aria-label="Основная навигация">
            <a href="index.html" aria-current={active("index")}>
              Главная
            </a>
            <a href="catalog.html" aria-current={active("catalog")}>
              Каталог
            </a>
            <details className="studio-menu" ref={menu}>
              <summary>
                О студии <span aria-hidden="true">⌄</span>
              </summary>
              <div className="studio-menu__panel">
                <a href="about.html" aria-current={active("about")}>
                  О нас и контакты
                </a>
                <a href="service.html" aria-current={active("service")}>
                  Доставка и оплата
                </a>
                <a href="index.html#faq">Частые вопросы</a>
              </div>
            </details>
            <a href="account.html" aria-current={active("account")}>
              Кабинет
            </a>
            <ThemeToggle />
          </nav>
          <a
            className="cart-link"
            href="cart.html"
            aria-current={active("cart")}
          >
            Корзина <span data-count="">{count}</span>
          </a>
          <a
            className="reserve"
            href="order.html"
            aria-current={active("order")}
          >
            Заявка ↗
          </a>
        </div>
      </header>
    </>
  );
}

export function BackTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const footer = document.querySelector(".footer-base");
    const track = () =>
      setVisible(
        scrollY >= 240 && footer.getBoundingClientRect().top >= innerHeight,
      );
    track();
    const events = ["scroll", "resize", "pageshow"];
    events.forEach((e) => window.addEventListener(e, track, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, track));
  }, []);
  return (
    <a
      className="back-top"
      href="#top"
      aria-label="Наверх страницы"
      title="Наверх"
      hidden={!visible}
    >
      <span aria-hidden="true">◉</span>
      <small>Вверх</small>
    </a>
  );
}
export function Footer() {
  return (
    <>
      <footer>
        <div className="wrap">
          <div className="footer-grid">
            <div className="footer-brand">
              <a className="brand" href="index.html">
                ◉ Оттиск
              </a>
              <p>
                Авторская графика, бумага и цвет.
                <br />
                Московская студия ризографии.
              </p>
              <a className="footer-catalog" href="catalog.html">
                Смотреть коллекцию ↗
              </a>
            </div>
            <div>
              <h2>Магазин</h2>
              <a href="catalog.html">Каталог постеров</a>
              <a href="about.html">О студии</a>
              <a href="index.html#faq">Частые вопросы</a>
              <a href="service.html">Доставка и оплата</a>
              <a href="service.html#returns">Обмен и возврат</a>
            </div>
            <div className="footer-buy">
              <h2>Моя коллекция</h2>
              <a href="account.html">Личный кабинет</a>
              <a href="account.html#favorites">Избранное</a>
              <a href="account.html#history">Мои заявки</a>
              <a href="cart.html">Корзина</a>
              <a href="order.html">Оформить заявку</a>
            </div>
            <div>
              <h2>Мастерская</h2>
              <a href="about.html#map">
                Москва, район Восточный, Западная улица, 1 ↗
              </a>
              <a href="tel:+79260320934">+7 (926) 032-09-34</a>
              <span>Вт–сб, 12:00–19:00</span>
              <a href="mailto:itrochin19@gmail.com">itrochin19@gmail.com</a>
              <span className="socials">
                <a
                  role="link"
                  aria-disabled="true"
                  title="Ссылка пока не подключена"
                >
                  VK
                </a>{" "}
                ·{" "}
                <a
                  role="link"
                  aria-disabled="true"
                  title="Ссылка пока не подключена"
                >
                  Telegram
                </a>
              </span>
              <a href="about.html#feedback">Задать вопрос ↗</a>
            </div>
          </div>
          <div className="footer-base">
            <span>© 2026 Студия «Оттиск». Все права защищены.</span>
            <a href="#top">Наверх ↑</a>
          </div>
        </div>
      </footer>
    </>
  );
}
