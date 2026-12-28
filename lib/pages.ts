import { categories, slugify, type Product } from "./shop";
export const routes: Record<string, string> = {
  "": "Wholesale Gamchas, Towels, Lungis & Stoles",
  products: "Wholesale Catalogue",
  wholesale: "Wholesale Enquiry",
  about: "About Faizan Textile",
  contact: "Contact Us",
  privacy: "Privacy Policy",
  terms: "Wholesale Terms",
};
export function nav(list: Product[]) {
  const cats = [...new Set([...categories, ...list.map((p) => p.category)])];
  return {
    ...routes,
    ...Object.fromEntries(
      cats.map((c) => ["products/" + slugify(c), c + " Wholesale"]),
    ),
    ...Object.fromEntries(list.map((p) => ["product/" + p.slug, p.name])),
  };
}
