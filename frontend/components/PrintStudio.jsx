import React, { useState } from "react";
import { prints } from "../shop/prints";

const pairs = [
  [9, "Синие волны и тёплый круг солнца"],
  [5, "Терракота и тёплые песочные тона"],
  [7, "Синий рисунок и тёплый фон"],
  [8, "Оттенки зелени и светлая бумага"],
  [2, "Терракотовые линии и тёплый фон"],
  [2, "Одна форма арки в двух цветах"],
  [3, "Синий рисунок и тёплая охра"],
  [4, "Зелёный рисунок на светлом фоне"],
  [1, "Синие волны и тёплое солнце"],
];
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

// Убираем фон фотографии и выравниваем лист по краям рамы.
function Frame({ print }) {
  const vector = print.src.endsWith(".svg");
  const rotation = [-3, 0, 3][print.id % 3];
  const crop = rotation ? "140 38 208 282" : "132 32 208 282";
  return (
    <div className="preview-frame" data-format={print.format}>
      <svg
        className={vector ? "vector-print" : undefined}
        viewBox={vector ? "134 34 510 516" : crop}
        role="img"
        aria-label={print.alt}
        preserveAspectRatio="none"
      >
        <image
          href={print.src}
          width={vector ? 800 : 480}
          height={vector ? 600 : 360}
          transform={vector ? undefined : "rotate(" + rotation + " 244 179)"}
        />
      </svg>
    </div>
  );
}

export function PrintStudio({ product, dialog }) {
  const [wall, setWall] = useState(walls[1][2]);
  const [decor, setDecor] = useState(true);
  const [paired, setPaired] = useState(false);
  const [number, reason] = pairs[product.id];
  const match = prints[number - 1];
  const open = () => dialog.current.showModal();
  return (
    <>
      <section className="print-studio">
        <div>
          <h2>Постер в интерьере</h2>
          <p>
            Сравните девять оттенков стены и посмотрите, как постер сочетается с
            декором.
          </p>
          <button
            type="button"
            className="button"
            aria-haspopup="dialog"
            onClick={open}
          >
            Примерить на стене
          </button>
        </div>
        <div>
          <h2>Пара по цвету</h2>
          <p>{reason}.</p>
          <button
            className="quick"
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              setPaired(true);
              open();
            }}
          >
            Примерить вместе
          </button>
          <a className="print-pair" href={match.slug + ".html"}>
            Смотреть «{match.name}» →
          </a>
        </div>
      </section>
      <dialog
        ref={dialog}
        className="wall-preview"
        aria-labelledby="wall-preview-title"
      >
        <div className="wall-preview__head">
          <h2 id="wall-preview-title">
            «{product.name}»{paired && " и «" + match.name + "»"}
          </h2>
          <form method="dialog">
            <button className="quick" autoFocus>
              Закрыть
            </button>
          </form>
        </div>
        <div className="wall-preview__layout">
          <div
            className="preview-room"
            data-decor={String(decor)}
            style={{ "--wall": wall }}
          >
            <div className="preview-gallery">
              <Frame print={product} />
              {paired && <Frame print={match} />}
            </div>
            <div className="preview-decor" aria-hidden="true">
              <div className="preview-floor"></div>
              <div className="preview-sideboard">
                <div className="preview-vase"></div>
                <div className="preview-books"></div>
              </div>
              <div className="preview-plant">
                <i></i>
                <i></i>
                <i></i>
              </div>
            </div>
          </div>
          <div className="preview-controls">
            <fieldset>
              <legend>Цвет стены</legend>
              <div className="preview-swatches">
                {walls.map(([id, label, color]) => (
                  <label className="preview-swatch" key={id}>
                    <input
                      className="visually-hidden"
                      type="radio"
                      name="wall"
                      value={id}
                      checked={wall === color}
                      onChange={() => setWall(color)}
                    />
                    <span className="preview-swatch__chip">
                      <span
                        className="preview-swatch__dot"
                        style={{ "--swatch": color }}
                      ></span>
                      {label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="preview-toggle">
              <input
                type="checkbox"
                checked={decor}
                onChange={(event) => setDecor(event.target.checked)}
              />{" "}
              Показать декор
            </label>
            <label className="preview-toggle">
              <input
                type="checkbox"
                checked={paired}
                onChange={(e) => setPaired(e.target.checked)}
              />{" "}
              Добавить «{match.name}»
            </label>
          </div>
        </div>
      </dialog>
    </>
  );
}
