import { existsSync, writeFileSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (!existsSync(".dev.vars")) {
  const random = () => randomBytes(32).toString("hex");
  writeFileSync(
    ".dev.vars",
    "SETUP_KEY=" + random() + "\nPEPPER=" + random() + "\n",
    { mode: 0o600 },
  );
}
console.log(
  "Private LOCAL admin activation key (also in .dev.vars):",
  readFileSync(".dev.vars", "utf8").match(/^SETUP_KEY=(.*)$/m)?.[1],
);
