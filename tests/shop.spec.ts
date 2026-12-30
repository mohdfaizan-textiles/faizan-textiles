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
  await expect(page.getByText("Bulk prices.")).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.getByText("बढ़िया कपड़े।", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "English" }).click();
  await page.getByText("Browse products").click();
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
test("Owner sign-in, mobile product management and buyer enquiries", async ({
  request,
  page,
}) => {
  test.setTimeout(120000);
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
  await expect(
    page.getByRole("heading", { name: "Product photo storage" }),
  ).toBeVisible();
  await expect(page.getByLabel("Secret access key")).toHaveAttribute(
    "type",
    "password",
  );
  await page.getByRole("button", { name: "Products", exact: true }).click();
  const checkWidth = async (width: number, screen: string) => {
    await page.setViewportSize({ width, height: 844 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth), {
        message: screen,
      })
      .toBeLessThanOrEqual(width);
  };
  await expect(page.getByText("Red Check Gamcha")).toBeVisible();
  await checkWidth(1280, "desktop");
  await checkWidth(360, "mobile");
  await page.getByText("Add product").click();
  await checkWidth(360, "editor");
  await page
    .locator("input[type=file]")
    .setInputFiles(["public/weave-0.webp", "public/weave-1.webp"]);
  const first = page.getByAltText("Photo 1");
  const second = page.getByAltText("Photo 2");
  await expect(second).toBeVisible({ timeout: 25000 });
  const photo = (await second.getAttribute("src"))!;
  expect((await request.get(photo)).headers()["content-type"]).toBe(
    "image/webp",
  );
  await page.getByText("Make cover").click();
  await expect(first).toHaveAttribute("src", photo);
  await page.getByLabel("Remove photo 2").click();
  await expect(second).toHaveCount(0);
  await page.locator("[name=name]").fill("Test Red");
  await page.locator("[name=category]").selectOption("Gamcha");
  await page.locator("[name=moq]").fill("24");
  await checkWidth(320, "photos");
  await page.getByText("Save draft").click();
  const row = page.locator(".inventoryItem").filter({ hasText: "Test Red" });
  await expect(row).toContainText("Draft");
  await expect(row).toContainText(/FT-[0-9A-F]{8}/);
  expect(await (await request.get("/products")).text()).not.toContain(
    "Test Red",
  );
  await page.getByRole("button", { name: /Drafts/ }).click();
  await expect(page.locator(".inventoryItem")).toHaveCount(1);
  await row.getByText("Publish", { exact: true }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: /^Live/ }).click();
  await expect(row).toContainText("Live");
  const url = (await row.getByText("View").getAttribute("href"))!;
  expect(await (await request.get(url)).text()).toContain("Test Red");
  await row.getByText("Edit").click();
  await expect(first).toHaveAttribute("src", photo);
  await page.locator("[name=name]").fill("Test Red revised");
  await page.getByText("More details").click();
  await page.locator("[name=material]").fill("Cotton");
  await page.getByLabel("In stock", { exact: true }).uncheck();
  await checkWidth(1200, "details");
  await page.getByText("Save changes").click();
  await expect(row).toContainText("Out of stock");
  const changed = await (await request.get(url)).text();
  expect(changed).toContain("Test Red revised");
  expect(changed).toContain("Out of stock");
  expect(changed).toContain("Cotton");
  await page.reload();
  await page.getByLabel("Search products").fill("revised");
  await expect(page.locator(".inventoryItem")).toHaveCount(1);
  await row.getByText("Unpublish").click();
  await expect(row).toContainText("Draft");
  expect(await (await request.get("/products")).text()).not.toContain(
    "Test Red revised",
  );
  await page.setViewportSize({ width: 360, height: 800 });
  await row.getByText("Edit").click();
  await page.getByRole("button", {name:"New category",exact:true}).click();
  await page.getByLabel("New category (English)").fill("Cotton wraps");
  await page.getByLabel("In stock", { exact: true }).check();
  await page.getByLabel("Feature on homepage").check();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(row).toContainText("Live");
  expect(await (await request.get("/products/cotton-wraps")).text()).toContain(
    "Test Red revised",
  );
  await page.getByRole("button", { name: "Enquiries", exact: true }).click();
  const status = page
    .locator(".lead")
    .filter({ hasText: "Admin Test Retailer" })
    .getByLabel("Enquiry status");
  await expect(status).toBeVisible();
  await checkWidth(360, "leads");
  await status.selectOption("Quoted");
  await expect(status).toHaveValue("Quoted");
  await page.reload();
  await page.getByRole("button", { name: "Enquiries", exact: true }).click();
  await expect(status).toHaveValue("Quoted");
});

