import React from "react";
import { renderToString } from "react-dom/server";
import { App } from "./App";
import metadata from "./pages/metadata.json";
import { prints } from "./shop/prints";

const site = "https://deffail.github.io/kr3-responsive-shop/";

function Document({ page, title, description, canonical, version }) {
  const styles = ["style", "responsive", "features"];
  if (page === "support") styles.push("support-desk");

  return (
    <html lang="ru">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        {canonical ? (
          <>
            <meta name="description" content={description} />
            <link rel="canonical" href={canonical} />
          </>
        ) : (
          <meta name="robots" content="noindex" />
        )}
        <script src="js/theme.js?v=2" />
        {styles.map((name) => (
          <link
            key={name}
            rel="stylesheet"
            href={`css/${name}.css?v=${version}`}
          />
        ))}
        <script defer src="js/backend-mode.js?v=1" />
        <script defer src={`js/react/app.js?v=${version}`} />
      </head>
      <body id="top" className={"page-" + page}>
        <div id="root" data-page={page}>
          <App page={page} />
        </div>
      </body>
    </html>
  );
}

export function renderPages(version) {
  const pages = { ...metadata };
  for (const print of prints) {
    if (pages[print.slug]) throw Error("Дублируется адрес " + print.slug);
    pages[print.slug] = {
      title: `Постер «${print.name}» — Оттиск`,
      description: print.seo,
    };
  }
  return Object.entries(pages).map(([page, meta]) => {
    const file = page + ".html";
    const canonical =
      page === "support" ? null : site + (page === "index" ? "" : file);
    const html = renderToString(
      <Document
        page={page}
        {...meta}
        canonical={canonical}
        version={version}
      />,
    );
    return { file, canonical, html: "<!doctype html>\n" + html + "\n" };
  });
}
