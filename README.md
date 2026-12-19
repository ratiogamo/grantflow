# GrantFlow — Funding workspace prototype

[Public landing page](https://portfolio-grantflow.zi1cc5.easypanel.host/) · [Demo login](https://portfolio-grantflow.zi1cc5.easypanel.host/login) · [UX audit](UX_AUDIT.md)

1. **Profile:** enter basic company information and focus topics.
2. **Discover:** search and filter the sample catalog; open a card to see topic overlap, an example checklist, and official agency resources.
3. **Pipeline:** save a card, change its stage, set your own target date, and check off application steps.
4. **Draft and readiness:** save notes, download them as text, and track preparation tasks.

The public landing page is separate from the PIN-and-login-gated dashboard. This is one shared demo account, not a production identity system. Listings and dates are fictional, agency links are informational, and topic overlap is not an eligibility check. Edits stay in the browser; there is no live grant feed, AI drafting, agency submission, or cross-device sync. Don't enter confidential information.

## Develop and test

```sh
npm ci
npx playwright install chromium
npx playwright test --workers=1
```

The tests start the Node server with disposable test credentials. To run it yourself, set `GRANTFLOW_USERNAME`, `GRANTFLOW_PASSWORD`, `GRANTFLOW_PIN`, and `PUBLIC_ORIGIN` in your shell, then run `node server.js`. Local defaults are host `0.0.0.0` and port `8080`; for local-only testing use `HOST=127.0.0.1` and `PUBLIC_ORIGIN=http://127.0.0.1:8080`. `GRANTFLOW_TEST_URL` targets a deployed server instead and requires its credentials to be supplied via the same environment variables. On Linux, use `npx playwright install --with-deps chromium` if the system browser libraries are missing.

EasyPanel serves the Node app on port 80 from `main` and terminates HTTPS. Set the three credential variables in the service environment, not in source. `/healthz` fails closed if credentials are missing. The PIN unlock expires after five minutes; sessions expire after eight hours or when the service restarts. Login attempts are throttled per stage on the single demo replica. Previous links redirect to the protected workspace.

## Search and social previews

The homepage is the only canonical indexable URL. Existing workspace routes still work but are not intended as separate search results. If the hostname changes, update the URLs in `index.html`, `robots.txt`, `sitemap.xml`, and the browser test. The editable share-card source is `assets/share-v1.svg`; the `1200 × 630` PNG is what crawlers fetch. Use a new filename when replacing the share image so link preview caches can refresh.
