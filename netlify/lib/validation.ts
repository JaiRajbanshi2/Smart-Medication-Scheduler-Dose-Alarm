import { z } from 'zod';

// Formats only: nothing here checks whether a dose is medically sensible.
const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD')
  .refine((s) => !Number.isNaN(Date.parse(s)), 'Not a real date');
const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use the time format HH:MM');

export const medicineInput = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100),
    dose: z.string().trim().min(1, 'Dose is required').max(50),
    times: z
      .array(timeString)
      .min(1, 'Add at least one time')
      .max(12)
      .transform((t) => [...new Set(t)].sort()),
    repeat: z.enum(['once', 'daily', 'weekly']),
    startDate: dateString,
    endDate: dateString.nullable().optional(),
  })
  .refine((m) => !m.endDate || m.endDate >= m.startDate, {
    message: 'The end date can’t be before the start date',
    path: ['endDate'],
  });

export const doseInput = z.object({
  medicineId: z.uuid(),
  date: dateString,
  time: timeString,
  status: z.enum(['taken', 'skipped']),
});

export const doseKeyInput = doseInput.omit({ status: true });

export const dateQuery = dateString;
export const idParam = z.uuid();

export type MedicineInput = z.infer<typeof medicineInput>;
export type DoseInput = z.infer<typeof doseInput>;
export type DoseKeyInput = z.infer<typeof doseKeyInput>;
