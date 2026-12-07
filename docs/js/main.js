const orderDialog = document.getElementById("order-dialog");
const orderForm = document.getElementById("order-form");
const selectedProductInput = document.getElementById("selected-product");
const productLabel = document.getElementById("order-product-label");
const errorSummary = document.getElementById("order-errors");
const successMessage = document.getElementById("success-message");
const requiredFields = Array.from(orderForm.querySelectorAll("[required]"));
let opener = null;

// Текст ошибки дополняет цвет рамки и связан с полем через aria-describedby.
function validateField(field) {
  let message = "";
  if (field.validity.valueMissing) {
    message =
      field.type === "checkbox"
        ? "Подтвердите согласие на обработку данных."
        : "Заполните это обязательное поле.";
  } else if (field.id === "order-name" && field.value.trim().length < 2) {
    message = "Введите имя: минимум 2 символа, не считая пробелов по краям.";
  } else if (field.validity.typeMismatch) {
    message = "Введите e-mail в формате name@example.com.";
  } else if (field.validity.patternMismatch) {
    message = "Введите телефон: от 10 до 15 цифр, например +7 900 000-00-00.";
  } else if (!field.validity.valid) {
    message = "Проверьте значение этого поля.";
  }
  document.getElementById(`${field.id}-error`).textContent = message;
  if (message) field.setAttribute("aria-invalid", "true");
  else field.removeAttribute("aria-invalid");
  return !message;
}

function updateErrorSummary() {
  const count = requiredFields.filter((field) =>
    field.hasAttribute("aria-invalid"),
  ).length;
  errorSummary.textContent = count
    ? `Проверьте поля с ошибками: ${count}. Подсказки указаны под полями.`
    : "";
}

function clearErrors() {
  requiredFields.forEach((field) => {
    field.removeAttribute("aria-invalid");
    document.getElementById(`${field.id}-error`).textContent = "";
  });
  errorSummary.textContent = "";
}

document.querySelectorAll("button.product-card__button").forEach((button) => {
  button.addEventListener("click", () => {
    opener = button;
    orderForm.reset();
    clearErrors();
    successMessage.textContent = "";
    selectedProductInput.value = button.dataset.product;
    productLabel.textContent = `Выбран: ${button.dataset.product}`;
    orderDialog.showModal();
    document.body.classList.add("page--dialog-open");
    document.getElementById("order-name").focus();
  });
});

["close-order-dialog", "close-order-icon"].forEach((id) => {
  document
    .getElementById(id)
    .addEventListener("click", () => orderDialog.close());
});

// Escape закрывает нативный dialog; событие close обрабатывает все способы закрытия.
orderDialog.addEventListener("close", () => {
  document.body.classList.remove("page--dialog-open");
  if (opener) opener.focus({ preventScroll: true });
});

// Координаты позволяют отличить затемнение от свободного места внутри окна.
orderDialog.addEventListener("click", (event) => {
  const rect = orderDialog.getBoundingClientRect();
  if (
    event.target === orderDialog &&
    (event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom)
  ) {
    orderDialog.close();
  }
});

// Не показываем ошибки до первой попытки отправки. Исправленные ошибки убираем сразу.
requiredFields.forEach((field) => {
  const recheck = () => {
    if (field.hasAttribute("aria-invalid")) {
      validateField(field);
      updateErrorSummary();
    }
  };
  field.addEventListener("input", recheck);
  field.addEventListener("change", recheck);
});

const orderSubmit = orderForm.querySelector('button[type="submit"]');
orderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (orderSubmit.disabled) return;
  const invalidFields = requiredFields.filter((field) => !validateField(field));
  updateErrorSummary();
  if (invalidFields.length) {
    invalidFields[0].focus();
    return;
  }
  // Необязательное поле даты тоже проверяется средствами браузера.
  if (!orderForm.checkValidity()) {
    orderForm.reportValidity();
    return;
  }
  const product = selectedProductInput.value;
  orderSubmit.disabled = true;
  try {
    await addRecord(product + " · быстрый заказ");
  } catch (error) {
    errorSummary.textContent = "Не удалось сохранить заявку. " + error.message;
    return;
  } finally {
    orderSubmit.disabled = false;
  }
  orderForm.reset();
  clearErrors();
  orderDialog.close();
  successMessage.textContent = `Заявка на «${product}» заполнена успешно. Это учебный проект: данные не отправлены.`;
  successMessage.scrollIntoView({ block: "nearest" });
});
