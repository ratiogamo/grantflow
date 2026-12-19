# Architecture

GrantFlow is a small server-rendered landing/login site plus a client-side workspace. There is no database, no build step, and no runtime npm dependency.

## Routes

| Path | Access | Response |
|---|---|---|
| `/` | Public | Landing page (`index.html`) |
| `/login` | Public | PIN form, then username/password form after unlock |
| `/unlock` | POST | Checks PIN; sets 5-minute HttpOnly PIN cookie; redirects to `/login` |
| `/login` | POST | Checks username/password after PIN unlock; sets session cookie; redirects to `/app/...` |
| `/logout` | POST | Clears cookies; redirects to `/` |
| `/app/` and `/app/<view>` | Session | Workspace (`workspace.html`); redirects to `/login?next=...` otherwise |
| `/js/app.js`, `/js/data.js` | Session | Workspace scripts; `401` without a valid session |
| `/docs`-down route aliases (`/dashboard`, `/pipeline`, …) | Public | `303` redirect to `/app/...` |
| `/assets/*`, `/css/*`, `/js/landing.js` | Public | Static files |
| `/robots.txt`, `/sitemap.xml` | Public | Static crawler files |
| `/healthz` | Public | `200 ok` when auth env is configured, otherwise `503` |

The workspace uses hash routes (`/app/#/matches`, `/app/#/pipeline`, `/app/#/opportunity/o1`, etc.). Client-side state and history use those hashes.

## Server (`server.js`)

A single Node `http` server. Key rules:

- Configuration requires `GRANTFLOW_USERNAME`, `GRANTFLOW_PASSWORD`, and a 3–12 digit `GRANTFLOW_PIN`; otherwise `/healthz` returns 503 and login renders unavailable.
- `PUBLIC_ORIGIN` (defaults to the deployed origin) is used for form `Origin` checking, cookie names, and secure-cookie flagging. Non-HTTPS origins are rejected outside localhost.
- Tokens are `kind.expiry.nonce.signature`, signed with HMAC-SHA256 using a random key created on boot. `__Host-` cookie names are used in HTTPS deployments. Boot generates a new key, so a restart invalidates all sessions.
- Credentials are compared by hashing with SHA-256 then `timingSafeEqual`; there is no early-exit username check.
- POSTs must be `application/x-www-form-urlencoded`, same-origin, and under 4 KB. Redirects use 303.
- Rate limits: 12 PIN attempts / 20 password attempts per 10 minutes, tracked in a process-local map. (Not shared across replicas.)
- Security headers: strict CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Cache-Control: no-cache` on public files and `private, no-store` otherwise, `X-Robots-Tag: noindex` on non-public responses, HSTS (1 day) when HTTPS.
- Unknown paths return 404; `/` is the only indexable route.

## Client

- `js/data.js` contains the fictional sample profile, six opportunities, checklists, and readiness tasks. No network requests.
- `js/app.js` renders views into `#app`, keeps state in memory, and persists workspace edits to `localStorage` key `grantflow-demo-v2`. It escapes all user-entered strings before insertion into HTML.
- `js/landing.js` forwards legacy `#/...` workspace links to `/login?next=/app/#/...`.
- Rendering uses native HTML links/forms/inputs with CSS only; no framework.

## Assets

`assets/share-v1.svg` is the editable source for the 1200×630 discovery card; `assets/grantflow-share-v1.png` is the deployed PNG. Icons are generated from `assets/icon.svg` into 48px and 180px PNGs. SEO metadata lives in `index.html`, `robots.txt`, and `sitemap.xml`; changing hostnames requires updating all three plus `server.js`'s default `PUBLIC_ORIGIN` and the browser test's expected canonical URL.
