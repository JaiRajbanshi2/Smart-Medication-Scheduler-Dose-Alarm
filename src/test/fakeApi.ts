// A stand-in for our /api/* server, used only in tests (no network, no database).
// It keeps its data in localStorage via storage.ts, so tests can seed data with
// saveMedications() / saveLog() and check results with loadMedications() / loadLog().
import { newId, type DoseStatus, type Medication } from '../scheduler/schedule';
import {
  loadLog,
  loadMedications,
  saveLog,
  saveMedications,
} from '../scheduler/storage';

const SIGNED_OUT = 'fake.signedOut';
/** Makes the fake server treat the browser as signed out. */
export const signOutFake = () => localStorage.setItem(SIGNED_OUT, '1');

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
const noContent = () => new Response(null, { status: 204 });
const notFound = () => json({ error: 'Not found' }, 404);

const toServer = (m: Medication) => ({ ...m, endDate: m.endDate ?? null });
const fromBody = (b: Record<string, unknown>, id: string): Medication => {
  const { endDate, ...rest } = b as Medication & { endDate?: string | null };
  return { ...rest, id, ...(endDate ? { endDate } : {}) };
};

export async function fakeFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const raw =
    typeof input === 'string'
      ? input
      : 'url' in input
        ? input.url
        : String(input);
  const url = new URL(raw, 'http://localhost');
  const method = (init.method ?? 'GET').toUpperCase();
  const body = init.body
    ? (JSON.parse(String(init.body)) as Record<string, unknown>)
    : {};
  const path = url.pathname;

  // Signed in by default; a test can call signOutFake() to be signed out.
  if (path === '/api/auth/me') {
    return localStorage.getItem(SIGNED_OUT)
      ? json({ error: 'Not signed in' }, 401)
      : json({ email: 'test@example.com' });
  }
  if (path === '/api/auth/logout') {
    localStorage.setItem(SIGNED_OUT, '1');
    return noContent();
  }
  if (path === '/api/auth/google') {
    localStorage.removeItem(SIGNED_OUT);
    return json({ email: 'test@example.com' });
  }
  if (localStorage.getItem(SIGNED_OUT)) {
    return json({ error: 'Not signed in' }, 401);
  }

  if (path === '/api/medicines') {
    if (method === 'GET') return json(loadMedications().map(toServer));
    if (method === 'POST') {
      const med = fromBody(body, newId());
      saveMedications([...loadMedications(), med]);
      return json(toServer(med), 201);
    }
  }

  const item = path.match(/^\/api\/medicines\/([^/]+)$/);
  if (item) {
    const id = decodeURIComponent(item[1]!);
    const meds = loadMedications();
    if (!meds.some((m) => m.id === id)) return notFound();
    if (method === 'PATCH') {
      const med = fromBody(body, id);
      saveMedications(meds.map((m) => (m.id === id ? med : m)));
      return json(toServer(med));
    }
    if (method === 'DELETE') {
      saveMedications(meds.filter((m) => m.id !== id));
      return noContent();
    }
  }

  if (path === '/api/doses') {
    const log = loadLog();
    if (method === 'GET') {
      const day = log[url.searchParams.get('date') ?? ''] ?? {};
      return json(
        Object.entries(day).map(([key, status]) => {
          const at = key.lastIndexOf('@');
          return {
            medicineId: key.slice(0, at),
            time: key.slice(at + 1),
            status,
          };
        }),
      );
    }
    const { medicineId, date, time, status } = body as {
      medicineId: string;
      date: string;
      time: string;
      status?: DoseStatus;
    };
    const key = `${medicineId}@${time}`;
    const dayLog = { ...(log[date] ?? {}) };
    if (method === 'PUT' && status) {
      dayLog[key] = status;
      saveLog({ ...log, [date]: dayLog });
      return json({ ok: true });
    }
    if (method === 'DELETE') {
      delete dayLog[key];
      saveLog({ ...log, [date]: dayLog });
      return noContent();
    }
  }

  return notFound();
}
