# Smart-Medication-Scheduler-Dose-Alarm

[![CI-CD](https://github.com/JaiRajbanshi2/Smart-Medication-Scheduler-Dose-Alarm/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/JaiRajbanshi2/Smart-Medication-Scheduler-Dose-Alarm/actions/workflows/ci-cd.yml)

A learning project that helps people plan a medication schedule and get reminded when each dose is due. For education only. Not medical advice. Made-up data only.

## How we ship

1. **Work on a feature branch** (`feature/<name>`) made from `dev`.
2. **Open a pull request into `dev`.** GitHub Actions runs the `quality` check: lint, typecheck, tests, build and a security audit of production packages. A pull request can only be merged when it passes.
3. **Merge into `dev`** → the pipeline deploys to the development site (`https://dev--<site>.netlify.app`).
4. **Pull request `dev` → `test`** → deploys to staging (`https://test--<site>.netlify.app`).
5. **Pull request `test` → `main`** → deploys to production (`https://<site>.netlify.app`). At most twice a week, to save Netlify credits.

Nobody pushes directly to `main`, `test` or `dev`: a GitHub ruleset blocks it. Secrets live only in GitHub secrets and local `.env` files, never in the code.
