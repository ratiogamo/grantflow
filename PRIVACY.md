# Privacy notice — GrantFlow demo

_Last updated: 2026-12-19_

GrantFlow is a demonstration app. It does not sell data and does not run analytics, advertising, tracking pixels, or third-party scripts.

## What is stored

- **Browser-local workspace data:** company profile fields you enter, saved opportunity stages, target dates, checklist and readiness marks, and draft notes are stored in `localStorage` in your browser under the key `grantflow-demo-v2`. They stay on your device and are not uploaded to the server.
- **Authentication cookies:** the server sets a short-lived HttpOnly PIN cookie after a correct PIN, then removes it and sets an HttpOnly session cookie after login. The session ends after 8 hours, on logout, or when the container restarts. Cookies contain a signed expiry and random nonce, not your username or password.
- **Server-side state:** rate-limit counters and session-signing keys are kept in memory for the life of the container. GrantFlow does not create server-side user profiles or store draft content.
- **Hosting infrastructure:** EasyPanel and its reverse proxy may process standard request metadata (such as IP address, user agent, and timestamp) to deliver and protect the site. Referrer information is limited to the same origin by the app's `Referrer-Policy` header.

## Your choices

You can clear workspace data at any time by clearing this site's browser storage or using a private window. Logging out ends the session. Because the demo uses one shared account, do not enter confidential, personal, or regulated information.

## Contact

For privacy questions, open an issue in the repository. Do not include sensitive information in a public issue.
