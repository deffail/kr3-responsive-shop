import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { request } from "./api";
import { prints } from "./prints";

const key = "ottisk-collection-v1";
const empty = { cart: {}, favorites: [], history: [], nickname: "", email: "" };
const Shop = createContext(null);
export const useShop = () => useContext(Shop);

export function readLocal() {
  try {
    return {
      ...structuredClone(empty),
      ...JSON.parse(localStorage.getItem(key)),
    };
  } catch {
    return structuredClone(empty);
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
    const qty = Math.min(20, (cart[product] || 0) + delta);
    if (qty > 0) cart[product] = qty;
    else delete cart[product];
  } else if (action === "favorite") {
    data.favorites = favorites.includes(product)
      ? favorites.filter((id) => id !== product)
      : [...favorites, product];
  } else if (action === "nickname") data.nickname = text.trim();
  else if (action === "checkout" || action === "record") {
    if (action === "checkout") {
      const items = Object.entries(cart).map(
        ([id, q]) => prints[id].name + " × " + q,
      );
      if (!items.length) throw Error("Корзина пуста.");
      text = items.join(", ") + " · " + text;
      data.cart = {};
    }
    data.history = [
      new Date().toLocaleDateString("ru-RU") + " · " + text,
      ...history.slice(0, 99),
    ];
  }
  if (action) saveLocal(data);
  return data;
}

export function ShopProvider({ children }) {
  const [data, setData] = useState(empty);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [backend, setBackend] = useState(false);
  const queue = useRef(Promise.resolve());

  // Сначала получаем сессию. Изменения применяем в порядке кликов.
  function run(path, body) {
    const task = queue.current.then(async () => {
      setError("");
      let next = window.ottiskBackend
        ? await request(path, body)
        : localUpdate(body);
      if (path === "logout") {
        setData(empty);
        next = await request("session");
      }
      setData(next);
      setReady(true);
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
  const count =
    data.count ?? Object.values(data.cart).reduce((a, b) => a + b, 0);
  return (
    <Shop.Provider
      value={{ ...data, backend, ready, count, error, run, update }}
    >
      {children}
    </Shop.Provider>
  );
}

export function Actions({ product, children }) {
  const { cart, favorites, update } = useShop();
  const { id, name } = product;
  const qty = cart[id] || 0,
    fav = favorites.includes(id);
  const addLabel = qty ? "В корзине · " + qty : "В корзину";
  const favLabel = fav ? "В избранном ✓" : "В избранное";
  return (
    <div className="actions">
      <button
        className="quick"
        type="button"
        data-add={id}
        disabled={qty >= 20}
        aria-label={addLabel + ": " + name}
        onClick={() => update({ action: "cart", product: id, delta: 1 })}
      >
        {addLabel}
      </button>
      <button
        className="quick"
        type="button"
        data-fav={id}
        aria-pressed={fav}
        aria-label={favLabel + ": " + name}
        onClick={() => update({ action: "favorite", product: id })}
      >
        {favLabel}
      </button>
      {children}
    </div>
  );
}
