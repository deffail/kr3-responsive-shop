const prints = [
  ["Прилив", 1800],
  ["Арка", 1200],
  ["Орбита", 1800],
  ["Каскад", 1200],
  ["Дюна", 1800],
  ["Эхо", 1200],
  ["Зенит", 1800],
  ["Сад", 1200],
  ["Горизонт", 1800],
];
const storageKey = "ottisk-collection-v1";
const empty = { cart: {}, favorites: [], history: [], nickname: "" };
function readCollection() {
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(storageKey)) };
  } catch {
    return structuredClone(empty);
  }
}
let collection = readCollection();
const backend = window.ottiskBackend === true;
let pendingCollection = Promise.resolve();
function runCollection(path, input) {
  const task = pendingCollection.then(async () => {
    const next = await ottiskRequest(path, input);
    if (path !== "logout") {
      collection = next;
      renderCollection();
    }
    return next;
  });
  pendingCollection = task.catch(() => {});
  return task;
}

function reportCollectionError(error) {
  const status = document.querySelector("#shop-status");
  if (status) {
    status.textContent = error.message || "Не удалось связаться с магазином.";
    status.hidden = false;
  }
}
function updateOnServer(input) {
  return runCollection("collection", input);
}

const find = (selector) => document.querySelector(selector);
function saveCollection() {
  localStorage.setItem(storageKey, JSON.stringify(collection));
  renderCollection();
}
function addRecord(value) {
  if (backend) {
    return updateOnServer({ action: "record", text: value });
  }
  collection.history.unshift(
    new Date().toLocaleDateString("ru-RU") + " · " + value,
  );
  saveCollection();
}
function productLink(id) {
  const link = document.createElement("a");
  link.href =
    Number(id) === 0 ? "product.html" : "product-" + (Number(id) + 1) + ".html";
  link.textContent = prints[id][0];
  return link;
}
function list(selector, items, placeholder) {
  const target = find(selector);
  if (!target) return;
  target.replaceChildren();
  for (const content of items.length ? items : [placeholder]) {
    const item = document.createElement("li");
    item.append(content);
    target.append(item);
  }
}
function renderCollection() {
  for (const [field, value] of orderContact) {
    if (!editedOrderFields.has(field) && (!field.value || field.value === field.dataset.profileValue)) {
      field.value = value() || "";
      field.dataset.profileValue = field.value;
    }
  }
  const entries = Object.entries(collection.cart);
  find("[data-count]").textContent = collection.count ?? entries.reduce((n, [, qty]) => n + qty, 0);
  document.querySelectorAll("[data-add]").forEach((button) => {
    const id = button.dataset.add;
    const qty = collection.cart[id];
    button.textContent = qty ? "В корзине · " + qty : "В корзину";
    button.setAttribute("aria-label", button.textContent + ": " + prints[id][0]);
  });
  document.querySelectorAll("[data-fav]").forEach((button) => {
    const active = collection.favorites.includes(button.dataset.fav);
    button.setAttribute("aria-pressed", active);
    button.textContent = active ? "В избранном ✓" : "В избранное";
    button.setAttribute(
      "aria-label",
      button.textContent + ": " + prints[button.dataset.fav][0],
    );
  });
  list(
    "#favorites",
    collection.favorites.map(productLink),
    "Пока нет избранных листов.",
  );
  const favorites = find("#favorites");
  favorites?.querySelectorAll("li").forEach((row, i) => {
    const id = collection.favorites[i];
    if (id === undefined) return;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "quick";
    remove.textContent = "Убрать";
    remove.setAttribute("aria-label", "Убрать из избранного: " + prints[id][0]);
    remove.addEventListener("click", () => toggleFavorite(id));
    row.append(" ", remove);
  });
  list("#history", collection.history, "Оформленные заявки появятся здесь.");
  if (backend && find("#session-email")) {
    find("#session-email").textContent = collection.email || "";
    find("#account-auth").hidden = Boolean(collection.email);
    find("#account-signed-in").hidden = !collection.email;
    if (document.activeElement !== find("#profile").elements.nickname) {
      find("#profile").elements.nickname.value = collection.nickname;
    }
  }
  const basket = find("#basket");
  if (!basket) return;
  const active = document.activeElement;
  const restoreFocus = basket.contains(active) && active.dataset.basketDelta !== undefined;
  let replacement;
  basket.replaceChildren();
  find("#cart-picks").hidden = entries.length > 0;
  let sum = 0;
  for (const [id, qty] of entries) {
    const lineTotal = prints[id][1] * qty;
    sum += lineTotal;
    const row = document.createElement("div");
    row.className = "basket-row";
    const link = productLink(id);
    link.className = "basket-product";
    const stepper = document.createElement("div");
    stepper.className = "basket-stepper";
    stepper.setAttribute("role", "group");
    stepper.setAttribute("aria-label", "Количество: " + prints[id][0]);
    const quantity = document.createElement("span");
    quantity.className = "basket-quantity";
    quantity.textContent = qty;
    for (const [symbol, delta] of [["−", -1], ["+", 1]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = symbol;
      button.className = "quick";
      button.dataset.basketDelta = delta;
      button.setAttribute("aria-label", (delta > 0 ? "Увеличить количество: " :
        qty === 1 ? "Удалить из корзины: " : "Уменьшить количество: ") + prints[id][0]);
      button.disabled = delta > 0 && qty >= 20;
      button.addEventListener("click", () => changeQuantity(id, delta));
      if (restoreFocus && active.closest(".basket-row")?.dataset.product === id &&
          (delta === Number(active.dataset.basketDelta) || (delta === -1 && qty >= 20))) {
        if (!button.disabled) replacement = button;
      }
      stepper.append(button);
      if (delta < 0) stepper.append(quantity);
    }
    row.dataset.product = id;
    const price = document.createElement("strong");
    price.className = "basket-price";
    price.textContent = lineTotal.toLocaleString("ru-RU") + " ₽";
    row.append(link, stepper, price);
    basket.append(row);
  }
  if (restoreFocus) (replacement || basket.querySelector(".basket-product") || find("#basket-title")).focus();
  find("#basket-total").textContent = entries.length
    ? "Итого " + (collection.total ?? sum).toLocaleString("ru-RU") + " ₽"
    : "Корзина пуста.";
  find("#basket-form").hidden = !entries.length;
}
function changeQuantity(id, delta) {
  if (backend) {
    return updateOnServer({ action: "cart", product: id, delta }).catch(reportCollectionError);
  }
  const next = Math.min(20, (collection.cart[id] || 0) + delta);
  if (next > 0) collection.cart[id] = next;
  else delete collection.cart[id];
  saveCollection();
}
document.querySelectorAll("[data-add]").forEach((button) =>
  button.addEventListener("click", () => changeQuantity(button.dataset.add, 1)),
);
function toggleFavorite(id) {
  if (backend) {
    return updateOnServer({ action: "favorite", product: id }).catch(reportCollectionError);
  }
  collection.favorites = collection.favorites.includes(id)
    ? collection.favorites.filter((item) => item !== id)
    : [...collection.favorites, id];
  saveCollection();
}
document.querySelectorAll("[data-fav]").forEach((button) =>
  button.addEventListener("click", () => toggleFavorite(button.dataset.fav)),
);
find("#basket-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  if (backend) {
    const button = form.querySelector('button[type="submit"], button:not([type])');
    if (button.disabled) return;
    button.disabled = true;
    try {
      await updateOnServer({ action: "checkout", text: form.querySelector("select").value });
      form.reset();
      find("#basket-status").textContent = "Учебная заявка сохранена в личном кабинете.";
    } catch (error) {
      reportCollectionError(error);
    } finally {
      button.disabled = false;
    }
    return;
  }
  const summary = Object.entries(collection.cart).map(
    ([id, qty]) => prints[id][0] + " × " + qty,
  );
  if (!summary.length) return;
  collection.cart = {};
  addRecord(
    summary.join(", ") + " · " + event.target.querySelector("select").value,
  );
  event.target.reset();
  find("#basket-status").textContent =
    "Учебная заявка сохранена в личном кабинете.";
});
const profile = find("#profile");
if (profile) {
  profile.elements.nickname.value = collection.nickname;
  profile.addEventListener("submit", (event) => {
    event.preventDefault();
    if (backend) {
      updateOnServer({ action: "nickname", text: profile.elements.nickname.value })
        .then(() => { find("#profile-status").textContent = "Имя сохранено."; })
        .catch(reportCollectionError);
      return;
    }
    collection.nickname = profile.elements.nickname.value.trim();
    saveCollection();
    find("#profile-status").textContent = "Имя сохранено.";
  });
  find("#forget").addEventListener("click", () => {
    if (backend) {
      updateOnServer({ action: "nickname", text: "" })
        .then(() => { find("#profile-status").textContent = "Имя удалено."; })
        .catch(reportCollectionError);
      return;
    }
    collection.nickname = "";
    profile.reset();
    saveCollection();
    find("#profile-status").textContent = "Имя удалено.";
  });
}
find("#feedback-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  find("#feedback-status").textContent =
    "Вопрос заполнен. В учебной версии сообщения не отправляются.";
  event.target.reset();
});
const editedOrderFields = new WeakSet();
const orderContact = [];
for (const form of document.querySelectorAll("#checkout, #basket-form")) {
  const fields = [
    [form.elements.namedItem("name"), () => collection.nickname],
    [form.elements.namedItem("email"), () => collection.email],
  ];
  orderContact.push(...fields);
  for (const [field] of fields) {
    field.addEventListener("input", () => editedOrderFields.add(field));
  }
  form.addEventListener("reset", () => {
    for (const [field] of fields) editedOrderFields.delete(field);
  });
}
if (backend) {
  const operatorAccess = find("#operator-access");
  if (operatorAccess) operatorAccess.hidden = false;
  runCollection("session").catch(reportCollectionError);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) runCollection("session").catch(reportCollectionError);
  });
} else {
  for (const event of ["pageshow", "storage"]) {
    window.addEventListener(event, () => {
      collection = readCollection();
      renderCollection();
    });
  }
  renderCollection();
}
for (const form of document.querySelectorAll("[data-auth]")) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const status = find("#auth-status");
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      await runCollection(form.dataset.auth, Object.fromEntries(new FormData(form)));
      form.reset();
      status.textContent = "Вход выполнен.";
      find("#session-email").focus();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}
find("#account-logout")?.addEventListener("click", async () => {
  try {
    await runCollection("logout", {});
    await runCollection("session");
    find("#auth-status").textContent = "Вы вышли из аккаунта.";
    find("#account-auth input").focus();
  } catch (error) {
    reportCollectionError(error);
  }
});
const reviewForm = find("#review-form");
if (reviewForm) {
  const key = location.pathname.split("/").pop();
  const local = readCollection();
  function showReviews() {
    list(
      "#reviews",
      local.reviews?.[key] || [],
      "У этого листа пока нет отзывов.",
    );
  }
  reviewForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = reviewForm.elements.review.value.trim();
    if (!text) return;
    local.reviews ??= {};
    (local.reviews[key] ??= []).unshift(text);
    const saved = readCollection();
    saved.reviews = local.reviews;
    localStorage.setItem(storageKey, JSON.stringify(saved));
    reviewForm.reset();
    showReviews();
  });
  showReviews();
}
