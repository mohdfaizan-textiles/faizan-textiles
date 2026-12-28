import { env } from "@/lib/db";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  const file =
    /^[a-f0-9-]{36}\.webp$/.test(key) && (await env().PHOTOS.get(key));
  if (!file) return new Response(null, { status: 404 });
  return new Response(file.body as unknown as ReadableStream, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public,max-age=31536000,immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
