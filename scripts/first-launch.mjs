import "./check-live.mjs";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const secret = () => randomBytes(32).toString("hex");
const filename = ".env.first-launch.json";
writeFileSync(
  filename,
  JSON.stringify({ SETUP_KEY: secret(), PEPPER: secret() }, null, 2),
  { flag: "wx", mode: 0o600 },
);
console.log(
  "Created private first-launch secrets. Open .env.first-launch.json locally and store both values securely. Do not share or commit this file.",
);
