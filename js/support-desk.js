const login = document.querySelector("#support-login");
const chooser = document.querySelector("#support-threads");
const reply = document.querySelector("#support-reply");
const log = document.querySelector("#support-log");
const status = document.querySelector("#support-status");
let token = "";
let thread = "";
let chats = [];
let timer;
let version = "";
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
  clearTimeout(timer);
  try {
    chats = await ottiskRequest("support", undefined, token);
    chooser.replaceChildren(new Option("Выбрать диалог", ""), ...chats.map((chat) => new Option(chat.label, chat.id)));
    if (!chats.some((chat) => chat.id === thread)) thread = "";
    chooser.value = thread;
    chooser.disabled = !chats.length;
    login.hidden = true;
    status.textContent = chats.length ? "" : "Новых диалогов пока нет.";
    render();
    timer = setTimeout(refresh, 2000);
  } catch (error) {
    login.hidden = false;
    reply.hidden = true;
    status.textContent = error.message;
  }
}
login.addEventListener("submit", (event) => {
  event.preventDefault();
  token = login.elements.token.value;
  login.reset();
  refresh();
});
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
  button.disabled = true;
  try {
    await ottiskRequest("support", { id: thread, text }, token);
    reply.reset();
    await refresh();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
