import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildSeoManifest } from "../src/lib/seoManifest";
import { seedProducts } from "../src/data/seedProducts";
import worker from "./index";

const manifest = buildSeoManifest(seedProducts);
const HOME = "<!doctype html><html><head><title>Portada</title></head><body></body></html>";
const SHELL = "<!doctype html><html><head><title>Vargas Tacos</title></head><body></body></html>";
const PRODUCT =
  "<!doctype html><html><head><title>Tacos de barbacoa en Manzanillo · Vargas Tacos</title>" +
  '<link rel="canonical" href="https://vargastacos.com/producto/barbacoa"></head><body>barbacoa</body></html>';
const NOT_FOUND = "<!doctype html><html><head><title>Página no encontrada</title></head><body>404</body></html>";

function envWith(files: Record<string, string>): Env {
  return {
    ASSETS: {
      fetch: async (request: Request) => {
        const path = new URL(request.url).pathname;
        const body = files[path];
        if (body === undefined) return new Response("missing", { status: 404 });
        const type = path.endsWith(".json") ? "application/json" : "text/html; charset=utf-8";
        return new Response(body, { status: 200, headers: { "content-type": type } });
      },
    },
  } as Env;
}

const env = envWith({
  "/seo-manifest.json": JSON.stringify(manifest),
  "/": HOME,
  "/index.html": HOME,
  "/shell.html": SHELL,
  "/404.html": NOT_FOUND,
  "/producto/barbacoa/index.html": PRODUCT,
});

describe("manifiesto en el worker", () => {
  it("redirige el UUID al slug en el mismo salto que www y http", async () => {
    const response = await worker.fetch(
      new Request("http://www.vargastacos.com/producto/a1a1a1a1-0001-4000-8000-000000000005/"),
      env,
    );
    assert.equal(response.status, 301);
    assert.equal(
      response.headers.get("Location"),
      "https://vargastacos.com/producto/barbacoa",
    );
  });

  it("sirve el HTML del slug y responde 404 si el producto no está publicado", async () => {
    const ok = await worker.fetch(new Request("https://vargastacos.com/producto/barbacoa"), env);
    assert.equal(ok.status, 200);
    assert.match(await ok.text(), /barbacoa/);

    const missing = await worker.fetch(new Request("https://vargastacos.com/producto/no-esta"), env);
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get("X-Robots-Tag"), "noindex, nofollow");
  });
});
