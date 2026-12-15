import { assignSlugs } from "./slug";

export const SITE_ORIGIN = "https://vargastacos.com";

export type CatalogRow = {
  id: string;
  name: string;
  slug?: string | null;
  aliases?: string[] | null;
  archived?: boolean | null;
};

export type SeoManifest = {
  redirects: Record<string, string>;
  public: string[];
};

const STATIC_ROUTES = ["/", "/terminos", "/privacidad"] as const;

export function buildSeoManifest(rows: CatalogRow[]): SeoManifest {
  const visible = rows.filter((row) => !row.archived);
  const slugs = assignSlugs(visible);
  const redirects: Record<string, string> = {};
  const paths: string[] = [];

  for (const row of visible) {
    const slug = slugs.get(row.id) ?? "producto";
    const canonical = `/producto/${slug}`;
    paths.push(canonical);
    if (`/producto/${row.id}` !== canonical) redirects[`/producto/${row.id}`] = canonical;
    for (const alias of row.aliases ?? []) {
      const from = `/producto/${alias}`;
      if (from !== canonical) redirects[from] = canonical;
    }
  }

  return {
    redirects,
    public: [...STATIC_ROUTES, ...paths],
  };
}

export function renderSitemap(manifest: SeoManifest, origin = SITE_ORIGIN): string {
  const urls = manifest.public
    .map((loc) => {
      const priority = loc === "/" ? "1.0" : loc.startsWith("/producto/") ? "0.8" : "0.3";
      const changefreq = loc === "/" || loc.startsWith("/producto/") ? "weekly" : "yearly";
      return `  <url>\n    <loc>${origin}${loc === "/" ? "/" : loc}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function isUnknownProduct(manifest: SeoManifest, pathname: string): boolean {
  if (!pathname.startsWith("/producto/")) return false;
  if (manifest.public.includes(pathname)) return false;
  if (manifest.redirects[pathname]) return false;
  return true;
}
