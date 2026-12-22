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

## Launch checklist (handbook Appendix E)

Checked against the repository, GitHub settings and the live site.

- [x] 1. Repository is public and contains no secrets (searched for `sk_`, `whsec_`, `postgres://`, `npg_`: none found).
- [x] 2. `.env` and `.env.local` are in `.gitignore`; only `.env.example` (names, no values) is committed.
- [x] 3. Secret scanning, push protection, Dependabot alerts and security updates, and CodeQL default setup are on.
- [x] 4. Ruleset on `main`, `test`, `dev`: pull request required, `quality` check required, force-push and deletion blocked.
- [x] 5. Every API function validates input with Zod and returns 400 with a safe message on bad input.
- [x] 6. Every API function that reads or changes data checks the session and filters by the signed-in user's id.
- [x] 7. Google ID tokens are verified on the server (signature, issuer, expiry, audience = our client id, verified email).
- [x] 8. Session cookie is `HttpOnly`, `Secure`, `SameSite=Lax`, signed with `SESSION_SECRET`, expires after 7 days, and is ended on the server at sign-out.
- [x] 9. Turnstile is verified on the server (siteverify) before sign-in; every other form requires a signed-in session.
- [x] 10. Stripe: the price is set on the server, the webhook signature is verified with `STRIPE_WEBHOOK_SECRET`, and only `sk_test_` keys are accepted.
- [x] 11. Errors shown to users never include stack traces, SQL or secrets; logs never contain tokens or health details.
- [x] 12. Security headers are set in `netlify.toml` (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`).
- [x] 13. Analytics events contain no health data, names or emails; there is no autocapture or session recording, so no text input is ever captured.
- [x] 14. Every page shows "For education only. Not medical advice. In an emergency, call your local emergency number."
- [x] 15. All data in the app is fake (demo) data: the demo account only contains made-up medicines (confirmed by the author).
