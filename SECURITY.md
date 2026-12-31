# Security policy — GrantFlow

## Scope

GrantFlow is a single-owner app that holds client grant records. It is not built for regulated data: do not store tax IDs, Social Security numbers, bank details or passwords.

## Reporting a vulnerability

Please report security problems privately through GitHub's **Security → Report a vulnerability** flow for `ratiogamo/grantflow` (private vulnerability reporting). If that option is unavailable, open an issue that describes the area without publishing exploit details, and ask for a private channel.

Include the affected route, a short reproduction, and the impact you believe is possible. Do not test against accounts, data, or systems you do not own, and do not run denial-of-service or high-volume traffic against the live site.

## Controls
- Admin sign-in comes from the environment; representative passwords are stored as scrypt hashes. Role limits are enforced by the server.
- PIN, then username and password, with throttled attempts. Sessions last 8 hours or until restart.
- Records and files need a session; writes require the exact site origin; strict Content Security Policy.
- Report links are long random tokens the owner can revoke.
- Data on the server disk is not encrypted by the app. Use a long password and PIN.
