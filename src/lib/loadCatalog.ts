import { seedProducts } from "../data/seedProducts";
import type { CatalogRow } from "./seoManifest";

type CatalogEnv = {
  url?: string;
  key?: string;
};

type FetchLike = (input: string, init?: { headers?: Record<string, string> }) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<CatalogRow[]>;
  text: () => Promise<string>;
}>;

/**
 * Menú indexable. Sin credenciales usa la semilla.
 * Si las credenciales existen y la lectura falla, el build se detiene.
 */
export async function loadIndexableProducts(env: CatalogEnv, fetchImpl: FetchLike = fetch): Promise<CatalogRow[]> {
  if (!env.url || !env.key) {
    console.warn("SEO: sin credenciales de Supabase; el sitemap usa el catálogo de semilla.");
    return seedProducts.map((product) => ({
      id: product.id,
      name: product.name,
      slug: product.slug,
      archived: false,
    }));
  }

  const headers = { apikey: env.key, Authorization: `Bearer ${env.key}` };
  const base = `${env.url.replace(/\/$/, "")}/rest/v1/products`;
  let response = await fetchImpl(`${base}?select=id,name,slug,slug_aliases,archived&order=sort_order.asc`, { headers });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    // La columna aún no existe: se puede derivar el slug del nombre. Cualquier otro fallo detiene el build.
    if (/slug/i.test(detail)) {
      response = await fetchImpl(`${base}?select=id,name,archived&order=sort_order.asc`, { headers });
    }
    if (!response.ok) {
      const fallbackDetail = detail || (await response.text().catch(() => ""));
      throw new Error(
        `No se pudo leer el menú público (${response.status}). El build se detiene para no publicar un sitemap incompleto. ${fallbackDetail}`.trim(),
      );
    }
  }
  const rows = (await response.json()) as Array<CatalogRow & { slug_aliases?: string[] | null }>;
  return rows
    .filter((row) => !row.archived)
    .map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      aliases: row.aliases ?? row.slug_aliases ?? [],
      archived: false,
    }));
}
