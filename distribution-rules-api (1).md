# Distribution Rules API (`distribution-rules-api`)

Everything the **Distribution Rules** page (`/distribution-rules`) does, as a REST
API for the mobile app's backend: list with every computed column (status,
working hours, hours left, caps, round-robin turn), routing warnings, create /
edit / delete, bulk add / edit / delete, the rotation panel (turn order, leads,
reset) and the row-menu advertiser actions (country caps, working hours,
resume).

| Part | Where |
|---|---|
| Router | `supabase/functions/distribution-rules-api/index.ts` |
| Rule routes | `…/distribution-rules-api/rules.ts` |
| Rotation routes | `…/distribution-rules-api/rotation.ts` |
| Advertiser routes | `…/distribution-rules-api/advertisers.ts` |
| Computed columns | `…/distribution-rules-api/enrich.ts` |
| Field checks | `supabase/functions/_shared/rule-validation.ts` |
| Auth | `supabase/functions/_shared/rules-api-auth.ts` |
| Page logic (generated copy) | `supabase/functions/_shared/rules-engine/` |

Base URL: `<SUPABASE_URL>/functions/v1/distribution-rules-api`

## Authentication

Every request sends an admin API key (a row in `admin_api_keys`, `is_active = true`):

```
Api-Key: <admin api key>
```

- **Call this API from the mobile app's backend, never from the app itself.** A key
  inside an app build can be extracted and gives full control of every rule.
  The app logs in to your backend; your backend calls this API with the key.
- Create a dedicated key (e.g. named `mobile-app`), so it can be revoked on its own
  and `audit_logs` records its changes as `admin-api:mobile-app`.

## Limits

| Limit | Value |
|---|---|
| Requests per API key | 300 / minute (counted by the key's last 4 characters) |
| Failed authentications per IP | 20 / minute, then `429` |
| List page size | `limit` 1–100, default 25 |
| Bulk edit / bulk delete | 500 ids per request |
| Bulk create | 500 combinations per request |

## Response shape

```json
{ "success": true, "message": "…", "data": … }
{ "success": false, "message": "…", "errors": { "field": "reason" } }
```

| Status | Meaning |
|---|---|
| 200 / 201 | OK / created |
| 400 | Bad query parameter, bad JSON, bad `expected_updated_at` |
| 401 | Missing or invalid `Api-Key` |
| 404 | Rule, advertiser or route not found |
| 405 | Method not allowed on that route |
| 409 | Duplicate rule, rule changed since `expected_updated_at`, or nothing to reset |
| 422 | Field validation failed — see `errors` |
| 429 | Rate limited |
| 500 | Server error |

## Routes

| Method & path | What it does | Page equivalent |
|---|---|---|
| `GET /` | List rules | The table |
| `POST /` | Create one rule | — |
| `GET /lookups` | Pickers and filter values | Filter dropdowns |
| `POST /bulk` | Create affiliate × country × advertiser rules | **Add Rules** |
| `PATCH /bulk` | Change many rules | **Bulk edit** |
| `POST /bulk-delete` | Delete many rules | Bulk **Delete** |
| `GET /:id` | One rule | — |
| `PATCH /:id` | Change one rule | **Edit**, **Edit caps**, **Set offer name**, Active switch |
| `DELETE /:id` | Delete one rule | **Delete** |
| `GET /:id/rotation` | The rule's round-robin group | Rotation badge panel |
| `GET /:id/rotation/leads` | Leads delivered through that group | **View leads** |
| `POST /:id/rotation/reset` | Start the group's turns over | **Reset rotation** |
| `GET /advertisers/:id/country-caps` | Advertiser × country pools | **Country caps** |
| `PUT /advertisers/:id/country-caps` | Save / remove pools | **Country caps** → Save |
| `GET /advertisers/:id/working-hours` | Advertiser's working hours | **Working hours** |
| `PUT /advertisers/:id/working-hours` | Save them | **Working hours** → Save |
| `PATCH /advertisers/:id/distribution` | `{ is_active }` — resume / pause | **Resume** on a Paused rule |

## The rule object

Returned by `GET /`, `GET /:id`, `POST /`, `PATCH /:id` and `POST /bulk`.

```json
{
  "id": "6f1c…",
  "affiliate_id": "…",
  "advertiser_id": "…",
  "affiliate":  { "id": "…", "name": "Atlas Traffic", "is_active": true },
  "advertiser": { "id": "…", "name": "Northwind Media", "is_active": true, "paused": false },
  "country_code": "DE",
  "country_restricted": false,
  "priority": 1,
  "weight": 60,
  "priority_type": "primary",
  "is_active": true,
  "set_offer_name": "Crypto DE",
  "daily_cap": 100,
  "hourly_cap": 12,
  "start_time": null,
  "end_time": null,
  "weekly_schedule": null,
  "timezone": "UTC",
  "created_at": "2026-12-14T10:00:00.000000+00:00",
  "updated_at": "2026-12-14T11:00:00.000000+00:00",

  "status": { "kind": "eligible", "label": "Eligible", "reason": "Will receive leads" },
  "working_hours": { "advertiser": "Mon-Fri 08:00–20:00", "rule": "24/7" },
  "window": { "state": "open", "changes_at": "2026-12-14T20:00:00.000Z", "seconds_left": 15120, "timezone": "UTC" },
  "caps": {
    "daily_used": 86, "daily_cap": 100,
    "hourly_used": 9, "hourly_cap": 12,
    "failed_today": 2,
    "affiliate_country": { "country": "*", "daily_used": 140, "daily_cap": 500, "hourly_used": 20, "hourly_cap": null, "timezone": "UTC" },
    "advertiser_country": null
  },
  "usage": { "daily": 86, "hourly": 9, "failed_daily": 2 },
  "rotation": {
    "group_key": "…|DE|primary|1|60",
    "group_id": "…",
    "position": 1,
    "group_size": 3,
    "is_next": true,
    "label": "Next lead"
  }
}
```

Computed fields — the same values the page shows, from the same code:

| Field | Meaning |
|---|---|
| `status.kind` | Would the router use this rule right now: `eligible`, `rule_off`, `advertiser_inactive`, `paused` (advertiser paused in Distribution Settings), `hours` (outside working hours), `cap` (a cap is full). `reason` says which |
| `advertiser.paused` | Advertiser paused in Distribution Settings — `PATCH /advertisers/:id/distribution { "is_active": true }` resumes it |
| `country_restricted` | Country is in the CRM's restricted countries list |
| `working_hours.advertiser` | The page's **Working Hours** column (advertiser's Distribution Settings). `null` = the advertiser has no settings |
| `working_hours.rule` | The rule's own schedule, summarised |
| `window` | **Hours Left**: `state` is `open` / `closed` (flips at `changes_at`), `always` or `never`. Rule and advertiser hours combined — both must be open |
| `caps.*` | **Leads / Caps**: today's and this hour's sent + pending leads under this rule against its caps, today's failures, the affiliate × country cap (`country: "*"` = the affiliate's default cap) and the advertiser × country pool, when set |
| `usage` | Same numbers as `caps.daily_used` / `hourly_used` / `failed_today` (kept from the first version) |
| `rotation` | Round-robin turn. `null` = not in a group. Only 2+ active rules of one affiliate + country + tier + priority with the **same weight** take turns; the others use a weighted random draw. `label` is `Next lead` or `Turn N`. Turns still skip a rule that is capped or closed at that moment. `group_id` is `null` until the group's first lead |

