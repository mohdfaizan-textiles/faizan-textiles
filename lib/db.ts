import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import type { StorageSettings } from "./photos";
import { categoryName, type Product } from "./shop";
declare global {
  interface CloudflareEnv extends StorageSettings {
    DB: D1Database;
    PHOTOS?: R2Bucket;
    PEPPER?: string;
    SETUP_KEY?: string;
    SITE_URL: string;
  }
}
export const env = () => getCloudflareContext().env;
export async function products(all = false): Promise<Product[]> {
  const rows = await env()
    .DB.prepare(
      "SELECT data FROM products " +
        (all ? "" : "WHERE published=1 ") +
        "ORDER BY updated DESC",
    )
    .all<{ data: string }>();
  return rows.results.map((r) => {
    const product: Product = JSON.parse(r.data);
    product.category = categoryName(product.category);
    return product;
  });
}
