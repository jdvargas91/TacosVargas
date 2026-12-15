# Reglas de diseño — Vargas Tacos

Fuente de verdad en código: `@theme` y clases utilitarias en `src/index.css`. Dirección y motivos: `DESIGN.md`. Este documento resume lo que el código ya hace para que las pantallas nuevas sean consistentes.

**Carácter:** portada promocional de taquería sobre papel crema. Cálido, cartel/póster, apetitoso; no corporativo ni minimalista frío. Tema claro únicamente.

## 1. Color

Tokens Tailwind (`bg-paper`, `text-ink`, …) definidos en `@theme`.

| Token | Hex | Uso |
|---|---|---|
| `paper` / `tortilla` | `#FFF8F0` | Fondo de página, header al hacer scroll, texto claro sobre oscuro |
| `ink` / `carbon` | `#1E1710` | Texto principal, fondo de la sección Cocina |
| `clay` | `#5C3A32` | Texto secundario, placeholders |
| `terracotta` | `#F0734F` | Acento de marca: barra `.mark`, focus ring, selección, bordes y tintes (`/10`, `/25`) |
| `ember` | `#B5442C` | Énfasis de texto/hover (enlaces, "ver más", precios destacados) |
| *(botón)* `#C4452A` | | Fondo de CTA primario `.btn-accent` (hover `#A83620`) |
| `gold` | `#FFC72C` | Especialidad (camarón capeado); tintes `gold/15` |
| `smoke` | `#FFFFFF` | Superficies de tarjeta/inputs sobre `paper` |
| `adobe` | `#D4A59A` | Apoyo neutro cálido |
| *(bandas)* `#F8A929` | | Galería y marquesina; en la marquesina alternan texto `ink` y `#FF5722` |

Reglas:
- Texto: `text-ink` por defecto, `text-clay` para secundario. Sobre fondos oscuros, `text-tortilla` (`/80` para secundario).
- **Contraste:** el CTA es chile `#C4452A` con letra blanca; **no** poner letra blanca sobre `terracotta #F0734F` (el acento claro va con texto `ink`, como en `::selection` y `.skip-link`).
- Oro solo para la especialidad / destacados, no como decoración general.
- Estados de pedido: usar `src/lib/orderStatus.ts`, no colores nuevos por pantalla.
- Evitar hex sueltos; si hace falta un color nuevo, añadirlo a `@theme`.

## 2. Tipografía

- **Fugaz One** (`font-display`, 400): H1, títulos de sección, wordmark, marquesina (mayúsculas, `tracking 0.06em`). Interlineado `1.08`, `letter-spacing 0.01em`. Nunca en negrita sintética.
- **Nunito Sans** (`font-sans`, variable 400–700): todo lo demás, incluidos nombres de producto y precios. Cuerpo `1.0625rem` / `1.55`.
- Precios: `$26 MXN`.
- Escala usada en la app (frecuencia): `text-sm` (predominante, UI y paneles), `text-xs` (metadatos), `text-2xl`–`text-5xl` en titulares, `text-lg/xl` en subtítulos. Titulares fluidos con `clamp()` en bandas grandes.
- Pesos: 400 cuerpo, 600 secundarios/botones secundarios, 700 CTA y énfasis.
- Fuentes autohospedadas con `font-display: swap`; no cargar de Google Fonts.

## 3. Espaciado y layout

- Contenedor: `max-w-6xl` centrado, padding horizontal `px-4` (móvil) → `px-6` (escritorio).
- Ritmo interno: `gap-1/2/3/4` (3 es el más común); padding de controles `px-3/px-4`, `py-2/py-3`.
- Altura de botones y campos: **3rem** (`h-12`); `.btn-fab` 3rem × 3rem.
- Anclas: `scroll-margin-top: 4.75rem` (header fijo).
- Mobile-first. Teléfono: menú en panel de 85 % de ancho y alto completo, el 15 % restante se difumina (`html.nav-open #root` blur 8px). Hero usa `hero_cel.webp` en móvil y `hero.webp` en escritorio.
- Secciones separadas con bandas de color y ondas (`.section-wave`), no con líneas.

