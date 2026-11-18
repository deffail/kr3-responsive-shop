const filters = document.querySelector("#filters");
if (filters) {
  const cards = [...document.querySelectorAll(".product-card")];
  filters.addEventListener("change", event => {
    const format = event.target.value;
    cards.forEach(card => {
      card.hidden = format !== "all" && card.dataset.format !== format;
    });
    document.querySelector("#count").textContent =
      `Показано ${cards.filter(card => !card.hidden).length} из ${cards.length}`;
  });
}

const checkout = document.querySelector("#checkout");
if (checkout) {
  const print = checkout.elements.namedItem("print");
  const qty = checkout.elements.namedItem("qty");
  const requested = new URLSearchParams(location.search).get("print");
  if ([...print.options].some(option => option.value === requested)) print.value = requested;
  const receipt = document.querySelector("#receipt");
  function updateTotal() {
    const price = Number(print.selectedOptions[0].dataset.price);
    document.querySelector("#total").textContent = qty.validity.valid
      ? "Итого " + (price * qty.valueAsNumber).toLocaleString("ru-RU") + " ₽" : "";
    receipt.textContent = "";
  }
  checkout.addEventListener("input", updateTotal);
  checkout.addEventListener("submit", event => {
    event.preventDefault();
    receipt.textContent = `Учебная заявка оформлена. ${print.selectedOptions[0].textContent}, количество: ${qty.value}. Данные не отправлены.`;
  });
  updateTotal();
}
