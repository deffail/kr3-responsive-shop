const studioMenu = document.querySelector(".studio-menu");
if (studioMenu) {
  document.addEventListener("click", (event) => {
    if (!studioMenu.contains(event.target)) studioMenu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && studioMenu.open) {
      studioMenu.open = false;
      studioMenu.querySelector("summary").focus();
    }
  });
}

const filters = document.querySelector("#filters");
if (filters) {
  const filterPanel = document.querySelector(".catalog-filters");
  if (filterPanel && window.matchMedia("(min-width: 768px)").matches)
    filterPanel.open = true;
  const cards = [...document.querySelectorAll(".product-card")];
  const grid = document.querySelector(".products-grid");
  const sort = document.querySelector("#sort");
  function price(card) {
    return Number(
      card.querySelector(".card-line b").textContent.replace(/\D/g, ""),
    );
  }
  function updateCatalog() {
    const format = filters.querySelector(":checked").value;
    const sorted = [...cards];
    if (sort.value !== "original")
      sorted.sort(
        (a, b) => (price(a) - price(b)) * (sort.value === "low" ? 1 : -1),
      );
    for (const card of sorted) {
      card.hidden = format !== "all" && card.dataset.format !== format;
      grid.append(card);
    }
    document.querySelector("#count").textContent =
      "Показано " +
      cards.filter((card) => !card.hidden).length +
      " из " +
      cards.length;
  }
  filters.addEventListener("change", updateCatalog);
  sort.addEventListener("change", updateCatalog);
  document.querySelector("#reset-filter").addEventListener("click", () => {
    filters.querySelector("[value=all]").checked = true;
    sort.value = "original";
    updateCatalog();
  });
}
const checkout = document.querySelector("#checkout");
if (checkout) {
  const print = checkout.elements.namedItem("print");
  const qty = checkout.elements.namedItem("qty");
  const requested = new URLSearchParams(location.search).get("print");
  if ([...print.options].some((option) => option.value === requested))
    print.value = requested;
  const receipt = document.querySelector("#receipt");
  function updateTotal() {
    const price = Number(print.selectedOptions[0].dataset.price);
    document.querySelector("#total").textContent = qty.validity.valid
      ? "Итого " + (price * qty.valueAsNumber).toLocaleString("ru-RU") + " ₽"
      : "";
    receipt.textContent = "";
  }
  checkout.addEventListener("input", updateTotal);
  const submit = checkout.querySelector('button[type="submit"], button:not([type])');
  checkout.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const product = print.selectedOptions[0].textContent;
    const quantity = qty.value;
    submit.disabled = true;
    try {
      await addRecord(product + " × " + quantity + " · " + checkout.elements.delivery.value);
      receipt.textContent = `Заявка сохранена в истории. ${product}, количество: ${quantity}.`;
    } catch (error) {
      receipt.textContent = "Не удалось сохранить заявку. " + error.message;
    } finally {
      submit.disabled = false;
    }
  });
  updateTotal();
}

const backTop = document.querySelector(".back-top");
function updateBackTop() {
  const footerTop = document
    .querySelector(".footer-base")
    .getBoundingClientRect().top;
  backTop.hidden = window.scrollY < 240 || footerTop < window.innerHeight;
}
window.addEventListener("scroll", updateBackTop, { passive: true });
window.addEventListener("resize", updateBackTop);
window.addEventListener("pageshow", updateBackTop);
updateBackTop();
