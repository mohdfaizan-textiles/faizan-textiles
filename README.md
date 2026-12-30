# Faizan Textile

Next.js App Router, TypeScript, Cloudflare Workers with OpenNext, D1 and S3-compatible object storage. The app uses parameterized D1 SQL directly and regular CSS. No external database is required.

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

## Cloudflare Workers Builds with OpenNext

Connect the production repository to Workers Builds. Choose Workers, use the repository root and deploy only the reviewed main branch. Leave non-production branch deployments disabled so previews cannot write to production D1. Use Node 24 and the committed npm lockfile.

| Dashboard field | Value |
| --- | --- |
| Worker name | `faizan-textiles` |
| Build command | `npm run cf:build` |
| Deploy command | `npm run deploy` |
| Production branch | `main` |
| Root | `/` |

### Provision once

1. In the intended Cloudflare account, create or reuse the D1 database with binding DB. Prepare a private S3-compatible photo bucket. Production removes the local PHOTOS emulator.
2. These build variables are optional overrides. Leave them unset to use the configured D1 database and production URL. These are non-secret values. They must be available to both build and deployment commands.

| Name | Value |
| --- | --- |
| D1_DATABASE_ID | UUID copied from the D1 database overview |
| SITE_URL | Exact HTTPS origin, e.g. `https://faizan-textiles.mohdfaizan45478.workers.dev` |
| NODE_VERSION | `24` if overriding the repository version |

3. Ensure the deployment identity can deploy the Worker and apply migrations to D1. The deploy script applies pending SQL migrations before publishing. If the migration fails, publishing stops. Review all migrations before merging and use backward-compatible migrations, since a successful migration is retained even if publication fails. Never run scripts/demo.sql remotely.
4. Set **runtime secrets** PEPPER and SETUP_KEY in the Worker settings. Use separate random 64-character hex strings from a password manager. Keep them out of Git and build variables. If creating the Worker via the first deployment, add these immediately afterwards. Admin access stays disabled until configured.
5. Open /admin on the configured HTTPS origin and activate the account as described above using the live key. Verify the new login and remove SETUP_KEY from the Worker secrets. Keep PEPPER stable and backed up. Changing it invalidates stored credentials. Test an upload, an enquiry and a status change before sharing the URL. In **Storage**, enter the S3 provider’s HTTPS endpoint, bucket, signing region, access key ID and secret access key. Use a bucket-scoped key with ListBucket for the connection check, GetObject for serving photos, and PutObject for uploads. Try an upload and open the resulting photo after saving.

Storage settings are encrypted in D1 using a key derived from the existing PEPPER. Keep PEPPER stable. S3 credentials entered in the admin do not require new Worker secrets. Existing Worker S3 settings still work before admin storage is configured and can serve old photos if the new bucket returns 404. When changing buckets, copy existing objects under the same keys before switching if you are retiring the old connection. Use the provider's path-style S3 endpoint and only upload photos intended for public viewing.

The build runs the OpenNext adapter, which calls the Next.js build script, and checks the Worker bundle with a dry run. The deploy command expects that bundle in the same workspace. The live configuration is generated from wrangler.json into ignored wrangler.live.json. Only the two named configuration values are copied. No source edit is required. The project keeps the local config separate. Update SITE_URL and redeploy when changing domains. Redirect alternate hosts to the canonical origin because writes check the Origin header.

### Optional local CLI release

Authenticate with `npx wrangler login` and confirm the intended account with `npx wrangler whoami`. Only set build variables to override the defaults. Run `npm run cf:build`. For first-time CLI provisioning of the runtime secrets only, run `npm run first:keys` once, store the values from .env.first-launch.json privately and run `npm run first:deploy`. For subsequent releases run `npm run cf:build` followed by `npm run deploy`. Never upload your local .dev.vars. Local tests and a deployment dry run cannot verify account permissions, CPU limits or live bindings.

## Owner workflow

- In Products choose Add product. Upload up to six JPG, PNG or WebP images. The browser compresses them to WebP. The first is the cover. Removing an image from a product does not delete the Neon object. Review unused images periodically.
- Pick or type an English category, enter a unique code and product name, set a minimum quantity, then fill in colours, material, size and packing. Leave the price blank for quote-only selling. The URL is generated from the name and code unless you supply one. Keep URLs stable after publication.
- Save a draft, then publish it when ready. Unpublish to archive. Featured products appear first on the homepage. The four starter category illustrations and hero are AI-generated examples. Replace files in public with accurate photos where appropriate. Use **+ New category** while adding or editing a product. Save the product to reuse its category. Publish it to show the category on the storefront.
- Buyers can search, browse category pages, print or save a catalogue as PDF, and combine up to 24 designs. Submitting the consent form saves an enquiry. A second button opens WhatsApp for +91 7985563189. The buyer still needs to tap Send. A saved enquiry does not mean a message was sent. Direct WhatsApp links bypass the form.
- Enquiries shows the latest 500 records. Export CSV for follow-up, update statuses, or delete records no longer needed. Protect exports as personal data. Take separate D1 and Neon object backups. No automated backups or order payments are configured.
- The storefront offers English and Hindi navigation and purchase prompts. Product content follows the text entered by the owner. Admin and legal copy are in English. Confirm business details, policies, photos, product facts and delivery coverage before promotion. No address, reviews or sales figures have been invented.
- Submit /sitemap.xml in Search Console after launch. Check /robots.txt, production canonicals and a product page. No Google ranking is guaranteed. No analytics trackers are installed.

## Operational notes

The owner sign-in derives a credential in the browser with PBKDF2-SHA256 (600,000 iterations, unique installation salt) and stores a server-side HMAC verifier with the private PEPPER. Treat login requests as sensitive and never log request bodies. Session tokens expire after eight hours and are stored hashed. Server checks include same-origin requests, session authorization, limited login attempts and enquiry throttling. Consider adding Cloudflare Access for /admin and private API paths before wider rollout. Keep /api/enquire public for buyers. Review anti-spam needs, data retention and actual usage as traffic grows. This project has been tested locally, not security audited.
