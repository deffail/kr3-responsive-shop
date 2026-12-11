const login = document.querySelector("#support-login");
const keyField = login.elements.namedItem("token");
const keyVisibility = login.elements.namedItem("show-key");
const loginButton = login.querySelector("button");
const chooser = document.querySelector("#support-threads");
const reply = document.querySelector("#support-reply");
const log = document.querySelector("#support-log");
const status = document.querySelector("#support-status");
let token = "";
let thread = "";
let chats = [];
let timer;
let version = "";
let threadList = "";
let polling = false;
function render() {
  const chat = chats.find((item) => item.id === thread);
  reply.hidden = !chat;
  const next = JSON.stringify(chat?.messages || []);
  if (next === version) return;
  version = next;
  log.replaceChildren(...(chat?.messages || []).map((item) => {
    const row = document.createElement("p");
    row.className = item.from === "support" ? "chat-visitor" : "chat-support";
    row.textContent = (item.from === "support" ? "Оператор: " : "Посетитель: ") + item.text;
    return row;
  }));
  log.scrollTop = log.scrollHeight;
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
    status.textContent = chats.length ? "" : "Новых диалогов пока нет.";
    render();
  } catch (error) {
    if (error.status === 401) {
      token = "";
      login.hidden = false;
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
reply.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = reply.querySelector("button");
  const text = reply.elements.message.value.trim();
  if (!text) return;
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
