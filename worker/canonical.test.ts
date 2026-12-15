import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canonicalTarget } from "./canonical";
import worker from "./index";

function target(input: string, productPath?: string) {
  return canonicalTarget(new URL(input), productPath);
}

describe("canonicalTarget", () => {
  it("manda http y www a https://vargastacos.com en un solo salto", () => {
    assert.equal(
      target("http://www.vargastacos.com/producto/barbacoa/"),
      "https://vargastacos.com/producto/barbacoa",
    );
    assert.equal(target("https://www.vargastacos.com/"), "https://vargastacos.com/");
    assert.equal(target("http://vargastacos.com/terminos/"), "https://vargastacos.com/terminos");
  });

  it("redirige /index.html a su carpeta y conserva el query", () => {
    assert.equal(target("https://vargastacos.com/index.html"), "https://vargastacos.com/");
    assert.equal(target("https://vargastacos.com/index.html?utm=x"), "https://vargastacos.com/?utm=x");
    assert.equal(target("https://vargastacos.com/terminos/index.html"), "https://vargastacos.com/terminos");
    assert.equal(target("https://www.vargastacos.com/index.html"), "https://vargastacos.com/");
  });

  it("conserva la raíz y el query", () => {
    assert.equal(target("https://vargastacos.com/"), null);
    assert.equal(
      target("http://www.vargastacos.com/cuenta/?code=abc"),
      "https://vargastacos.com/cuenta?code=abc",
    );
  });

  it("une alias de ruta con el host canónico", () => {
    assert.equal(target("http://www.vargastacos.com/pedir/"), "https://vargastacos.com/pedido");
    assert.equal(target("https://vargastacos.com/admin"), "https://vargastacos.com/sistema");
  });

  it("no reescribe localhost ni un host de preview", () => {
    assert.equal(target("http://localhost:5173/"), null);
    assert.equal(target("http://localhost:5173/pedir/"), "http://localhost:5173/pedido");
    assert.equal(target("https://tacosvargas.example.workers.dev/terminos/"), "https://tacosvargas.example.workers.dev/terminos");
  });

  it("aplica el slug del producto en el mismo salto", () => {
    assert.equal(
      target("http://www.vargastacos.com/producto/a1a1a1a1-0001-4000-8000-000000000005/", "/producto/barbacoa"),
      "https://vargastacos.com/producto/barbacoa",
    );
    assert.equal(target("https://vargastacos.com/producto/barbacoa", "/producto/barbacoa"), null);
  });
});

describe("worker fetch", () => {
  it("responde 301 con Location absoluta", async () => {
    const response = await worker.fetch(
      new Request("http://www.vargastacos.com/producto/barbacoa/?utm=1"),
      {} as Env,
    );
    assert.equal(response.status, 301);
    assert.equal(response.headers.get("Location"), "https://vargastacos.com/producto/barbacoa?utm=1");
    assert.equal(response.headers.get("X-TV-Edge"), "worker");
  });
});
