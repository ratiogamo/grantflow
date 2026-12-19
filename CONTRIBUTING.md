# Contributing

GrantFlow is a small vanilla HTML/CSS/JS demo served by a dependency-free Node.js HTTP server. Contributions should keep it simple, accessible, and honest about what the demo does.

## Local workflow

1. Fork or branch from `main`.
2. Make the change.
3. Run the checks:

   ```sh
   npm ci
   npx playwright install chromium
   npx playwright test --workers=1
   node --check server.js
   ```

4. Open a pull request describing the change and the tests you ran.

## Guidelines

- Keep the landing page separate from the protected workspace; never weaken the server-side session or PIN checks to make a UI flow easier.
- Do not commit credentials, secrets, or real personal data. Test credentials are disposable values in `playwright.config.js`.
- Keep sample opportunity data clearly fictional. Do not present sample entries as live solicitations.
- Preserve keyboard access, visible focus, labels, and responsive layouts from 320 px upward.
- Avoid external scripts, trackers, and runtime dependencies unless discussed in an issue first.
- Update README or docs when routes, environment variables, or behavior change.
