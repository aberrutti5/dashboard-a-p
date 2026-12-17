/**
 * Tipos de los productos que podemos ofrecer (página Productos). El contenido es de uso interno: vive solo en la
 * tabla `products` de la base y lo entrega /api/products a quien inició sesión. No va en el repo (es público)
 * ni en el JavaScript de la página. En los textos, **así** se ve en negrita y `así` como código.
 */

export type ProductArt = "web" | "whatsapp" | "ia";
export type ProductTone = "ok" | "warn" | "pop";

export type Product = {
  slug: string;
  title: string;
  /** Una frase: lo que se ve en la tarjeta. */
  tagline: string;
  status: { label: string; tone: ProductTone };
  art: ProductArt;
  /** Rango corto para la tarjeta. */
  priceShort: string;
  /** Qué es, en un párrafo. */
  summary: string;
  prices: { title: string; note?: string; rows: { label: string; value: string }[] };
  sections: { title: string; items: string[]; ordered?: boolean }[];
  sources?: { label: string; url: string }[];
  /** Cuándo se revisó por última vez (dd/mm/aaaa). */
  updated: string;
};
