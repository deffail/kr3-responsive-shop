import React, { useEffect, useRef, useState } from "react";
import { useShop } from "../shop/store";
import { request } from "../shop/api";
import { ThemeToggle } from "./ThemeToggle";

function useMessages(path, enabled, token) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!enabled || sending) {
      return;
    }
    let stopped = false,
      timer;
    async function load() {
      try {
        const result = await request(path, undefined, token);
        if (!stopped) {
          setData(result);
          setError("");
        }
      } catch (e) {
        if (!stopped) setError(e.message);
      }
      if (!stopped) timer = setTimeout(load, 2000);
    }
    load();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [enabled, path, token, sending, revision]);
  async function send(e, id) {
    e.preventDefault();
    const field = e.currentTarget.elements.message;
    const text = field.value.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const reply = await request(path, { id, text }, token);
      if (!id) setData(reply);
      else
        setData((list) =>
          list.map((chat) =>
            chat.id === id ? { ...chat, messages: reply.messages } : chat,
          ),
        );
      if (field.value.trim() === text) field.value = "";
      field.focus();
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
      setRevision((n) => n + 1);
    }
  }
  return { data, error, send, sending };
}

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
function Messages({ messages = [], desk = false }) {
  const log = useRef(null);
  const follow = useRef(true);
  useEffect(() => {
    const box = log.current;
    if (follow.current) box.scrollTop = box.scrollHeight;
  }, [messages.at(-1)?.time]);
  return (
    <div
      ref={log}
      className="chat-messages"
      id={desk ? "support-log" : undefined}
      role="log"
      tabIndex={0}
      aria-label="Сообщения"
      onScroll={(e) => {
        const box = e.currentTarget;
        follow.current =
          box.scrollHeight - box.scrollTop - box.clientHeight < 40;
      }}
    >
      {messages.map(({ from, text, time }, i) => (
        <p
          key={time + "-" + i}
          data-from={from}
          className={desk ? undefined : "chat-" + from}
        >
          {desk ? (
            <span className="support-message__meta">
              {from === "support" ? "Оператор" : "Посетитель"} ·{" "}
              <time dateTime={time}>{dateFormat.format(new Date(time))}</time>
            </span>
          ) : from === "support" ? (
            "Поддержка: "
          ) : (
            "Вы: "
          )}
          {text}
        </p>
      ))}
    </div>
  );
}

export function Chat() {
  const { backend, ready, email } = useShop();
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  function close() {
    setOpen(false);
    toggle.current.focus();
  }
  return (
    <div className="support-widget">
      <button
        className="support-launch"
        aria-label="Поддержка"
        title="Чат с поддержкой"
        type="button"
        ref={toggle}
        aria-expanded={open}
        aria-controls="support-panel"
        onClick={() => setOpen(!open)}
      >
        <svg
          aria-hidden="true"
          width="23"
          height="23"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        >
          <path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
          <path d="M7 9h10M7 13h7" />
        </svg>
        <span>Поддержка</span>
      </button>
      {open && (
        <Panel key={email} backend={backend} ready={ready} close={close} />
      )}
    </div>
  );
}
function Panel({ backend, ready, close }) {
  const { data, error, send, sending } = useMessages("chat", backend && ready);
  return (
    <section
      className="support-panel"
      id="support-panel"
      aria-label="Чат с поддержкой"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div className="support-heading">
        <h2>Чат с поддержкой</h2>
        <button
          className="quick"
          type="button"
          autoFocus
          aria-label="Свернуть чат"
          onClick={close}
        >
          ×
        </button>
      </div>
      <Messages messages={data?.messages || []} />
      <p className="support-status" role="status">
        {error ||
          (!backend
            ? "Чат работает в версии магазина с сервером Go."
            : !data
              ? "Загрузка…"
              : !data.available
                ? "Оператор сейчас недоступен."
                : !data.messages?.length
                  ? "Напишите вопрос, оператор ответит здесь."
                  : "")}
      </p>
      {data?.available && (
        <form onSubmit={(e) => send(e)}>
          <label className="visually-hidden" htmlFor="chat-message">
            Сообщение
          </label>
          <input
            id="chat-message"
            name="message"
            maxLength="500"
            required
            placeholder="Напишите вопрос"
          />
          <button className="button" disabled={sending}>
            Отправить
          </button>
        </form>
      )}
    </section>
  );
}

