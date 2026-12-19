// All database queries. Every query that touches user data filters by userId,
// which always comes from the server, never from the request.
import { and, asc, eq, sql } from 'drizzle-orm';
import { doseLogs, medicines, stripeEvents, users } from '../../src/db/schema';
import { getDb } from './db';
import type { DoseInput, DoseKeyInput, MedicineInput } from './validation';

const medicineColumns = {
  id: medicines.id,
  name: medicines.name,
  dose: medicines.dose,
  times: medicines.times,
  repeat: medicines.repeat,
  startDate: medicines.startDate,
  endDate: medicines.endDate,
};

export async function ping(): Promise<boolean> {
  try {
    await getDb().execute(sql`select 1`);
    return true;
  } catch {
    return false;
  }
}

/**
 * Finds the user for a Google account (by Google's stable "sub" id), or
 * creates one. Stores only the minimum: the Google id and email.
 */
export async function findOrCreateUser(googleSub: string, email: string) {
  const [row] = await getDb()
    .insert(users)
    .values({ googleSub, email })
    .onConflictDoUpdate({
      target: users.googleSub,
      set: { email, updatedAt: new Date() },
    })
    .returning({ id: users.id, sessionVersion: users.sessionVersion });
  return row!;
}

/** The user's current session version, or undefined if the user doesn't exist. */
export async function getSessionVersion(userId: string) {
  const [row] = await getDb()
    .select({ v: users.sessionVersion })
    .from(users)
    .where(eq(users.id, userId));
  return row?.v;
}

/**
 * Marks the user Premium for a verified Stripe event, once: if the same event
 * arrives again it is skipped (Stripe may deliver an event more than once).
 */
export async function markPremiumOnce(eventId: string, userId: string) {
  const inserted = await getDb()
    .insert(stripeEvents)
    .values({ id: eventId })
    .onConflictDoNothing()
    .returning({ id: stripeEvents.id });
  if (inserted.length === 0) return false;
  await getDb()
    .update(users)
    .set({ isPremium: true })
    .where(eq(users.id, userId));
  return true;
}

/** Ends every session of this user (used by sign-out). */
export async function endAllSessions(userId: string) {
  await getDb()
    .update(users)
    .set({ sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, userId));
}

/** The signed-in user's email, or undefined if the user no longer exists. */
export async function getUser(userId: string) {
  const [row] = await getDb()
    .select({ email: users.email, isPremium: users.isPremium })
    .from(users)
    .where(eq(users.id, userId));
  return row;
}

export function listMedicines(userId: string) {
  return getDb()
    .select(medicineColumns)
    .from(medicines)
    .where(eq(medicines.userId, userId))
    .orderBy(asc(medicines.createdAt));
}

export async function createMedicine(userId: string, input: MedicineInput) {
  const [row] = await getDb()
    .insert(medicines)
    .values({ ...input, endDate: input.endDate ?? null, userId })
    .returning(medicineColumns);
  return row;
}

/** Returns undefined when the medicine doesn't exist or isn't this user's. */
export async function updateMedicine(
  userId: string,
  id: string,
  input: MedicineInput,
) {
  const [row] = await getDb()
    .update(medicines)
    .set({ ...input, endDate: input.endDate ?? null })
    .where(and(eq(medicines.id, id), eq(medicines.userId, userId)))
    .returning(medicineColumns);
  return row;
}

/** Returns false when the medicine doesn't exist or isn't this user's. */
export async function deleteMedicine(userId: string, id: string) {
  const rows = await getDb()
    .delete(medicines)
    .where(and(eq(medicines.id, id), eq(medicines.userId, userId)))
    .returning({ id: medicines.id });
  return rows.length > 0;
}

export function listDoses(userId: string, date: string) {
  return getDb()
    .select({
      medicineId: doseLogs.medicineId,
      time: doseLogs.time,
      status: doseLogs.status,
    })
    .from(doseLogs)
    .where(and(eq(doseLogs.userId, userId), eq(doseLogs.date, date)));
}

/** Returns false when the medicine doesn't exist or isn't this user's. */
export async function setDose(userId: string, input: DoseInput) {
  const owned = await getDb()
    .select({ id: medicines.id })
    .from(medicines)
    .where(
      and(eq(medicines.id, input.medicineId), eq(medicines.userId, userId)),
    );
  if (owned.length === 0) return false;
  await getDb()
    .insert(doseLogs)
    .values({ ...input, userId })
    .onConflictDoUpdate({
      target: [doseLogs.medicineId, doseLogs.date, doseLogs.time],
      set: { status: input.status, updatedAt: new Date() },
    });
  return true;
}

/** Returns false when the medicine doesn't exist or isn't this user's. */
export async function clearDose(userId: string, key: DoseKeyInput) {
  const owned = await getDb()
    .select({ id: medicines.id })
    .from(medicines)
    .where(and(eq(medicines.id, key.medicineId), eq(medicines.userId, userId)));
  if (owned.length === 0) return false;
  await getDb()
    .delete(doseLogs)
    .where(
      and(
        eq(doseLogs.userId, userId),
        eq(doseLogs.medicineId, key.medicineId),
        eq(doseLogs.date, key.date),
        eq(doseLogs.time, key.time),
      ),
    );
  return true;
}
