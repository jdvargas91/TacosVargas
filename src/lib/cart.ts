import type { DrinkSizeId } from "@/data/seedProducts";

const KEY = "tv-cart-v3";
const LEGACY_KEYS = ["tv-cart-v2", "tv-cart-v1"] as const;

/** Cantidad por línea. Clave: productId, ::t1/t2 (tacos), ::fl-… (sabores) o ::sz-… (legacy). */
export type CartMap = Record<string, number>;

export type Tortillas = 1 | 2;

export type CartLineOpts = {
  tortillas?: Tortillas;
  size?: DrinkSizeId;
  flavor?: string;
};

export function flavorSlug(flavor: string) {
  return flavor
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function cartLineKey(productId: string, opts?: Tortillas | CartLineOpts) {
  if (opts === 1 || opts === 2) return `${productId}::t${opts}`;
  if (opts && typeof opts === "object") {
    if (opts.tortillas === 1 || opts.tortillas === 2) return `${productId}::t${opts.tortillas}`;
    if (opts.flavor?.trim()) return `${productId}::fl-${flavorSlug(opts.flavor)}`;
    if (opts.size === "chica" || opts.size === "grande") return `${productId}::sz-${opts.size}`;
  }
  return productId;
}

export function parseCartLineKey(key: string): {
  productId: string;
  tortillas?: Tortillas;
  size?: DrinkSizeId;
  flavorSlug?: string;
} {
  const flavorMatch = key.match(/^(.*)::fl-(.+)$/);
  if (flavorMatch) return { productId: flavorMatch[1], flavorSlug: flavorMatch[2] };
  const sizeMatch = key.match(/^(.*)::sz-(chica|grande)$/);
  if (sizeMatch) return { productId: sizeMatch[1], size: sizeMatch[2] as DrinkSizeId };
  const match = key.match(/^(.*)::t([12])$/);
  if (match) return { productId: match[1], tortillas: Number(match[2]) as Tortillas };
  return { productId: key };
}

export function resolveFlavorLabel(
  flavors: string[] | undefined,
  slug: string | undefined,
): string | undefined {
  if (!slug || !flavors?.length) return undefined;
  return flavors.find((flavor) => flavorSlug(flavor) === slug) ?? undefined;
}

export function readCart(): CartMap {
  try {
    let raw = localStorage.getItem(KEY);
    if (!raw) {
      for (const legacy of LEGACY_KEYS) {
        raw = localStorage.getItem(legacy);
        if (raw) break;
      }
    }
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CartMap;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed;
  } catch {
    return {};
  }
}

export function writeCart(cart: CartMap) {
  localStorage.setItem(KEY, JSON.stringify(cart));
  for (const legacy of LEGACY_KEYS) localStorage.removeItem(legacy);
}

export function cartQty(cart: CartMap) {
  return Object.values(cart).reduce((sum, qty) => sum + qty, 0);
}

export function cartQtyForProduct(cart: CartMap, productId: string) {
  return Object.entries(cart).reduce((sum, [key, qty]) => {
    const parsed = parseCartLineKey(key);
    return parsed.productId === productId ? sum + qty : sum;
  }, 0);
}