test("Collection and product pages expose search and sharing metadata", async ({
  request,
}) => {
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
    const description = html.match(
      /<meta name="description" content="([^"]+)"/,
    );
    expect(description).toBeTruthy();
    tags.add(description![1]);
  }
  expect(tags.size).toBe(2);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("<image:loc>");
  expect(sitemap).toContain("/weave-0.webp");
});

test("Responsive header, category menu, languages and enquiry shortcuts", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Search", exact: true }),
  ).toBeEnabled();
  await expect(page.locator("h1")).toHaveCSS(
    "font-family",
    /Cormorant Garamond/,
  );
  await expect(page.locator("body")).toHaveCSS("font-family", /Jost/);
  await expect(page.locator(".tradeStrip a")).toHaveAttribute(
    "href",
    "https://wa.me/917985563189",
  );
  for (const width of [320, 390, 768, 991, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const language of ["हिन्दी", "English"]) {
      await page.getByRole("button", { name: language, exact: true }).click();
      await page.evaluate(() => document.fonts.ready);
      const metrics = await page.locator("header").evaluate((el) => {
        const brand = el.querySelector(".brand")!.getBoundingClientRect();
        const overlap = [...el.querySelectorAll(".bar button,nav a")].some(
          (node) => {
            const r = node.getBoundingClientRect();
            return (
              r.width > 0 &&
              r.right > brand.left &&
              r.left < brand.right &&
              r.top < brand.bottom &&
              r.bottom > brand.top
            );
          },
        );
        return {
          overlap,
          offset: Math.abs(brand.left + brand.width / 2 - innerWidth / 2),
          width: document.documentElement.scrollWidth,
        };
      });
      expect(metrics.overlap, "header at " + width + "px").toBe(false);
      expect(metrics.offset).toBeLessThan(1);
      expect(metrics.width).toBeLessThanOrEqual(width);
    }
  }
  await page.getByRole("button", { name: "Categories" }).click();
  await expect(
    page.getByRole("navigation").getByRole("link", { name: "Gamcha" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Categories" }),
  ).toHaveAttribute("aria-expanded", "false");
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: "Categories" }).click();
  await expect(
    page.getByRole("navigation").getByRole("link", { name: "Towels" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("navigation")).toBeHidden();
  await page.getByRole("dialog").getByRole("searchbox").fill("Red Check");
  await expect(
    page.getByRole("dialog").getByText("Red Check Gamcha"),
  ).toBeVisible();
  await page.getByLabel("Close", { exact: true }).click();
  await page.getByRole("button", { name: "Enquiry bag", exact: true }).click();
  await expect(page.getByText("Your enquiry bag is empty.")).toBeVisible();
});

test("Ryan Stole replaces the old category and keeps old links working", async ({ request }) => {
  const old = await request.get("/products/sayn-stole", { maxRedirects: 0 });
  expect(old.status()).toBe(308);
  expect(old.headers().location).toContain("/products/ryan-stole");
  const html = await (await request.get("/products/ryan-stole")).text();
  expect(html).toContain("Ryan Stole");
  expect(html).toContain("Marigold Print Stole");
  expect(html).not.toContain("Sayn Stole");
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).toContain("/products/ryan-stole");
  expect(xml).not.toContain("/products/sayn-stole");
});
