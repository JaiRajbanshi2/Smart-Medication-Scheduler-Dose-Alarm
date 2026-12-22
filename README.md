# Smart Medication Scheduler

[![CI-CD](https://github.com/JaiRajbanshi2/Smart-Medication-Scheduler-Dose-Alarm/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/JaiRajbanshi2/Smart-Medication-Scheduler-Dose-Alarm/actions/workflows/ci-cd.yml)

**Live app:** https://smart-med-scheduler-jai.netlify.app

> **For education only. Not medical advice. In an emergency, call your local emergency number.**
> This is a learning project. Use made-up example medicines only — never real health information.

## What it does and for whom

A simple web app for anyone who wants to plan medication doses and be reminded when each one is due.

- **Medicines:** add, edit, search and remove medicines with a dose, one or more times a day, and a schedule (just once, every day, or once a week, with start and optional end dates).
- **Today:** a checklist of today's doses, sorted by time, with "X of Y taken".
- **Home:** today's doses with Taken / Skip / Undo and an on-screen dose alarm (beep) while the page is open.
- **Sign in with Google**, so each person sees only their own medicines on any device.
- **Support:** an optional one-time "Supporter" payment in Stripe **test mode**; it only unlocks a thank-you badge, every feature stays free.

## Screenshots

**Home** — what the app does, with the analytics consent banner (nothing is tracked until "Allow"):

![Home page](docs/screenshots/home.png)

**Sign in** — Cloudflare Turnstile check, then Sign in with Google:

![Sign-in page](docs/screenshots/login.png)

**About** — learning project, fake data only, and the disclaimer:

![About page](docs/screenshots/about.png)

## Architecture

```
Browser (React + Vite + Tailwind)
   │  fetch /api/*  (session cookie)
   ▼
Netlify Functions (TypeScript)  ── Google (verify sign-in token)
   │  Zod validation,             ── Cloudflare Turnstile (bot check)
   │  requireUser(), Drizzle      ── Stripe (Checkout + signed webhook)
   ▼
Neon Postgres (development / staging / production branches)

Browser ── PostHog (usage analytics, only after "Allow", no health data)
```

## Tech stack

- **Frontend:** React 19, TypeScript (strict), Vite, Tailwind CSS 4, React Router
- **Backend:** Netlify Functions v2 (`netlify/functions`, routes under `/api/*`)
- **Database:** Neon Postgres with Drizzle ORM (`src/db/schema.ts`, migrations in `drizzle/`)
- **Validation:** Zod on every API input
- **Auth:** Sign in with Google (`google-auth-library`), signed session cookie (`jose`)
- **Bot protection:** Cloudflare Turnstile
- **Analytics:** PostHog (`posthog-js`), consent first
- **Payments:** Stripe test mode (`stripe`)
- **Tests:** Vitest + React Testing Library
- **CI/CD:** GitHub Actions → Netlify (dev, staging, production)

## Run it locally

1. Install Node.js 24+ and run `npm install`.
2. Copy `.env.example` to `.env.local` and fill in your own values (see below). `.env.local` is git-ignored.
3. Create the database tables: `npm run db:migrate`
4. Start the app and API together: `npm run dev` → http://localhost:8888

Other commands: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run db:generate` (after changing the schema).

## Environment variables (names only)

| Name                                               | Secret?      | What it's for                                                               |
| -------------------------------------------------- | ------------ | --------------------------------------------------------------------------- |
| `APP_ENV`, `APP_URL`                               | no           | Which environment this is (`local`, `development`, `staging`, `production`) |
| `DATABASE_URL`                                     | **yes**      | Neon connection string (each environment has its own branch)                |
| `SESSION_SECRET`                                   | **yes**      | Signs the session cookie (different per environment)                        |
| `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID`        | no           | Google sign-in client                                                       |
| `VITE_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | no / **yes** | Cloudflare Turnstile (test keys locally)                                    |
| `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST`            | no           | PostHog project                                                             |
| `STRIPE_SECRET_KEY`                                | **yes**      | Stripe sandbox key (`sk_test_` only — live keys are refused)                |
| `STRIPE_PRICE_ID`                                  | no           | The Supporter price (set on the server, never by the browser)               |
| `STRIPE_WEBHOOK_SECRET`                            | **yes**      | Verifies Stripe webhook signatures                                          |

Secrets live only in GitHub environment secrets and local `.env.local`, never in the code.

## How deployment works

1. Work on a `feature/<name>` branch made from `dev`.
2. Open a pull request into `dev`. GitHub Actions runs the **quality** check (lint, typecheck, tests, build, `npm audit`); it must pass before merging.
3. Merging into `dev` deploys the development site; a pull request `dev` → `test` deploys staging; `test` → `main` deploys production (at most twice a week, to save Netlify credits).
4. Each deploy runs the database migrations for that environment's Neon branch first.

Nobody pushes directly to `main`, `test` or `dev`: a GitHub ruleset blocks it and requires the quality check.

## Security

Full checklist: [`docs/security.md`](docs/security.md). In short:

- Every `/api` route checks the signed session and only returns the signed-in user's own rows (two-user tests prove it).
- Google sign-in tokens and Turnstile tokens are verified on the server.
- Session cookie: `HttpOnly`, `Secure`, `SameSite=Lax`, 7 days; signing out ends the session on the server too.
- Zod validates every input; Drizzle uses parameterised queries.
- Stripe: server-side price, signed webhooks, test keys only.
- Errors never show stack traces, SQL or secrets; logs never contain tokens or health data.
- Security headers in `netlify.toml`; secret scanning, push protection, Dependabot and CodeQL are on.

## Known limitations

- Dose alarms only work while the page is open (no phone or email notifications).
- No history view of past days.
- No rate limiting on sign-in and no Content-Security-Policy header yet.
- The "other user" API tests use an in-memory stand-in for the database; the real SQL isn't yet tested against a test database.
- Google sign-in is in "Testing" mode, so only listed test users can sign in.
- Medicines saved in the browser before accounts existed aren't copied into accounts.

## How I used Claude Code

This app was built with Claude Code as a coding partner, with me making the product and safety decisions.

- **Project rules:** [`CLAUDE.md`](CLAUDE.md) tells Claude the stack and the rules it must follow (Zod on every input, only the signed-in user's rows, no secrets, tests for every change, feature branches and pull requests). `.claude/settings.json` blocks it from reading `.env` files.
- **An AI team** in [`.claude/agents`](.claude/agents):
  - **product-manager** turned features into user stories and acceptance criteria (e.g. issue #14, Today's checklist);
  - **qa-tester** wrote edge-case tests and found a real bug (bad saved data could crash the Today page);
  - **security-reviewer** checked changes against the OWASP Top 10 (it found that sign-out didn't end a copied session — fixed in #26);
  - **code-reviewer** reviewed pull requests against `CLAUDE.md` (it caught that tapping a dose twice quickly could leave the screen and database disagreeing — fixed in #23).
- **Plan first:** bigger features (Today's checklist, sign-in) started in plan mode, and I approved the plan before any code was written.
- **Checking its work:** Claude made mistakes that the checks caught — a test file placed in the functions folder broke the first deploy (week 4), and a mix-up with the Stripe webhook secret meant payments didn't confirm until a fresh deploy (week 8). Every change still had to pass lint, typecheck, tests and build, plus my review, before merging.
