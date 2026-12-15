# Megatron Rule App

Next.js app for managing CRM distribution rules, deployed on Vercel.

## Local development

```bash
npm install
npm run auth:setup -- --write   # prompts for login, writes the values into .env
# or: npm run auth:setup          # prints the lines to paste yourself
npm run dev          # http://localhost:3000
```

## Distribution Rules (homepage)

`/` lists distribution rules from the CRM's `distribution-rules-api`:
search, filters (affiliate, advertiser, countries, type), All/Active/Inactive tabs, Load more and
the CRM's routing warnings. Search and filters live in the URL, so views can be shared.

- **Data:** `src/lib/rules/repository.ts` on top of `src/lib/rules/api.ts` (HTTP client + response
  validation). Configure `RULES_API_URL` and `RULES_API_KEY` in `.env`. The key is only used
  server-side; the browser never talks to the CRM. Only GET routes are reachable (path allowlist).
- **Status, hours, caps, rotation** come from the API's computed fields (same code as the CRM's
  Distribution Rules page), so the app never disagrees with the CRM. `src/lib/rules/status.ts` only
  turns them into display text (live countdowns); the page reloads when a working-hours window flips.
- **Rule view:** tapping a card opens `/rules/[id]`: status + reason, today's usage, routing,
  working hours (rule and advertiser), country cap pools, the round-robin group, record details.
- **Editing** (when `RULES_WRITE_ENABLED=true`): create (`/rules/new`), Add Rules in bulk
  (`/rules/new/bulk`), edit (`/rules/[id]/edit`), on/off switch on cards and the rule page, delete,
  Select mode on the list for bulk edit/delete, Reset rotation, Resume a paused advertiser, and the
  advertiser's working hours and country caps (`/advertisers/[id]/…`).
  - All writes are server actions (`src/app/rules/actions.ts`): session check, write switch, input
    validation (`src/lib/rules/validation.ts`), then the CRM via `src/lib/rules/mutations.ts`.
  - Only documented routes can be called (method + path allowlist in `api.ts`). Rotation leads
    (customer names/emails) are not reachable.
  - Edits and deletes send `expected_updated_at`; if the rule changed in the CRM meanwhile, nothing is
    written and the user is asked to reload. Writes are never retried.
  - Each write logs one `[audit]` line: user, action, target id, result (never the key or body).
- **Tests:** `npm test` (Vitest; the API is mocked, so tests never call the CRM).

## Authentication

Single admin login, configured with environment variables (see `.env.example`):

| Variable | Purpose |
| --- | --- |
| `AUTH_USERNAME` | Login email or username (case-insensitive) |
| `AUTH_PASSWORD_HASH` | scrypt hash of the password. Never put the plain password here |
| `AUTH_SECRET` | 32+ random characters used to sign session cookies |
| `ALLOWED_IPS` | Optional comma-separated IP allowlist; unset = all IPs |

- To change the password: `npm run auth:setup -- --write --keep-secret` (keeps everyone signed in), then restart the server.
- Changing `AUTH_SECRET` signs everyone out.
- On Vercel, add the same variables under **Project → Settings → Environment Variables**, then redeploy.
- Failed sign-ins are rate limited per server instance (best effort). For a global
  limit, add a Vercel Firewall rate-limit rule on `POST /login`.

How it works: `src/proxy.ts` checks the IP allowlist and session cookie on every request;
protected pages also call `requireUser()` (`src/lib/auth/session.ts`). `/api/health` stays public
for uptime monitoring.

## Installable app (PWA)

- `src/app/manifest.ts` (name, colours, icons in `public/icons/`), registered service worker
  `public/sw.js` (production only), offline page `public/offline.html`.
- The service worker caches **no pages or rule data**: everything behind the login always comes from
  the network, so nothing sensitive or stale is stored on the device. Only hashed build assets
  (`/_next/static/`), icons and the offline page are cached.
- The manifest, service worker, icons and offline page are public (excluded in `src/proxy.ts`); none
  contain data.
- Install: Android/desktop Chrome shows an install option; on iPhone use Share → Add to Home Screen.
  Requires HTTPS (fine on Vercel; `localhost` also works for testing).
- After changing `sw.js`, bump `VERSION` so old caches are cleared.
