# Agent notes for this repo

- The deployable app is `frontend/`. Run all npm commands from there.
- Verification: `npm run check`, `npm run lint`, `npm run audit:links`, `npm run test:unit`, `npm run build`.
  - `npm run check` has a large pre-existing error baseline (~460). Compare counts before/after rather than expecting zero; do not introduce new errors in files you touch.
  - `npm run audit:links` must report zero missing routes. The root `[fullSlug]` catch-all means typos in static top-level links would otherwise 404 silently at load time.
- Admin routes (`/admin/**`) are guarded by `requireAdmin()` from `$lib/server/adminGuard.ts`; API routes under `/api/admin/**` must check `locals.user` + `hasPermission()` from `$lib/admin/permissions.ts` themselves.
- Never add unauthenticated routes that read the filesystem or mutate Firebase Auth claims (this has happened before — see git history for `/debug/*` and `/webmap/*`).
- Firebase project is `fir-tweb`. Production deploys from `main` via Vercel.
- Docs: `wiki/` is the maintained documentation. `docs/archive/` is historical and may describe code that no longer exists.
- Do not commit database dumps, `.env*` files, `*-debug.log`, or service-account JSON.

## Livestream auto-provisioning

- When a memorial becomes paid, `ensureMainLivestream()` (`$lib/server/livestreamProvisioning.ts`) creates the main-service RTMP stream (`${memorialId}-main`) + livestream block. It's called from the Stripe webhook, `applyInvoicePaid`, and bulk `markPaid`. Any new "mark paid" path must call it too.
- It's idempotent, never throws, records status on `memorial.livestreamProvisioning`, and won't recreate streams an admin deleted (the admin button `POST /api/admin/memorials/[id]/provision-livestream` passes `force`).
- Stream docs are built by `$lib/server/streamDocs.ts` (shared with the admin "add livestream block" route) — keep both paths using it.
- Vitest has no Svelte plugin, so any unit test that imports a `.svelte` file fails to parse (~28 files, pre-existing). Judge `test:unit` by whether your own test files pass.

## Third-party scripts

- CrazyEgg was removed site-wide (Nov 2026) — its survey popup was hurting the site, especially on mobile. Do not re-add third-party heatmap/survey scripts without approval.
- reCAPTCHA v3 (`frontend/src/lib/components/RecaptchaProvider.svelte`) is loaded globally but skips loading/hides its badge under `/admin/**`, since no admin route calls `executeRecaptcha` (only `/register`, `/register/loved-one`, `/contact`, `/book-demo`, `/profile` do). If a future admin feature needs reCAPTCHA, remove the `/admin` exclusion there.

## Database (Firestore -> Turso migration in progress)

- Turso/libSQL via Drizzle ORM. Schema: `frontend/src/lib/server/db/schema/*.ts`; migrations: `frontend/drizzle/`; client: `$lib/server/db/client.ts` (`getDb()`).
- Commands (from `frontend/`): `npm run db:migrate` (apply to `TURSO_DATABASE_URL`, default `file:local.db`), `npm run db:seed` (local only), `npm run db:generate` (after schema edits), `npm run test:db` (node-env vitest suite against a temp SQLite file).
- Hand-written SQL (FTS5, triggers) goes in a custom migration: `npx drizzle-kit generate --custom --name <name>` then edit the file.
- Backend selection: `DB_BACKEND=firestore|turso` with per-table `DB_BACKEND_<TABLE>` overrides (`$lib/server/db/backend.ts`). Firebase Auth and Firebase Storage are NOT being replaced.
- Data access should go through `$lib/server/db/repos/*`; do not add new direct `adminDb` call sites. `.svelte` files must not change as part of the migration.

## Admin UI conventions

