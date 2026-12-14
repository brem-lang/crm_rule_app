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

`/` lists distribution rules from the CRM's `distribution-rules-api` (**read-only** for now):
search, filters (affiliate, advertiser, countries, type), All/Active/Inactive tabs and Load more.
Search and filters live in the URL, so views can be shared.

- **Data:** `src/lib/rules/repository.ts` (list, lookups) on top of `src/lib/rules/api.ts`
  (HTTP client + response validation). Configure `RULES_API_URL` and `RULES_API_KEY` in `.env`.
  The key is only used server-side; the browser never talks to the CRM.
- **Rule view:** tapping a card opens `/rules/[id]` (`GET /:id`): status, today's usage, routing,
  schedule, affiliate/advertiser state and record details. "Back" returns to the same filtered list.
- **Status logic:** `src/lib/rules/status.ts`, evaluated in each rule's own timezone. Precedence:
  Rule off → Paused (advertiser/affiliate inactive) → Outside hours → Capped → Eligible.
  `weekly_schedule` rules show "Custom schedule" until that format is supported.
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
