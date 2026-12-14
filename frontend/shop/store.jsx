import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { request } from "./api";
import { prints, MAX_QUANTITY } from "./prints";

const key = "ottisk-collection-v1";
const empty = { cart: {}, favorites: [], history: [], nickname: "", email: "" };
const Shop = createContext(null);
export const useShop = () => useContext(Shop);

export function readLocal() {
  const data = structuredClone(empty);
  try {
    return { ...data, ...JSON.parse(localStorage.getItem(key)) };
  } catch {
    return data;
  }
}
export function saveLocal(data) {
  localStorage.setItem(key, JSON.stringify(data));
}

// GitHub Pages хранит гостевую подборку без обращения к API.
function localUpdate({ action, product, delta, text } = {}) {
  const data = readLocal();
  const { cart, favorites, history } = data;
  if (action === "cart") {
    const qty = Math.min(MAX_QUANTITY, (cart[product] || 0) + delta);
    if (qty > 0) cart[product] = qty;
    else delete cart[product];
  } else if (action === "favorite") {
    data.favorites = favorites.includes(product)
      ? favorites.filter((id) => id !== product)
      : [...favorites, product];
  } else if (action === "nickname") {
    data.nickname = text.trim();
  } else if (action === "checkout" || action === "record") {
    if (action === "checkout") {
      const items = Object.entries(cart).map(([id, q]) => prints[id].name + " × " + q);
      if (!items.length) throw Error("Корзина пуста.");
      text = items.join(", ") + " · " + text;
      data.cart = {};
    }
    data.history = [new Date().toLocaleDateString("ru-RU") + " · " + text, ...history.slice(0, 99)];
  }
  if (action) saveLocal(data);
  return data;
}

export function ShopProvider({ children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [backend, setBackend] = useState(false);
  const queue = useRef(Promise.resolve());

  // Сначала получаем сессию. Изменения применяем в порядке кликов.
  function run(path, body) {
    const task = queue.current.then(async () => {
      setError("");
      let next = window.ottiskBackend ? await request(path, body) : localUpdate(body);
      if (path === "logout") {
        setData(empty);
        next = await request("session");
      }
      setData(next);
      return next;
    });
    queue.current = task.catch((e) => setError(e.message));
    return task;
  }
  useEffect(() => {
    setBackend(Boolean(window.ottiskBackend));
    const refresh = () => run("session");
    const restore = (e) => {
      if (e.persisted) refresh();
    };
    refresh();
    window.addEventListener("pageshow", restore);
    if (!window.ottiskBackend) window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  const update = (input) => run("collection", input);
  const ready = data !== null;
  const shop = data ?? empty;
  const count = shop.count ?? Object.values(shop.cart).reduce((sum, qty) => sum + qty, 0);
  return (
    <Shop.Provider value={{ ...shop, backend, ready, count, error, run, update }}>
      {children}
    </Shop.Provider>
  );
}

// Каждая форма отдельно блокирует повторную отправку и показывает результат.
export function useShopForm() {
  const { run } = useShop();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function submit(path, body, message = "") {
    if (busy) return false;
    setBusy(true);
    try {
      await run(path, body);
      setStatus(message);
      return true;
    } catch (error) {
      setStatus(error.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, status, setStatus, submit };
}
