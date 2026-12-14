import React from "react";
import { Header, Footer, BackTop } from "./components/Layout";
import { Home } from "./pages/Home";
import { About, Contacts, Service } from "./pages/Studio";
import { Catalog } from "./pages/Catalog";
import { Product } from "./pages/Product";
import { Account } from "./pages/Account";
import { Cart, Order } from "./pages/Orders";
import { Chat, Desk } from "./components/Support";
import { ShopProvider, useShop } from "./shop/store";
import { prints } from "./shop/prints";

const pages = {
  index: Home,
  about: About,
  contacts: Contacts,
  service: Service,
  account: Account,
  catalog: Catalog,
  cart: Cart,
  order: Order,
};
function Storefront({ page }) {
  const { error, run } = useShop();
  const Page = pages[page];
  const product = prints.find((print) => print.slug === page);
  if (!Page && !product) throw Error("Неизвестная страница: " + page);
  return (
    <>
      <Header page={page} />
      <main className="wrap" id="main">
        {error && (
          <p role="alert" className="shop-status" id="shop-status">
            {error}{" "}
            <button
              type="button"
              className="quick"
              onClick={() => run("session")}
            >
              Обновить данные
            </button>
          </p>
        )}
        {Page ? <Page /> : <Product product={product} />}
      </main>
      <Footer />
      <BackTop />
      <Chat />
    </>
  );
}
export function App({ page }) {
  return page === "support" ? (
    <Desk />
  ) : (
    <ShopProvider>
      <Storefront page={page} />
    </ShopProvider>
  );
}