function onEnter(e) {
  if (
    e.key !== "Enter" ||
    e.shiftKey ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.nativeEvent.isComposing
  )
    return;
  e.preventDefault();
  if (!e.repeat && e.target.value.trim()) e.target.form.requestSubmit();
}

function Workspace({ token, initial, logout }) {
  const [thread, setThread] = useState(
    initial.length === 1 ? initial[0].id : "",
  );
  const { data, error, send, sending } = useMessages("support", true, token);
  const chats = data ?? initial;
  const active = chats.find((c) => c.id === thread);
  return (
    <>
      <p id="support-status" role="status">
        {error}
      </p>
      <div className="support-desk__workspace" id="support-workspace">
        <aside className="support-desk__threads">
          <label htmlFor="support-threads">Диалоги</label>
          <select
            id="support-threads"
            disabled={!chats.length}
            value={active?.id || ""}
            onChange={(e) => setThread(e.target.value)}
          >
            <option value="">Выбрать диалог</option>
            {chats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <button className="quick" type="button" onClick={logout}>
            Выйти из панели
          </button>
        </aside>
        <section
          className="support-desk__chat"
          aria-labelledby="support-conversation"
        >
          <h2 id="support-conversation">{active?.label || "Переписка"}</h2>
          {active ? (
            <React.Fragment key={active.id}>
              <Messages messages={active.messages} desk />
              <form
                id="support-reply"
                className="support-desk__reply"
                onSubmit={(e) => send(e, active.id)}
              >
                <label>
                  Ответ
                  <textarea
                    name="message"
                    rows="2"
                    required
                    maxLength="500"
                    placeholder="Напишите ответ…"
                    aria-describedby="support-reply-hint"
                    onKeyDown={onEnter}
                  />
                  <small id="support-reply-hint">
                    Enter — отправить, Shift + Enter — новая строка
                  </small>
                </label>
                <button className="button" disabled={sending}>
                  Отправить
                </button>
              </form>
            </React.Fragment>
          ) : (
            <p id="support-empty">
              {chats.length
                ? "Выберите диалог, чтобы прочитать сообщения."
                : "Новых диалогов пока нет."}
            </p>
          )}
        </section>
      </div>
    </>
  );
}

export function Desk() {
  const [backend, setBackend] = useState(null);
  const [session, setSession] = useState(null);
  const [show, setShow] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setBackend(Boolean(window.ottiskBackend)), []);
  async function login(e) {
    e.preventDefault();
    if (busy) return;
    const token = e.currentTarget.elements.token.value.trim();
    if (!token) {
      setStatus("Вставьте ключ оператора.");
      return;
    }
    setBusy(true);
    try {
      const initial = await request("support", undefined, token);
      setSession({ token, initial });
      setShow(false);
      setStatus("");
    } catch (e) {
      setStatus(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="wrap support-desk">
      <header className="support-desk__header">
        <nav aria-label="Навигация панели">
          <a href="account.html">← В личный кабинет</a>{" "}
          <a href="index.html">В магазин</a>
        </nav>
        <ThemeToggle />
      </header>
      <h1>Панель поддержки</h1>
      {session ? (
        <Workspace {...session} logout={() => setSession(null)} />
      ) : (
        <>
          {backend && (
            <form id="support-login" className="checkout" onSubmit={login}>
              <label>
                Ключ оператора
                <input
                  type={show ? "text" : "password"}
                  name="token"
                  autoComplete="off"
                  required
                />
              </label>
              <label className="preview-toggle">
                <input
                  type="checkbox"
                  name="show-key"
                  checked={show}
                  onChange={(e) => setShow(e.target.checked)}
                />{" "}
                Показать ключ
              </label>
              <button className="button" disabled={busy}>
                Открыть панель
              </button>
            </form>
          )}
          <p id="support-status" role="status">
            {backend === false
              ? "Панель оператора доступна при запуске магазина через Docker или Go."
              : status}
          </p>
        </>
      )}
    </main>
  );
}
