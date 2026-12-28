import { photoRequest } from "@/lib/photos";
import { env } from "@/lib/db";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!/^[a-f0-9-]{36}\.webp$/.test(key)) return new Response(null, { status: 404 });
  const settings = env();
  const file = settings.SITE_URL.startsWith("http://localhost:") && settings.PHOTOS
    ? await settings.PHOTOS.get(key)
    : await photoRequest(settings, key).catch(() => new Response(null, { status: 502 }));
  if (!file || (file instanceof Response && file.status === 404))
    return new Response(null, { status: 404 });
  if (file instanceof Response && !file.ok)
    return new Response(null, { status: 502 });
  return new Response(file.body as unknown as ReadableStream, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public,max-age=31536000,immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
