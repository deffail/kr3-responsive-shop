import React from "react";
import { renderToString } from "react-dom/server";
import { App } from "./App";
import pages from "./pages.json";

export function renderPages(version) {
  return Object.entries(pages).map(([page, meta]) => {
    const html = renderToString(<App page={page} />);
    return [
      page,
      '<!doctype html>\n<html lang="ru">\n<head>\n' +
        [
          '<meta charset="utf-8">',
          '<meta name="viewport" content="width=device-width, initial-scale=1">',
          "<title>" + meta.title + "</title>",
          meta.description
            ? '<meta name="description" content="' + meta.description + '">'
            : '<meta name="robots" content="noindex">',
          meta.canonical &&
            '<link rel="canonical" href="' + meta.canonical + '">',
          '<script src="js/theme.js?v=2"></script>',
          ...[
            "style",
            "responsive",
            "features",
            ...(page === "support" ? ["support-desk"] : []),
          ].map(
            (name) =>
              '<link rel="stylesheet" href="css/' +
              name +
              ".css?v=" +
              version +
              '">',
          ),
          '<script defer src="js/backend-mode.js?v=1"></script>',
          '<script defer src="js/react/app.js?v=' + version + '"></script>',
        ]
          .filter(Boolean)
          .join("\n") +
        '\n</head>\n<body id="top" class="page-' +
        page +
        '">\n<div id="root" data-page="' +
        page +
        '">' +
        html +
        "</div>\n</body>\n</html>\n",
    ];
  });
}
