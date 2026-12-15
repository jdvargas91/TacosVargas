/** Slug público, estable y en minúsculas. Conserva los números y aplana los acentos. */
export function slugify(value: string): string {
  const slug = value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug || "producto";
}

export function productPath(product: { slug?: string | null; name: string }) {
  return `/producto/${product.slug?.trim() || slugify(product.name)}`;
}

/** Asigna slugs únicos conservando el slug guardado. */
export function assignSlugs(
  products: Array<{ id: string; name: string; slug?: string | null }>,
): Map<string, string> {
  const used = new Set<string>();
  const assigned = new Map<string, string>();
  for (const product of products) {
    const base = slugify(product.slug?.trim() || product.name);
    let slug = base;
    let n = 2;
    while (used.has(slug)) {
      slug = `${base}-${n}`;
      n += 1;
    }
    used.add(slug);
    assigned.set(product.id, slug);
  }
  return assigned;
}
