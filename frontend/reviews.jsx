import React, { useEffect, useState } from "react";

export function Reviews({ entries }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (paused || reduced) return;
    const timer = setInterval(
      () => setIndex((value) => (value + 1) % entries.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [paused, reduced, entries.length]);
  return (
    <section
      className="reviews-carousel"
      id="reviews"
      aria-labelledby="reviews-title"
      data-slide={index}
    >
      <div className="reviews-carousel__heading">
        <div>
          <small>ВПЕЧАТЛЕНИЯ</small>
          <h2 id="reviews-title">Отзывы о постерах</h2>
        </div>
      </div>
      <div className="reviews-carousel__slides" id="review-slides">
        {entries.map((entry, i) => (
          <blockquote className="review-slide" key={i} hidden={i !== index}>
            <p>{entry.text}</p>
            <footer>{entry.author}</footer>
          </blockquote>
        ))}
      </div>
      <div className="reviews-carousel__controls">
        <button
          className="review-prev"
          type="button"
          aria-label="Предыдущий отзыв"
          onClick={() =>
            setIndex((index + entries.length - 1) % entries.length)
          }
        >
          ←
        </button>
        <span className="review-count" aria-live="polite">
          {index + 1} / {entries.length}
        </span>
        <button
          className="review-next"
          type="button"
          aria-label="Следующий отзыв"
          onClick={() => setIndex((index + 1) % entries.length)}
        >
          →
        </button>
        {!reduced && (
          <button
            className="review-pause"
            type="button"
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
          >
            {paused ? "Включить" : "Пауза"}
          </button>
        )}
      </div>
    </section>
  );
}
