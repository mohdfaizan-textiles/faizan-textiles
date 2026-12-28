import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  copyFileSync,
  readFileSync,
  existsSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

test("production configuration is isolated, normalized and fails closed", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "ft-config-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  copyFileSync("wrangler.json", join(cwd, "wrangler.json"));
  const file = join(cwd, "wrangler.live.json");
  const run = (id, site) =>
    spawnSync(
      process.execPath,
      [fileURLToPath(new URL("./check-live.mjs", import.meta.url))],
      {
        cwd,
        env: {
          ...process.env,
          D1_DATABASE_ID: id,
          SITE_URL: site,
          PEPPER: "never-copy-me",
        },
      },
    );
  assert.equal(run(undefined, undefined).status, 0);
  const live = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(live.vars.SITE_URL, "https://faizan-textiles.mohdfaizan45478.workers.dev");
  assert.equal(live.r2_buckets, undefined);
  assert.equal(live.name, "faizan-textiles");
  assert.equal(live.services[0].service, live.name);
  const id = "12345678-1234-1234-1234-123456789abc";
  assert.equal(run(id, "https://example.org/").status, 0);
  const text = readFileSync(file, "utf8");
  const config = JSON.parse(text);
  assert.equal(config.vars.SITE_URL, "https://example.org");
  assert.equal(config.d1_databases[0].database_id, id);
  assert(!text.includes("never-copy-me"));
  for (const [db, url] of [
    [id, "http://localhost:3000"],
    [id, "https://example.org/path"],
    ["invalid", "https://example.org"],
    ["00000000-0000-0000-0000-000000000000", "https://example.org"],
  ]) {
    assert.equal(run(db, url).status, 1);
    assert(!existsSync(file));
  }
  assert.equal(
    readFileSync(join(cwd, "wrangler.json"), "utf8"),
    readFileSync("wrangler.json", "utf8"),
  );
});
