import test from "node:test";
import assert from "node:assert/strict";
import { photoRequest } from "../lib/photos.ts";
import { checkPhotoStorage, configuredPhotoRequest } from "../lib/configured-photos.ts";
import { savedPhotoStorage, savePhotoStorage } from "../lib/photo-storage.ts";

test("Neon path-style signed requests with mocked transport", async (t) => {
  const settings = {
    AWS_ENDPOINT_URL_S3: "https://br-test.storage.c-10.us-east-2.aws.neon.tech",
    AWS_ACCESS_KEY_ID: "test-only",
    AWS_SECRET_ACCESS_KEY: "dummy-test-only",
    AWS_REGION: "us-east-2",
  };
  const key = crypto.randomUUID() + ".webp";
  const requests = [];
  t.mock.method(globalThis, "fetch", async request => {
    requests.push(request);
    return new Response(null, {status: 200});
  });
  await photoRequest(settings, key, new Uint8Array([1,2,3]));
  await photoRequest(settings, key);
  assert.deepEqual(requests.map(r=>r.method), ["PUT","GET"]);
  for (const request of requests) {
    assert.equal(request.url, settings.AWS_ENDPOINT_URL_S3 + "/faizan-textile-photos/" + key);
    assert.match(request.headers.get("authorization"), /us-east-2\/s3\/aws4_request/);
    assert.equal(request.redirect, "error");
  }
  assert.deepEqual([...new Uint8Array(await requests[0].arrayBuffer())], [1,2,3]);
  await assert.rejects(photoRequest({...settings,AWS_SECRET_ACCESS_KEY:""}, key));
  await assert.rejects(photoRequest({...settings,AWS_ENDPOINT_URL_S3:"https://example.org"},key));
  assert.equal(requests.length, 2);
  await photoRequest({AWS_SECRET_ACCESS_KEY: "mock-only"}, key);
  assert.equal(new URL(requests[2].url).hostname, "br-morning-firefly-bne1xy74.storage.c-10.us-east-2.aws.neon.tech");
  assert.match(requests[2].headers.get("authorization"), /us-east-2\/s3\/aws4_request/);
  await assert.rejects(photoRequest({}, key));
});

test("signs requests to a configured bucket and does not follow redirects", async (t) => {
  const settings = {
    AWS_ENDPOINT_URL_S3: "https://s3.example.org",
    AWS_ACCESS_KEY_ID: "test-only",
    AWS_SECRET_ACCESS_KEY: "dummy-test-only",
    AWS_REGION: "auto",
    AWS_S3_BUCKET: "product-photos",
  };
  const requests = [];
  t.mock.method(globalThis, "fetch", async (request) => {
    requests.push(request);
    assert.equal(request.redirect, "manual");
    assert.match(request.headers.get("authorization"), /auto\/s3\/aws4_request/);
    return new Response(null, { status: 200 });
  });
  assert.equal(await checkPhotoStorage(settings), true);
  await assert.rejects(checkPhotoStorage({ ...settings, AWS_ENDPOINT_URL_S3: "https://s3.example.org/bucket" }));
  const key = crypto.randomUUID() + ".webp";
  await configuredPhotoRequest(settings, key, new Uint8Array([1, 2, 3]));
  await configuredPhotoRequest(settings, key);
  assert.deepEqual(requests.map((request) => [request.method, request.url]), [
    ["HEAD", "https://s3.example.org/product-photos"],
    ["PUT", "https://s3.example.org/product-photos/" + key],
    ["GET", "https://s3.example.org/product-photos/" + key],
  ]);
});

test("stores encrypted settings and fails closed with the wrong pepper", async () => {
  let row;
  const env = {
    PEPPER: "a".repeat(64),
    DB: {
      prepare() {
        return {
          first: async () => row ?? null,
          bind: (payload) => ({
            run: async () => { row = { encrypted_settings: payload }; },
          }),
        };
      },
    },
  };
  const settings = { AWS_SECRET_ACCESS_KEY: "dummy-secret-for-test", AWS_REGION: "auto" };
  assert.equal(await savedPhotoStorage(env), null);
  await savePhotoStorage(env, settings);
  const firstPayload = row.encrypted_settings;
  assert.ok(!Buffer.from(firstPayload, "base64").includes(settings.AWS_SECRET_ACCESS_KEY));
  assert.deepEqual(await savedPhotoStorage(env), settings);
  await savePhotoStorage(env, settings);
  assert.notEqual(row.encrypted_settings, firstPayload);
  await assert.rejects(savedPhotoStorage({ ...env, PEPPER: "b".repeat(64) }));
});
