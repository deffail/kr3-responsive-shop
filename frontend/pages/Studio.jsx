import React, { useState } from "react";
import { PaperGuide } from "../components/PaperGuide";

export function Service() {
  return (
    <>
      <small>ПОКУПАТЕЛЯМ</small>
      <h1>Получение заказа</h1>
      <p>
        Условия учебной витрины. Форма позволяет пройти оформление без списания
        денег.
      </p>
      <div className="notes">
        <article>
          <h2>Самовывоз</h2>
          <p>
            Выберите самовывоз в заявке. Лист выдаётся в плоском картонном
            конверте. Адрес и схема проезда доступны{" "}
            <a href="about.html#map">на карте мастерской</a>.
          </p>
        </article>
        <article>
          <h2>Доставка</h2>
          <p>
            Для курьерской доставки укажите район в комментарии. Постер защищают
            двумя листами картона, а углы конверта укрепляют.
          </p>
        </article>
        <article>
          <h2>Оплата</h2>
          <p>
            Стоимость листов видна в каталоге, сумма по количеству
            рассчитывается в заявке. Учебный магазин не принимает платежи.
          </p>
        </article>
      </div>
      <section id="returns">
        <h2>Обмен и возврат</h2>
        <p>
          Если лист пришёл с заломом или в заказе оказался другой сюжет, укажите
          название постера и опишите проблему в{" "}
          <a href="about.html#feedback">форме обратной связи</a>. Для обращения
          сохраните упаковку и фото повреждения.
        </p>
      </section>
      <PaperGuide>
        <h2>Как хранить лист до оформления в раму</h2>
        <p>
          Оставьте постер в плоском конверте, вдали от батареи и прямого солнца.
          Берите лист за края сухими руками.
        </p>
        <a href="about.html#feedback">Уточнить детали упаковки →</a>
      </PaperGuide>
    </>
  );
}
export function About() {
  return (
    <>
      <section className="detail">
        <picture>
          <source
            type="image/webp"
            srcSet=" images/studio-480.webp 480w, images/studio-800.webp 800w, images/studio-1200.webp 1200w "
            sizes="(min-width:768px) 54vw, 100vw"
          />
          <img
            src="images/studio.jpg"
            width="800"
            height="573"
            alt="Два постера серии «Форма и ритм» лежат рядом на светлом фоне. На «Приливе» изображены синие волны и солнце, на «Арке» — терракотовые линии."
          />
        </picture>
        <div>
          <small>О СТУДИИ</small>
          <h1>Бумага, цвет и ритм</h1>
          <p>
            {" "}
            «Оттиск» — мастерская тиражной графики. Наша первая серия началась с
            простого вопроса: сколько разных пейзажей можно собрать из линии и
            круга? Так появились листы — от морского «Прилива» до архитектурной
            «Арки».
          </p>
        </div>
      </section>
      <section>
        <h2>Как устроен отпечаток</h2>
        <div className="notes">
          <article>
            <h3>Рисунок</h3>
            <p>
              В основе каждого сюжета — повторяющаяся форма. В «Каскаде» кольца
              наслаиваются, в «Дюне» линии собираются в песчаные гребни.
            </p>
          </article>
          <article>
            <h3>Цвет</h3>
            <p>
              Для ризографии изображение разделяют на слои. Каждый цвет проходит
              через машину отдельно, поэтому небольшое смещение краски
              становится частью рисунка.
            </p>
          </article>
          <article>
            <h3>Бумага</h3>
            <p>
              Для серии выбрана матовая немелованная бумага плотностью 240 г/м².
              Листы A3 и A4 подходят к рамам стандартных размеров.
            </p>
          </article>
        </div>
      </section>
      <section id="contacts" className="studio-contacts">
        <small>БУДЕМ НА СВЯЗИ</small>
        <h2>Контакты мастерской</h2>
        <ContactDetails />
      </section>
      <MapAndFeedback />
    </>
  );
}
export function Contacts() {
  return (
    <>
      <small>МАСТЕРСКАЯ</small>
      <h1>Контакты</h1>
      <ContactDetails />
      <MapAndFeedback />
    </>
  );
}
function ContactDetails() {
  return (
    <>
      <address className="contact-lines">
        <a href="tel:+79260320934">+7 (926) 032-09-34</a>
        <a href="mailto:itrochin19@gmail.com">itrochin19@gmail.com</a>
        <span className="socials">
          <a role="link" aria-disabled="true" title="Ссылка пока не подключена">
            VK
          </a>{" "}
          ·{" "}
          <a role="link" aria-disabled="true" title="Ссылка пока не подключена">
            Telegram
          </a>
        </span>
      </address>
      <p>
        Вторник — суббота, 12:00–19:00 по Москве. Воскресенье и понедельник —
        выходные.
      </p>
    </>
  );
}
function MapAndFeedback() {
  const [status, setStatus] = useState("");
  function submit(e) {
    e.preventDefault();
    e.currentTarget.reset();
    setStatus("Вопрос заполнен. В учебной версии сообщения не отправляются.");
  }
  return (
    <>
      <section id="map" className="map-block">
        <div>
          <small>КАК НАС НАЙТИ</small>
          <h2>Мастерская на карте</h2>
          <p>
            Москва, район Восточный, Западная улица, 1<br />
            Восточный административный округ, 105173{" "}
          </p>
          <p>Перед визитом согласуйте время по телефону.</p>
          <a
            href="https://yandex.ru/maps/?ll=37.858644,55.81954&amp;z=17&amp;pt=37.858644,55.81954,pm2rdm"
            target="_blank"
            rel="noopener"
          >
            Открыть в Яндекс Картах ↗
          </a>
        </div>
        <iframe
          loading="lazy"
          title="Яндекс Карты — Западная улица, 1"
          src="https://yandex.ru/map-widget/v1/?ll=37.858644,55.81954&amp;z=17&amp;pt=37.858644,55.81954,pm2rdm"
        ></iframe>
      </section>
      <section id="feedback">
        <h2>Вопрос мастерской</h2>
        <p>
          Можно уточнить размер листа, упаковку или особенности печати. Форма
          демонстрационная.
        </p>
        <form onSubmit={submit} id="feedback-form" className="checkout">
          <label>
            Ваша почта
            <input type="email" required />
          </label>
          <label>
            Тема
            <select>
              <option>Выбор постера</option>
              <option>Получение заказа</option>
              <option>Качество печати</option>
            </select>
          </label>
          <label className="wide">
            Сообщение<textarea required rows="3"></textarea>
          </label>
          <button className="button">Оформить вопрос</button>
        </form>
        <p id="feedback-status" role="status">
          {status}
        </p>
      </section>
    </>
  );
}
