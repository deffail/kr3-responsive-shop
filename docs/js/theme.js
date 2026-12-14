(function () {
  try {
    document.documentElement.dataset.theme =
      localStorage.getItem("ottisk-theme") === "dark" ? "dark" : "light";
  } catch {
    document.documentElement.dataset.theme = "light";
  }
})();
