import { isIP } from "node:net";
import { AwsClient } from "aws4fetch";

export type ConfiguredStorage = {
  AWS_ENDPOINT_URL_S3: string;
  AWS_ACCESS_KEY_ID: string;
  AWS_SECRET_ACCESS_KEY: string;
  AWS_REGION: string;
  AWS_S3_BUCKET: string;
};

export function storageEndpoint(value: string) {
  const url = new URL(value);
  if (
    url.protocol !== "https:" || url.username || url.password || url.port ||
    url.pathname !== "/" || url.search || url.hash ||
    isIP(url.hostname) || !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i.test(url.hostname) ||
    /\.(?:local|localhost|internal|test|invalid|example)$/i.test(url.hostname)
  ) throw new Error("Use a public HTTPS S3 endpoint without a bucket or path");
  return url;
}

function signedStorage(settings: ConfiguredStorage, retries = 2) {
  const endpoint = storageEndpoint(settings.AWS_ENDPOINT_URL_S3);
  const client = new AwsClient({
    accessKeyId: settings.AWS_ACCESS_KEY_ID,
    secretAccessKey: settings.AWS_SECRET_ACCESS_KEY,
    region: settings.AWS_REGION,
    service: "s3",
    retries,
  });
  return (path: string, init: RequestInit) => client.fetch(
    new URL("/" + settings.AWS_S3_BUCKET + path, endpoint),
    {
      ...init,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    },
  );
}

export async function checkPhotoStorage(settings: ConfiguredStorage) {
  const request = signedStorage(settings, 0);
  return (await request("", { method: "HEAD" })).ok;
}

export async function configuredPhotoRequest(settings: ConfiguredStorage, key: string, body?: Uint8Array<ArrayBuffer>) {
  if (!/^[a-f0-9-]{36}\.webp$/.test(key)) throw new Error("Invalid photo key");
  return signedStorage(settings)("/" + key, {
    method: body ? "PUT" : "GET",
    headers: body ? { "Content-Type": "image/webp" } : {},
    body,
  });
}
