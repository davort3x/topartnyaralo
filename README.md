# vinext-starter

A clean full-stack starter running on [vinext](https://github.com/cloudflare/vinext), with optional Cloudflare D1 and Drizzle support.

## Prerequisites

- Node.js `>=22.13.0`
- Portable: Windows, macOS, or Linux; no Bash required
- Managed Linux: managed Linux runtime with Bash, `flock`, `curl`, `sha256sum`, and GNU `timeout`
- Git and `tar` (including Windows `tar.exe`) are required for publishing; portable publication does not require Bash

## Sites Lifecycle

The Sites initializer copies the shared starter and selects managed-linux only when `SITES_MANAGED_LINUX_CONTAINER=1`; otherwise it selects portable. It saves the selection only in ignored `.sites-runtime/execution-profile.json`. Both profiles copy/configure first, then use the plugin's separate `install-dependencies.mjs` step to measure installation independently. Edit source under `app/` and follow the Sites skill for installation, preview, builds, and publishing.

Run `node <plugin-root>/scripts/configure-execution-profile.mjs` only when the profile is unknown for the current checkout and environment. Profile changes do not alter tracked source or require reinstalling otherwise-valid dependencies; restart an existing preview to use the new selection. Do not commit or upload `.sites-runtime/`.

This starter does not use `wrangler.jsonc`.

Publish archives outside the source checkout or under its ignored `outputs/` directory. Local `.env*`, `.dev.vars*`, TypeScript build state, and tool runtime directories are ignored; keep the hosting manifest, migrations, and authored scripts in source control.

`install:ci` runs `npm ci` once against the shared lockfile, disables parent-workspace discovery, and includes required dev/optional dependencies despite production/omit settings. Sharp defaults to prebuilt binaries unless explicitly configured otherwise. Do not overlap installers.

- **Portable:** Preserve host HOME, npm cache, registry, proxy, temporary paths, retry/concurrency settings, and lifecycle-script policy. Use `--prefer-offline --no-audit --no-fund`.
- **Managed Linux:** Use the existing project-local HOME/cache/tmp setup and Linux install lock, tarball preflight, and timeout. Restore the image-seeded npm cache only when its lockfile hash matches; retain network fallback. Builds keep their existing timeout. These helpers are not invoked by the portable profile.

`scripts/sites-env.mjs` preserves the caller's HOME, npm cache, proxy, XDG, and temporary-directory configuration while defaulting Wrangler and Miniflare state to the checkout. If npm reports an unwritable cache, select a writable path with `npm_config_cache` for that install. The `dev` and `start` scripts also keep Wrangler logs inside the checkout. Generated `.sites-runtime/` and `.wrangler/` directories are disposable and ignored by Git.

On portable, `npm run dev` uses `vinext dev` with HMR, starting at port 5173. Vinext records the running server in ignored `.vinext/` state, rejects an ordinary duplicate launch, and recovers stale state after a stopped process; exactly simultaneous starts can race. Pass `--port <port>` or `--hostname <host>` after `npm run dev --` when needed; keep portable previews on loopback.

For managed Linux browser QA, follow the Sites skill's managed preview reference. The daemon runs the project's Vite dev script with `--host 0.0.0.0 --port 4173 --strictPort`; use the CLI's returned URL. The ignored local profile survives the daemon's cleared environment.

The portable profile simulates ChatGPT sign-in only for loopback development requests. Visit `/signin-with-chatgpt?return_to=/` to sign in as `local_seedy` (`seedy@sites.test`, display name `Seedy`) and `/signout-with-chatgpt?return_to=/` to sign out. The development cookie preserves that identity across server restarts. Mock auth is disabled in the managed-linux profile and is not included in production builds; hosted authentication remains dispatch-owned.

The Worker uses `vinext/server/fetch-handler`, including Vinext's config-aware image handling. After building, `npm start` runs that Worker locally through Wrangler on `127.0.0.1`, sharing `.wrangler/state` with dev preview and local D1 migrations; it does not deploy the site or simulate sign-in. Use the URL printed by the server. Pass `npm start -- --port <port>` to select a different built-preview port.

Local previews use Miniflare's placeholder `Request.cf` metadata without a network lookup. Set `CLOUDFLARE_CF_FETCH_ENABLED=true` to opt into fetching preview metadata; this setting does not change hosted request metadata.

Local tool usage metrics are disabled by default. Set `WRANGLER_SEND_METRICS=true` to opt in.

## Included Shape

- edit site code under `app/`
- `app/chatgpt-auth.ts` provides optional dispatch-owned ChatGPT sign-in helpers
- `.openai/hosting.json` declares optional Sites D1 and R2 bindings
- `vite.config.ts` simulates declared bindings for local development
- `worker/index.ts` is the production Worker entrypoint and preserves request-scoped connector bindings
- `scripts/vite/` contains the maintained Vite integrations and the vendored Sites plugin license
- `scripts/connector-preview/` contains the local connector preview Worker and session helpers
- the remaining `scripts/` files select execution profiles and run installation, development, and builds; the plugin's helpers orchestrate the Sites lifecycle
- `dist/` contains generated deployment output; `.vinext/`, `.wrangler/`, and `.sites-runtime/` contain ignored local tool state
- `db/index.ts` reads the D1 binding from the Cloudflare Worker environment
- `db/schema.ts` starts intentionally empty
- `@cloudflare/workers-types` provides Worker types; `cloudflare-env.d.ts` declares optional `DB`/`BUCKET` bindings—update these declarations if binding names change
- `examples/d1/` contains an optional D1 example surface
- `drizzle.config.ts` supports local migration generation when needed

## Workspace Auth Headers

Signed-in visitors receive both `oai-authenticated-user-id` and `oai-authenticated-user-email`. Private Sites require every visitor to sign in; public Sites may also have anonymous visitors, for whom neither header is present.

The user ID is stable for the same user on the same Site and different across Sites. Use it as the durable user key; use email and name for display or contact purposes.

SIWC-authenticated workspace sites may also receive `oai-authenticated-user-full-name` when the user's SIWC profile has a non-empty `name` claim. The full-name value is percent-encoded UTF-8 and is accompanied by `oai-authenticated-user-full-name-encoding: percent-encoded-utf-8`.

Treat the full name as optional and fall back to email when it is absent:

```tsx
import { headers } from "next/headers";

export default async function Home() {
  const requestHeaders = await headers();
  const userId = requestHeaders.get("oai-authenticated-user-id");
  const email = requestHeaders.get("oai-authenticated-user-email");
  const encodedFullName = requestHeaders.get("oai-authenticated-user-full-name");
  const fullName =
    encodedFullName &&
    requestHeaders.get("oai-authenticated-user-full-name-encoding") ===
      "percent-encoded-utf-8"
      ? decodeURIComponent(encodedFullName)
      : null;

  const displayName = fullName ?? email;
  // ...
}
```

## Optional Dispatch-Owned ChatGPT Sign-In

Import the ready-to-use helpers from `app/chatgpt-auth.ts` when the site needs optional or required ChatGPT sign-in:

- Use `getChatGPTUser()` for optional signed-in UI.
- Use the returned `userId` as the stable user key for user-owned records; do not use email as a durable identifier.
- Use `requireChatGPTUser(returnTo)` for server-rendered pages that should send anonymous visitors through Sign in with ChatGPT.
- In a Server Component, start sign-in with `<a href={chatGPTSignInPath(returnTo)} target="_top">`. The auth helper module is server-only; do not import it into a Client Component.
- Do not use `fetch`, XHR, a client-side router, or a framework link that can prefetch the sign-in route. SIWC must start as a top-level navigation.
- Never request the AuthAPI authorization endpoint directly. The dispatch-owned `/signin-with-chatgpt` route must start the SIWC flow.
- Use `chatGPTSignOutPath(returnTo)` for browser sign-out links or actions.
- Pass a same-origin relative `returnTo` path for the destination after sign-in or sign-out. The helper validates and safely encodes it.
- Mark protected pages with `export const dynamic = "force-dynamic"` because they depend on per-request identity headers.

Dispatch owns `/signin-with-chatgpt`, `/signout-with-chatgpt`, `/callback`, the OAuth cookies, and identity header injection. Do not implement app routes for those reserved paths. Routes that do not import and call the helper remain anonymous-compatible.

SIWC establishes identity only; it does not prove workspace membership. Use the Sites hosting platform's access policy controls for workspace-wide restrictions, or enforce explicit server-side membership or allowlist checks.

Use SIWC for account pages, user-specific dashboards, saved records, and write actions tied to the current ChatGPT user. Leave public content anonymous.

## Local D1 migrations

For a D1-backed local preview, generate SQL with `npm run db:generate`. Build once through the Sites skill's build entrypoint (or `npm run build` for standalone use) to generate `dist/server/wrangler.json`, rebuilding if bindings change. From the project root, apply each pending migration in order:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_example.sql
```

Replace the filename with the pending migration and `DB` with your D1 binding name if different. Use `.wrangler/state`, not `.wrangler/state/v3`; Wrangler adds the versioned directories. Do not replay migrations already applied locally. This updates only the preview database; publishing applies production migrations separately.

## Diagnostic Commands

- `npm run install:ci`: perform the one locked dependency install
- `npm run dev`: start the Vite/Vinext development server
- `npm run build`: build the deployable Sites artifact
- `npm run start`: preview the built Worker locally with D1/R2 support
- `npm run db:generate`: generate Drizzle migrations after schema changes

When using the Sites plugin, follow its skill instructions for installation, builds, and publishing. These npm commands remain available for standalone use.

The portable build runs Vinext directly without a host `timeout` command. The managed-linux build uses `scripts/build-verified.sh` and its existing `SITES_BUILD_TIMEOUT` setting.

## Learn More

- [vinext Documentation](https://github.com/cloudflare/vinext)
- [Drizzle D1 Guide](https://orm.drizzle.team/docs/get-started/d1-new)

## Tópart direct booking
The home page is a bilingual, static-asset-first design served by the Worker.
The D1 calendar, quotes, transactional reservations and admin endpoints live in
`worker/reservations.ts`. The unique inventory key (mode, day) protects each
night from simultaneous reservations. Dates use Europe/Budapest; checkout is
exclusive. The dashboard at /admin uses ChatGPT sign-in plus ADMIN_EMAILS.

**Demo mode by default**: 48,000 HUF weekdays / 58,000 HUF Fri–Sat,
minimum 2 nights, sample occupancy only. Demo bookings and blocks are isolated
from live inventory, and demo sends never contact Resend. The owner selects
instant confirmation or manual approval in /admin. Requests do not hold nights
until approved; the unique inventory constraint prevents double-booking on
approval. The owner can also record phone, Facebook and other manual bookings.

### Transactional email (Resend)
1. Register a Resend account and verify the sending-only domain
   `mail.topartnyaralo.hu`. Add the exact DKIM and return-path DNS records shown
   by Resend in Rackhost; preserve root-domain Zoho MX, SPF, DKIM, DMARC and the
   website records. Do not enable receiving or replace the Zoho records.
2. Create a domain-scoped, sending-only API key. Configure it as a secret
   `RESEND_API_KEY` in the Sites environment, never in source control or chat.
   Set `BOOKING_FROM_EMAIL=booking@mail.topartnyaralo.hu` and
   `BOOKING_OWNER_EMAIL=info@topartnyaralo.hu`. Guest email replies go to the
   Zoho owner mailbox; owner notifications can reply to the guest.
3. In /admin send a test message and verify receipt in Zoho. Accepted means
   Resend accepted the API call, not necessarily delivered to the inbox.
   Notifications are saved transactionally with bookings. Failed/uncertain
   sends can be retried from /admin within the safe idempotency window (23h);
   never create a new reservation just because a message failed.
4. Keep demo mode until the owner confirms the actual rates, minimum stay,
   existing bookings, tax rules/exemptions, HU/EN terms/privacy, notification
   access and operating workflow. Live mode requires configured email and a
   successful test submission, plus explicit owner confirmation.
   Online payment, external calendar synchronization and NTAK/VIZA integration
   are not included. Verify external availability before activating live.

Run `node scripts/test-booking.mjs` for the isolated SQLite/D1 booking and
mock Resend integration suite.

`node check.mjs` validates references, script syntax and metadata.

### Search and AI discovery (V7)
- The Worker serves fully rendered Hungarian content at `/` and English at `/en` even without client JavaScript. Language links are real navigable anchors. Both include self-canonical URLs, reciprocal hreflang, localized titles/descriptions, absolute social images and LodgingBusiness/WebSite/visible FAQ JSON-LD.
- `/robots.txt`, `/sitemap.xml` and optional machine-readable `/llms.txt` are generated from `worker/site-seo.mjs`. Admin and API routes are excluded from crawling; owner pages have an X-Robots-Tag noindex plus their existing authentication. Never use robots.txt as a security mechanism.
- The Site remains owner-private until the owner approves a public launch; real search crawling/indexing cannot be confirmed while gated, nor guaranteed by allowing crawlers. Once public, verify anonymous 200 responses for both locales, robots and sitemap, submit the sitemap to Google Search Console and Bing Webmaster Tools, and connect the verified Google Business Profile. If a custom domain is added, update the central `siteOrigin` constant before submitting canonical URLs.
- Photos remain WebP. Image variants ending `-640.webp` are smaller responsive files; galleries keep the original full-resolution images. The hero retains its four responsive sizes, while below-the-fold images are lazy-loaded with reserved aspect ratios.

### First-screen booking and image curation (V8)

- The full booking bar now has a normal-flow row inside the hero, with compact height-based desktop spacing and a two-row mobile layout. The duplicate hero button was removed; header and footer booking links still point to the form. No booking logic or production availability settings changed.
- Main action buttons use neutral pearl white (#EDF0ED). Dark artwork backgrounds are removed at display time with contrast and screen compositing, retaining the original logo source.
- The Experiences section now prominently features the covered hot tub. The visible gallery pairs preserve natural aspect ratios with proportional widths and reserve their media dimensions before lazy loading. The duplicate cabin aerial and river-only aerial were removed from the gallery; the night cabin photograph remains only in the final CTA. Gallery viewer count: 17.
- Layout verification: HU and EN at 1280×720, HU at 360×640 and EN at 390×844 (iframe viewport). Entire booking form visible without scrolling; no horizontal overflow. Desktop gallery photo heights align; all eight pairs of destination links share matching font size, font weight, baseline and underline. Booking modal opened in demo mode, and playground photo opened in the gallery viewer.

### V9 — emblem-only brand treatment

The original 200×200 WebP is retained unchanged. The in-page logo uses a precisely clipped circular view of the original emblem (without its embedded wordmark), brighter contours and screen compositing on the dark palette. The adjacent header wordmark is preserved. The emblem is 74px on wide desktop, 53px on mobile and 126px in the desktop footer; the owner dashboard uses the same crop. Verified the header and footer visually and mobile widths 360/390px without horizontal overflow or loss of first-screen booking visibility.

### V10 — aligned photography and simplified symbol

- Experiences returns to three equal-width cards with matching media frames, heading baselines, and copy below; the original playground/trampoline photo illustrates family outdoor time.
- Eight unique gallery previews use the same 7:5 frame, as do the three regional attraction cards. A modest thumbnail crop aligns landscape photo edges; the full gallery remains uncropped with all 17 original images. The candlelit portrait is preserved whole in the review section. No homepage photograph repeats (22 distinct photo source files).
- The region guide and its eight-destination route map directly follow fishing; nav order follows the page. Prices, bookings, route links, and search metadata remain unchanged.
- The transparent ivory vector emblem retains the circle and five organic stems from one lower point with five dots; applied to header, footer, favicon and owner dashboard. The original WebP logo remains in the source archive.
- Preview verification: desktop at 1363px measured identical 397×284px experience/attraction cards and 611×437px gallery tiles. Responsive preview at 319px HU, 345px EN and 679px EN confirmed no horizontal overflow, all booking controls visible, consistent image dimensions and correct section order. Gallery viewer opens the original photo using contain.

### V11 editorial photo and regional guide update
- Experience cards: covered hot tub in the morning, candlelit terrace in the evening, playground outdoors. The two bilingual messages now match their new imagery.
- Gallery starts with the timber house and waterside garden. The displaced aerial becomes the introductory image; the freed oxbow photo illustrates the guest quote. Homepage images remain unique.
- Featured destinations: Károlyi Palace (Füzérradvány), Megyer-hegyi Tarn, Historic Tokaj; secondary list: Végardó baths, Rákóczi Castle, Füzér Castle, Hercegkút cellars. All eight existing Google Maps routes remain unchanged. Car icons identify each driving estimate.
- The palace photo (IMG_8243.jpeg) was taken by the site contributor in spring 2026 and supplied with explicit permission for use; both trees frame the renovated façade. Tokaj photo is the CC BY-SA 3.0 traditional cellar landscape in Abaújszántó (MyName / Verita, Wikimedia Commons), not the town of Tokaj itself. Both WebP sizes include attribution in the site credits; sitemap reflects the new images.

- V14: replaced the reference palace photograph with the contributor’s preferred original spring 2026 photo. Responsive WebP variants, localized alt text, photo credits and image sitemap updated.

- V15: morning → outdoors → romantic evenings; living/kitchen visible only in complete gallery; credits below FAQ. Authentic Tokaj cellar photograph “Vinotheque” (Valdemar Fishmen / tOrange.biz, CC BY 4.0; resized and converted to WebP), with visible attribution. Updated circular logo features asymmetrically flowing aquatic reeds and a fish.

- V16: removed the short reed at the right of the fish and its bubble, keeping the rest of the symbol unchanged.

- V17: brighter summer vineyard landscape near Tokaj (Pudelek, “Vineyard near Tokaj, Hungary”, Wikimedia Commons, CC BY-SA 4.0), replacing the cellar photograph. Two resized WebP variants, bilingual alt text, source credits, and image sitemap updated.

- V18: the car driving indicator is a side-view outline. On wide screens, bedroom photograph and copy now share top and bottom edges; tablet and phone layouts preserve the uncropped photograph above the copy.

- V19: moved the photo credits accordion below the closing booking banner, immediately above the footer, in both languages.

- V20: original illustrated travel map with hand-drawn forest, winding water, dotted driving routes, nine landmark vignettes, including a cabin on the bank, the suspension bridge between hills, wineries with a barrel and grapes, distinctive cellars, castles, palace, tarn and thermal bath. Responsive vertical composition on smaller displays. Existing distances, localized labels, eight clickable Google Maps driving routes and not-to-scale disclaimer retained.

- V21: swapped the introductory landscape for the brighter aerial photograph showing the cabin, lawn, playground and oxbow. Former introduction becomes the first photo of the full gallery; responsive image variants, sizes and image sitemap updated.

- V22: redrew the central map cabin after the actual property photographs, with its charcoal gabled roof, horizontal timber cladding, upper window, single-storey left wing, glazed patio doors and covered hot-tub terrace. The route map and labels are unchanged.

- V23: the central cabin vignette is a clickable, keyboard-accessible Google Maps directions link to the property place ID, with no fixed origin so Maps can use the guest’s current location. Bilingual return-route caption; all eight outbound routes retained.

- V24: removed the little dock symbol from the central map vignette and widened the grassy waterfront garden. The boat and cabin return link remain.
