import { env, products } from "@/lib/db";
import { nav } from "@/lib/pages";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  const origin = env().SITE_URL;
  const list = await products();
  const images = new Map(
    list.map((p) => ["product/" + p.slug, p.images.map((src) => origin + src)]),
  );
  return Object.keys(nav(list)).map((path) => ({
    url: origin + "/" + path,
    images: images.get(path),
  }));
}
