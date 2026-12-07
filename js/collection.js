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
const find = (selector) => document.querySelector(selector);
function saveCollection() {
  localStorage.setItem(storageKey, JSON.stringify(collection));
  renderCollection();
}
function addRecord(value) {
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
  const entries = Object.entries(collection.cart);
  find("[data-count]").textContent = entries.reduce((n, [, qty]) => n + qty, 0);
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
  list("#history", collection.history, "Оформленные заявки появятся здесь.");
  const basket = find("#basket");
  if (!basket) return;
  basket.replaceChildren();
  find("#cart-picks").hidden = entries.length > 0;
  let sum = 0;
  for (const [id, qty] of entries) {
    sum += prints[id][1] * qty;
    const row = document.createElement("div");
    row.className = "basket-row";
    row.append(productLink(id), qty + " шт. · " + prints[id][1] * qty + " ₽");
    for (const [label, delta] of [
      ["Убрать один", -1],
      ["Добавить один", 1],
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.className = "quick";
      button.disabled = delta > 0 && qty >= 20;
      button.addEventListener("click", () => changeQuantity(id, delta));
      row.append(button);
    }
    basket.append(row);
  }
  find("#basket-total").textContent = entries.length
    ? "Итого " + sum.toLocaleString("ru-RU") + " ₽"
    : "Корзина пуста.";
  find("#basket-form").hidden = !entries.length;
}
function changeQuantity(id, delta) {
  const next = Math.min(20, (collection.cart[id] || 0) + delta);
  if (next > 0) collection.cart[id] = next;
  else delete collection.cart[id];
  saveCollection();
}
document.querySelectorAll("[data-add]").forEach((button) =>
  button.addEventListener("click", () => {
    changeQuantity(button.dataset.add, 1);
    button.textContent = "В корзине · " + collection.cart[button.dataset.add];
    button.setAttribute(
      "aria-label",
      button.textContent + ": " + prints[button.dataset.add][0],
    );
  }),
);
document.querySelectorAll("[data-fav]").forEach((button) =>
  button.addEventListener("click", () => {
    const id = button.dataset.fav;
    collection.favorites = collection.favorites.includes(id)
      ? collection.favorites.filter((item) => item !== id)
      : [...collection.favorites, id];
    saveCollection();
  }),
);
find("#basket-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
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
find("#checkout")?.addEventListener("submit", (event) => {
  const fields = event.target.elements;
  addRecord(
    fields.namedItem("print").selectedOptions[0].textContent +
      " × " +
      fields.qty.value +
      " · " +
      fields.delivery.value,
  );
});
const profile = find("#profile");
if (profile) {
  profile.elements.nickname.value = collection.nickname;
  profile.addEventListener("submit", (event) => {
    event.preventDefault();
    collection.nickname = profile.elements.nickname.value.trim();
    saveCollection();
    find("#profile-status").textContent = "Имя сохранено.";
  });
  find("#forget").addEventListener("click", () => {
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
window.addEventListener("pageshow", () => {
  collection = readCollection();
  renderCollection();
});
window.addEventListener("storage", () => {
  collection = readCollection();
  renderCollection();
});
renderCollection();
const reviewForm = find("#review-form");
if (reviewForm) {
  const key = location.pathname.split("/").pop();
  function showReviews() {
    list(
      "#reviews",
      collection.reviews?.[key] || [],
      "У этого листа пока нет отзывов.",
    );
  }
  reviewForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = reviewForm.elements.review.value.trim();
    if (!text) return;
    collection.reviews ??= {};
    (collection.reviews[key] ??= []).unshift(text);
    saveCollection();
    reviewForm.reset();
    showReviews();
  });
  showReviews();
}
