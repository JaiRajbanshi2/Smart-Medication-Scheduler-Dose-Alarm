// @vitest-environment node
// Week 7 route matrix: fills the gaps left by api.test.ts and auth.test.ts so
// every route has success / 400 / 401 / other-user tests (where they apply).
// Uses the same in-memory fake repo as auth.test.ts. Be clear about what
// that proves: the handlers take the user only from the session cookie, pass
// it to the repo, and turn "not yours" into 404. The ownership filtering
// itself is re-created in the fake, so these tests would NOT notice if a
// `userId` condition were removed from the real queries in lib/repo.ts.
// Follow-up: test repo.ts against a real (test) database.
import authGoogle from '../functions/auth-google';
import authLogout from '../functions/auth-logout';
import authMe from '../functions/auth-me';
import doses from '../functions/doses';
import medicine from '../functions/medicine';
import medicines from '../functions/medicines';
import * as repo from '../lib/repo';
import { createSessionToken } from '../lib/session';
import * as verify from '../lib/verify';

vi.mock('../lib/verify', () => ({
  verifyTurnstile: vi.fn(),
  verifyGoogleCredential: vi.fn(),
}));

type Med = { id: string; userId: string; name: string };
type Dose = { userId: string; medicineId: string; date: string; time: string };
const db = {
  meds: [] as Med[],
  doses: [] as Dose[],
  versions: {} as Record<string, number>,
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

async function addMed(userId: string, name = 'Example Med') {
  const res = await medicines(
    await as(userId, 'POST', '/api/medicines', { ...medInput, name }),
  );
  expect(res.status).toBe(201);
  const med = (await res.json()) as Med;
  vi.clearAllMocks(); // so later "not called" checks only see the test's request
  return med;
}
const ctx = (id: string) => ({ params: { id } });

describe('PATCH /api/medicines/:id', () => {
  test('success: the owner can change their medicine (200)', async () => {
    const med = await addMed(ALICE);
    const res = await medicine(
      await as(ALICE, 'PATCH', `/api/medicines/${med.id}`, {
        ...medInput,
        name: 'Renamed',
      }),
      ctx(med.id),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: med.id, name: 'Renamed' });
    expect(db.meds[0]!.name).toBe('Renamed');
  });

  test.each([
    ['empty name', { ...medInput, name: '' }],
    ['no times', { ...medInput, times: [] }],
    ['bad repeat', { ...medInput, repeat: 'hourly' }],
    ['end before start', { ...medInput, endDate: '2026-11-01' }],
    ['not an object', 'hello'],
  ])('invalid input (%s) gives 400 and changes nothing', async (_l, body) => {
    const med = await addMed(ALICE);
    const res = await medicine(
      await as(ALICE, 'PATCH', `/api/medicines/${med.id}`, body),
      ctx(med.id),
    );
    expect(res.status).toBe(400);
    expect(repo.updateMedicine).not.toHaveBeenCalled();
    expect(db.meds[0]!.name).toBe('Example Med');
  });

  test('not signed in gives 401 and changes nothing', async () => {
    const med = await addMed(ALICE);
    const res = await medicine(
      await as(null, 'PATCH', `/api/medicines/${med.id}`, {
        ...medInput,
        name: 'Hacked',
      }),
      ctx(med.id),
    );
    expect(res.status).toBe(401);
    expect(repo.updateMedicine).not.toHaveBeenCalled();
    expect(db.meds[0]!.name).toBe('Example Med');
  });

  test('another user gets 404 (same as missing) and nothing changes', async () => {
    const med = await addMed(ALICE);
    const res = await medicine(
      await as(BOB, 'PATCH', `/api/medicines/${med.id}`, {
        ...medInput,
        name: 'Hacked',
      }),
      ctx(med.id),
    );
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found' });
    expect(db.meds[0]!.name).toBe('Example Med');
  });
});

