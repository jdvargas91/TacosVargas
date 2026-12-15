import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedProducts } from "../data/seedProducts";
import { loadIndexableProducts } from "./loadCatalog";
import { businessSeoDescription, homeSeoTitle, indexableSocialProfiles, productSeoTitle } from "./seoCopy";
import { buildSeoManifest, isUnknownProduct, renderSitemap, SITE_ORIGIN } from "./seoManifest";
import { assignSlugs, productPath, slugify } from "./slug";

const place = {
  name: "Vargas Tacos",
  legalName: "Tacos Vargas",
  location: { city: "Manzanillo" },
};

describe("slugs", () => {
  it("aplana acentos y no deja el UUID en la ruta", () => {
    assert.equal(slugify("Camarón capeado"), "camaron-capeado");
    assert.equal(slugify("Chicharrón prensado"), "chicharron-prensado");
    assert.equal(slugify("Coca-Cola de vidrio"), "coca-cola-de-vidrio");
    const barbacoa = seedProducts.find((item) => item.slug === "barbacoa");
    assert.ok(barbacoa);
    assert.equal(productPath(barbacoa), "/producto/barbacoa");
    assert.doesNotMatch(productPath(barbacoa), /a1a1a1a1/);
  });

  it("desempata slugs repetidos", () => {
    const assigned = assignSlugs([
      { id: "1", name: "Barbacoa", slug: "barbacoa" },
      { id: "2", name: "Otra", slug: "barbacoa" },
    ]);
    assert.equal(assigned.get("1"), "barbacoa");
    assert.equal(assigned.get("2"), "barbacoa-2");
  });
});

describe("sitemap y manifiesto", () => {
  it("publica solo URLs canónicas y redirige el UUID", () => {
    const manifest = buildSeoManifest([
      ...seedProducts,
      {
        id: "1095a408-0c81-4113-8174-f9f600afc579",
        name: "Café de olla",
        archived: false,
      },
      { id: "archivado", name: "Fuera", slug: "fuera", archived: true },
    ]);
    assert.ok(manifest.public.includes("/producto/barbacoa"));
    assert.ok(manifest.public.includes("/producto/cafe-de-olla"));
    assert.equal(manifest.public.includes("/producto/fuera"), false);
    assert.equal(
      manifest.redirects["/producto/a1a1a1a1-0001-4000-8000-000000000005"],
      "/producto/barbacoa",
    );
    assert.equal(
      manifest.redirects["/producto/1095a408-0c81-4113-8174-f9f600afc579"],
      "/producto/cafe-de-olla",
    );
    const xml = renderSitemap(manifest);
    assert.match(xml, new RegExp(`${SITE_ORIGIN}/producto/barbacoa`));
    assert.doesNotMatch(xml, /www\.vargastacos\.com/);
    assert.doesNotMatch(xml, /a1a1a1a1/);
    assert.doesNotMatch(xml, /1095a408/);
    assert.equal(isUnknownProduct(manifest, "/producto/no-existe"), true);
    assert.equal(isUnknownProduct(manifest, "/producto/barbacoa"), false);
  });

  it("usa la semilla si no hay credenciales y detiene el build si la lectura falla", async () => {
    const seeded = await loadIndexableProducts({});
    assert.equal(seeded.length, seedProducts.length);

    await assert.rejects(
      () =>
        loadIndexableProducts({ url: "https://example.supabase.co", key: "anon" }, async () => ({
          ok: false,
          status: 500,
          json: async () => [],
          text: async () => "falló",
        })),
      /sitemap incompleto/,
    );
  });

  it("deriva el slug si la columna todavía no existe", async () => {
    let calls = 0;
    const rows = await loadIndexableProducts({ url: "https://example.supabase.co", key: "anon" }, async () => {
      calls += 1;
      if (calls === 1) {
        return { ok: false, status: 400, json: async () => [], text: async () => "column slug does not exist" };
      }
      return {
        ok: true,
        status: 200,
        text: async () => "",
        json: async () => [{ id: "1095a408-0c81-4113-8174-f9f600afc579", name: "Café de olla", archived: false }],
      };
    });
    assert.equal(calls, 2);
    assert.equal(rows[0]?.slug, undefined);
    const manifest = buildSeoManifest(rows);
    assert.equal(manifest.redirects["/producto/1095a408-0c81-4113-8174-f9f600afc579"], "/producto/cafe-de-olla");
  });
});

describe("señales locales en el código", () => {
  it("no publica redes que todavía apuntan a la raíz del sitio", () => {
    assert.deepEqual(
      indexableSocialProfiles([
        "https://www.facebook.com/",
        "https://www.instagram.com/",
        "https://www.tiktok.com/",
        "https://www.instagram.com/vargastacos",
      ]),
      ["https://www.instagram.com/vargastacos"],
    );
  });
});

describe("títulos", () => {
  it("pone la marca y el plato que ya rankean", () => {
    assert.equal(homeSeoTitle(place), "Tacos Vargas en Manzanillo · camarón y desayunos");
    assert.equal(
      productSeoTitle({ name: "Barbacoa", slug: "barbacoa" }, place),
      "Tacos de barbacoa en Manzanillo · Vargas Tacos",
    );
    assert.equal(
      productSeoTitle({ name: "Carnitas de puerco", slug: "carnitas-de-puerco" }, place),
      "Carnitas en Manzanillo · Tacos Vargas",
    );
    assert.equal(
      productSeoTitle({ name: "Camarón capeado", slug: "camaron-capeado" }, place),
      "Taco de camarón capeado en Manzanillo · Vargas Tacos",
    );
    assert.equal(
      productSeoTitle({ name: "Adobada de cerdo", slug: "adobada-de-cerdo" }, place),
      "Adobada de cerdo en Manzanillo · Vargas Tacos",
    );
  });
});

describe("descripción del negocio", () => {
  it("no termina con doble punto", () => {
    const text = businessSeoDescription({
      location: { city: "Manzanillo", region: "Colima" },
      hours: { days: "Lunes a sábado", label: "7:30 a.m. a 1:30 p.m." },
    });
    assert.ok(text.endsWith("1:30 p.m."));
    assert.ok(!text.includes(".."));
  });
});
