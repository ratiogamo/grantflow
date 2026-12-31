# Changelog

## 2.1.0

- Representative logins with assigned clients and server-enforced limits.
- Client portal with self-serve details, draft review and approval.
- Next step, readiness, risk warnings, insights, draft reuse and calendar export.

## 2.0.0 — 2026-12-31

- GrantFlow is now a grant-service workspace: inquiries, clients, Grants.gov import, drafting, submission gate, follow-up, client reports and flat-fee tracking.
- Records are stored on the server in `DATA_DIR`; the sample data and browser-only storage are gone.

## 2026-12-19 — Public demo readiness

- Added LICENSE, privacy notice, security policy, contribution guide, support guide, demo guide, architecture and operations docs.
- Refreshed README and repository metadata; documented environment variables and deployment assumptions.
- Updated the container comment so it matches the Node server.

## 2026-12-19 — Public landing and gated login

- Split `/` (public landing page) from `/app/` (protected workspace).
- Added server-side two-step login: access PIN, then username and password; sessions are signed, HttpOnly cookies.
- Added logout, rate limiting, security headers, `/healthz`, and direct-route handling.

## 2026-12-19 — Social previews and SEO

- Added 1200 × 630 share card, Open Graph and X metadata, favicons, canonical URL, structured data, robots.txt, and sitemap.xml.

## 2026-12-19 — Responsive UX rebuild

- Rebuilt navigation, cards, pipeline and forms for mobile; fixed deep links and not-found handling.
- Made search, filters, checklist, pipeline, target dates, drafts and readiness tasks work with browser-local persistence.
- Added Playwright coverage for 320–1920 px viewports, keyboard, accessibility scan, and mobile flows.
