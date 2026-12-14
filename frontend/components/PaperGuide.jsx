import React from "react";
import { prints } from "../shop/prints";

export function PaperGuide({ children }) {
  return (
    <section className="paper-guide">
      <img
        loading="lazy"
        src="images/3-800.webp"
        alt={prints[3].alt}
        width="800"
        height="600"
      />
      <div>{children}</div>
    </section>
  );
}
