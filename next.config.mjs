import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
if (process.env.NODE_ENV === "development") initOpenNextCloudflareForDev();
export default {
  poweredByHeader: false,
  devIndicators: false,
  images: { unoptimized: true },
  async redirects() {
    return ["sayn-stole", "syan-stole"].map((slug) => ({
      source: "/products/" + slug,
      destination: "/products/ryan-stole",
      permanent: true,
    }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'; img-src 'self' data: blob:",
          },
        ],
      },
    ];
  },
};
