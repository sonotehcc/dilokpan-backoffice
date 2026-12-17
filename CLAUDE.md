# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Back-office for Dilokpan (Thai retail/wholesale). Next.js 16 App Router + React 18, Prisma 6 on PostgreSQL, Tailwind v4, files on DigitalOcean Spaces (S3 API). The UI text, comments, and API error messages are in Thai. Keep new user-facing strings in Thai.

## Commands

```bash
npm run dev                    # dev server (Turbopack), http://localhost:3000
npm run build                  # production build (webpack, memory-capped)
npm run build:prod             # same, with a large heap for a beefy machine
npm run lint                   # next lint
npx prisma migrate dev --name <name>   # change schema.prisma, then create and apply a migration
npx prisma generate            # regenerate the client after schema changes
npm run seed                   # prisma/seed.ts (ts-node, CommonJS)
npx tsc --noEmit               # type-check without building
```

- There is no test suite. Verify with `npx tsc --noEmit` and `npm run build`.
- The `build*` scripts set env vars POSIX-style (`NODE_OPTIONS=... next build`). They need Git Bash or a Unix shell, not PowerShell or cmd.
- Production runs on a 2 GB VPS: PM2 in fork mode with one instance (`ecosystem.config.js`), and Postgres 16 in Docker (`docker-compose.yml`, bound to 127.0.0.1). `next.config.ts` turns off the webpack cache and parallelism on purpose to keep builds within memory. Keep these low-memory settings.
- Env vars: see `.env.production.example` (`DATABASE_URL` with pool params, `JWT_SECRET`, `DO_SPACES_*`).

## Architecture

### Three user groups, two token types
- **Admins** (`Admin` model, `Role` enum: `SUPER_ADMIN`, `ADMIN`, `PURCHASING_OFFICER`, `WAREHOUSE`) log in at `/login` → `POST /api/auth/login`. The `WAREHOUSE` role has its own entry page, `/warehouse/login`, which sends users to `/admin/issues`.
- **Partners** (`Partner` model, supplier companies; the phone number is the username) log in at `/partner/login` → `POST /api/partner/login`. They can also register at `/partner/register`.
- The JWT is stored in `localStorage` as `admin_token` or `partner_token`. `src/contexts/AuthContext.tsx` decodes it on the client, and its `user` has a `userType` of `'ADMIN'` or `'PARTNER'`. Client pages send it as `Authorization: Bearer <token>`.

### Auth is enforced per route, with no middleware
- There is no `middleware.ts`. Each API `route.ts` defines its own `verifyToken`/`verifyAdminToken` helper with `jwt.verify` and `JWT_SECRET`, then checks `role` inline. When you add an endpoint, copy the pattern from a sibling route and add the role check yourself.
- Permissions are defined in two places, and both must stay in sync:
  - `src/lib/permissions.ts`: `PERMISSIONS`, `ROLE_PERMISSIONS`, `hasPermission`, `canAccessRoute`, `getRoleLabel`.
  - `src/app/admin/layout.tsx`: a separate hard-coded `hasPermission` map that drives the sidebar menu.
  
  When you add a role or a permission, update both files, the `Role` enum in `schema.prisma` (plus a migration), and the role checks in the affected API routes.
- Some limits exist only in the UI. For example, `PURCHASING_OFFICER` has read-only access to inventory and partners because the UI hides the controls, not because the API refuses.

### Layout
- `src/app/admin/*`: admin pages (client components). `src/app/partner/*`: the partner portal, with its own layout.
- `src/app/api/*`: REST route handlers. Partner-facing endpoints live under `api/partner/*`. Admin endpoints for partner data live under `api/admin/*` (partners, proposals, issues, settings). Older admin resources sit at the top level (`api/products`, `api/jobs`, `api/inventory`, …).
- `api/homepages/*` and `api/proxy-image` are public. They have no auth, and they serve the storefront and external consumers (proxy-image sends CORS `*`).
- `src/lib/prisma.ts`: the Prisma singleton. Always import it from here.
- `src/lib/digitalocean.ts`: `uploadToSpaces(buffer, name, mime, { folder })`, `validateFile`, presigned URLs, and delete. All uploads go through it. Remote images are served from `dilokpan.sgp1.digitaloceanspaces.com`, which is allowed in `next.config.ts`.

### Domain notes
- **Inventory is log-based.** Each `Inventory` row is one movement (`action`: `IN`, `OUT`, or `MOVE`, with `fromLocation`/`toLocation` for moves). Stock is not stored anywhere. It is calculated from the log, grouped by `barcode` and `shelfLocation` (`api/inventory/summary`, `details`, `location/[location]`). Barcodes are not unique. `transactionDateTime` is a raw string from imports (e.g. `in256901112319-100`, which uses a Buddhist-era date).
- **Partner proposals** (`PartnerProduct`) move through `ProposalStatus` (UNDER_REVIEW → INFO_REQUESTED / APPROVED / REJECTED → PO_ISSUED → ON_TRIAL → TRIAL_PASSED). Every status change must also write a `ProposalStatusHistory` row with `changedById`. `imageUrls` is a JSON array.
- `SystemSetting` is a key/value store, for example partner terms and the partner video URL. It is edited at `/admin/settings` (`SUPER_ADMIN` only).
- `Product` (the full catalog, linked many-to-many to `ProductType` and `Category`) and `SimpleProduct` (the internal flat product list) are separate models.

### Excel import/export
- Excel handling uses `xlsx` on the server. Bulk imports report progress in one of two ways:
  - **Polling.** The client sends a `sessionId`, the import route calls `setProgress()` from `src/lib/progress-store.ts`, and the client polls the matching `.../import-progress` route. The store is an in-memory `Map`, which works only because production runs a single PM2 instance.
  - **Streaming.** `api/inventory/import-stream` streams progress as Server-Sent Events from a `ReadableStream`.
- The export/import/template routes follow the pattern `.../excel/{export,import,template}`.
