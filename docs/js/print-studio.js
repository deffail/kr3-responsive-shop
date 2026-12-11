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
  const walls = [
    ["cream", "Молочный", "#eee7db"],
    ["sand", "Песочный", "#dac0a0"],
    ["clay", "Терракота", "#b5735c"],
    ["rose", "Пыльная роза", "#d0a6a7"],
    ["sage", "Шалфей", "#8c9b81"],
    ["olive", "Оливковый", "#69724d"],
    ["blue", "Серо-синий", "#71869a"],
    ["lilac", "Лавандовый", "#a69bb7"],
    ["charcoal", "Графит", "#45494d"],
  ];

  const panel = document.createElement("section");
  panel.className = "print-studio";
  panel.innerHTML = `
    <div><h2>Постер в интерьере</h2><p>Сравните девять оттенков стены и посмотрите, как постер сочетается с декором.</p>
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
  dialog.setAttribute("aria-labelledby", "wall-preview-title");
  dialog.innerHTML = `
    <div class="wall-preview__head">
      <h2 id="wall-preview-title"></h2>
      <form method="dialog"><button class="quick" autofocus>Закрыть</button></form>
    </div>
    <div class="wall-preview__layout">
      <div class="preview-room" data-decor="true">
        <div class="preview-frame"></div>
        <div class="preview-decor" aria-hidden="true">
          <div class="preview-floor"></div>
          <div class="preview-sideboard"><div class="preview-vase"></div><div class="preview-books"></div></div>
          <div class="preview-plant"><i></i><i></i><i></i></div>
        </div>
      </div>
      <div class="preview-controls">
        <fieldset><legend>Цвет стены</legend>
          <div class="preview-swatches">
            ${walls.map(([id, name, color]) => `<label class="preview-swatch">
              <input class="visually-hidden" type="radio" name="wall" value="${id}" data-color="${color}" ${id === "sand" ? "checked" : ""}>
              <span class="preview-swatch__chip"><span class="preview-swatch__dot" style="--swatch: ${color}"></span>${name}</span>
            </label>`).join("")}
          </div>
        </fieldset>
        <label class="preview-toggle"><input type="checkbox" name="decor" checked> Показать декор</label>
      </div>
    </div>
  `;
  dialog.querySelector("h2").textContent = "Примерка «" + title.textContent.trim() + "»";
  const room = dialog.querySelector(".preview-room");
  room.style.setProperty("--wall", dialog.querySelector('[name="wall"]:checked').dataset.color);
  const image = artwork.querySelector("img") || artwork;
  const clone = image.cloneNode();
  clone.src = image.currentSrc || image.src;
  clone.removeAttribute("fetchpriority");
  clone.removeAttribute("width");
  clone.removeAttribute("height");
  clone.removeAttribute("srcset");
  clone.removeAttribute("sizes");
  dialog.querySelector(".preview-frame").append(clone);
  dialog.addEventListener("change", (event) => {
    if (event.target.name === "wall") room.style.setProperty("--wall", event.target.dataset.color);
    if (event.target.name === "decor") room.dataset.decor = String(event.target.checked);
  });
  document.body.append(dialog);
  const openButton = panel.querySelector("[data-preview]");
  const quickButton = openButton.cloneNode(true);
  quickButton.className = "quick";
  const buyActions = page.querySelector(".detail .actions");
  if (buyActions) buyActions.append(quickButton);
  for (const button of [openButton, quickButton]) {
    button.setAttribute("aria-haspopup", "dialog");
    button.addEventListener("click", () => dialog.showModal());
  }
})();
