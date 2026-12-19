// Database tables (see docs/data-model.md). Made-up data only.
import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  // Filled in week 6 (Sign in with Google); null for the demo user.
  googleSub: text('google_sub').unique(),
  email: text('email'),
  // Every session cookie carries this number. Signing out increases it, so
  // all older cookies (even copied ones) stop working at once.
  sessionVersion: integer('session_version').notNull().default(0),
  // Set only by a verified Stripe webhook (test mode). Unlocks a thank-you
  // badge; nothing safety-related ever depends on it.
  isPremium: boolean('is_premium').notNull().default(false),
  ...timestamps,
});

/** Stripe webhook events already handled, so each is processed only once. */
export const stripeEvents = pgTable('stripe_events', {
  id: text('id').primaryKey(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const medicines = pgTable(
  'medicines',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    dose: text('dose').notNull(),
    times: text('times').array().notNull(),
    repeat: text('repeat').notNull(), // 'once' | 'daily' | 'weekly'
    startDate: date('start_date', { mode: 'string' }).notNull(),
    endDate: date('end_date', { mode: 'string' }),
    ...timestamps,
  },
  (t) => [index('medicines_user_id_idx').on(t.userId)],
);

export const doseLogs = pgTable(
  'dose_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    medicineId: uuid('medicine_id')
      .notNull()
      .references(() => medicines.id, { onDelete: 'cascade' }),
    date: date('date', { mode: 'string' }).notNull(), // user's local date
    time: text('time').notNull(), // 'HH:MM'
    status: text('status').notNull(), // 'taken' | 'skipped'
    ...timestamps,
  },
  (t) => [
    unique('dose_logs_medicine_date_time_unique').on(
      t.medicineId,
      t.date,
      t.time,
    ),
    index('dose_logs_user_date_idx').on(t.userId, t.date),
  ],
);
