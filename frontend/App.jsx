import React, { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "./theme";
import { Footer } from "./footer";
import { Home, About, Contacts, Service } from "./info";
import { Catalog, Product } from "./catalog";
import { Account } from "./account";
import { Cart, Order } from "./orders";
import { Chat, Desk } from "./support";
import { ShopProvider, useShop } from "./store";
import { prints } from "./prints";

function Header({ page }) {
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

function BackTop() {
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
const pages = {
  index: Home,
  about: About,
  contacts: Contacts,
  service: Service,
  account: Account,
  catalog: Catalog,
  cart: Cart,
  order: Order,
};
function Storefront({ page }) {
  const { error, run } = useShop();
  const Page = pages[page] || Product;
  return (
    <>
      <Header page={page} />
      <main className="wrap" id="main">
        {error && (
          <p role="alert" className="shop-status" id="shop-status">
            {error}{" "}
            <button
              type="button"
              className="quick"
              onClick={() => run("session")}
            >
              Обновить данные
            </button>
          </p>
        )}
        <Page product={prints.find((print) => print.slug === page)} />
      </main>
      <Footer />
      <BackTop />
      <Chat />
    </>
  );
}
export function App({ page }) {
  return page === "support" ? (
    <Desk />
  ) : (
    <ShopProvider>
      <Storefront page={page} />
    </ShopProvider>
  );
}
