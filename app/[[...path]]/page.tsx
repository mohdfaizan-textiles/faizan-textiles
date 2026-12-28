import { cache } from "react";
import { notFound } from "next/navigation";
import { env, products } from "@/lib/db";
import { nav } from "@/lib/pages";
import Store from "../store";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ path?: string[] }> };
const load = cache(async (path: string) => {
  const list = await products();
  const pages = nav(list);
  if (!Object.hasOwn(pages, path)) notFound();
  const item = list.find((p) => path === "product/" + p.slug);
  const url = env().SITE_URL + "/" + path;
  const title = pages[path] + " | Faizan Textile";
  const description =
    item?.description ||
    "Browse gamchas, towels, lungis and stoles for your shop. Request bulk pricing, colour options and delivery details from Faizan Textile on WhatsApp.";
  const image = env().SITE_URL + (item?.images[0] || "/hero.webp");
  return { list, item, url, title, description, image };
});
export async function generateMetadata({ params }: Props) {
  const { url, title, description, image } = await load(
    (await params).path?.join("/") || "",
  );
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, images: [image] },
    robots: { index: !url.startsWith("http://localhost") },
  };
}
export default async function Page({ params }: Props) {
  const path = (await params).path?.join("/") || "";
  const { list, item, url, description, image } = await load(path);
  const data = item
    ? {
        "@type": "Product",
        name: item.name,
        sku: item.code,
        description,
        image,
        url,
        material: item.material,
      }
    : {
        "@type": "Organization",
        name: "Faizan Textile",
        url: env().SITE_URL,
        telephone: "+917985563189",
        logo: env().SITE_URL + "/mark.svg",
      };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            ...data,
          }).replace(/</g, "\\u003c"),
        }}
      />
      <Store list={list} path={path} />
    </>
  );
}
