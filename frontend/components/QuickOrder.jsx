import React, { useEffect, useRef, useState } from "react";
import { useShop } from "../shop/store";

function validate(field) {
  if (field.validity.valueMissing)
    return field.type === "checkbox"
      ? "Подтвердите согласие на обработку данных."
      : "Заполните это обязательное поле.";
  if (field.name === "name" && field.value.trim().length < 2)
    return "Введите имя длиной от двух символов.";
  if (field.validity.typeMismatch)
    return "Введите почту в формате name@example.com.";
  if (field.name === "phone" && !/^\+?[\d ()-]+$/.test(field.value))
    return "Используйте цифры, пробелы, скобки и дефис.";
  if (
    field.name === "phone" &&
    !/^\d{10,15}$/.test(field.value.replace(/\D/g, ""))
  )
    return "Введите от 10 до 15 цифр.";
  if (!field.validity.valid) return "Проверьте значение этого поля.";
  return "";
}

export function QuickOrder({ product, close, success }) {
  const { nickname, email, update } = useShop();
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const modal = useRef(null);
  useEffect(() => {
    const dialog = modal.current;
    dialog.showModal();
    dialog.querySelector("#order-name").focus();
    document.body.classList.add("page--dialog-open");
    return () => document.body.classList.remove("page--dialog-open");
  }, []);
  const count = Object.values(errors).filter(Boolean).length;
  function recheck({ target }) {
    if (errors[target.name])
      setErrors({ ...errors, [target.name]: validate(target) });
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const fields = Array.from(e.currentTarget.elements).filter(
      (f) => f.willValidate,
    );
    const next = Object.fromEntries(fields.map((f) => [f.name, validate(f)]));
    setErrors(next);
    const invalid = fields.find((f) => next[f.name]);
    if (invalid) {
      invalid.focus();
      return;
    }
    setBusy(true);
    try {
      await update({
        action: "record",
        text: product.name + " · быстрый заказ",
      });
      modal.current?.close();
      success();
    } catch (err) {
      setProblem(err.message);
    } finally {
      setBusy(false);
    }
  }
  function props(name) {
    return {
      id: "order-" + name,
      name,
      required: true,
      "aria-invalid": errors[name] ? true : undefined,
      "aria-describedby":
        (name === "phone" ? "order-phone-hint " : "") +
        "order-" +
        name +
        "-error",
    };
  }
  const error = (name) => (
    <span className="order-form__error" id={"order-" + name + "-error"}>
      {errors[name]}
    </span>
  );
  return (
    <dialog
      ref={modal}
      className="order-dialog"
      id="order-dialog"
      aria-labelledby="order-dialog-title"
      aria-describedby="order-dialog-note"
      onClose={close}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      onClick={(e) => {
        if (e.target !== modal.current || busy) return;
        const r = e.target.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          e.target.close();
      }}
    >
      <header className="order-dialog__header">
        <div>
          <h2 className="order-dialog__title" id="order-dialog-title">
            Оформление заявки
          </h2>
          <p id="order-product-label">Выбран постер «{product.name}»</p>
        </div>
        <button
          className="button order-dialog__close"
          type="button"
          id="close-order-icon"
          aria-label="Закрыть окно заказа"
          disabled={busy}
          onClick={() => modal.current.close()}
        >
          ×
        </button>
      </header>
      <p className="order-dialog__note" id="order-dialog-note">
        В истории сохранится название постера. Контактные данные остаются в
        форме. Обязательные поля отмечены звёздочкой (*).
      </p>
      <p className="order-form__summary" id="order-errors" role="alert">
        {count ? "Проверьте поля с ошибками (" + count + ")." : problem}
      </p>
      <form
        className="order-form"
        id="order-form"
        noValidate
        onSubmit={submit}
        onChange={recheck}
      >
        {[
          ["name", "Имя", "text", "given-name", "Введите ваше имя", nickname],
          ["email", "E-mail", "email", "email", "example@mail.ru", email],
          ["phone", "Телефон", "tel", "tel", "+7 (900) 000-00-00", ""],
        ].map(([name, label, type, auto, placeholder, value]) => (
          <div key={name} className="order-form__field">
            <label className="order-form__label" htmlFor={"order-" + name}>
              {label} *
            </label>
            <input
              className="order-form__input"
              {...props(name)}
              type={type}
              autoComplete={auto}
              placeholder={placeholder}
              defaultValue={value}
            />
            {error(name)}
            {name === "phone" && (
              <small id="order-phone-hint">Например, +7 900 000-00-00</small>
            )}
          </div>
        ))}
        <label className="order-form__field">
          Дата связи
          <input
            className="order-form__input"
            id="order-date"
            name="date"
            type="date"
          />
          {error("date")}
        </label>
        <label className="order-form__field">
          Тема заявки *
          <select className="order-form__select" {...props("topic")}>
            <option value="">Выберите тему</option>
            <option value="product">Заказ товара</option>
            <option value="consultation">Консультация</option>
            <option value="delivery">Доставка</option>
          </select>
          {error("topic")}
        </label>
        <label className="order-form__field order-form__field--wide">
          Комментарий
          <textarea
            className="order-form__textarea"
            id="order-comment"
            name="comment"
            rows="3"
            placeholder="Укажите дополнительную информацию"
          />
        </label>
        <div className="order-form__field order-form__field--checkbox">
          <label>
            <input type="checkbox" {...props("agreement")} /> Я согласен на
            обработку данных *
          </label>
          {error("agreement")}
        </div>
        <div className="order-form__actions">
          <button
            className="button button--secondary"
            type="button"
            id="close-order-dialog"
            disabled={busy}
            onClick={() => modal.current.close()}
          >
            Закрыть
          </button>
          <button
            className="button button--primary"
            disabled={busy}
            type="submit"
          >
            Отправить заявку
          </button>
        </div>
      </form>
    </dialog>
  );
}