## Writable fields

| Field | Type | Rules |
|---|---|---|
| `affiliate_id` | UUID | **Required on create.** Must exist |
| `advertiser_id` | UUID | **Required on create.** Must exist |
| `country_code` | string | **Required on create.** 2-letter ISO, stored upper-case |
| `priority` | integer | 1–10. 1 = tried first |
| `weight` | integer | 1–100. Split among rules with the same priority |
| `priority_type` | string | `primary` or `fallback` |
| `is_active` | boolean | Rule on/off |
| `set_offer_name` | string \| null | ≤100 chars. `null` or `""` clears it |
| `daily_cap` | integer | ≥0. Cannot be cleared. Omit on create to use the default (advertiser's daily cap, else 100) |
| `hourly_cap` | integer \| null | ≥0, or `null` for no hourly limit |
| `start_time` / `end_time` | string \| null | `HH:MM` (24h), or `null` |
| `weekly_schedule` | object \| null | Same JSON the CRM's schedule editor saves. Overrides `start_time` / `end_time` |
| `timezone` | string | IANA zone, e.g. `UTC`, `Europe/Berlin` |

Any other field is rejected with `422` (`errors._unknown`).

## Rules

### List — `GET /`

| Query | Description |
|---|---|
| `status` | `all` (default), `active`, `inactive` |
| `affiliate_id` | Only this affiliate |
| `advertiser_id` | Only this advertiser |
| `country` | Comma-separated ISO codes, e.g. `DE,GB` |
| `priority_type` | `primary` or `fallback` |
| `q` | Search affiliate name, advertiser name, or an exact country code |
| `limit` | 1–100, default 25 |
| `cursor` | `next_cursor` from the previous page |
| `include_warnings` | `0` to skip `routing_warnings` |

Newest rules first.

```json
{
  "success": true,
  "data": [ { …rule… } ],
  "counts": { "all": 64, "active": 52, "inactive": 12 },
  "routing_warnings": [
    {
      "key": "…|DE",
      "affiliate_name": "Atlas Traffic",
      "country_code": "DE",
      "severity": "fallback",
      "fallback_advertisers": ["Bluepeak Partners"],
      "reasons": ["Northwind Media: Rule daily cap reached (100/100)"]
    }
  ],
  "next_cursor": "MjAyNi0xMi0xNFQx…"
}
```

- `counts` follow every filter except `status`, for the All / Active / Inactive tabs.
- `routing_warnings` cover the affiliate + country groups of the rules on this page.
  `severity`: `fallback` = no primary rule can take the lead, so a fallback will;
  `rejected` = no active rule can take it, so the lead is rejected.
- `next_cursor` is `null` on the last page.

```bash
curl "$BASE/distribution-rules-api?status=active&country=DE,GB&limit=25" -H "Api-Key: $KEY"
```

### Lookups — `GET /lookups`

```json
{ "success": true, "data": {
  "affiliates":  [ { "id": "…", "name": "Atlas Traffic", "is_active": true } ],
  "advertisers": [ { "id": "…", "name": "Northwind Media", "is_active": true } ],
  "affiliate_ids_with_rules": ["…"],
  "advertiser_ids_with_rules": ["…"],
  "countries_with_rules": ["DE", "GB"],
  "restricted_countries": ["US"]
} }
```

The page's filter dropdowns only list affiliates, advertisers and countries that have rules.

### Get one — `GET /:id`

`data: { …rule… }`, or `404`.

### Create — `POST /`

```bash
curl -X POST "$BASE/distribution-rules-api" \
  -H "Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{ "affiliate_id": "…", "advertiser_id": "…", "country_code": "DE",
        "priority": 1, "weight": 60, "hourly_cap": 12 }'
```

`201` with `data: { …rule… }`. Same affiliate + country + advertiser already exists → `409`.

### Update — `PATCH /:id`

Send only the fields to change. Optional `expected_updated_at` (the rule's
`updated_at` as you last read it): if the rule changed since, nothing is written
and the response is `409` with the current `updated_at`.

```bash
curl -X PATCH "$BASE/distribution-rules-api/$ID" \
  -H "Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{ "is_active": false, "expected_updated_at": "2026-12-14T11:00:00.000000+00:00" }'
```

### Delete — `DELETE /:id`

Optional `?expected_updated_at=…` (URL-encode it: `+` → `%2B`). `data: { "id": "…" }`, or `404`.

### Bulk create — `POST /bulk`

Every affiliate × country × advertiser combination gets a rule with the same
settings. Combinations that already exist are skipped, not errors.

```json
{
  "affiliate_ids": ["…"],
  "country_codes": ["DE", "AT"],
  "advertiser_ids": ["…", "…"],
  "priority_type": "primary", "priority": 1, "weight": 50,
  "daily_cap": 100, "hourly_cap": null, "is_active": true, "set_offer_name": null
}
```

Only the three lists are required. Settings allowed: `is_active`, `priority_type`,
`priority`, `weight`, `daily_cap`, `hourly_cap`, `set_offer_name`.

```json
{ "success": true, "message": "3 rules created, 1 skipped (already exist)", "data": {
  "created_count": 3,
  "skipped_count": 1,
  "skipped": [ { "affiliate_id": "…", "country_code": "DE", "advertiser_id": "…" } ],
  "rules": [ { …rule… } ]
} }
```

`rules` holds at most the first 100 created rules.

### Bulk edit — `PATCH /bulk`

```json
{ "ids": ["…", "…"], "updates": { "is_active": false, "weight": 50 } }
```

`updates` may contain `is_active`, `priority_type`, `priority`, `weight`,
`daily_cap`, `hourly_cap` (the page's Bulk edit fields).
Response: `data: { "updated_count": 2, "not_found": [] }`.

### Bulk delete — `POST /bulk-delete`

```json
{ "ids": ["…", "…"] }
```

Response: `data: { "deleted_count": 2, "not_found": [] }`.

## Round-robin rotation

### Group — `GET /:id/rotation`

```json
{ "success": true, "data": {
  "group_key": "…|DE|primary|1|50",
  "group_id": "…",
  "title": "Atlas Traffic · DE · Primary P1 / W50",
  "affiliate": { "id": "…", "name": "Atlas Traffic" },
  "country_code": "DE", "tier": "primary", "priority": 1, "weight": 50,
  "counting_since": "2026-12-10T09:00:00+00:00",
  "members": [
    { "rule_id": "…", "advertiser": { "id": "…", "name": "Northwind Media" },
      "position": 1, "is_next": true, "sent": 40, "pending": 2, "failed": 1,
      "last_served_at": "2026-12-14T10:58:00+00:00" }
  ]
} }
```

Members are in turn order. Counts are since `counting_since` (the last reset;
`null` = since the group began). A rule that isn't in a group returns `200`
with `data: null`.

### Leads — `GET /:id/rotation/leads`

| Query | Description |
|---|---|
| `advertiser_id` | Only this advertiser's deliveries |
| `status` | `sent`, `pending` or `failed` |
| `since_reset` | `1` (default) = since the last reset, `0` = all |
| `page` | 1-based, default 1 |
| `limit` | 1–100, default 25 |

```json
{ "success": true, "data": {
  "total": 43, "page": 1, "limit": 25, "counting_since": "…",
  "leads": [ {
    "distribution_id": "…", "lead_id": "…", "status": "sent",
    "created_at": "…", "rotation_reverted_at": null,
    "advertiser": { "id": "…", "name": "Northwind Media" },
    "lead": { "firstname": "…", "lastname": "…", "email": "…", "country_code": "DE" }
  } ]
} }
```

Contains lead names and emails — same as the page's View leads dialog.

### Reset — `POST /:id/rotation/reset`

Starts the turns over (every advertiser's count back to 0). Returns the group as
`GET /:id/rotation` does. `409` if no lead has gone through the group yet.

> Resets made through the API are **not** written to the rules' History
> (`audit_logs` needs a user id, which an API key doesn't have).

## Advertiser actions

### Country caps — `GET /advertisers/:id/country-caps`

```json
{ "success": true, "data": {
  "advertiser": { "id": "…", "name": "Northwind Media", "is_active": true },
  "caps": [ { "country_code": "DE", "daily_cap": 300, "hourly_cap": 40, "timezone": "UTC", "is_active": true, "updated_at": "…" } ]
} }
```

A pool shared by **all** affiliates sending that country to this advertiser.
Each rule's own caps still apply inside it.

### Save country caps — `PUT /advertisers/:id/country-caps`

```json
{
  "caps": [ { "country_code": "DE", "daily_cap": 300, "hourly_cap": null, "timezone": "UTC", "is_active": true } ],
  "removed_countries": ["AT"]
}
```

`caps` rows are created or replaced by country; `timezone` defaults to `UTC`,
`is_active` to `true`, caps to `null` (no limit). `removed_countries` are deleted.
Returns the saved list.

### Working hours — `GET /advertisers/:id/working-hours`

```json
{ "success": true, "data": {
  "advertiser": { … },
  "has_settings": true,
  "summary": "Mon-Fri 09:00–17:00",
  "weekly_schedule": { … },
  "start_time": null, "end_time": null, "timezone": "UTC",
  "paused": false
} }
```

### Save working hours — `PUT /advertisers/:id/working-hours`

```json
{ "weekly_schedule": { … } }
```

The same JSON the CRM's working-hours editor saves; `null` = 24/7. Creates the
advertiser's Distribution Settings if it has none. Returns the result as `GET` does.

### Resume / pause — `PATCH /advertisers/:id/distribution`

```json
{ "is_active": true }
```

`true` = the page's **Resume** on a Paused rule. `404` if the advertiser has no
Distribution Settings (then it is never paused).

## Health check

`POST /` with `{ "health_check": true }` → `{ "status": "ok", "function": "distribution-rules-api" }` (no key needed).

## Keeping it in step with the page

The computed columns use a generated copy of the page's code
(`src/lib/scheduleUtils.ts`, `ruleEligibility.ts`, `ruleCaps.ts`,
`distributionRotation.ts`) in `supabase/functions/_shared/rules-engine/`.
After changing any of those files run:

```bash
npm run sync:rules-engine
```

`src/test/rulesEngineSync.test.ts` fails while the copy is out of date.

## Deploying

1. Apply `supabase/migrations/20261214000000_rule_usage_service_role.sql`
   (psql, as in DEPLOYMENT.md). Without it every rule's usage reads as 0 and
   cap-based statuses are never shown.
2. Copy into the functions volume, then restart the functions container:
   - `supabase/functions/distribution-rules-api/` (all files)
   - `supabase/functions/_shared/rules-engine/` (all files)
   - `supabase/functions/_shared/rule-validation.ts`
   - `supabase/functions/_shared/rules-api-auth.ts`
