const login = document.querySelector("#support-login");
const keyField = login.elements.namedItem("token");
const keyVisibility = login.elements.namedItem("show-key");
const loginButton = login.querySelector("button");
const chooser = document.querySelector("#support-threads");
const reply = document.querySelector("#support-reply");
const log = document.querySelector("#support-log");
const status = document.querySelector("#support-status");
const workspace = document.querySelector("#support-workspace");
const conversation = document.querySelector("#support-conversation");
const empty = document.querySelector("#support-empty");
const messageTime = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
let token = "";
let thread = "";
let chats = [];
let timer;
let version = "";
let renderedThread = "";
let threadList = "";
let polling = false;
function render() {
  const chat = chats.find((item) => item.id === thread);
  reply.hidden = !chat;
  log.hidden = !chat;
  empty.hidden = Boolean(chat);
  empty.textContent = chats.length ? "Выберите диалог, чтобы прочитать сообщения." : "Новых диалогов пока нет.";
  conversation.textContent = chat ? chat.label : "Переписка";
  const next = JSON.stringify([thread, chat?.messages]);
  if (next === version) return;
  version = next;
  const previousScroll = log.scrollTop;
  const followLatest = renderedThread !== thread || log.scrollHeight - log.clientHeight - previousScroll < 40;
  renderedThread = thread;
  log.replaceChildren(...(chat?.messages || []).map((item) => {
    const row = document.createElement("p");
    row.dataset.from = item.from;
    const meta = document.createElement("span");
    meta.className = "support-message__meta";
    meta.textContent = item.from === "support" ? "Оператор" : "Посетитель";
    const date = new Date(item.time);
    if (!Number.isNaN(date.getTime())) {
      const time = document.createElement("time");
      time.dateTime = item.time;
      time.textContent = messageTime.format(date);
      meta.append(" · ", time);
    }
    row.append(meta, item.text);
    return row;
  }));
  log.scrollTop = followLatest ? log.scrollHeight : previousScroll;
}
async function refresh() {
  if (polling) return;
  polling = true;
  clearTimeout(timer);
  try {
    chats = await ottiskRequest("support", undefined, token);
    const nextThreads = JSON.stringify(chats.map(({id, label}) => [id, label]).sort());
    if (nextThreads !== threadList) {
      threadList = nextThreads;
      chooser.replaceChildren(new Option("Выбрать диалог", ""), ...chats.map((chat) => new Option(chat.label, chat.id)));
    }
    if (!chats.some((chat) => chat.id === thread)) thread = "";
    if (!login.hidden && chats.length === 1) thread = chats[0].id;
    chooser.value = thread;
    chooser.disabled = !chats.length;
    if (!login.hidden) {
      login.reset();
      keyField.type = "password";
      login.hidden = true;
    }
    workspace.hidden = false;
    status.textContent = "";
    render();
  } catch (error) {
    if (error.status === 401) {
      token = "";
      login.hidden = false;
      workspace.hidden = true;
      chats = [];
      thread = "";
      threadList = "";
      chooser.replaceChildren(new Option("Выбрать диалог", ""));
      chooser.disabled = true;
      reply.reset();
      render();
      keyField.focus();
    }
    status.textContent = error.message;
  } finally {
    polling = false;
    if (token) timer = setTimeout(refresh, 2000);
  }
}
login.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (polling) return;
  token = keyField.value.trim();
  if (!token) {
    status.textContent = "Вставьте ключ оператора.";
    keyField.focus();
    return;
  }
  loginButton.disabled = true;
  try {
    await refresh();
  } finally {
    loginButton.disabled = false;
  }
});
keyVisibility.addEventListener("change", () => {
  keyField.type = keyVisibility.checked ? "text" : "password";
});
if (window.ottiskBackend) login.hidden = false;
else status.textContent = "Панель оператора доступна при запуске магазина через Docker или Go.";
chooser.addEventListener("change", () => {
  thread = chooser.value;
  reply.reset();
  render();
});
reply.elements.message.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.repeat) return;
  event.preventDefault();
  if (reply.elements.message.value.trim() && !reply.querySelector("button").disabled) {
    reply.requestSubmit();
  }
});
reply.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = reply.querySelector("button");
  const text = reply.elements.message.value.trim();
  if (!text || button.disabled) return;
  const id = thread;
  button.disabled = true;
  try {
    await ottiskRequest("support", { id, text }, token);
    if (thread === id && reply.elements.message.value.trim() === text) reply.reset();
    await refresh();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
