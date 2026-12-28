import test from "node:test";
import assert from "node:assert/strict";
import { photoRequest } from "../lib/photos.ts";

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
