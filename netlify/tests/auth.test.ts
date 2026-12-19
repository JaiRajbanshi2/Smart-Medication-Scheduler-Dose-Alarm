// @vitest-environment node
import { SignJWT } from 'jose';
import authGoogle from '../functions/auth-google';
import authLogout from '../functions/auth-logout';
import authMe from '../functions/auth-me';
import doses from '../functions/doses';
import medicine from '../functions/medicine';
import medicines from '../functions/medicines';
import { requireSameOrigin, requireUser, HttpError } from '../lib/http';
import * as repo from '../lib/repo';
import {
  clearedSessionCookie,
  createSessionToken,
  sessionCookie,
  verifySessionToken,
} from '../lib/session';
import * as verify from '../lib/verify';

vi.mock('../lib/verify', () => ({
  verifyTurnstile: vi.fn(),
  verifyGoogleCredential: vi.fn(),
}));

// An in-memory stand-in for the database that filters by user id exactly
// like the real queries do, so we can check one user can't reach another's data.
type Med = { id: string; userId: string; name: string };
type Dose = { userId: string; medicineId: string; date: string; time: string };
const db = {
  meds: [] as Med[],
  doses: [] as Dose[],
  versions: {} as Record<string, number>, // user id -> session version
};
vi.mock('../lib/repo', () => ({
  ping: vi.fn(),
  findOrCreateUser: vi.fn(),
  getUser: vi.fn(),
  getSessionVersion: vi.fn(async (userId: string) => db.versions[userId]),
  endAllSessions: vi.fn(async (userId: string) => {
    db.versions[userId] = (db.versions[userId] ?? 0) + 1;
  }),
  listMedicines: vi.fn(async (userId: string) =>
    db.meds.filter((m) => m.userId === userId),
  ),
  createMedicine: vi.fn(async (userId: string, input: { name: string }) => {
    const med = { id: crypto.randomUUID(), userId, name: input.name };
    db.meds.push(med);
    return med;
  }),
  updateMedicine: vi.fn(
    async (userId: string, id: string, input: { name: string }) => {
      const med = db.meds.find((m) => m.id === id && m.userId === userId);
      if (med) med.name = input.name;
      return med;
    },
  ),
  deleteMedicine: vi.fn(async (userId: string, id: string) => {
    const before = db.meds.length;
    db.meds = db.meds.filter((m) => !(m.id === id && m.userId === userId));
    return db.meds.length < before;
  }),
  listDoses: vi.fn(async (userId: string, date: string) =>
    db.doses.filter((d) => d.userId === userId && d.date === date),
  ),
  setDose: vi.fn(async (userId: string, input: Omit<Dose, 'userId'>) => {
    if (!db.meds.some((m) => m.id === input.medicineId && m.userId === userId))
      return false;
    db.doses.push({ ...input, userId });
    return true;
  }),
  clearDose: vi.fn(async (userId: string, key: Omit<Dose, 'userId'>) => {
    if (!db.meds.some((m) => m.id === key.medicineId && m.userId === userId))
      return false;
    db.doses = db.doses.filter(
      (d) =>
        !(
          d.userId === userId &&
          d.medicineId === key.medicineId &&
          d.date === key.date &&
          d.time === key.time
        ),
    );
    return true;
  }),
}));

const SECRET = 'test-secret-that-is-at-least-32-chars-long';
const ALICE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const BOB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const medInput = {
  name: 'Example Med',
  dose: '1 tablet',
  times: ['08:00'],
  repeat: 'daily',
  startDate: '2026-12-01',
};

