import { env } from "@/lib/db";
export const dynamic = "force-dynamic";
export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap: env().SITE_URL + "/sitemap.xml",
  };
}
