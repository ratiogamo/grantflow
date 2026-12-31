# GrantFlow

A grant-service workspace for one owner who writes and submits grants for clients for a flat fee.

Inquiry → client intake → service agreement → find a grant → draft → client approval → submit → follow up → awarded or declined → client report → fee paid.

## What it does
- Public page with an inquiry form; inquiries become client files.
- Client intake, SAM.gov expiry warnings and a printable service agreement template (have a lawyer review it).
- Grants.gov search and import; state, city and foundation grants are added by hand.
- Seven-section application draft, optional AI drafting with your own Anthropic key, file uploads and a submission checklist.
- An application cannot be marked submitted without recorded client approval, a date and a confirmation number.
- Follow-up log, deadlines, fees, win rate and a private read-only report link per client.

It does not submit to funders. You submit in the funder's portal under your own delegated login and record the confirmation here.

## Run
Node 22 or later, no runtime dependencies.

| Variable | Purpose |
|---|---|
| `GRANTFLOW_USERNAME`, `GRANTFLOW_PASSWORD`, `GRANTFLOW_PIN` | Owner sign-in (PIN is 3–12 digits) |
| `PUBLIC_ORIGIN` | Exact public HTTPS origin |
| `DATA_DIR` | Where records and uploads are stored (`/data` in Docker). **Mount a persistent volume here.** |
| `PORT`, `HOST` | Listen address |

`npm start` runs the server. `npm test` runs the browser tests against a throwaway local server.

## Data
Records are in `DATA_DIR/db.json`, uploads in `DATA_DIR/files`. The last 14 changed days are kept as `backup-*.json` on the same disk, so also download records from Settings. Never commit data. Do not store tax IDs, Social Security numbers, bank details or client passwords.
