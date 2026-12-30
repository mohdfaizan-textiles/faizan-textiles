import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import type { D1Database } from "@cloudflare/workers-types";
import type { ConfiguredStorage } from "./configured-photos";

type StorageEnv = { DB: D1Database; PEPPER?: string };

function encryptionKey(pepper?: string) {
  if (!pepper || pepper.length < 32) throw new Error("Admin secret is missing");
  return createHmac("sha256", pepper).update("faizan-textiles:photo-storage:v1").digest();
}

export async function savePhotoStorage(env: StorageEnv, settings: ConfiguredStorage) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(env.PEPPER), nonce);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(settings), "utf8"), cipher.final()]);
  const payload = Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString("base64");
  await env.DB.prepare(
    "INSERT INTO photo_storage (id, encrypted_settings) VALUES (1, ?) " +
    "ON CONFLICT(id) DO UPDATE SET encrypted_settings=excluded.encrypted_settings",
  ).bind(payload).run();
}

export async function savedPhotoStorage(env: StorageEnv): Promise<ConfiguredStorage | null> {
  const row = await env.DB.prepare("SELECT encrypted_settings FROM photo_storage WHERE id=1")
    .first<{ encrypted_settings: string }>();
  if (!row) return null;

  const payload = Buffer.from(row.encrypted_settings, "base64");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(env.PEPPER), payload.subarray(0, 12));
  decipher.setAuthTag(payload.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]).toString("utf8"));
}
