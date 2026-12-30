import { photoRequest } from "@/lib/photos";
import { checkPhotoStorage, configuredPhotoRequest, storageEndpoint } from "@/lib/configured-photos";
import { savedPhotoStorage, savePhotoStorage } from "@/lib/photo-storage";
import { NextRequest, NextResponse } from "next/server";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env, products } from "@/lib/db";
import { states, wa, slugify, type Details } from "@/lib/shop";
import { z } from "zod";
const field = z.string().trim().max(100);
const name = field.min(1);
const qty = z.number().int().min(1).max(999999);
const schema = z.object({
  id: z.string().regex(/^(demo[0-3]|[a-f0-9-]{36})$/),
  slug: z
    .string()
    .max(120)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  code: name,
  name,
  category: name,
  images: z
    .array(
      z.string().regex(/^\/(weave-[0-3]\.webp|media\/[a-f0-9-]{36}\.webp)$/),
    )
    .min(1)
    .max(6),
  material: field,
  colours: field,
  size: field,
  pack: field,
  price: field,
  description: z.string().trim().max(2000),
  moq: qty,
  featured: z.boolean(),
  available: z.boolean(),
  published: z.boolean(),
});
const enquiry = z.object({
  name,
  business: field,
  phone: z.string().regex(/^[6-9]\d{9}$/),
  city: name,
  state: name,
  note: z.string().trim().max(500),
  consent: z.literal(true),
  items: z.array(z.object({ id: name, qty })).max(24),
});
const storage = z.object({
  AWS_ENDPOINT_URL_S3: z.string().trim().min(1).max(500),
  AWS_ACCESS_KEY_ID: z.string().trim().min(1).max(512),
  AWS_SECRET_ACCESS_KEY: z.string().trim().min(1).max(512),
  AWS_REGION: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{1,62}$/i),
  AWS_S3_BUCKET: z.string().trim().regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/).refine((bucket) => !bucket.includes("..")),
});
const reply = (data: unknown = {}, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
const fail = (error: string, status = 400) => reply({ error }, status);
const denied = () =>
  fail("Access denied. Check your credentials or sign in again.", 401);
const same = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const hex = z.string().regex(/^[a-f0-9]{64}$/);
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) {
  const { action } = await params;
  const settings = env();
  const { DB, PHOTOS, SITE_URL, SETUP_KEY, PEPPER } = settings;
  const origin = req.headers.get("origin");
  const local = SITE_URL.startsWith("http://localhost:");
  if (
    req.headers.get("x-shop") !== "ft" ||
    !origin ||
    (origin !== SITE_URL &&
      !(local && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)))
  )
    return fail("Invalid origin", 403);
  const size = Number(req.headers.get("content-length") || 0);
  if (size > (action === "upload" ? 3000000 : 24000))
    return fail("File or request too large", 413);
  const now = Date.now();
  const session = local ? "ft_session" : "__Host-ft_session";
  const cookie = req.cookies.get(session)?.value || "";
  const ip = req.headers.get("cf-connecting-ip") || "local";
  async function limit(scope: string, max: number) {
    const key = scope + ":" + ip + ":" + Math.floor(now / 600000);
    const [, , r] = await DB.batch([
      DB.prepare("DELETE FROM limits WHERE expires < ?").bind(now),
      DB.prepare("DELETE FROM sessions WHERE expires < ?").bind(now),
      DB.prepare(
        "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits",
      ).bind(key, now + 600000),
    ]);
    return Number((r.results[0] as { hits: number }).hits) > max;
  }
  try {
    const b = action === "upload" ? {} : await req.json();
    if (!b || typeof b !== "object") return fail("Invalid input");
    if (action === "enquire") {
      if (await limit("quote", 12))
        return fail("Too many requests. Please try again in 10 minutes.", 429);
      const input = enquiry.parse(b);
      const list = await products();
      const items: Details["items"] = [];
      for (const line of input.items) {
        const p = list.find((p) => p.id === line.id);
        if (!p?.available || line.qty < p.moq)
          return fail(
            "Product or minimum quantity changed. Refresh your selection.",
          );
        items.push({ code: p.code, name: p.name, qty: line.qty });
      }
      const details = { ...input, items };
      const id = crypto.randomUUID();
      const summary = [
        "Hello Faizan Textile, please share wholesale rates and availability.",
        ...items.map((p) => p.code + " • " + p.name + " × " + p.qty + " pcs"),
        input.name,
        input.business,
        input.city + ", " + input.state,
        input.phone,
        input.note,
        "Ref: " + id.slice(0, 8),
      ]
        .filter(Boolean)
        .join("\n");
      await DB.prepare(
        "INSERT INTO enquiries(id,created,details) VALUES(?,?,?)",
      )
        .bind(id, now, JSON.stringify(details))
        .run();
      return reply({ url: wa + "?text=" + encodeURIComponent(summary) });
    }
    if (!PEPPER || PEPPER.length < 32)
      return fail("Admin secret is missing", 503);
    const mac = (s: string) =>
      createHmac("sha256", PEPPER).update(s).digest("hex");
    const auth = () =>
      DB.prepare("SELECT * FROM admin WHERE id=1").first<{
        salt: string;
        verifier: string;
      }>();
    if (action === "challenge") {
      const user = await auth();
      return reply({ setup: !user, salt: user?.salt || mac("initial-salt") });
    }
    if (action === "login") {
      if (await limit("login", 8))
        return fail("Too many attempts. Retry in 10 minutes.", 429);
      const user = await auth();
      if (b.username !== "admin") return denied();
      const verifier = mac("password:" + hex.parse(b.proof));
      if (!user) {
        if (
          !SETUP_KEY ||
          SETUP_KEY.length < 32 ||
          typeof b.key !== "string" ||
          !same(mac("activate:" + b.key), mac("activate:" + SETUP_KEY)) ||
          b.temporary !== "admin123"
        )
          return denied();
        const result = await DB.prepare(
          "INSERT OR IGNORE INTO admin VALUES(1,?,?)",
        )
          .bind(verifier, mac("initial-salt"))
          .run();
        if (!result.meta.changes) return denied();
      } else if (!same(verifier, user.verifier)) return denied();
      const token = randomBytes(32).toString("hex");
      await DB.prepare("INSERT INTO sessions VALUES(?,?)")
        .bind(mac("session:" + token), now + 28800000)
        .run();
      const res = reply();
      res.cookies.set(session, token, {
        httpOnly: true,
        secure: !local,
        sameSite: "strict",
        maxAge: 28800,
        path: "/",
      });
      return res;
    }
    const token = mac("session:" + cookie);
    if (
      !cookie ||
      !(await DB.prepare(
        "SELECT token FROM sessions WHERE token=? AND expires>?",
      )
        .bind(token, now)
        .first())
    )
      return denied();
    if (action === "logout") {
      await DB.prepare("DELETE FROM sessions WHERE token=?").bind(token).run();
      const res = reply();
      res.cookies.set(session, "", {
        maxAge: 0,
        path: "/",
        secure: !local,
        httpOnly: true,
      });
      return res;
    }
    if (action === "password") {
      if (await limit("password", 8)) return denied();
      const user = await auth();
      if (
        !user ||
        !same(user.verifier, mac("password:" + hex.parse(b.current)))
      )
        return denied();
      await DB.batch([
        DB.prepare(
          "UPDATE admin SET salt=?,verifier=? WHERE id=1 AND verifier=?",
        ).bind(
          hex.parse(b.salt),
          mac("password:" + hex.parse(b.proof)),
          user.verifier,
        ),
        DB.prepare("DELETE FROM sessions"),
      ]);
      return reply();
    }
    if (action === "dashboard") {
      const leads = await DB.prepare(
        "SELECT * FROM enquiries ORDER BY created DESC LIMIT 500",
      ).all<{ details: string }>();
      return reply({
        products: await products(true),
        leads: leads.results.map((l) => ({
          ...l,
          details: JSON.parse(l.details),
        })),
      });
    }
    if (action === "storage") {
      if (local && PHOTOS) return fail("Local preview uses its own photo bucket.", 409);
      const parsed = storage.safeParse(b);
      if (!parsed.success) return fail("Enter the S3 endpoint, bucket, region and both keys.");
      const input = parsed.data;
      let endpoint;
      try {
        endpoint = storageEndpoint(input.AWS_ENDPOINT_URL_S3);
        if (endpoint.origin === SITE_URL) return fail("Use the S3 provider’s endpoint.");
      } catch {
        return fail("Use a public HTTPS S3 endpoint without a bucket or path.");
      }
      input.AWS_ENDPOINT_URL_S3 = endpoint.origin;
      if (!(await checkPhotoStorage(input).catch(() => false)))
        return fail("Bucket check failed. Verify the S3 details and ListBucket permission.", 422);
      await savePhotoStorage(settings, input);
      return reply();
    }
    if (action === "upload") {
      const bytes = new Uint8Array(await req.arrayBuffer());
      if (
        bytes.length > 3000000 ||
        bytes.length < 24 ||
        req.headers.get("content-type") !== "image/webp" ||
        Buffer.from(bytes.slice(0, 4)).toString() !== "RIFF" ||
        Buffer.from(bytes.slice(8, 15)).toString() !== "WEBPVP8"
      )
        return fail("Upload a valid WebP image under 3 MB.");
      const key = crypto.randomUUID() + ".webp";
      if (local && PHOTOS) {
        await PHOTOS.put(key, bytes, { httpMetadata: { contentType: "image/webp" } });
      } else {
        const uploaded = await savedPhotoStorage(settings)
          .then((saved) => saved ? configuredPhotoRequest(saved, key, bytes) : photoRequest(settings, key, bytes))
          .catch(() => null);
        if (!uploaded?.ok)
          return fail("Photo upload failed. Check Storage settings and the bucket’s write permission.", 502);
      }
      return reply({ url: "/media/" + key });
    }
    if (action === "save") {
      const p = schema.parse(b);
      if (!slugify(p.category))
        return fail("Use an English category for the URL.");
      await DB.prepare(
        "INSERT INTO products VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET code=excluded.code,slug=excluded.slug,published=excluded.published,data=excluded.data,updated=excluded.updated",
      )
        .bind(p.id, p.code, p.slug, Number(p.published), JSON.stringify(p), now)
        .run();
      return reply();
    }
    if (action === "status") {
      await DB.prepare("UPDATE enquiries SET status=? WHERE id=?")
        .bind(z.enum(states).parse(b.status), name.parse(b.id))
        .run();
      return reply();
    }
    if (action === "delete-lead") {
      await DB.prepare("DELETE FROM enquiries WHERE id=?")
        .bind(name.parse(b.id))
        .run();
      return reply();
    }
    return fail("Unknown action", 404);
  } catch (e) {
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return fail("Check the required fields, quantities and phone number.");
    if (String(e).includes("UNIQUE"))
      return fail("Product code or URL already in use.", 409);
    return fail("Unable to complete request. Try again.", 500);
  }
}