async function as(
  userId: string | null,
  method: string,
  path: string,
  body?: unknown,
) {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
  };
  if (userId)
    headers.cookie = `sms_session=${await createSessionToken(userId, db.versions[userId] ?? 0)}`;
  return new Request(`https://app.example${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(() => {
  process.env.SESSION_SECRET = SECRET;
  process.env.APP_ENV = 'production';
  db.meds = [];
  db.doses = [];
  db.versions = { [ALICE]: 0, [BOB]: 0 };
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('session cookie', () => {
  test('has HttpOnly, Secure, SameSite=Lax, Path=/ and a 7-day expiry', () => {
    const cookie = sessionCookie('abc');
    expect(cookie).toMatch(/^sms_session=abc;/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain(`Max-Age=${7 * 24 * 60 * 60}`);
  });

  test('leaves out Secure only when running locally over http', () => {
    process.env.APP_ENV = 'local';
    expect(sessionCookie('abc')).not.toContain('Secure');
  });

  test('sign-out cookie expires immediately', () => {
    expect(clearedSessionCookie()).toContain('Max-Age=0');
  });

  test('a signed token round-trips; a changed or expired one is refused', async () => {
    const token = await createSessionToken(ALICE, 0);
    expect(await verifySessionToken(token)).toEqual({
      userId: ALICE,
      version: 0,
    });

    const [head, , sig] = token.split('.');
    const forgedBody = Buffer.from(JSON.stringify({ sub: BOB })).toString(
      'base64url',
    );
    expect(await verifySessionToken(`${head}.${forgedBody}.${sig}`)).toBeNull();

    const expired = await new SignJWT({ v: 0 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(ALICE)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(SECRET));
    expect(await verifySessionToken(expired)).toBeNull();

    const otherSecret = await new SignJWT({ v: 0 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(ALICE)
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode('a-completely-different-secret-value!!'));
    expect(await verifySessionToken(otherSecret)).toBeNull();
  });
});

describe('requireUser', () => {
  test('returns the user from a valid session', async () => {
    expect(await requireUser(await as(ALICE, 'GET', '/api/medicines'))).toBe(
      ALICE,
    );
  });

  test.each([
    ['no cookie', { cookie: '' }],
    ['garbage cookie', { cookie: 'sms_session=not-a-token' }],
  ])('%s -> 401', async (_label, headers) => {
    const req = new Request('https://app.example/api/medicines', { headers });
    await expect(requireUser(req)).rejects.toSatisfy(
      (e) => e instanceof HttpError && e.response.status === 401,
    );
  });

  test('a missing SESSION_SECRET is a server error, not "signed out"', async () => {
    const req = await as(ALICE, 'GET', '/api/medicines');
    delete process.env.SESSION_SECRET;
    expect((await medicines(req)).status).toBe(500);
  });
});

describe('cross-site requests', () => {
  test('a change request from another website is refused (403)', async () => {
    const req = new Request('https://app.example/api/medicines', {
      method: 'POST',
      headers: { origin: 'https://evil.example' },
    });
    expect(() => requireSameOrigin(req)).toThrow(HttpError);
    const res = await medicines(
      new Request('https://app.example/api/medicines', {
        method: 'POST',
        headers: {
          origin: 'https://evil.example',
          cookie: `sms_session=${await createSessionToken(ALICE, 0)}`,
        },
        body: JSON.stringify(medInput),
      }),
    );
    expect(res.status).toBe(403);
    expect(db.meds).toHaveLength(0);
  });

  test('the same website is allowed', () => {
    const req = new Request('https://app.example/api/medicines', {
      method: 'POST',
      headers: { origin: 'https://app.example' },
    });
    expect(() => requireSameOrigin(req)).not.toThrow();
  });
});

describe('POST /api/auth/google', () => {
  const body = { credential: 'google-id-token', turnstileToken: 'ts-token' };
  const post = (b: unknown) =>
    authGoogle(
      new Request('https://app.example/api/auth/google', {
        method: 'POST',
        body: JSON.stringify(b),
      }),
    );

  test('bad input gives 400 and checks nothing', async () => {
    expect((await post({ credential: '' })).status).toBe(400);
    expect(verify.verifyTurnstile).not.toHaveBeenCalled();
  });

  test('Turnstile is checked first: failing it gives 403, Google is never called', async () => {
    vi.mocked(verify.verifyTurnstile).mockResolvedValue(false);
    const res = await post(body);
    expect(res.status).toBe(403);
    expect(verify.verifyGoogleCredential).not.toHaveBeenCalled();
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  test('a bad Google token gives 401 and no cookie', async () => {
    vi.mocked(verify.verifyTurnstile).mockResolvedValue(true);
    vi.mocked(verify.verifyGoogleCredential).mockResolvedValue(null);
    const res = await post(body);
    expect(res.status).toBe(401);
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(await res.text()).not.toContain('google-id-token');
  });

  test('success finds the user by Google id and sets the session cookie', async () => {
    vi.mocked(verify.verifyTurnstile).mockResolvedValue(true);
    vi.mocked(verify.verifyGoogleCredential).mockResolvedValue({
      sub: 'google-123',
      email: 'alice@example.com',
    });
    vi.mocked(repo.findOrCreateUser).mockResolvedValue({
      id: ALICE,
      sessionVersion: 0,
    });

    const res = await post(body);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      id: ALICE,
      email: 'alice@example.com',
    });
    expect(repo.findOrCreateUser).toHaveBeenCalledWith(
      'google-123',
      'alice@example.com',
    );
    const cookie = res.headers.get('set-cookie')!;
    expect(cookie).toContain('HttpOnly');
    const token = /sms_session=([^;]+)/.exec(cookie)![1]!;
    expect(await verifySessionToken(token)).toEqual({
      userId: ALICE,
      version: 0,
    });
  });
});

describe('GET /api/auth/me and POST /api/auth/logout', () => {
  test('me returns only the email; signed out gives 401', async () => {
    vi.mocked(repo.getUser).mockResolvedValue({
      email: 'alice@example.com',
      isPremium: false,
    });
    const res = await authMe(await as(ALICE, 'GET', '/api/auth/me'));
    expect(await res.json()).toEqual({
      id: ALICE,
      email: 'alice@example.com',
      isPremium: false,
    });
    expect((await authMe(await as(null, 'GET', '/api/auth/me'))).status).toBe(
      401,
    );
  });

  test('logout clears the cookie and ends the session on the server', async () => {
    // A copy of Alice's cookie made before she signs out...
    const stolen = await as(ALICE, 'GET', '/api/medicines');
    const res = await authLogout(await as(ALICE, 'POST', '/api/auth/logout'));
    expect(res.status).toBe(204);
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0');
    // ...no longer works.
    expect((await medicines(stolen)).status).toBe(401);
  });

  test('a session for a user who no longer exists gives 401', async () => {
    const req = await as(ALICE, 'GET', '/api/medicines');
    delete db.versions[ALICE];
    expect((await medicines(req)).status).toBe(401);
  });
});

describe('two users: Bob can never see or change Alice’s data', () => {
  test('list, update, delete and doses are all kept apart', async () => {
    // Alice adds a medicine and marks a dose.
    const created = await medicines(
      await as(ALICE, 'POST', '/api/medicines', medInput),
    );
    expect(created.status).toBe(201);
    const aliceMed = (await created.json()) as Med;
    const dose = { medicineId: aliceMed.id, date: '2026-12-18', time: '08:00' };
    expect(
      (
        await doses(
          await as(ALICE, 'PUT', '/api/doses', { ...dose, status: 'taken' }),
        )
      ).status,
    ).toBe(200);

    // Bob sees an empty list and no doses.
    const bobList = await medicines(await as(BOB, 'GET', '/api/medicines'));
    expect(await bobList.json()).toEqual([]);
    const bobDoses = await doses(
      await as(BOB, 'GET', '/api/doses?date=2026-12-18'),
    );
    expect(await bobDoses.json()).toEqual([]);

    // Bob can't change, delete or mark Alice's medicine: 404, nothing changes.
    const path = `/api/medicines/${aliceMed.id}`;
    const ctx = { params: { id: aliceMed.id } };
    expect(
      (
        await medicine(
          await as(BOB, 'PATCH', path, { ...medInput, name: 'Hacked' }),
          ctx,
        )
      ).status,
    ).toBe(404);
    expect((await medicine(await as(BOB, 'DELETE', path), ctx)).status).toBe(
      404,
    );
    expect(
      (
        await doses(
          await as(BOB, 'PUT', '/api/doses', { ...dose, status: 'skipped' }),
        )
      ).status,
    ).toBe(404);
    await doses(await as(BOB, 'DELETE', '/api/doses', dose));

    expect(db.meds).toEqual([
      expect.objectContaining({
        id: aliceMed.id,
        userId: ALICE,
        name: 'Example Med',
      }),
    ]);
    expect(db.doses).toHaveLength(1);

    // Alice still sees her own medicine.
    const aliceList = await medicines(await as(ALICE, 'GET', '/api/medicines'));
    expect(await aliceList.json()).toHaveLength(1);
  });
});
