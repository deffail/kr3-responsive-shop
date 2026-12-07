(() => {
  const page = document.querySelector("body[class*='page-product']");
  const artwork = page?.querySelector(".detail > picture, .detail > img");
  const title = page?.querySelector("h1");
  if (!artwork || !title) return;

  const pairs = [
    ["9", "Горизонт", "Синие волны и тёплый круг солнца"],
    ["5", "Дюна", "Терракота и тёплые песочные тона"],
    ["7", "Зенит", "Синий рисунок и тёплый фон"],
    ["8", "Сад", "Оттенки зелени и светлая бумага"],
    ["2", "Арка", "Терракотовые линии и тёплый фон"],
    ["2", "Арка", "Одна форма арки в двух цветах"],
    ["3", "Орбита", "Синий рисунок и тёплая охра"],
    ["4", "Каскад", "Зелёный рисунок на светлом фоне"],
    ["1", "Прилив", "Синие волны и тёплое солнце"],
  ];
  const number = Number(page.className.match(/page-product-(\d+)/)?.[1] || 1);
  const pair = pairs[number - 1];
  if (!pair) return;
  const [id, name, reason] = pair;

  const panel = document.createElement("section");
  panel.className = "print-studio";
  panel.innerHTML = `
    <div><h2>Постер в интерьере</h2><p>Попробуйте разные оттенки стены.</p>
      <button type="button" class="button" data-preview>Примерить на стене</button></div>
    <div><h2>Пара по цвету</h2><p></p><a class="print-pair"></a></div>
  `;
  panel.querySelector(".print-pair").href = id === "1" ? "product.html" : "product-" + id + ".html";
  panel.querySelector(".print-pair").textContent = "Смотреть «" + name + "» →";
  panel.querySelector("div:nth-child(2) p").textContent = reason + ".";
  // Replace the older generic recommendation with a color-specific one.
  const related = page.querySelector(".related");
  if (related) related.replaceWith(panel);
  else page.querySelector("main").append(panel);

  const dialog = document.createElement("dialog");
  dialog.className = "wall-preview";
  dialog.setAttribute("aria-label", "Примерка постера «" + title.textContent.trim() + "»");
  dialog.innerHTML = `
    <div class="wall-preview__head"><h2>Примерка постера</h2>
      <form method="dialog"><button class="quick">Закрыть</button></form></div>
    <div class="preview-room" data-wall="sand"><div class="preview-frame"></div></div>
    <fieldset><legend>Цвет стены</legend>
      <label><input type="radio" name="wall" value="sand" checked> Песочный</label>
      <label><input type="radio" name="wall" value="sage"> Шалфей</label>
      <label><input type="radio" name="wall" value="blue"> Синий</label>
    </fieldset>
  `;
  const image = artwork.querySelector("img") || artwork;
  const clone = image.cloneNode();
  clone.src = image.currentSrc || image.src;
  clone.removeAttribute("fetchpriority");
  dialog.querySelector(".preview-frame").append(clone);
  dialog.addEventListener("change", (event) => {
    if (event.target.name === "wall") dialog.querySelector(".preview-room").dataset.wall = event.target.value;
  });
  document.body.append(dialog);
  panel.querySelector("[data-preview]").addEventListener("click", () => dialog.showModal());
})();
