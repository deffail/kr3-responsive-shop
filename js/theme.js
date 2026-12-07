(function () {
  const key = "ottisk-theme";
  let theme = "light";
  try { theme = localStorage.getItem(key) === "dark" ? "dark" : "light"; } catch (_) {}
  document.documentElement.dataset.theme = theme;

  function updateButton(button) {
    const dark = document.documentElement.dataset.theme === "dark";
    button.setAttribute("aria-label", dark ? "Включить светлую тему" : "Включить тёмную тему");
    button.querySelector("span").textContent = dark ? "☀" : "☾";
  }
  document.addEventListener("DOMContentLoaded", function () {
    const button = document.querySelector(".theme-toggle");
    if (!button) return;
    updateButton(button);
    button.addEventListener("click", function () {
      theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = theme;
      try { localStorage.setItem(key, theme); } catch (_) {}
      updateButton(button);
    });
  });
})();
