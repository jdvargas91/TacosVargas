import { slugify } from "../lib/slug";

export type ProductKind = "taco" | "drink";

export type DrinkSizeId = "chica" | "grande";

export type DrinkSize = {
  id: DrinkSizeId;
  label: string;
  priceCents: number;
};

/** @deprecated Las aguas ya no usan tamaños por sabor; se mantienen dos productos fijos. */
export const AGUA_SIZES: DrinkSize[] = [
  { id: "chica", label: "Chica", priceCents: 2200 },
  { id: "grande", label: "Grande", priceCents: 3800 },
];

/** Sabores disponibles para Aguas chicas y Aguas grandes (no afectan el precio). */
export const AGUA_FLAVORS = [
  "Jamaica",
  "Piña",
  "Limón con chía",
  "Pepino limón",
  "Carambola limón",
] as const;

export type Product = {
  id: string;
  kind: ProductKind;
  name: string;
  description: string;
  longDescription: string;
  ingredients: string[];
  weightGrams: number;
  serving: string;
  allergens: string[];
  priceCents: number;
  imageUrl: string;
  stock: number;
  soldOut: boolean;
  isFeatured: boolean;
  sortOrder: number;
  /**
   * Legacy: precios por tamaño en un mismo sabor.
   * El menú actual usa productos "Aguas chicas" / "Aguas grandes".
   */
  sizes?: DrinkSize[];
  /** Sabores elegibles en la ficha pública (no cambian el precio). */
  flavors?: string[];
  /** URL pública estable. No cambia al editar el nombre. */
  slug: string;
};

const tacoBase = {
  kind: "taco" as const,
  serving: "1 taco",
  allergens: ["Maíz", "Puede contener rastros de soya"],
};

