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

`/` lists distribution rules with search, filters, status tabs, paging, on/off toggles and
"Resume" for paused advertisers. Search and filters live in the URL, so views can be shared.

- **Data:** `src/lib/rules/repository.ts` is the only place that reads/writes rules. It currently
  serves **sample data held in memory**: changes are lost on restart and are not shared between
  Vercel instances. Replace its functions with database or CRM API calls; the UI does not change.
- **Status logic:** `src/lib/rules/status.ts`, evaluated in each rule's own timezone. Precedence:
  Rule off → Paused → Outside hours → Capped → Eligible.
- **Tests:** `npm test` (Vitest unit tests for status, time, query parsing and the repository).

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
