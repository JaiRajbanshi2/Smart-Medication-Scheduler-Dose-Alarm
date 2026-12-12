# Product brief: Smart Medication Scheduler

## Summary

Smart Medication Scheduler helps people plan their medication schedule and get reminded when each dose is due.

This is a **learning project**. It must never store real patient data, and it does not diagnose or give medical advice.

## Who it's for

Anyone who wants a simple way to plan medication doses and be reminded when each one is due. Because this is a learning project, people should only ever enter made-up example data.

## Safety and scope rules

- Never store real patient data. Use made-up example medications only.
- No diagnosis, dosage advice, drug-interaction checks or other medical guidance.
- Every page shows this disclaimer: "For education only. Not medical advice. In an emergency, call your local emergency number."
- Never send health data (medication names, doses, schedules) to analytics.

## What exists today

A single page: a landing section and the scheduler underneath it. Everything is saved in the browser (`localStorage`), with no server.

- **Landing:** app name, one-sentence description, three feature highlights, a "Get started" button that scrolls to the scheduler, and the disclaimer in the footer.
- **Add a medication:** name, dose, one or more times a day, and a repeat setting:
  - Just once, on a chosen date.
  - Every day, from a start date with an optional end date.
  - Once a week, on the start date's weekday, with an optional end date.
- **Today:** that day's doses in time order, each marked Upcoming, Due now, Taken or Skipped, with Taken, Skip and Undo buttons.
- **Dose alarm:** an on-screen alert and a short beep when a dose comes due, while the page is open.
- **Your medications:** a list of everything added, with its schedule and a Remove button.

Known limits:

- Alarms only work while the page is open. There are no system or phone notifications.
- Data lives in one browser only and is lost if site data is cleared.
- There is no history view for past days.
- Medications can't be edited, only removed and added again.

## Planned

From the stack in [CLAUDE.md](../CLAUDE.md). None of this is built yet.

- **Accounts:** Sign in with Google, with a server-side session cookie.
- **Server storage:** medications and dose records in Neon Postgres (via Drizzle), behind Netlify Functions at `/api/*`. Every route validates input with Zod and only returns the signed-in user's own rows.
- **Bot protection:** Cloudflare Turnstile on forms that write data.
- **Analytics:** PostHog for usage events only, with no health data.
- **Payments:** Stripe in sandbox (test) mode only.

## Non-goals

- Medical advice, diagnosis or interaction checking.
- Storing or processing real patient or health records.
- Real payments.

## Decisions

- **Payments unlock (#8):** a one-time "Supporter" tip in Stripe test mode. It unlocks only a thank-you badge. Adding and viewing medicines, the Today checklist, alarms, Taken/Skip/Undo and the disclaimer stay free for everyone, always.
- **Browser medicines on first sign-in (#5):** never moved silently. On first sign-in, ask once whether to copy them to the account ("Copy" / "Not now"). The browser copy is cleared only after the server confirms the save.
- **Analytics package (#7):** `posthog-js`, PostHog's official SDK, is approved. Tracking starts only after the user clicks "Allow", and no health data is ever sent.
- **Editing medicines:** done. Medicines can be edited on the Medicines page.

## Open questions

- Should reminders go beyond the open page (browser notifications or email), and how would that work with the "no real patient data" rule?
- Do we need a history view of past days, and how far back?
