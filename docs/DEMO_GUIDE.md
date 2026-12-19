# Demo guide

## Access

1. Open the landing page at https://portfolio-grantflow.zi1cc5.easypanel.host/ and choose **Open the demo**.
2. Enter the access PIN provided by the site owner, then the demo username and password.
3. You land in the workspace. Use **Log out** in the top bar to end the session.

The landing page is public. `/login` and `/app/` are not indexed and cannot be used without the credentials. The demo uses one shared account; do not enter confidential information.

## Screens

- **Overview** — counts of sample opportunities, items in your pipeline, and readiness tasks, plus recommended items and dates you have saved.
- **Discover** — search by keyword, filter by agency, and open a sample opportunity. Ranking reflects topic overlap with your profile; it is not an eligibility verdict.
- **Opportunity** — sample summary, shared-topic count, an application checklist you can tick, a link to official agency guidance, and actions to save, change stage, set a target date, or remove from the pipeline.
- **Pipeline** — five stages (Saved, Evaluating, Drafting, Review, Submitted) with all saved opportunities.
- **Profile** — edit company name, state/territory, and focus topics. Focus topics drive the sample ranking.
- **Readiness** — three preparation prompts with official links and checkboxes.
- **Draft** — three editable sections with Save draft and Download text actions.

## What persists

Edits are stored in this browser under `localStorage` key `grantflow-demo-v2`. Reloading keeps them; another browser, device, or private window starts fresh. Clearing site data removes them. The server does not store workspace edits.

## What the demo does not do

It does not query live grant databases, verify eligibility, provide legal or grant advice, generate text with AI, submit applications, send notifications, or support multiple users. Agency links open external sites in a new tab.
