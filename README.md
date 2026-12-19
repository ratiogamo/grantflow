# GrantFlow — Grant Operations Platform (Clickable Prototype)

The grant operations platform for businesses: discover, apply for, and manage government
grants (SBIR/STTR, federal, state) end-to-end — matching, deadlines, requirements,
guardrailed AI drafting, and compliance tracking in one pipeline.

> **Status:** Clickable front-end prototype (no backend). Demonstrates the full UX with
> seed data. Some opportunities are **real records pulled live from the Grants.gov public
> API** on 2026-12-19; others are representative SBIR/STTR-style entries.

## What's in the prototype

| View | Route | Shows |
|---|---|---|
| Dashboard | `#/dashboard` | Snapshot stats, upcoming deadlines, best matches, readiness |
| Matched Grants | `#/matches` | Fit-scored, eligibility-gated opportunities + filters |
| Pipeline | `#/pipeline` | Kanban: discovered → evaluating → drafting → review → submitted |
| Opportunity | `#/opportunity/:id` | Detail, "why this matched", requirements checklist, milestones |
| Company Profile | `#/profile` | Eligibility fingerprint + registration readiness |
| Compliance | `#/compliance` | SAM.gov / CMMC / ITAR / DMS tracking + deadline-linked warnings |
| AI Draft Editor | `#/draft` | Guardrailed drafting with `[NEEDS INPUT]` placeholders |

## Run locally

No build step — it's a static site.

```bash
# Option A: any static server
python3 -m http.server 8080
# open http://localhost:8080

# Option B: Docker (same image Easypanel builds)
docker build -t grantflow .
docker run -p 8080:80 grantflow
```

## Deploy (Easypanel)

Static SPA served by nginx on port 80.

- `Dockerfile` — nginx:alpine serving `index.html`, `css/`, `js/`
- `nginx.conf` — SPA fallback, gzip, no-cache on `index.html`

## Tech

Plain HTML/CSS/JS, hash-routed SPA, no framework, no backend. Seed data in `js/data.js`.

## Companion docs (in the portfolio repo)

- `GRANT_PLATFORM_SPEC.md` — production-grade product & engineering spec
- `GRANT_APP_VIABILITY_ASSESSMENT.md` — market/competitive viability
- `GRANT_STRATEGY.md` — the actual federal grant pipeline this product targets
