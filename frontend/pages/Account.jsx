import React, { useState } from "react";
import { useShop, useShopForm } from "../shop/store";
import { prints } from "../shop/prints";
import { PaperGuide } from "../components/PaperGuide";

function Access() {
  const { backend, email, ready } = useShop();
  const { busy, status, submit } = useShopForm();
  if (!ready) return <p>Загрузка профиля…</p>;
  if (!backend)
    return (
      <p>Подборка сохраняется в этом браузере. Вход и регистрация доступны при запуске с Go.</p>
    );
  async function auth(action, body) {
    const message = action === "logout" ? "Вы вышли из аккаунта." : "Вход выполнен.";
    if (await submit(action, body, message)) {
      requestAnimationFrame(() =>
        document.querySelector("#session-email, #account-auth input")?.focus(),
      );
    }
  }

  return (
    <section aria-label="Доступ к аккаунту">
      {email ? (
        <div id="account-signed-in">
          <strong tabIndex="-1" id="session-email">
            {email}
          </strong>
          <button
            type="button"
            className="quick"
            id="account-logout"
            disabled={busy}
            onClick={() => auth("logout", {})}
          >
            Выйти
          </button>
        </div>
      ) : (
        <div id="account-auth" className="auth-forms">
          <AuthForm action="login" auth={auth} busy={busy} />
          <AuthForm action="register" auth={auth} busy={busy} />
        </div>
      )}
      <p id="auth-status" role="status">
        {status}
      </p>
    </section>
  );
}

function AuthForm({ action, auth, busy }) {
  const register = action === "register";
  function handleSubmit(e) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    auth(action, Object.fromEntries(fields));
  }
  return (
    <form className="checkout" data-auth={action} onSubmit={handleSubmit}>
      <h3>{register ? "Создать аккаунт" : "Войти"}</h3>
      {register && (
        <label>
          Имя
          <input name="name" autoComplete="given-name" maxLength="60" required />
        </label>
      )}
      <label>
        Электронная почта
        <input type="email" name="email" autoComplete="username" required />
      </label>
      <label>
        {register ? "Пароль от 8 символов" : "Пароль"}
        <input
          type="password"
          name="password"
          autoComplete={register ? "new-password" : "current-password"}
          minLength={register ? 8 : undefined}
          maxLength="256"
          required
        />
      </label>
      <button type="submit" className="button" disabled={busy}>
        {register ? "Зарегистрироваться" : "Войти"}
      </button>
    </form>
  );
}

function Profile() {
  const { nickname, ready } = useShop();
  const { busy, status, setStatus, submit } = useShopForm();
  const [draft, setDraft] = useState();
  async function save(text) {
    const message = text ? "Имя сохранено." : "Имя удалено.";
    if (await submit("collection", { action: "nickname", text }, message)) setDraft(undefined);
  }
  return (
    <section className="account-panel account-profile">
      <small>ВАШ ПРОФИЛЬ</small>
      <h2>{nickname ? "Здравствуйте, " + nickname + "!" : "Рады знакомству"}</h2>
      <p>Имя автоматически подставится в форму заказа.</p>
      <form
        id="profile"
        className="checkout"
        onSubmit={(e) => {
          e.preventDefault();
          save((draft ?? nickname).trim());
        }}
      >
        <label>
          Как к вам обращаться
          <input
            name="nickname"
            required
            maxLength="60"
            pattern=".*\S.*"
            autoComplete="given-name"
            value={draft ?? nickname}
            disabled={!ready || busy}
            onChange={(e) => {
              setDraft(e.target.value);
              setStatus("");
            }}
          />
        </label>
        <button className="button" disabled={!ready || busy}>
          Сохранить имя
        </button>
        <button
          type="button"
          className="quick"
          id="forget"
          onClick={() => save("")}
          disabled={!ready || busy}
        >
          Удалить имя
        </button>
      </form>
      <p id="profile-status" role="status">
        {status}
      </p>
    </section>
  );
}

export function Account() {
  const { favorites, history, backend, email, update } = useShop();
  return (
    <>
      <small>МОЯ КОЛЛЕКЦИЯ</small>
      <h1>Личный кабинет</h1>
      {backend && (
        <p id="operator-access">
          <a href="support.html">Панель оператора поддержки →</a>
        </p>
      )}
      <p className="account-intro">Ваши избранные постеры и заявки собраны здесь.</p>
      <Access />
      <div className="account-layout">
        <Profile key={email} />
        <div className="account-collections">
          <section className="account-panel">
            <h2>Избранное</h2>
            <p>Сохраняйте понравившиеся работы, чтобы вернуться к ним позже.</p>
            <ul id="favorites">
              {favorites.length ? (
                favorites.map((id) => (
                  <li key={id}>
                    <a href={prints[id].slug + ".html"}>{prints[id].name}</a>{" "}
                    <button
                      type="button"
                      className="quick"
                      aria-label={"Убрать из избранного: " + prints[id].name}
                      onClick={() => update({ action: "favorite", product: id })}
                    >
                      Убрать
                    </button>
                  </li>
                ))
              ) : (
                <li>Пока нет избранных листов.</li>
              )}
            </ul>
            <a href="catalog.html">Перейти в каталог →</a>
          </section>
          <section className="account-panel">
            <h2>Мои заявки</h2>
            <ul id="history">
              {history.length ? (
                history.map((text, i) => <li key={i}>{text}</li>)
              ) : (
                <li>Оформленные заявки появятся здесь.</li>
              )}
            </ul>
            <a href="cart.html">Открыть корзину →</a>
          </section>
        </div>
      </div>
      <PaperGuide>
        <h2>Соберите свою подборку</h2>
        <p>
          Отметьте листы в каталоге кнопкой «В избранное». Здесь удобно сравнить сюжеты и вернуться
          к нужному перед заказом.
        </p>
        <a href="catalog.html">Выбрать постеры →</a>
      </PaperGuide>
    </>
  );
}
