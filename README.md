# GrantFlow

**A small-business grant workspace demo.** GrantFlow shows how a business could find funding opportunities, organize application deadlines and requirements, and prepare draft notes in one place.

[Open the live demo](https://portfolio-grantflow.zi1cc5.easypanel.host/) · [Log in](https://portfolio-grantflow.zi1cc5.easypanel.host/login) · [UX audit](UX_AUDIT.md) · [Changelog](CHANGELOG.md)

## What this is

GrantFlow is an interactive product demo, not a live grant service. The public landing page is separate from the protected workspace. Demo access uses one shared account, a PIN gate, and username/password login. Credentials are configured by the site owner and are not stored in this repository.

**In the demo you can:**

- Edit a sample company profile and set focus topics that change how sample opportunities are ranked.
- Search and filter the six sample opportunities by keyword and agency.
- Save opportunities to a pipeline, change stages, set target dates, and check off preparation tasks.
- Draft, save, and download application notes, and track readiness tasks.
- Reload the page and keep your work in that browser.

**Important limits:**

- Listings, dates, and amounts are fictional samples. Agency links point to real reference pages, not open solicitations.
- Topic overlap is not an eligibility determination. Nothing here is legal, grant-writing, or eligibility advice.
- Edits live in browser storage. There are no user accounts, cross-device sync, notifications, or live funding data.
- There is no AI generation and no submission to an agency.
- Do not enter confidential or personal information.

## Run locally

Requires Node.js 20 or newer.

```sh
GRANTFLOW_USERNAME=demo-user \
GRANTFLOW_PASSWORD=choose-a-local-password \
GRANTFLOW_PIN=123456 \
PUBLIC_ORIGIN=http://127.0.0.1:8080 \
HOST=127.0.0.1 PORT=8080 node server.js
```

Open `http://127.0.0.1:8080/`. Outside localhost, `PUBLIC_ORIGIN` must use HTTPS. The server fails closed if credentials are missing; `/healthz` returns `503` until they are set.

## Test

```sh
npm ci
npx playwright install chromium
npx playwright test --workers=1
```

The browser suite starts its own server with disposable test credentials. To run it against a deployment, set `GRANTFLOW_TEST_URL`, `GRANTFLOW_USERNAME`, `GRANTFLOW_PASSWORD`, and `GRANTFLOW_PIN`. On Linux, use `npx playwright install --with-deps chromium` if system browser libraries are missing.

## Deploy

The container runs the Node server on port 80 (`Dockerfile`). On EasyPanel it is served at `https://portfolio-grantflow.zi1cc5.easypanel.host` from `main`, with HTTPS terminated by the panel.

Set these environment variables in the hosting dashboard, not in source:

| Variable | Purpose |
|---|---|
| `GRANTFLOW_USERNAME` | Demo username |
| `GRANTFLOW_PASSWORD` | Demo password |
| `GRANTFLOW_PIN` | Numeric access PIN (3–12 digits) |
| `PUBLIC_ORIGIN` | Public HTTPS origin, e.g. `https://portfolio-grantflow.zi1cc5.easypanel.host` |

`PORT` defaults to `8080`; the container sets `80`. `HOST` defaults to `0.0.0.0`. The PIN unlock lasts 5 minutes, sessions last 8 hours or until the container restarts, and attempts are rate-limited per stage. Run a single replica. See [docs/OPERATIONS.md](docs/OPERATIONS.md) for deployment and rotation details.

## Architecture at a glance

- `server.js` — dependency-free Node HTTP server: public landing, login flow, signed cookie sessions, protected workspace assets, response headers.
- `index.html`, `css/landing.css`, `js/landing.js` — public landing page.
- `workspace.html`, `css/styles.css`, `js/app.js`, `js/data.js` — protected workspace and seed data.
- `assets/` — social share card, icons, source SVGs.
- `tests/workspace.spec.js` — responsive, workflow, auth-gate, accessibility, and crawler-metadata checks.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Search and social previews

The homepage is the canonical indexable URL. Workspace routes work as direct links but are `noindex`. `robots.txt` and `sitemap.xml` are public. If the hostname changes, update URLs in `index.html`, `robots.txt`, `sitemap.xml`, and the tests. The share card is `assets/grantflow-share-v1.png` (1200 × 630), rendered from `assets/share-v1.svg`; use a new filename when replacing it.

## Documentation

| Document | Contents |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Routes, server rules, session model, browser storage, headers |
| [docs/OPERATIONS.md](docs/OPERATIONS.md) | Environment, deploy, health check, credential rotation, limitations |
| [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) | Using the demo and what each screen does |
| [PRIVACY.md](PRIVACY.md) | What data is stored and where |
| [SECURITY.md](SECURITY.md) | Demo security model and vulnerability reporting |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Local workflow and contribution rules |
| [SUPPORT.md](SUPPORT.md) | Where to get help and what is in scope |
| [CHANGELOG.md](CHANGELOG.md) | Release history |
| [UX_AUDIT.md](UX_AUDIT.md) | UX findings and verification coverage |

## License

Proprietary demo. No open-source license is granted; see [LICENSE](LICENSE).
