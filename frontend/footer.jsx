import React from "react";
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
