/** Quita la canónica para que una ruta sin prerender no se declare copia de la portada. */
export function stripCanonical(html: string): string {
  return html.replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi, "");
}

/** Marca el HTML como no indexable y elimina una canónica heredada. */
export function withNoindex(html: string): string {
  let next = stripCanonical(html);
  const meta = '<meta name="robots" content="noindex, nofollow">';
  if (/<meta\b[^>]*name=["']robots["'][^>]*>/i.test(next)) {
    return next.replace(/<meta\b[^>]*name=["']robots["'][^>]*>/i, meta);
  }
  if (next.includes("</head>")) return next.replace("</head>", `${meta}</head>`);
  return `${meta}${next}`;
}
