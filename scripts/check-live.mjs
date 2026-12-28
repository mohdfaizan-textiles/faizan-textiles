import { readFileSync } from "node:fs";
const cfg = JSON.parse(readFileSync("wrangler.json", "utf8"));
if (
  cfg.d1_databases[0].database_id.startsWith("00000000-0000") ||
  !/^https:\/\/[^/]+$/.test(cfg.vars.SITE_URL)
)
  throw Error(
    "Set the remote D1 ID and canonical HTTPS origin in wrangler.json first.",
  );
