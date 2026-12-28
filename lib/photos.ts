import { AwsClient } from "aws4fetch";

export type StorageSettings = {
  AWS_ENDPOINT_URL_S3?: string;
  AWS_ACCESS_KEY_ID?: string;
  AWS_SECRET_ACCESS_KEY?: string;
  AWS_REGION?: string;
  AWS_S3_BUCKET?: string;
};

export async function photoRequest(settings: StorageSettings, key: string, body?: Uint8Array<ArrayBuffer>) {
  const endpoint = settings.AWS_ENDPOINT_URL_S3?.trim() ||
    "https://br-morning-firefly-bne1xy74.storage.c-10.us-east-2.aws.neon.tech";
  const accessKeyId = settings.AWS_ACCESS_KEY_ID?.trim() ||
    "nak_live_4211936d438a49788087c2e2fb14f9f8";
  const secretAccessKey = settings.AWS_SECRET_ACCESS_KEY?.trim();
  const region = settings.AWS_REGION?.trim() || "us-east-2";
  const bucket = settings.AWS_S3_BUCKET?.trim() || "faizan-textile-photos";
  if (!endpoint || !accessKeyId || !secretAccessKey ||
      !/^https:\/\/[a-z0-9.-]+\.storage\.[a-z0-9.-]+\.neon\.tech\/?$/i.test(endpoint) ||
      !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) ||
      !/^[a-f0-9-]{36}\.webp$/.test(key)) {
    throw new Error("Invalid photo storage configuration");
  }
  const client = new AwsClient({accessKeyId,secretAccessKey,region,service:"s3",retries:2});
  const url = new URL("/" + bucket + "/" + key, endpoint);
  return client.fetch(url, {
    method: body ? "PUT" : "GET",
    headers: body ? {"Content-Type":"image/webp"} : {},
    body,
    redirect:"error",
    cache:"no-store",
    signal: AbortSignal.timeout(15000),
  });
}