describe('DELETE /api/medicines/:id', () => {
  test('success: owner deletes (204) and it is gone', async () => {
    const med = await addMed(ALICE);
    const res = await medicine(
      await as(ALICE, 'DELETE', `/api/medicines/${med.id}`),
      ctx(med.id),
    );
    expect(res.status).toBe(204);
    expect(db.meds).toHaveLength(0);
  });

  test('invalid id: a non-uuid id gives 404 by design (there is no body to validate)', async () => {
    const res = await medicine(
      await as(ALICE, 'DELETE', '/api/medicines/not-a-uuid'),
      ctx('not-a-uuid'),
    );
    expect(res.status).toBe(404);
    expect(repo.deleteMedicine).not.toHaveBeenCalled();
  });

  test('not signed in gives 401 and deletes nothing', async () => {
    const med = await addMed(ALICE);
    const res = await medicine(
      await as(null, 'DELETE', `/api/medicines/${med.id}`),
      ctx(med.id),
    );
    expect(res.status).toBe(401);
    expect(db.meds).toHaveLength(1);
  });

  test('another user gets 404 and Alice keeps her medicine', async () => {
    const med = await addMed(ALICE);
    const res = await medicine(
      await as(BOB, 'DELETE', `/api/medicines/${med.id}`),
      ctx(med.id),
    );
    expect(res.status).toBe(404);
    expect(db.meds).toHaveLength(1);
  });
});

describe('GET /api/medicines and POST /api/medicines', () => {
  test('GET: each user sees only their own list', async () => {
    await addMed(ALICE, 'Alice Med');
    await addMed(BOB, 'Bob Med');
    const res = await medicines(await as(BOB, 'GET', '/api/medicines'));
    expect(res.status).toBe(200);
    const list = (await res.json()) as Med[];
    expect(list.map((m) => m.name)).toEqual(['Bob Med']);
  });

  test('POST: a userId in the body cannot create a row for another user', async () => {
    const res = await medicines(
      await as(BOB, 'POST', '/api/medicines', { ...medInput, userId: ALICE }),
    );
    expect(res.status).toBe(201);
    expect(db.meds.every((m) => m.userId === BOB)).toBe(true);
    const alice = await medicines(await as(ALICE, 'GET', '/api/medicines'));
    expect(await alice.json()).toEqual([]);
  });
});

describe('/api/doses', () => {
  const key = (medicineId: string) => ({
    medicineId,
    date: '2026-12-18',
    time: '08:00',
  });
  async function aliceTakes(medId: string) {
    const res = await doses(
      await as(ALICE, 'PUT', '/api/doses', { ...key(medId), status: 'taken' }),
    );
    expect(res.status).toBe(200);
    vi.clearAllMocks();
  }

  test('GET: missing date gives 400', async () => {
    expect((await doses(await as(ALICE, 'GET', '/api/doses'))).status).toBe(
      400,
    );
    expect(repo.listDoses).not.toHaveBeenCalled();
  });

  test('GET: another user sees none of Alice’s doses for that date', async () => {
    const med = await addMed(ALICE);
    await aliceTakes(med.id);
    const bob = await doses(await as(BOB, 'GET', '/api/doses?date=2026-12-18'));
    expect(bob.status).toBe(200);
    expect(await bob.json()).toEqual([]);
    const alice = await doses(
      await as(ALICE, 'GET', '/api/doses?date=2026-12-18'),
    );
    expect(await alice.json()).toHaveLength(1);
  });

  test('PUT: malformed medicineId or time gives 400', async () => {
    const med = await addMed(ALICE);
    for (const bad of [
      { ...key('nope'), status: 'taken' },
      { ...key(med.id), time: '25:00', status: 'taken' },
    ]) {
      expect(
        (await doses(await as(ALICE, 'PUT', '/api/doses', bad))).status,
      ).toBe(400);
    }
    expect(repo.setDose).not.toHaveBeenCalled();
  });

  test('DELETE success: the owner clears their own dose (204)', async () => {
    const med = await addMed(ALICE);
    await aliceTakes(med.id);
    const res = await doses(
      await as(ALICE, 'DELETE', '/api/doses', key(med.id)),
    );
    expect(res.status).toBe(204);
    expect(db.doses).toHaveLength(0);
  });

  test.each([
    ['missing time', { medicineId: ALICE, date: '2026-12-18' }],
    ['bad date', { medicineId: ALICE, date: '18/12/2026', time: '08:00' }],
    ['no body', undefined],
  ])('DELETE invalid input (%s) gives 400', async (_l, body) => {
    const res = await doses(await as(ALICE, 'DELETE', '/api/doses', body));
    expect(res.status).toBe(400);
    expect(repo.clearDose).not.toHaveBeenCalled();
  });

  test('DELETE not signed in gives 401 and clears nothing', async () => {
    const med = await addMed(ALICE);
    await aliceTakes(med.id);
    const res = await doses(
      await as(null, 'DELETE', '/api/doses', key(med.id)),
    );
    expect(res.status).toBe(401);
    expect(repo.clearDose).not.toHaveBeenCalled();
    expect(db.doses).toHaveLength(1);
  });

  test('DELETE by the owner of a dose that was never marked gives 204 (safe to repeat)', async () => {
    const med = await addMed(ALICE);
    const res = await doses(
      await as(ALICE, 'DELETE', '/api/doses', key(med.id)),
    );
    expect(res.status).toBe(204);
  });

  test('DELETE by another user gives 404 and leaves the owner’s dose', async () => {
    const med = await addMed(ALICE);
    await aliceTakes(med.id);
    const res = await doses(await as(BOB, 'DELETE', '/api/doses', key(med.id)));
    // Not Bob's medicine: 404 (as for PUT), and Alice's row survives.
    expect(res.status).toBe(404);
    expect(db.doses).toEqual([expect.objectContaining({ userId: ALICE })]);
  });
});

