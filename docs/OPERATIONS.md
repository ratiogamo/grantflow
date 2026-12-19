# Operations

## Deployment

- Service: EasyPanel project `portfolio`, service `grantflow`, built from `ratiogamo/grantflow` branch `main` with root `Dockerfile`.
- Container: `node:24-alpine`, runs as `node`, listens on port 80. EasyPanel terminates HTTPS for `https://portfolio-grantflow.zi1cc5.easypanel.host`.
- Build command: none (runtime has no npm dependencies). Health check: `wget -qO- http://127.0.0.1/healthz`.
- Replicas: **1**. Rate limits and session keys are in memory, so multiple replicas would not share state and sessions would be inconsistent.
- Auto-deploy is off; deploy from the panel after pushing `main`.

## Required environment variables

| Name | Meaning |
|---|---|
| `GRANTFLOW_USERNAME` | Shared demo username |
| `GRANTFLOW_PASSWORD` | Shared demo password |
| `GRANTFLOW_PIN` | 3–12 digit numeric PIN |
| `PUBLIC_ORIGIN` | HTTPS origin; defaults to the production URL |
| `PORT` | Optional; container sets `80` |
| `HOST` | Optional; defaults to `0.0.0.0` |

Never put values in the repo. Set them in EasyPanel's service environment. The credentials currently used for the live demo are the temporary owner-provided ones and are not recorded in this repository. Rotate them by updating the environment and redeploying/restarting the service; all sessions end on restart.

## Checks

- Local: `node --check server.js && node --check js/app.js && node --check js/data.js && node --check js/landing.js`, then `npx playwright test --workers=1`.
- Live (from a machine with Playwright): run the same suite with `GRANTFLOW_TEST_URL`, `GRANTFLOW_USERNAME`, `GRANTFLOW_PASSWORD`, `GRANTFLOW_PIN`.
- Manual probe: `/` 200, `/login` 200, `/healthz` 200, `/app/` 303 to login when logged out, `/js/app.js` 401 when logged out, `/robots.txt` 200, `/assets/grantflow-share-v1.png` 200 image/png.

## Failure behavior

- Missing/invalid env: `/healthz` returns 503; the login page renders "Demo access is temporarily unavailable."
- Container restart: sessions, rate-limit counters, and legacy cookies invalidate; users must log in again.
- Forgot PIN/password: update `GRANTFLOW_*` env in EasyPanel and restart the service.
- Hosting/panel outage: the app has no local fallback; check the EasyPanel service actions and container logs.

## Limitations to keep in mind

This is a single-account public demo: no database, no real user accounts, no grant feed, no AI writing, and no agency submission. See [PRIVACY.md](../PRIVACY.md) and [SECURITY.md](../SECURITY.md).