const seedProductRows: Omit<Product, "slug">[] = [
  {
    id: "a1a1a1a1-0001-4000-8000-000000000001",
    ...tacoBase,
    name: "Camarón capeado",
    description: "Especialidad de la casa. Camarón capeado crujiente, salsa y limón.",
    longDescription:
      "El taco de la casa: camarón fresco capeado hasta quedar crocante, sobre tortilla de maíz caliente. Se sirve con salsa y limón. Pídelo de mañana, cuando la plancha está a tope.",
    ingredients: ["Tortilla de maíz", "Camarón", "Harina para capear", "Aceite", "Salsa de la casa", "Limón", "Cilantro"],
    weightGrams: 110,
    priceCents: 2600,
    imageUrl: "/products/camaron_capeado.webp",
    stock: 50,
    soldOut: false,
    isFeatured: true,
    sortOrder: 1,
  },
  {
    id: "a1a1a1a1-0001-4000-8000-000000000002",
    ...tacoBase,
    name: "Pescado empanizado",
    description: "Filete empanizado, crujiente por fuera, con salsa y limón.",
    longDescription:
      "Filete empanizado al momento, crujiente por fuera y suave por dentro. Va en tortilla de maíz con salsa y un toque de limón. Buen compañero de un agua fresca.",
    ingredients: ["Tortilla de maíz", "Filete de pescado", "Empanizado", "Aceite", "Salsa", "Limón"],
    weightGrams: 115,
    allergens: ["Pescado", "Gluten (empanizado)", "Maíz"],
    priceCents: 2600,
    imageUrl: "/products/pescado_empanizado.webp",
    stock: 50,
    soldOut: false,
    isFeatured: false,
    sortOrder: 2,
  },
  {
    id: "a1a1a1a1-0001-4000-8000-000000000003",
    ...tacoBase,
    name: "Bistec de arrachera",
    description: "Arrachera a la plancha, jugosa, con cilantro y cebolla.",
    longDescription:
      "Arrachera a la plancha, cortada para taco, con su jugo. Cilantro y cebolla al gusto. Es el taco de carne que se pide cuando hay hambre de verdad.",
    ingredients: ["Tortilla de maíz", "Arrachera", "Cilantro", "Cebolla", "Salsa", "Limón"],
    weightGrams: 120,
    priceCents: 2600,
    imageUrl: "/products/arrachera.webp",
    stock: 50,
    soldOut: false,
    isFeatured: false,
    sortOrder: 3,
  },
  {
    id: "a1a1a1a1-0001-4000-8000-000000000004",
    ...tacoBase,
    name: "Adobada de cerdo",
    description: "Cerdo adobado, marinada roja y el picor que pide un agua fresca.",
    longDescription:
      "Cerdo en adobo rojo, marinada con chile y especias, a la plancha. El picor pide agua de jamaica o limón. Un clásico de mostrador.",
    ingredients: ["Tortilla de maíz", "Cerdo", "Adobo de chiles", "Especias", "Salsa"],
    weightGrams: 105,
    priceCents: 2200,
    imageUrl: "/products/adobada.webp",
    stock: 50,
    soldOut: false,
    isFeatured: false,
    sortOrder: 4,
  },
  {
    id: "a1a1a1a1-0001-4000-8000-000000000005",
    ...tacoBase,
    name: "Barbacoa",
    description: "Barbacoa suave, para desayunar con salsa y un limón aplastado.",
    longDescription:
      "Barbacoa suave, de esas que se deshacen. Desayuno de lunes a sábado: salsa, cilantro y limón. Ideal con un café o un agua chica.",
    ingredients: ["Tortilla de maíz", "Barbacoa de res", "Cilantro", "Cebolla", "Salsa", "Limón"],
    weightGrams: 108,
    priceCents: 2200,
    imageUrl: "/products/barbacoa.webp",
    stock: 50,
    soldOut: false,
    isFeatured: false,
    sortOrder: 5,
  },
  {
    id: "a1a1a1a1-0001-4000-8000-000000000006",
    ...tacoBase,
    name: "Chicharrón prensado",
    description: "Chicharrón prensado, de los que se piden sin pensarlo dos veces.",
    longDescription:
      "Chicharrón prensado, con su grasa y su textura. Va en tortilla caliente. Si te gusta intenso, pide salsa roja.",
    ingredients: ["Tortilla de maíz", "Chicharrón prensado", "Salsa", "Cilantro"],
    weightGrams: 100,
    priceCents: 2200,
    imageUrl: "/products/chicharron_prensado.webp",
    stock: 50,
    soldOut: false,
    isFeatured: false,
    sortOrder: 6,
  },
  {
    id: "a1a1a1a1-0001-4000-8000-000000000007",
    ...tacoBase,
    name: "Carnitas de puerco",
    description: "Carnitas doradas, con su grasa justa y salsa verde o roja.",
    longDescription:
      "Carnitas doradas, suaves por dentro. Un taco de confianza para la hora de la comida. Salsa verde o roja, como guste.",
    ingredients: ["Tortilla de maíz", "Carnitas de puerco", "Salsa", "Cilantro", "Cebolla"],
    weightGrams: 112,
    priceCents: 2200,
    imageUrl: "/products/carne_de_cerdo.webp",
    stock: 50,
    soldOut: false,
    isFeatured: false,
    sortOrder: 7,
  },
  {
    id: "a1a1a1a1-0001-4000-8000-000000000008",
    ...tacoBase,
    name: "Huevo a la mexicana",
    description: "Huevo con jitomate, cebolla y chile. El taco de mañana por excelencia.",
    longDescription:
      "Huevo revuelto a la mexicana: jitomate, cebolla y chile. El taco con el que se abre el día en Vargas. Pide dos si vienes con hambre.",
    ingredients: ["Tortilla de maíz", "Huevo", "Jitomate", "Cebolla", "Chile", "Salsa"],
    weightGrams: 95,
    allergens: ["Huevo", "Maíz"],
    priceCents: 2200,
    imageUrl: "/products/huevos_mexicana.webp",
    stock: 50,
    soldOut: false,
    isFeatured: false,
    sortOrder: 8,
  },
  {
    id: "a1a1a1a1-0001-4000-8000-000000000010",
    kind: "drink",
    name: "Aguas chicas",
    description: "Vaso chico de agua fresca. Elige el sabor al pedir.",
    longDescription:
      "Agua fresca en vaso chico, bien fría. Jamaica, piña, limón con chía, pepino limón o carambola limón: eliges el sabor en la ficha; el precio es el del vaso.",
    ingredients: [...AGUA_FLAVORS],
    weightGrams: 0,
    serving: "Vaso chico",
    allergens: [],
    priceCents: 2200,
    imageUrl: "/products/aguas_chicas.webp",
    stock: 50,
    soldOut: false,
    isFeatured: false,
    sortOrder: 10,
    flavors: [...AGUA_FLAVORS],
  },
  {
    id: "a1a1a1a1-0001-4000-8000-000000000011",
    kind: "drink",
    name: "Aguas grandes",
    description: "Vaso grande de agua fresca. Elige el sabor al pedir.",
    longDescription:
      "Agua fresca en vaso grande, para cuando el calor de Manzanillo ya aprieta. Mismos sabores que la chica; eliges el sabor en la ficha y el precio es el del vaso grande.",
    ingredients: [...AGUA_FLAVORS],
    weightGrams: 0,
    serving: "Vaso grande",
    allergens: [],
    priceCents: 3800,
    imageUrl: "/products/aguas_grandes.webp",
    stock: 50,
    soldOut: false,
    isFeatured: false,
    sortOrder: 11,
    flavors: [...AGUA_FLAVORS],
  },
  {
    id: "a1a1a1a1-0001-4000-8000-000000000012",
    kind: "drink",
    name: "Coca-Cola de vidrio",
    description: "Envase de vidrio. Helada, para cortar el picor.",
    longDescription:
      "Coca-Cola en envase de vidrio. Helada. El clásico para cortar el picor de la adobada o el camarón.",
    ingredients: [],
    weightGrams: 500,
    serving: "Botella de vidrio",
    allergens: [],
    priceCents: 2700,
    imageUrl: "/products/coca_cola_vidrio.webp",
    stock: 50,
    soldOut: false,
    isFeatured: false,
    sortOrder: 20,
  },
  {
    id: "a1a1a1a1-0001-4000-8000-000000000013",
    kind: "drink",
    name: "Coca-Cola",
    description: "Envase desechable. Para la mesa o para llevar.",
    longDescription:
      "Coca-Cola en envase desechable. Para llevar o para la mesa. Mismo sabor de siempre, lista para acompañar el pedido.",
    ingredients: [],
    weightGrams: 600,
    serving: "Botella",
    allergens: [],
    priceCents: 3300,
    imageUrl: "/products/coca_cola.webp",
    stock: 50,
    soldOut: false,
    isFeatured: false,
    sortOrder: 21,
  },
];

