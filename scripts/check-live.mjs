import { readFileSync, writeFileSync, rmSync } from "node:fs";

const output = "wrangler.live.json";
rmSync(output, { force: true });
const config = JSON.parse(readFileSync("wrangler.json", "utf8"));
const db = config.d1_databases.find((binding) => binding.binding === "DB");
const id = (process.env.D1_DATABASE_ID ?? db.database_id).trim();
if (
  !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id) ||
  /^0+$/.test(id.replaceAll("-", ""))
) {
  throw Error(
    "Set D1_DATABASE_ID to the UUID of your Cloudflare D1 database in Build variables.",
  );
}
const site = process.env.SITE_URL?.trim() || "https://faizan-textiles.mohdfaizan45478.workers.dev";
if (
  !/^https:\/\/[a-z0-9.-]+\/?$/i.test(site) ||
  !URL.canParse(site) ||
  !new URL(site).hostname.includes(".")
) {
  throw Error(
    "Set SITE_URL to the production HTTPS origin without a path in Build variables.",
  );
}
// PHOTOS is an offline emulator only. Production uses Neon via Worker secrets.
delete config.r2_buckets;
db.database_id = id;
config.vars.SITE_URL = new URL(site).origin;
config.d1_databases[0].migrations_dir = "migrations";
writeFileSync(output, JSON.stringify(config, null, 2) + "\n");
