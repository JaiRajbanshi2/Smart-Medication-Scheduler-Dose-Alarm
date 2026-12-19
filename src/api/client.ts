// Talks to our own API (/api/*). The server decides which user's data this is.
import type { DoseStatus, Medication, Repeat } from '../scheduler/schedule';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Sent on window when the server says "not signed in" (401). */
export const UNAUTHORIZED_EVENT = 'sms:unauthorized';

export async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Can’t reach the server. Check your connection.');
  }
  if (!res.ok) {
    let message = 'Something went wrong. Please try again.';
    try {
      const data = (await res.json()) as {
        error?: string;
        fields?: { message: string }[];
      };
      message = data.fields?.[0]?.message ?? data.error ?? message;
    } catch {
      // Not JSON: keep the generic message.
    }
    if (res.status === 401) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw new ApiError(res.status, message);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

type ServerMedication = Omit<Medication, 'repeat' | 'endDate'> & {
  repeat: string;
  startDate: string;
  endDate: string | null;
};

function fromServer(m: ServerMedication): Medication {
  const { endDate, ...rest } = m;
  return {
    ...rest,
    repeat: rest.repeat as Repeat,
    ...(endDate ? { endDate } : {}),
  };
}

function toServer(m: Medication, today: string) {
  return {
    name: m.name,
    dose: m.dose,
    times: m.times,
    repeat: m.repeat ?? 'daily',
    startDate: m.startDate ?? today,
    endDate: m.endDate ?? null,
  };
}

const todayKey = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local

export async function listMedicines(): Promise<Medication[]> {
  const rows = await request<ServerMedication[]>('GET', '/api/medicines');
  return rows.map(fromServer);
}

export async function createMedicine(m: Medication): Promise<Medication> {
  return fromServer(
    await request<ServerMedication>(
      'POST',
      '/api/medicines',
      toServer(m, todayKey()),
    ),
  );
}

export async function updateMedicine(m: Medication): Promise<Medication> {
  return fromServer(
    await request<ServerMedication>(
      'PATCH',
      `/api/medicines/${encodeURIComponent(m.id)}`,
      toServer(m, todayKey()),
    ),
  );
}

export function deleteMedicine(id: string): Promise<void> {
  return request<void>('DELETE', `/api/medicines/${encodeURIComponent(id)}`);
}

export type DoseRow = { medicineId: string; time: string; status: DoseStatus };

export function listDoses(date: string): Promise<DoseRow[]> {
  return request<DoseRow[]>(
    'GET',
    `/api/doses?date=${encodeURIComponent(date)}`,
  );
}

export function setDose(
  dose: DoseRow & { date: string },
): Promise<{ ok: true }> {
  return request('PUT', '/api/doses', dose);
}

export function clearDose(dose: {
  medicineId: string;
  date: string;
  time: string;
}): Promise<void> {
  return request<void>('DELETE', '/api/doses', dose);
}
