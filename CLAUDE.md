# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Vargas Tacos: sitio público + panel operativo de una taquería local (Manzanillo, Colima). UI y contenido en español. Lee también `PRODUCT.md` (producto, roles, restricciones) y `DESIGN.md` (dirección visual); las reglas de diseño detalladas están en `docs/DESIGN-RULES.md`.

## Comandos

Gestor: **pnpm**.

```powershell
pnpm dev                 # Vite dev server (localhost:5173)
pnpm build               # tsc (app + worker) → vite build → prerender
pnpm build:no-prerender  # igual, sin Playwright
pnpm test                # node:test vía tsx (worker/*.test.ts + src/lib/seo.test.ts)
pnpm deploy              # build + wrangler deploy
pnpm cf-typegen          # regenera worker-configuration.d.ts
```

Un solo test: `node --import tsx --test worker/canonical.test.ts` (o `--test-name-pattern "texto"`).

No hay linter. La verificación de tipos es parte de `build` (`tsc --noEmit` para `tsconfig.json` y `tsconfig.worker.json`).

El prerender necesita Chromium de Playwright (`pnpm exec playwright install chromium`); en CI sin navegador usa `SKIP_PRERENDER=1`.

Entorno: `.env` (`VITE_*`, se hornean en el build) y `.dev.vars` (secretos del cron del Worker). Plantillas: `.env.example`, `.dev.vars.example`; el primero documenta el setup de Supabase/Google OAuth y el primer admin.

## Arquitectura

**SPA React 19 + Vite + Tailwind v4, servida por un Cloudflare Worker.** Alias `@` → `src/`. Sin Redux: estado global en providers de `src/context/` anidados en `src/App.tsx` (Auth, SiteContent, Products, Cart, Reviews, Toast, Consent).

**Backend = Supabase** (Auth con Google, Postgres, Storage, RLS). El cliente está en `src/lib/supabase.ts`.
- Contenido (negocio, hero, about, cocina, galería → `site_settings`/`site_sections`) y catálogo viven en Supabase; `src/data/*` (`seedProducts.ts`, `business.ts`…) es solo **fallback**.
- Roles (cliente / vendedor / admin) en la tabla `profiles`, nunca en `user_metadata`. Equipo por invitación (`team_invites`).
- Pedidos vía RPC: `place_order` (web, exige Google al confirmar, además abre WhatsApp) y `place_counter_order` (mostrador, staff). Pago solo presencial.
- Esquema: `supabase/migrations/` (orden por timestamp). `supabase/APPLY_ALL.sql` es el consolidado para el SQL Editor; los `FIX_*.sql` son parches puntuales. Al cambiar el esquema, añade migración **y** refleja el cambio en `APPLY_ALL.sql`.

**Rutas** (`src/App.tsx`): pública `/`, `/producto/:id`, `/terminos`, `/privacidad`; cliente `/pedido`, `/mis-pedidos`, `/cuenta`, `/login`; staff `/sistema/:seccion` (paneles en `src/components/sistema/`; `/admin` redirige a `/sistema`).

**Worker (`worker/index.ts`)** corre primero (`run_worker_first`, `not_found_handling: none`) y decide 200 (SPA/HTML prerenderizado) vs 404 real, redirecciones 301 (UUID → slug de producto, canonicalización), `noindex` en rutas privadas. Lógica pura y testeada en `worker/canonical.ts`, `knownRoutes.ts`, `html.ts`. También tiene un **cron diario** (`0 6 * * *`) que llama la RPC `reset_daily_availability` con `SUPABASE_SERVICE_ROLE_KEY`.

**Pipeline SEO** (solo la parte pública se indexa; ver `docs/SEO-REQUISITOS.md`): en `vite build`, `sitemapPlugin` (`vite.config.ts`) lee el menú publicado de Supabase (`src/lib/loadCatalog.ts`) y emite `sitemap.xml`, `prerender-routes.json` y `seo-manifest.json` (`src/lib/seoManifest.ts`); luego `scripts/prerender.ts` prerenderiza esas rutas con Playwright. El Worker consume el manifest para redirecciones y 404 de productos desconocidos. Los productos tienen slug (`src/lib/slug.ts`, migración `product_slugs`); metadatos en `src/components/Seo.tsx` + `src/lib/seoCopy.ts`. Una ruta pública nueva debe añadirse a `src/lib/publicRoutes.ts` y `worker/knownRoutes.ts`.

## Convenciones

- `cn()` en `src/lib/cn.ts` para clases condicionales (no hay clsx).
- Precios en MXN, formato `$26 MXN` (`src/lib/format.ts`).
- Fuentes autohospedadas en `public/fonts/` (no usar Google Fonts).
- Respeta `prefers-reduced-motion` en cualquier animación nueva.

## Diseño

Antes de tocar UI lee `docs/DESIGN-RULES.md`. Resumen: tema claro papel crema, titulares Fugaz One, cuerpo Nunito Sans, botón primario `.btn-accent` (chile `#C4452A`, letra blanca), radios de 10px, bordes `ink/10–15`. Usa los tokens de `@theme` en `src/index.css`, no hex sueltos en componentes nuevos.
