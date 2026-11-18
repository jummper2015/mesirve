import type { CurrencyCode } from "./currency";

export type Category = {
  slug: string;
  name: { es: string; en: string };
};

export type CatalogItem = {
  id: string;
  slug: string;
  name: { es: string; en: string };
  description: { es: string; en: string };
  priceUsdCents: number;
  category: string;
  kind: "product" | "combo";
  /** Placeholder art until real photography lands. */
  tint: string;
  monogram: string;
};

export const CATEGORIES: Category[] = [
  { slug: "platos", name: { es: "Platos", en: "Mains" } },
  { slug: "bebidas", name: { es: "Bebidas", en: "Drinks" } },
  { slug: "dulces", name: { es: "Dulces", en: "Sweets" } },
  { slug: "despensa", name: { es: "Despensa", en: "Pantry" } },
];

export const ITEMS: CatalogItem[] = [
  {
    id: "combo-familiar",
    slug: "combo-familiar",
    name: { es: "Combo Familiar", en: "Family Combo" },
    description: {
      es: "Pollo asado entero, arroz moro, ensalada y refresco de 1.5 L.",
      en: "Whole roast chicken, moro rice, salad and a 1.5 L soda.",
    },
    priceUsdCents: 2450,
    category: "platos",
    kind: "combo",
    tint: "from-[#f7d9c4] to-[#eeb892]",
    monogram: "CF",
  },
  {
    id: "combo-pareja",
    slug: "combo-pareja",
    name: { es: "Combo Pareja", en: "Couple Combo" },
    description: {
      es: "Dos platos a elegir, dos bebidas y un postre para compartir.",
      en: "Two mains of your choice, two drinks and a dessert to share.",
    },
    priceUsdCents: 1690,
    category: "platos",
    kind: "combo",
    tint: "from-[#f6e3cf] to-[#e9c9a4]",
    monogram: "CP",
  },
  {
    id: "pollo-asado",
    slug: "pollo-asado",
    name: { es: "Pollo asado entero", en: "Whole roast chicken" },
    description: {
      es: "Adobado 12 horas, horneado lento y servido con su jugo.",
      en: "Marinated for 12 hours, slow roasted and served with its juices.",
    },
    priceUsdCents: 1250,
    category: "platos",
    kind: "product",
    tint: "from-[#f3d6c0] to-[#dfa878]",
    monogram: "PA",
  },
  {
    id: "arroz-con-pollo",
    slug: "arroz-con-pollo",
    name: { es: "Arroz con pollo", en: "Chicken rice" },
    description: {
      es: "Porción generosa, con vegetales de temporada.",
      en: "Generous portion with seasonal vegetables.",
    },
    priceUsdCents: 890,
    category: "platos",
    kind: "product",
    tint: "from-[#f2e2c8] to-[#dcc08d]",
    monogram: "AP",
  },
  {
    id: "refresco-15",
    slug: "refresco-1-5",
    name: { es: "Refresco 1.5 L", en: "Soda 1.5 L" },
    description: { es: "Bien frío, de nevera.", en: "Ice cold, straight from the fridge." },
    priceUsdCents: 250,
    category: "bebidas",
    kind: "product",
    tint: "from-[#dce8dc] to-[#b7cfb8]",
    monogram: "15",
  },
  {
    id: "flan-coco",
    slug: "flan-de-coco",
    name: { es: "Flan de coco", en: "Coconut flan" },
    description: {
      es: "Casero, con caramelo oscuro y coco rallado.",
      en: "Homemade, with dark caramel and shredded coconut.",
    },
    priceUsdCents: 380,
    category: "dulces",
    kind: "product",
    tint: "from-[#f5e6cf] to-[#e3c79b]",
    monogram: "FC",
  },
];

export const ZONES = [
  { name: "Centro", feeUsdCents: 150 },
  { name: "Vedado", feeUsdCents: 200 },
  { name: "Miramar", feeUsdCents: 250 },
  { name: "Alamar", feeUsdCents: 300 },
];

export const SUPPORTED_CURRENCIES: CurrencyCode[] = [
  "USD",
  "MXN",
  "EUR",
  "BRL",
  "UYU",
  "GBP",
];
