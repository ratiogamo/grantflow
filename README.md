# GrantFlow — Funding workspace prototype

[Open the demo](https://portfolio-grantflow.zi1cc5.easypanel.host/) · [UX audit](UX_AUDIT.md)

1. **Profile:** enter basic company information and focus topics.
2. **Discover:** search and filter the sample catalog; open a card to see topic overlap, an example checklist, and official agency resources.
3. **Pipeline:** save a card, change its stage, set your own target date, and check off application steps.
4. **Draft and readiness:** save notes, download them as text, and track preparation tasks.

This is a static prototype. Listings and dates are fictional, agency links are informational, and topic overlap is not an eligibility check. The browser stores edits locally; there is no sign-in, live grant feed, AI drafting, agency submission, or cross-device sync. Don't enter confidential or sensitive information.

## Develop and test

```sh
python3 -m http.server 8080
# Open http://localhost:8080/

npm ci
npx playwright install chromium
npx playwright test --workers=1
```

The browser suite starts its own static server. Set `GRANTFLOW_TEST_URL` to run it against a deployment instead. On Linux, use `npx playwright install --with-deps chromium` if the system browser libraries are missing.

EasyPanel serves the app with nginx on port 80 from this repo’s `main` branch. Production supports hash links and direct paths. The Python development server supports hash links only.

## Search and social previews

The homepage is the only canonical indexable URL. Existing workspace routes still work but are not intended as separate search results. If the hostname changes, update the URLs in `index.html`, `robots.txt`, `sitemap.xml`, and the browser test. The editable share-card source is `assets/share-v1.svg`; the `1200 × 630` PNG is what crawlers fetch. Use a new filename when replacing the share image so link preview caches can refresh.
