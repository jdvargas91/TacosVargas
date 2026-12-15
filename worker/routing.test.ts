import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { withNoindex } from "./html";
import { isPrivateRoute } from "./knownRoutes";
import worker from "./index";

const SHELL = "<!doctype html><html><head><title>Vargas Tacos</title></head><body><div id=\"root\"></div></body></html>";
const HOME =
  "<!doctype html><html><head><title>Tacos Vargas en Manzanillo · camarón y desayunos</title>" +
  '<link rel="canonical" href="https://vargastacos.com/">' +
  '<meta name="robots" content="index,follow"></head><body>portada</body></html>';
const TERMS =
  "<!doctype html><html><head><title>Términos</title>" +
  '<link rel="canonical" href="https://vargastacos.com/terminos"></head><body><main id="contenido"></main></body></html>';
const NOT_FOUND = "<!doctype html><html><head><title>Página no encontrada</title></head><body>404</body></html>";

function mockEnv(files: Record<string, string>): Env {
  return {
    ASSETS: {
      fetch: async (request: Request) => {
        const path = new URL(request.url).pathname;
        const body = files[path];
        if (body === undefined) return new Response("missing", { status: 404 });
        return new Response(body, {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8" },
        });
      },
    },
  } as Env;
}

const env = mockEnv({
  "/": HOME,
  "/index.html": HOME,
  "/shell.html": SHELL,
  "/terminos/index.html": TERMS,
  "/404.html": NOT_FOUND,
});

async function get(path: string, assets: Env = env) {
  return worker.fetch(new Request(`https://vargastacos.com${path}`), assets);
}

describe("rutas privadas", () => {
  it("reconoce el panel y el pedido", () => {
    assert.equal(isPrivateRoute("/login"), true);
    assert.equal(isPrivateRoute("/sistema/menu/"), true);
    assert.equal(isPrivateRoute("/terminos"), false);
    assert.equal(isPrivateRoute("/producto/barbacoa"), false);
  });

  it("pone noindex en el HTML y no hereda la canónica de la portada", () => {
    const html = withNoindex(
      '<head><link rel="canonical" href="https://vargastacos.com/"><meta name="robots" content="index,follow"></head>',
    );
    assert.match(html, /noindex, nofollow/);
    assert.doesNotMatch(html, /canonical/);
    assert.doesNotMatch(html, /index,follow/);
  });
});

describe("worker HTML por tipo de ruta", () => {
  it("sirve la ficha prerenderizada tal cual", async () => {
    const response = await get("/terminos");
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-Robots-Tag"), null);
    assert.match(html, /vargastacos.com\/terminos/);
  });

  it("sirve /login con el shell y noindex", async () => {
    const response = await get("/login");
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
    assert.match(html, /name="robots" content="noindex, nofollow"/);
    assert.match(html, /<title>Vargas Tacos<\/title>/);
    assert.doesNotMatch(html, /canonical/);
    assert.doesNotMatch(html, /portada/);
  });

  it("sirve un producto sin HTML propio con el shell indexable", async () => {
    const response = await get("/producto/1095a408-0c81-4113-8174-f9f600afc579");
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-Robots-Tag"), null);
    assert.match(html, /<title>Vargas Tacos<\/title>/);
    assert.doesNotMatch(html, /canonical/);
    assert.doesNotMatch(html, /noindex/);
  });

  it("responde 404 con noindex en una ruta desconocida", async () => {
    const response = await get("/no-existe-seo");
    const html = await response.text();
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
    assert.match(html, /noindex, nofollow/);
  });

  it("si falta el shell, el fallback no conserva la canónica de la portada", async () => {
    const bare = mockEnv({
      "/": HOME,
      "/index.html": HOME,
      "/404.html": NOT_FOUND,
    });
    const response = await get("/pedido", bare);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
    assert.doesNotMatch(html, /canonical/);
    assert.match(html, /noindex, nofollow/);
  });
});

describe("assets inexistentes", () => {
  it("un 404 de /assets/* no se cachea aunque el binding lo marque immutable", async () => {
    const immutable404 = {
      ASSETS: {
        fetch: async () =>
          new Response("missing", {
            status: 404,
            headers: { "cache-control": "public, max-age=31536000, immutable" },
          }),
      },
    } as unknown as Env;
    const res = await get("/assets/index-viejo.js", immutable404);
    assert.equal(res.status, 404);
    assert.equal(res.headers.get("cache-control"), "no-store");
  });
});

describe("enlace corto de reseñas", () => {
  it("/opinion redirige con 302 a la pestaña de reseñas de Google Maps", async () => {
    const res = await get("/opinion");
    assert.equal(res.status, 302);
    assert.match(res.headers.get("location") ?? "", /^https:\/\/www\.google\.com\/maps\/place\/Tacos\+Vargas\+Tacos/);
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.match(res.headers.get("x-robots-tag") ?? "", /noindex/);
  });
});
