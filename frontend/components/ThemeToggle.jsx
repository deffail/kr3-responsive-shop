import React, { useEffect, useState } from "react";

export function ThemeToggle() {
  const [theme, setTheme] = useState(null);
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme || "light");
  }, []);

  useEffect(() => {
    if (!theme) return;
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("ottisk-theme", theme);
    } catch {}
  }, [theme]);

  const dark = theme === "dark";
  return (
    <button
      className="theme-toggle"
      type="button"
      title="Сменить тему"
      aria-label={dark ? "Включить светлую тему" : "Включить тёмную тему"}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <span aria-hidden="true">{dark ? "☀" : "☾"}</span>
    </button>
  );
}
