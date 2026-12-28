import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
const state = ".wrangler/tests/" + randomUUID();
const baseURL = "http://127.0.0.1:3199";
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 60000,
  webServer: {
    command:
      "wrangler d1 migrations apply DB --local --persist-to " +
      state +
      " && wrangler d1 execute DB --local --file=scripts/demo.sql --persist-to " +
      state +
      " && wrangler dev --ip 127.0.0.1 --port 3199 --persist-to " +
      state,
    url: baseURL,
    timeout: 120000,
    reuseExistingServer: false,
    stdout: "ignore",
  },
  use: { baseURL, launchOptions: { executablePath: process.env.CHROME_BIN } },
});
