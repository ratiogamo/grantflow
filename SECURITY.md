# Security policy — GrantFlow demo

## Scope

GrantFlow is a single-account demonstration. It is not designed for confidential data, regulated data, or production user accounts. Do not enter sensitive information.

## Reporting a vulnerability

Please report security problems privately through GitHub's **Security → Report a vulnerability** flow for `ratiogamo/grantflow` (private vulnerability reporting). If that option is unavailable, open an issue that describes the area without publishing exploit details, and ask for a private channel.

Include the affected route, a short reproduction, and the impact you believe is possible. Do not test against accounts, data, or systems you do not own, and do not run denial-of-service or high-volume traffic against the live demo.

## What the demo does

- Public landing page at `/`; workspace and workspace scripts require a valid server-issued session cookie.
- Two-step login: numeric PIN (`/unlock`) first, then a shared username/password (`/login`).
- Passwords, PINs, and credentials are compared using constant-time digest comparison; credentials are read from environment variables and are not committed.
- Cookies are HttpOnly, SameSite=Lax, and Secure in HTTPS deployments; session tokens are signed with a per-process random key and expire after 8 hours.
- Login attempts are rate-limited per stage in memory on the single replica.
- Responses set a restrictive Content-Security-Policy, `nosniff`, same-origin referrer policy, no-store caching on non-public responses, and HSTS on HTTPS.
- No runtime third-party dependencies or external scripts.

## Known limitations

- One shared account for all visitors; no per-user authorization, audit trail, password recovery, or revocation UI.
- Sessions and rate limits live in memory: a restart logs everyone out and clears counters; state does not share across replicas.
- The PIN is a demo gate, not a strong second factor.
- The app does not log access internally; hosting infrastructure may retain standard request metadata.
