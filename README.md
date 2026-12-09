# Ellora Steel Furniture — Admin PWA

Mobile-first Progressive Web App for inventory, billing, and custom-order quotations at a steel furniture retail shop.

## Tech Stack
- **Frontend/API**: SvelteKit + TypeScript (strict) + Tailwind CSS v4 (`@sveltejs/adapter-cloudflare`)
- **Database**: Cloudflare D1 (SQLite) via Drizzle ORM (`src/lib/server/db/schema.ts`)
- **Storage**: Cloudflare R2 for compressed WebP product photos, logos, signatures, and DB backups
- **PWA**: `@vite-pwa/sveltekit` (Workbox app-shell + thumbnail caching, offline banner & write-blocking)
- **PDF**: Client-side `pdf-lib` + `@pdf-lib/fontkit` with `NotoSans` (`₹` symbol support)

## Local Setup (No Cloud Account Required)

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Edit `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `.env` if desired.

3. **Apply local D1 migrations & seed sample data**:
   ```bash
   npm run db:migrate:local
   npm run db:seed
   ```
   This seeds the admin user, 5 categories (`Steel Almirah`, `Dual Desk`, `Table`, `Rack`, `Other`), default settings, and 16 sample products.

4. **Run the dev server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` (use mobile viewport `390x844` in DevTools).

## Testing & Type Checking

- **TypeScript & Svelte diagnostics**:
  ```bash
  npm run check
  ```
- **Unit tests** (money, GST, discounts, Indian fiscal year, amount in words):
  ```bash
  npm run test:unit
  ```
- **Playwright mobile smoke test** (login -> add product -> bill -> PDF):
  ```bash
  npm run test:e2e
  ```

## Production Build & Cloudflare Deployment

1. **Create Cloudflare D1 & R2 resources**:
   ```bash
   npx wrangler d1 create ellora-db
   npx wrangler r2 bucket create ellora-media
   ```
   Update `database_id` in `wrangler.toml` with the ID returned by `d1 create`.

2. **Apply remote migrations & seed admin**:
   ```bash
   npm run db:migrate:remote
   npx tsx scripts/seed.ts --remote
   ```

3. **Build & deploy to Cloudflare Pages**:
   ```bash
   npm run build
   npx wrangler pages deploy .svelte-kit/cloudflare
   ```
   Bind `DB` (`ellora-db`) and `BUCKET` (`ellora-media`) in the Cloudflare Pages dashboard under **Settings -> Functions -> Bindings**.

4. **Optional Scheduled R2 Backup Worker**:
   Deploy `src/worker-cron.ts` as a small Cloudflare Worker with a daily Cron Trigger (e.g. `0 20 * * *`) bound to the same `DB` and `BUCKET`.
