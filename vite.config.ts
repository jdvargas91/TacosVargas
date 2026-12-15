import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { loadIndexableProducts } from "./src/lib/loadCatalog";
import { buildSeoManifest, renderSitemap } from "./src/lib/seoManifest";

/** Sitemap, prerender y redirecciones UUID → slug a partir del menú publicado. */
function sitemapPlugin(env: Record<string, string>): Plugin {
  return {
    name: "generate-sitemap",
    apply: "build",
    async writeBundle(options, bundle) {
      if (!bundle["index.html"] || !options.dir) return;

      const products = await loadIndexableProducts({
        url: env.VITE_SUPABASE_URL,
        key: env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY,
      });
      const manifest = buildSeoManifest(products);
      const origin = (env.VITE_SITE_URL || "https://vargastacos.com").replace(/\/+$/, "");

      writeFileSync(join(options.dir, "sitemap.xml"), renderSitemap(manifest, origin), "utf8");
      writeFileSync(join(options.dir, "prerender-routes.json"), JSON.stringify(manifest.public, null, 2), "utf8");
      writeFileSync(join(options.dir, "seo-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL(".", import.meta.url)), "");
  return {
  plugins: [
    react(),
    tailwindcss(),
    cloudflare({ viteEnvironment: { name: "worker" } }),
    sitemapPlugin(env),
  ],
  build: {
    rollupOptions: {
      output: {
        // Librerías pesadas en archivos aparte: se cachean entre despliegues y bajan en paralelo.
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return "vendor-react";
          if (/[\\/]node_modules[\\/](react-router|react-router-dom)[\\/]/.test(id)) return "vendor-router";
          if (/[\\/]node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/.test(id)) return "vendor-motion";
          if (/[\\/]node_modules[\\/]@supabase[\\/]/.test(id)) return "vendor-supabase";
          return undefined;
        },
      },
    },
  },
  environments: {
    worker: { build: { sourcemap: true } },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
};
});
