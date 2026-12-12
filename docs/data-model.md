# Data model

Three tables in Neon Postgres, managed with Drizzle (schema in `src/db/schema.ts`). Made-up data only, never real patient data.

```
users 1 ──── * medicines 1 ──── * dose_logs
  │                                  │
  └──────────────── * ───────────────┘   (dose_logs.user_id, for fast "my doses" queries)
```

## users

One row per person. Until sign-in arrives in week 6, the API uses a single demo user whose id comes from `DEMO_USER_ID`.

| Column | Type | Rules | Why |
|---|---|---|---|
| `id` | uuid | primary key, default random | Internal id; never shown to other users. |
| `google_sub` | text | unique, nullable | Google's stable user id, filled in week 6. Nullable so the demo user can exist now. |
| `email` | text | nullable | Only if needed for display; never sent to analytics. |
| `created_at` | timestamptz | required, default now | When the account was created. |
| `updated_at` | timestamptz | required, default now | Last change. |

## medicines

What the Medicines page manages today, moved from the browser.

| Column | Type | Rules | Why |
|---|---|---|---|
| `id` | uuid | primary key, default random | Stable id used in URLs and dose logs. |
| `user_id` | uuid | required, foreign key → `users.id`, on delete cascade | Every user-owned row has an owner; deleting a user deletes their medicines. |
| `name` | text | required, 1–100 characters | Medicine name (made-up). |
| `dose` | text | required, 1–50 characters | Free text like "1 tablet" or "5 ml"; format only, never checked medically. |
| `times` | text[] | required, 1–12 items, each `HH:MM` | Times of day; an array keeps the MVP to one table instead of a separate times table. |
| `repeat` | text | required, one of `once`, `daily`, `weekly` | Matches the app's repeat setting. |
| `start_date` | date | required | First day (or the only day for `once`). |
| `end_date` | date | nullable, must be ≥ `start_date` | Optional last day for repeating medicines. |
| `created_at` | timestamptz | required, default now | |
| `updated_at` | timestamptz | required, default now | |

Index: `(user_id)` so "list my medicines" is fast.

## dose_logs

One row per dose marked Taken or Skipped. No row means "not marked yet".

| Column | Type | Rules | Why |
|---|---|---|---|
| `id` | uuid | primary key, default random | |
| `user_id` | uuid | required, foreign key → `users.id`, on delete cascade | Owner check on every query without a join. |
| `medicine_id` | uuid | required, foreign key → `medicines.id`, on delete cascade | Removing a medicine removes its logs. |
| `date` | date | required | The user's **local** calendar date, not a server timestamp (avoids time-zone bugs). |
| `time` | text | required, `HH:MM` | Which of the medicine's times this dose is. |
| `status` | text | required, one of `taken`, `skipped` | Undo deletes the row. |
| `created_at` | timestamptz | required, default now | |
| `updated_at` | timestamptz | required, default now | |

Unique: `(medicine_id, date, time)` so marking the same dose twice can't create two rows.
Index: `(user_id, date)` so "today's doses for me" is fast.

## Rules every API route follows

- The user id always comes from the server (`DEMO_USER_ID` now, the session in week 6), never from the request.
- Every query filters by that user id; another user's ids return 404.
- Every input is validated with Zod (lengths, `HH:MM`, allowed repeat/status values, `end_date ≥ start_date`).
