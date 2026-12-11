const carousel = document.querySelector(".reviews-carousel");
if (carousel) {
  const slides = [...carousel.querySelectorAll(".review-slide")];
  const controls = carousel.querySelector(".reviews-carousel__controls");
  const count = carousel.querySelector(".review-count");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;
  let timer;
  function show(index) {
    current = (index + slides.length) % slides.length;
    carousel.dataset.slide = String(current);
    slides.forEach((slide, i) => {
      slide.hidden = i !== current;
    });
    count.textContent = current + 1 + " / " + slides.length;
  }
  function stop() {
    clearInterval(timer);
    timer = undefined;
  }
  function start() {
    if (!reducedMotion.matches && !timer)
      timer = setInterval(() => show(current + 1), 5000);
  }
  controls.hidden = false;
  show(0);
  start();
  const pause = document.createElement("button");
  pause.type = "button";
  pause.className = "review-pause";
  pause.textContent = "Пауза";
  pause.setAttribute("aria-pressed", "false");
  controls.append(pause);
  let paused = false;
  pause.addEventListener("click", () => {
    paused = !paused;
    pause.textContent = paused ? "Включить" : "Пауза";
    pause.setAttribute("aria-pressed", String(paused));
    if (paused) stop();
    else start();
  });
  reducedMotion.addEventListener("change", () => {
    stop();
    if (!paused) start();
  });
  carousel
    .querySelector(".review-prev")
    .addEventListener("click", () => show(current - 1));
  carousel
    .querySelector(".review-next")
    .addEventListener("click", () => show(current + 1));
}