- `routes/admin/+layout.svelte` renders `AdminShell` (sidebar, top bar, toasts) once for every admin page and sets the per-request admin context. Pages wrap their content in `AdminPage` (`$lib/components/admin/AdminPage.svelte`: title, subtitle, breadcrumbs, `actions`, `meta`/`headerActions` snippets). Do not render a second shell or a page-level `<main>`.
- Permissions in admin `.svelte` files: `const { can, user } = getAdminContext()` from `$lib/admin/context.ts` (SSR-safe; there is no `adminUser` store anymore). Server code still uses `requireAdmin()` / `hasPermission()`.
- Nav, breadcrumbs and full-screen routes live in `$lib/admin/navigation.ts`. Full-screen tools (no shell) are listed in `FULLSCREEN_ROUTE_IDS` and use a `+page@admin.svelte` layout reset (currently only the video switcher). `scripts/audit-links.mjs` understands `+page@x.svelte`.
- Styling: no `<style>` blocks in admin/wiki routes and components (only exception: the receipt print stylesheet). Use Tailwind plus `$lib/components/admin/ui` (`Button`, `Card`, `SectionHeader`, `Badge`, `Alert`, `Modal`, `ConfirmDialog`, `Field`, `EmptyState`, `Spinner`) and the class strings in `ui/formStyles.ts` (`inputClass`, `selectClass`, `textareaClass`, table classes). Icons go through `AdminIcon` / `$lib/admin/icons.ts` — no emoji as icons.
- No `alert()`/`confirm()`/`location.reload()` in admin: use `ConfirmDialog`, inline `Field` errors, `adminToast`, and `invalidateAll()`.
- Page data that can change after `invalidateAll()` must be read via `$derived(data.x)`, never destructured once (`const { memorial } = data` shows stale data after saves).
- `DataGrid` shows its bulk bar only when `onBulkAction` is passed and handles "Export CSV" itself (`$lib/admin/csv.ts`); mark action-only columns `exportable: false`.
- Email/password admin login (for browsers that block the Google popup): super admins use **System → Admin Logins** (`/admin/system/admin-logins`) to add a password to an existing admin or create a new admin (e.g. `readonly_admin` for testing). Logic lives in `$lib/server/adminLogins.ts`; the form actions require `system:update` (super_admin only) and write to the audit log. It refuses to modify non-admin accounts. A local equivalent is `npm run admin:set-login -- <email>` (needs a current service-account key in `frontend/.env`).

## Camera handoff (encoder ⇄ phone)

- Mux accepts one RTMP(S)/SRT feed per stream key and no browser/WebRTC ingest. A "hard handoff" = stop one device, start the other on the same key within the live stream's `reconnect_window` (60 s). Mux shows the stand-by slate in between and keeps one recording.
- Verified live on production (Dec 2026): same-resolution handoffs keep one Mux asset and viewers see the stand-by slate, then the new device, without a refresh. A device joining at a DIFFERENT resolution (720p into a 1080p stream) is dropped by Mux and the stream ends — both devices must match (Larix preset is 1080p30). Reconnecting a few seconds after a stream went idle can also be dropped; wait ~30 s.
- Per-livestream UI: `$lib/components/streaming/CameraHandoffPanel.svelte` (inside `StreamCard`), backed by `GET/POST /api/admin/streams/[streamId]/handoff`. Larix Broadcaster setup links come from `$lib/utils/larix.ts`.
- A Mux `video.live_stream.disconnected` webhook must NOT end a stream — only `idle` does. All live-stream state transitions live in `$lib/server/muxLiveEvents.ts` (unit-tested); keep the webhook using it.
- New live streams get `reconnect_slate_url = STANDBY_SLATE_URL` (`$lib/server/mux.ts`), served from `frontend/static/mux/standby-slate.png`. Keep that file reachable at `https://tributestream.com/mux/standby-slate.png`; Mux downloads it when recording starts. Older streams are prepared with the panel's "Set up" button.
- The Daily.co Video Switcher's Go Live and `POST /api/admin/switcher/broadcast` are disabled (it overwrote `streams/${memorialId}-main`, the real Mux stream). Re-enable only once it pushes RTMP to the memorial's Mux key and stops writing that doc.

## Slideshow Maker (admin)

- `/admin/content/slideshow-maker` (also linked from a memorial's Content tab with `?memorialId=`). Photos → 1080p30 H.264/AAC MP4 with crossfades, blurred-fill framing, fade from/to black and optional music, encoded **in the browser** with WebCodecs via `mediabunny` (pinned). Nothing is uploaded unless the admin presses Attach.
- Logic: `$lib/slideshow-maker/` — `timeline.ts`/`layout.ts`/`files.ts`/`galleryItem.ts` are pure and unit-tested; `decode.ts`/`compose.ts`/`render.ts` are browser-only. HEIC goes through `heic-to` (LGPL, dynamic `import()` only → separate ~3 MB chunk loaded on demand).
- Attach: `POST /api/admin/slideshows/upload` (Mux direct upload, passthrough `slideshow:{memorialId}`) then `POST /api/admin/slideshows/attach` (202 until the asset exists) → `appendVideoToGallery()` in `$lib/server/db/repos/memorials.ts` (transactional, idempotent on embed URL; creates a "Tribute Videos" block if needed). The Mux webhook ignores `slideshow:` passthroughs.
- The older family-facing `/slideshow-generator` (`PhotoSlideshowCreator.svelte`, real-time MediaRecorder → WebM) is separate and unchanged.
