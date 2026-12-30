import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const key =
  readFileSync(".dev.vars", "utf8").match(/^SETUP_KEY=(.*)$/m)?.[1] || "";
const pass = randomBytes(22).toString("hex");
test("Buyer journey, WhatsApp payload, SEO and responsive layout", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByText("woven with care.")).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.getByText("बढ़िया कपड़े,", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "English" }).click();
  await page.getByText("Explore Products").click();
  await page.getByLabel("Add Red Check Gamcha").click();
  await page.getByLabel("Quantity Red Check Gamcha").fill("100");
  await page.getByLabel("Close", { exact: true }).click();
  await page.getByLabel("Add Indigo Check Lungi").click();
  await page.getByText("Continue to enquiry").click();
  await page.getByLabel("Full name").fill("Test Retailer");
  await page.getByLabel("Mobile number").fill("9000000000");
  await page.getByLabel("City").fill("Lucknow");
  await page.getByLabel("State").fill("UP");
  await page.getByRole("checkbox").check();
  await page.getByText("Save & continue to WhatsApp").click();
  const chat = page.getByRole("link", { name: "Open WhatsApp" });
  await expect(chat).toBeVisible();
  const u = new URL((await chat.getAttribute("href"))!);
  expect(u.origin + u.pathname).toBe("https://wa.me/917985563189");
  expect(u.searchParams.get("text")).toContain("Red Check Gamcha × 100");
  expect(u.searchParams.get("text")).toContain("Indigo Check Lungi × 12");
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).toContain("/product/red-check-gamcha");
  expect(xml).not.toContain("/admin");
  const html = await (await request.get("/product/red-check-gamcha")).text();
  expect(html).toContain("application/ld+json");
  expect(html).toContain('rel="canonical"');
});
test("Access checks and required owner activation", async ({
  request,
  page,
}) => {
  const origin = "http://127.0.0.1:3199";
  const headers = { "X-Shop": "ft", Origin: origin };
  const lead = await request.post("/api/enquire", {
    headers,
    data: {
      name: "Admin Test Retailer",
      business: "",
      phone: "9000000000",
      city: "Lucknow",
      state: "UP",
      note: "",
      consent: true,
      items: [],
    },
  });
  expect(lead.ok()).toBeTruthy();
  for (const action of [
    "dashboard",
    "save",
    "status",
    "storage",
    "upload",
    "delete-lead",
    "password",
  ]) {
    const res = await request.post("/api/" + action, { headers, data: {} });
    expect(res.status(), action).toBe(401);
  }
  expect(
    (
      await request.post("/api/dashboard", {
        data: {},
        headers: { ...headers, Origin: "https://example.org" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/login", {
        headers,
        data: {
          username: "admin",
          temporary: "admin123",
          proof: "f".repeat(64),
        },
      })
    ).status(),
  ).toBe(401);
  await page.goto("/admin");
  await page.getByLabel("Private activation key").fill(key);
  await page.getByLabel("Temporary password").fill("admin123");
  await page.locator("[name=password]").fill(pass);
  await page.locator("[name=confirm]").fill(pass);
  await page.getByText("Set password & sign in").click();
  await expect(page.getByText("Add product")).toBeVisible();
  await page.getByText("Sign out").click();
  await expect(page.getByText("Admin sign in")).toBeVisible();
  await page.locator("[name=password]").fill("admin123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator(".error")).toContainText("Access denied");
  await page.locator("[name=password]").fill(pass);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Storage", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Product photo storage" })).toBeVisible();
  await expect(page.getByLabel("Secret access key")).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Products", exact: true }).click();
  await page.getByText("Add product").click();
  const uploaded = page.waitForResponse((response) =>
    response.url().endsWith("/api/upload") && response.request().method() === "POST",
  );
  await page.locator("input[type=file]").setInputFiles("public/weave-0.webp");
  expect((await uploaded).ok()).toBeTruthy();
  await expect(page.getByAltText("Remove 1")).toBeVisible();
  const photo = (await page.getByAltText("Remove 1").getAttribute("src"))!;
  expect((await request.get(photo)).headers()["content-type"]).toBe(
    "image/webp",
  );
  for (const [field, value] of Object.entries({
    name: "Test Red",
    code: "TEST1",
    category: "Gamcha",
    moq: "24",
  }))
    await page.locator("[name=" + field + "]").fill(value);
  await page.getByText("Save product").click();
  await expect(page.getByText("TEST1 · Draft")).toBeVisible();
  expect(await (await request.get("/products")).text()).not.toContain("TEST1");
  await page.getByText("Publish", { exact: true }).click();
  await expect(page.getByText("TEST1 · Published")).toBeVisible();
  expect(await (await request.get("/products")).text()).toContain("TEST1");
  await page.getByText("Enquiries", { exact: true }).click();
  const status = page.locator(".lead").filter({ hasText: "Admin Test Retailer" }).getByLabel("Enquiry status");
  await expect(status).toBeVisible();
  await status.selectOption("Quoted");
  await expect(status).toHaveValue("Quoted");
  await page.reload();
  await page.getByText("Enquiries", { exact: true }).click();
  await expect(status).toHaveValue("Quoted");
});

test("Collection and product pages expose search and sharing metadata", async ({ request }) => {
  const urls = ["/products/gamcha", "/product/red-check-gamcha"];
  const tags = new Set<string>();
  for (const path of urls) {
    const response = await request.get(path);
    expect(response.ok()).toBeTruthy();
    const html = await response.text();
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain('property="og:image"');
    expect(html).toContain('name="twitter:card"');
    expect(html).toContain('"@type":"BreadcrumbList"');
    const description = html.match(/<meta name="description" content="([^"]+)"/);
    expect(description).toBeTruthy();
    tags.add(description![1]);
  }
  expect(tags.size).toBe(2);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("<image:loc>");
  expect(sitemap).toContain("/weave-0.webp");
});
