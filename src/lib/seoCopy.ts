/** Perfiles reales. Una URL raíz (facebook.com/) no se publica como red del negocio. */
export function indexableSocialProfiles(urls: Array<string | null | undefined>): string[] {
  return urls.filter((url): url is string => {
    if (!url) return false;
    try {
      return new URL(url).pathname.replace(/\/+$/, "").length > 0;
    } catch {
      return false;
    }
  });
}

type SeoPlace = {
  name: string;
  legalName: string;
  location: { city: string };
};

/** Portada: la consulta de marca más buscada va al inicio. */
export function homeSeoTitle(place: SeoPlace) {
  return `${place.legalName} en ${place.location.city} · camarón y desayunos`;
}

/**
 * Fichas. Barbacoa, carnitas y camarón capeado tienen la consulta que ya aparece
 * en Search Console. El resto sigue el mismo molde: plato, ciudad, local.
 */
export function productSeoTitle(
  product: { name: string; slug?: string | null },
  place: SeoPlace,
) {
  const city = place.location.city;
  switch (product.slug) {
    case "barbacoa":
      return `Tacos de barbacoa en ${city} · ${place.name}`;
    case "carnitas-de-puerco":
      return `Carnitas en ${city} · ${place.legalName}`;
    case "camaron-capeado":
      return `Taco de camarón capeado en ${city} · ${place.name}`;
    default:
      return `${product.name} en ${city} · ${place.name}`;
  }
}
