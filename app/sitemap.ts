import { env, products } from "@/lib/db";
import { nav } from "@/lib/pages";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  return Object.keys(nav(await products())).map((p) => ({
    url: env().SITE_URL + "/" + p,
  }));
}
