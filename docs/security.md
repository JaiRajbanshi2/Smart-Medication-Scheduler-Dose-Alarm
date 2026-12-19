# Security

How Smart Medication Scheduler defends against four of the OWASP Top 10:2025 risks. Learning project: made-up data only.

## A01 Broken Access Control

Every `/api` route calls `requireUser()`, which takes the user id only from the signed session cookie (never from the request), and every database query is filtered by that id, so one user can't read, change or delete another user's medicines or doses (they get 404), which an automated two-user test checks.

## A02 Security Misconfiguration

Secrets (database URL, session secret, Turnstile secret) live only in GitHub environment secrets and in a git-ignored `.env.local`, each environment has its own database and session secret, and the site sends security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`) while error responses stay generic and never include details or secrets.

## A05 Injection

All database access goes through Drizzle ORM with parameterised queries (no SQL built from strings), every API input is checked with Zod (types, formats, lengths), and React escapes everything it displays, so user text can't run as SQL or as script.

## A07 Authentication Failures

Sign-in uses Google: the server verifies the Google ID token (signature, issuer, expiry, our client ID, verified email) and first checks a Cloudflare Turnstile token, then issues a signed session cookie that is `HttpOnly`, `Secure`, `SameSite=Lax` and expires after 7 days, and signing out ends the session on the server so even a copied cookie stops working.

## Known limits (from the security review)

- No rate limiting on sign-in yet; Turnstile slows down automated attempts.
- No Content-Security-Policy header yet.
- The Turnstile check doesn't yet verify the hostname; tokens are single-use and expire after 5 minutes.
