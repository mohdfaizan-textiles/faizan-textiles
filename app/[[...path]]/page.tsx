import { cache } from "react";
import { notFound } from "next/navigation";
import { env, products } from "@/lib/db";
import { nav } from "@/lib/pages";
import { categories, collectionNotes, phone, slugify } from "@/lib/shop";
import Store from "../store";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ path?: string[] }> };
const brand = "Faizan Textile";
const descriptions: Record<string, string> = {
  "": "Source gamchas, towels, lungis and stoles in bulk from Faizan Textile. Explore collections and request wholesale prices by quantity on WhatsApp.",
  products:
    "Browse the Faizan Textile wholesale catalogue. Compare designs, materials and minimum quantities for gamchas, towels, lungis and stoles.",
  wholesale:
    "Request wholesale textile prices from Faizan Textile. Share your quantities, colours and delivery city to discuss packing and freight on WhatsApp.",
  contact:
    "Call or message Faizan Textile about wholesale pricing, current designs, minimum orders, delivery charges and pack sizes.",
  about:
    "Learn how Faizan Textile supplies retailers with gamchas, towels, lungis and stoles and how to place a wholesale enquiry.",
  privacy:
    "How Faizan Textile uses your wholesale enquiry details and how to request access, corrections or deletion.",
  terms:
    "Review the Faizan Textile wholesale terms for stock confirmation, pricing, shipping, payment and returns.",
};

const load = cache(async (path: string) => {
  const list = await products();
  const pages = nav(list);
  if (!Object.hasOwn(pages, path)) notFound();
  const item = list.find((p) => path === "product/" + p.slug);
  const category = [...categories, ...list.map((p) => p.category)].find(
    (c) => path === "products/" + slugify(c),
  );
  const selection = category
    ? list.filter((p) => p.category === category)
    : list;
  const origin = env().SITE_URL;
  const url = origin + "/" + path;
  const title = item
    ? item.name + " Wholesale | " + brand
    : path === "about"
      ? pages[path]
      : pages[path] + " | " + brand;
  const description = item
    ? item.description ||
      item.name +
        " from Faizan Textile. Minimum order " +
        item.moq +
        " pieces. Request wholesale pricing and available colours."
    : category
      ? collectionNotes[category]?.[0] ||
        "Browse " +
          category +
          " and request wholesale prices from Faizan Textile."
      : descriptions[path];
  const categoryIndex = categories.indexOf(category || "");
  const cover =
    categoryIndex >= 0
      ? "/weave-" + categoryIndex + ".webp"
      : selection[0]?.images[0];
  const image =
    origin +
    (item?.images[0] || (category && cover) || "/collection-social.jpg");
  return {
    list,
    item,
    origin,
    url,
    title,
    description,
    image,
    category,
    selection,
  };
});

export async function generateMetadata({ params }: Props) {
  const { url, title, description, image } = await load(
    (await params).path?.join("/") || "",
  );
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      siteName: brand,
      locale: "en_IN",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
    robots: {
      index: !url.startsWith("http://localhost"),
      "max-image-preview": "large",
    },
  };
}

export default async function Page({ params }: Props) {
  const path = (await params).path?.join("/") || "";
  const {
    list,
    item,
    origin,
    url,
    title,
    description,
    image,
    category,
    selection,
  } = await load(path);
  const organization = {
    "@type": "Organization",
    "@id": origin + "/#company",
    name: brand,
    url: origin + "/",
    telephone: "+" + phone,
    logo: origin + "/monogram.png",
  };
  const graph: object[] = [
    organization,
    {
      "@type": "WebSite",
      "@id": origin + "/#website",
      name: brand,
      url: origin + "/",
      publisher: { "@id": organization["@id"] },
    },
  ];
  if (item) {
    graph.push({
      "@type": "Product",
      name: item.name,
      sku: item.code,
      category: item.category,
      description,
      url,
      image: item.images.map((src) => origin + src),
      material: item.material || undefined,
      color: item.colours || undefined,
      size: item.size || undefined,
    });
  } else if (category || path === "products") {
    graph.push({
      "@type": "CollectionPage",
      name: title,
      description,
      image,
      url,
      mainEntity: selection.length
        ? {
            "@type": "ItemList",
            itemListElement: selection.map((p, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: p.name,
              url: origin + "/product/" + p.slug,
            })),
          }
        : undefined,
    });
  }
  if (path) {
    const crumbs = [["Home", origin + "/"]];
    if (item || category) crumbs.push(["Products", origin + "/products"]);
    if (item)
      crumbs.push([
        item.category,
        origin + "/products/" + slugify(item.category),
      ]);
    crumbs.push([item?.name || category || title.split(" | ")[0], url]);
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map(([name, href], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: href,
      })),
    });
  }
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": graph,
          }).replace(/</g, "\\u003c"),
        }}
      />
      <Store list={list} path={path} />
    </>
  );
}