## 4. Bordes, radios y sombras

- **Radio base: 10px.** `rounded-lg/xl/2xl/3xl` están todos remapeados a 10px en `@theme`; botones, selects, inputs y tarjetas usan 10px. `rounded-full` solo para pills/avatares/FAB. Excepciones deliberadas: mapa `1rem`; fotos polaroid y marcos de cocina con esquinas rectas (`border-radius: 0`).
- Bordes: `border-ink/10` (tarjetas, divisores), `border-ink/15` (inputs/controles), `/25` en hover; botón secundario `1.5px solid ink/14`. Acento: `border-terracotta` / `/25`.
- Sombras suaves y cálidas con tinte `ink`: `.card-shadow` (`0 12px 28px ink/8%`); CTA con halo chile (`0 8px 22px #C4452A/38%`, hover `0 16px 32px /42%`); polaroids `0 18px 34px ink/14%`.
- Barra de marca `.mark`: 3.5rem × 0.35rem `terracotta` bajo los títulos de sección (blanca sobre la banda de galería).

## 5. Componentes base (usar las clases, no recrearlas)

- `.btn-accent` — acción primaria (1 por vista). Hover: sube 2px + escala 1.02; active: 0.98; disabled: opacidad .5 sin sombra.
- `.btn-secondary` — blanco con borde `ink`, hover a `paper`.
- `.btn-ghost` — borde y texto crema sobre fondos oscuros/foto (ej. "Ver menú" en el hero).
- `.btn-fab` — botón circular 3rem (se oculta con el menú abierto).
- `src/components/ui/`: `Select`, `DateField`, `Switch`, `ConfirmDialog`, `FieldLabel`, `MediaUpload` — reutilizar antes de crear inputs nuevos. Radio de `.ui-select-*` / `.ui-date-input` = 10px.
- Iconos: `lucide-react`.
- Tarjetas de producto (`.menu-card`): foto con zoom 1.04 al hover; agotado = `.product-photo--muted` (gris 0.4 y brillo reducido). Carruseles (Embla) con flechas **siempre bajo el título, a la derecha**.
- Cocina: bandas editoriales alternadas sobre `carbon` con brillo radial `.kitchen-heat`, no tarjetas de producto.

## 6. Movimiento

- Easing estándar: `cubic-bezier(0.22, 1, 0.36, 1)`; duraciones 0.2s (controles), 0.35–0.55s (imágenes).
- Hero: Ken Burns. Galería: paralaje real (capa más alta que el recorte, `will-change`). Marquesina `.product-marquee` en bucle, pausa al hover. Revelado al scroll con `Reveal`/framer-motion.
- Header transparente sobre el hero → `paper` al hacer scroll o fuera de `/`; el logo se oculta en el top de `/` para no duplicar el wordmark.
- Atención de estado en pedidos: `.status-attention` (3 ciclos, luego quieto).
- **Obligatorio:** toda animación nueva debe apagarse con `prefers-reduced-motion: reduce` (hay un reset global al final de `index.css`, pero las transformaciones de hover propias deben anularse explícitamente).

## 7. Accesibilidad

- `:focus-visible`: outline 2px `terracotta`, offset 3px. No quitarlo.
- `.skip-link` presente; H1 del hero solo para lectores de pantalla (`.sr-only`).
- `cursor: pointer` global en elementos interactivos; `not-allowed` en deshabilitados.
- Placeholders en `clay` para contraste (`.contact-field`).

## 8. Imágenes

- Formato `webp`. Logo recortado al wordmark con `object-contain`. Hero: `object-fit: cover`, posición `center top` (móvil) → `40% 50%` (tablet) → `center` (escritorio).
- Galería "El primer bocado": solo tacos.
