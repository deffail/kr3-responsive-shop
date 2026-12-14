import React, { useEffect, useState } from "react";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);

  function toggle() {
    const theme = dark ? "light" : "dark";
    setDark(!dark);
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("ottisk-theme", theme);
    } catch {
      // При запрете localStorage тема действует до перезагрузки.
    }
  }

  return (
    <button
      className="theme-toggle"
      type="button"
      title="Сменить тему"
      aria-label={dark ? "Включить светлую тему" : "Включить тёмную тему"}
      onClick={toggle}
    >
      <span aria-hidden="true">{dark ? "☀" : "☾"}</span>
    </button>
  );
}
