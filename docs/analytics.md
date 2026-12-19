# Analytics event plan

We use PostHog to learn which features people use. **We never send health data**: no medicine names, doses, times, schedules, dose counts, search text or email. Learning project: made-up data only.

## Rules

- **Nothing is sent until the user clicks "Allow"** on the consent banner. "Decline" (or a browser that sends Do Not Track / Global Privacy Control) means nothing is ever sent.
- Users are identified only by our **internal user id** (a random uuid), never by email or name.
- **No autocapture, no session recording, no heatmaps.** Only the events below.
- Page views send the **path only** (e.g. `/medicines`), never query strings.
- Every event's properties go through an **allowlist**; anything else is dropped before sending.

## Events

| Event                | When it fires                                                       | Properties (allowlist)                                               |
| -------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `$pageview`          | A page is shown (Home, Today, Medicines, About, Login)              | `path` (e.g. `/today`)                                               |
| `signed_in`          | Google sign-in succeeds                                             | none                                                                 |
| `medicine_added`     | A medicine is saved on the Medicines page                           | `repeat` (`once` / `daily` / `weekly`)                               |
| `medicine_removed`   | A medicine is removed                                               | none                                                                 |
| `dose_marked`        | A dose is marked on Home or Today                                   | `status` (`taken` / `skipped` / `undone`), `page` (`home` / `today`) |
| `checkout_started`   | The user clicks the Premium (supporter) button                      | `plan` (`supporter`)                                                 |
| `checkout_completed` | The app shows the user as Premium after Stripe confirms the payment | `plan` (`supporter`)                                                 |

## What these answer

- Do people come back to **Today** (`$pageview` on `/today`)?
- Do people who add a medicine go on to mark doses (`medicine_added` → `dose_marked`)?
- How many people start checkout and finish it (`checkout_started` → `checkout_completed`)?

## Never send

Medicine names, doses, times, dates, repeat end dates, how many medicines or doses someone has, search text, error messages containing user input, email, name, Google id, or anything from the browser's saved data.
