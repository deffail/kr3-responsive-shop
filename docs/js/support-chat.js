(() => {
  const box = document.createElement("div");
  box.className = "support-widget";
  box.innerHTML = `
    <button class="support-launch" type="button" aria-expanded="false" aria-controls="support-panel">Поддержка</button>
    <section class="support-panel" id="support-panel" aria-label="Чат с поддержкой" hidden>
      <div class="support-heading"><h2>Чат с поддержкой</h2><button class="quick" type="button" data-close aria-label="Свернуть чат">×</button></div>
      <div class="chat-messages" role="log" aria-label="Сообщения"></div>
      <p class="support-status" role="status"></p>
      <form hidden>
        <label class="visually-hidden" for="chat-message">Сообщение</label>
        <input id="chat-message" name="message" maxlength="500" required placeholder="Напишите вопрос">
        <button class="button">Отправить</button>
      </form>
    </section>
  `;
  document.body.append(box);
  const launch = box.querySelector(".support-launch");
  const panel = box.querySelector(".support-panel");
  const form = panel.querySelector("form");
  const status = panel.querySelector(".support-status");
  const messages = panel.querySelector(".chat-messages");
  let timer;
  let sending = false;
  let polling = false;
  let shown = "";
  function render(reply) {
    status.textContent = reply.available
      ? (reply.messages.length ? "" : "Напишите вопрос, оператор ответит здесь.")
      : "Оператор сейчас недоступен.";
    form.hidden = !reply.available;
    const version = JSON.stringify(reply.messages);
    if (version === shown) return;
    shown = version;
    messages.replaceChildren(...reply.messages.map((item) => {
      const row = document.createElement("p");
      row.className = item.from === "support" ? "chat-support" : "chat-visitor";
      row.textContent = (item.from === "support" ? "Поддержка: " : "Вы: ") + item.text;
      return row;
    }));
    messages.scrollTop = messages.scrollHeight;
  }
  async function refresh() {
    if (polling) return;
    polling = true;
    try {
      const reply = await ottiskRequest("chat");
      if (!panel.hidden && !sending) render(reply);
    } catch (error) {
      if (!panel.hidden && !sending) status.textContent = error.message;
    } finally {
      polling = false;
      if (!panel.hidden) {
        clearTimeout(timer);
        timer = setTimeout(refresh, 2000);
      }
    }
  }
  function toggle(open) {
    panel.hidden = !open;
    launch.setAttribute("aria-expanded", String(open));
    clearTimeout(timer);
    if (!open) {
      launch.focus();
      return;
    }
    panel.querySelector("[data-close]").focus();
    if (window.ottiskBackend) refresh();
    else status.textContent = "Чат работает в версии магазина с сервером Go.";
  }
  launch.addEventListener("click", () => toggle(panel.hidden));
  panel.querySelector("[data-close]").addEventListener("click", () => toggle(false));
  panel.addEventListener("keydown", (event) => { if (event.key === "Escape") toggle(false); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending) return;
    const text = form.elements.message.value.trim();
    if (!text) return;
    sending = true;
    form.querySelector("button").disabled = true;
    try {
      render(await ottiskRequest("chat", { text }));
      form.reset();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      sending = false;
      form.querySelector("button").disabled = false;
      if (!panel.hidden) form.elements.message.focus();
    }
  });
})();
