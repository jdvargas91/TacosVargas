import { PERMANENT_REDIRECTS } from "./knownRoutes";

const CANONICAL_HOST = "vargastacos.com";

function isLocalHost(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

function isProductionHost(hostname: string) {
  return hostname === CANONICAL_HOST || hostname === `www.${CANONICAL_HOST}`;
}

/**
 * Destino único (host, https, sin barra final y alias de ruta).
 * Devuelve null si la URL ya es la canónica. El query se conserva.
 * `productPath` (p. ej. `/producto/barbacoa`) se aplica en el mismo salto.
 */
export function canonicalTarget(input: URL, productPath?: string | null): string | null {
  const next = new URL(input.toString());
  const production = isProductionHost(input.hostname);

  if (production && !isLocalHost(input.hostname)) {
    next.protocol = "https:";
    next.hostname = CANONICAL_HOST;
    next.port = "";
  }

  // /index.html (y /ruta/index.html) es la misma página que su carpeta.
  if (next.pathname.endsWith("/index.html")) {
    next.pathname = next.pathname.slice(0, -"index.html".length);
  }

  if (next.pathname.length > 1 && next.pathname.endsWith("/")) {
    next.pathname = next.pathname.slice(0, -1);
  }

  const alias = PERMANENT_REDIRECTS[next.pathname];
  if (alias) next.pathname = alias;

  if (productPath && productPath !== next.pathname) {
    next.pathname = productPath.startsWith("/") ? productPath : `/${productPath}`;
  }

  next.hash = "";

  if (
    next.protocol === input.protocol &&
    next.hostname === input.hostname &&
    next.port === input.port &&
    next.pathname === input.pathname &&
    next.search === input.search
  ) {
    return null;
  }

  return next.toString();
}
