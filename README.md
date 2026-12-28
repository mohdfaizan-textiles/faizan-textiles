# Faizan Textile

Next.js App Router, TypeScript, Cloudflare Workers with OpenNext, D1 and R2. The app uses parameterized D1 SQL directly and regular CSS. No external database is required.

## Local setup

Use Node.js 24 and npm. Run the commands in the extracted project directory in PowerShell, Terminal or WSL.

```sh
npm ci
npm run setup
npm run dev
```

Open http://localhost:3000 and http://localhost:3000/admin. The setup command generates a private **local** activation key in .dev.vars, prints it in the local terminal, and sets up a local D1 database with four examples. The Wrangler emulators keep data under .wrangler. The local store does not use an account or a live bucket.

Enter username **admin**, the private setup key and temporary password **admin123**. Create and confirm a new unique password of 14 or more characters. The temporary password alone never grants access. After activation, use the new password. Security lets the owner rotate the password and revoke sessions. Keep passwords and key files private.

To test the production bundle, stop the dev server first.

```sh
npm run check
npm run bundle
npm run preview
```

Use a current browser on localhost. For Windows build problems, use WSL with the project and npm install inside the Linux filesystem. Web Crypto needs HTTPS or localhost. Do not expose a local development server to the internet.

## Run browser tests

After local setup and bundle, with the original local SITE_URL value in wrangler.json, run the following commands.

```sh
npx playwright install chromium
npm test
npx wrangler deploy --dry-run
```

The tests start a temporary Wrangler server on port 3199 with a unique .wrangler/tests subdirectory. They use synthetic customer records, exercise the actual D1 and R2 emulators and inspect the WhatsApp link without contacting a buyer. No live database is touched.

## First Cloudflare release

1. Sign into the intended account, choose a workers.dev subdomain in Workers & Pages, and enable R2 if needed. Check the billing terms before enabling R2. The commands below create resources in your account. If you already created them, reuse their names and ID.
2. Authenticate in your own browser and check the selected account.

```sh
npx wrangler login
npx wrangler whoami
npx wrangler d1 create faizan-textile
npx wrangler r2 bucket create faizan-textile-photos
```

3. In wrangler.json, replace the all-zero database_id with the returned D1 UUID. Keep exactly one DB binding and one PHOTOS binding. Set vars.SITE_URL to the canonical HTTPS origin, for example https://faizan-textile.YOUR-SUBDOMAIN.workers.dev without a trailing slash. When changing to a custom domain, update this origin, redeploy and redirect alternate hosts to the canonical host. The server validates the exact origin on writes. Keep the photo bucket private. The /media route serves uploaded images publicly to anyone with the URL, so upload only public product photos.
4. Apply only the schema to remote D1. Never import scripts/demo.sql or .dev.vars into production. The production catalogue starts empty. Generate separate live secrets and back them up in a password manager.

```sh
npx wrangler d1 migrations apply DB --remote
npm run first:keys
npm run bundle
npx wrangler deploy --dry-run
```

5. When ready to publish, run the following command once. It uploads the Worker with the secrets generated in .env.first-launch.json. Protect that file. The key generation command refuses to overwrite it.

```sh
npm run first:deploy
```

6. Check the HTTPS address matches SITE_URL. Visit /admin, enter admin, the live SETUP_KEY from .env.first-launch.json and admin123, and set a strong new password. Test signing out and back in. After activation, remove the unused SETUP_KEY from Cloudflare with the command below. Keep PEPPER stable. Changing it invalidates the stored login verifier. Back up the secrets securely and remove the unneeded local live key file.

```sh
npx wrangler secret delete SETUP_KEY
```

7. For later releases, apply any new schema migrations, run npm run bundle and then npm run deploy. Avoid re-running first:deploy. Review the Worker logs and CPU usage for the selected plan. Local preview and dry-run do not guarantee the free CPU allowance under real traffic.

## Owner workflow

- In Products choose Add product. Upload up to six JPG, PNG or WebP images. The browser compresses them to WebP. The first is the cover. Removing an image from a product does not delete the R2 object. Review unused images periodically.
- Pick or type an English category, enter a unique code and product name, set a minimum quantity, then fill in colours, material, size and packing. Leave the price blank for quote-only selling. The URL is generated from the name and code unless you supply one. Keep URLs stable after publication.
- Save a draft, then publish it when ready. Unpublish to archive. Featured products appear first on the homepage. The four starter category illustrations and hero are AI-generated examples. Replace files in public with accurate photos where appropriate. Confirm the spelling of Sayn Stole in lib/shop.ts before launch.
- Buyers can search, browse category pages, print or save a catalogue as PDF, and combine up to 24 designs. Submitting the consent form saves an enquiry. A second button opens WhatsApp for +91 7985563189. The buyer still needs to tap Send. A saved enquiry does not mean a message was sent. Direct WhatsApp links bypass the form.
- Enquiries shows the latest 500 records. Export CSV for follow-up, update statuses, or delete records no longer needed. Protect exports as personal data. Take separate D1 and R2 backups. No automated backups or order payments are configured.
- The storefront offers English and Hindi navigation and purchase prompts. Product content follows the text entered by the owner. Admin and legal copy are in English. Confirm business details, policies, photos, product facts and delivery coverage before promotion. No address, reviews or sales figures have been invented.
- Submit /sitemap.xml in Search Console after launch. Check /robots.txt, production canonicals and a product page. No Google ranking is guaranteed. No analytics trackers are installed.

## Operational notes

The owner sign-in derives a credential in the browser with PBKDF2-SHA256 (600,000 iterations, unique installation salt) and stores a server-side HMAC verifier with the private PEPPER. Treat login requests as sensitive and never log request bodies. Session tokens expire after eight hours and are stored hashed. Server checks include same-origin requests, session authorization, limited login attempts and enquiry throttling. Consider adding Cloudflare Access for /admin and private API paths before wider rollout. Keep /api/enquire public for buyers. Review anti-spam needs, data retention and actual usage as traffic grows. This project has been tested locally, not security audited.