const SEED_SLUGS: Record<string, string> = {
  "a1a1a1a1-0001-4000-8000-000000000001": "camaron-capeado",
  "a1a1a1a1-0001-4000-8000-000000000002": "pescado-empanizado",
  "a1a1a1a1-0001-4000-8000-000000000003": "bistec-de-arrachera",
  "a1a1a1a1-0001-4000-8000-000000000004": "adobada-de-cerdo",
  "a1a1a1a1-0001-4000-8000-000000000005": "barbacoa",
  "a1a1a1a1-0001-4000-8000-000000000006": "chicharron-prensado",
  "a1a1a1a1-0001-4000-8000-000000000007": "carnitas-de-puerco",
  "a1a1a1a1-0001-4000-8000-000000000008": "huevo-a-la-mexicana",
  "a1a1a1a1-0001-4000-8000-000000000010": "aguas-chicas",
  "a1a1a1a1-0001-4000-8000-000000000011": "aguas-grandes",
  "a1a1a1a1-0001-4000-8000-000000000012": "coca-cola-de-vidrio",
  "a1a1a1a1-0001-4000-8000-000000000013": "coca-cola",
};

export const seedProducts: Product[] = seedProductRows.map((product) => ({
  ...product,
  slug: SEED_SLUGS[product.id] ?? slugify(product.name),
}));

export { productPath } from "../lib/slug";

export function relatedProducts(product: Product, catalog: Product[]) {
  return catalog.filter((item) => item.id !== product.id && item.kind === product.kind);
}

export function companionProducts(product: Product, catalog: Product[]) {
  const want: ProductKind = product.kind === "taco" ? "drink" : "taco";
  return catalog
    .filter((item) => item.kind === want)
    .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || a.sortOrder - b.sortOrder);
}

export function fallbackDetails(product: Pick<Product, "description" | "name" | "kind">): Pick<
  Product,
  "longDescription" | "ingredients" | "weightGrams" | "serving" | "allergens"
> {
  return {
    longDescription: product.description,
    ingredients: product.kind === "taco" ? ["Tortilla de maíz", "Guiso del día", "Salsa"] : ["Bebida"],
    weightGrams: product.kind === "taco" ? 100 : 400,
    serving: product.kind === "taco" ? "1 taco" : "1 porción",
    allergens: [],
  };
}