describe('POST /api/auth/google (no "other user" case: this route creates the session)', () => {
  test('a body that is not JSON gives 400 before any outside check', async () => {
    const res = await authGoogle(
      new Request('https://app.example/api/auth/google', {
        method: 'POST',
        body: 'not json',
      }),
    );
    expect(res.status).toBe(400);
    expect(verify.verifyTurnstile).not.toHaveBeenCalled();
    expect(verify.verifyGoogleCredential).not.toHaveBeenCalled();
  });

  test('missing turnstileToken gives 400', async () => {
    const res = await authGoogle(
      await as(null, 'POST', '/api/auth/google', { credential: 'x' }),
    );
    expect(res.status).toBe(400);
    expect(verify.verifyTurnstile).not.toHaveBeenCalled();
  });

  test('GET is not allowed (405)', async () => {
    expect(
      (await authGoogle(await as(null, 'GET', '/api/auth/google'))).status,
    ).toBe(405);
  });
});

describe('GET /api/auth/me', () => {
  test('returns the signed-in user’s email, never another user’s', async () => {
    vi.mocked(repo.getUser).mockImplementation(async (id: string) =>
      id === ALICE
        ? { email: 'alice@example.com', isPremium: false }
        : { email: 'bob@example.com', isPremium: false },
    );
    const res = await authMe(await as(BOB, 'GET', '/api/auth/me'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      id: BOB,
      email: 'bob@example.com',
      isPremium: false,
    });
    expect(repo.getUser).toHaveBeenCalledWith(BOB);
  });

  test('a tampered cookie gives 401', async () => {
    const req = new Request('https://app.example/api/auth/me', {
      headers: { cookie: 'sms_session=forged.token.value' },
    });
    expect((await authMe(req)).status).toBe(401);
    expect(repo.getUser).not.toHaveBeenCalled();
  });
});

describe('POST /api/auth/logout', () => {
  test('not signed in: still 204 and clears the cookie, ends no session', async () => {
    const res = await authLogout(await as(null, 'POST', '/api/auth/logout'));
    expect(res.status).toBe(204);
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0');
    expect(repo.endAllSessions).not.toHaveBeenCalled();
  });

  test('Alice signing out does not end Bob’s session', async () => {
    const bobReq = await as(BOB, 'GET', '/api/medicines');
    await authLogout(await as(ALICE, 'POST', '/api/auth/logout'));
    expect(repo.endAllSessions).toHaveBeenCalledWith(ALICE);
    expect((await medicines(bobReq)).status).toBe(200);
  });

  test('a forged cookie naming Bob cannot sign Bob out', async () => {
    const real = await createSessionToken(ALICE, 0);
    const [head, , sig] = real.split('.');
    const forgedBody = Buffer.from(JSON.stringify({ sub: BOB, v: 0 })).toString(
      'base64url',
    );
    const req = new Request('https://app.example/api/auth/logout', {
      method: 'POST',
      headers: { cookie: `sms_session=${head}.${forgedBody}.${sig}` },
    });
    expect((await authLogout(req)).status).toBe(204);
    expect(repo.endAllSessions).not.toHaveBeenCalled();
    expect(db.versions[BOB]).toBe(0);
  });
});
