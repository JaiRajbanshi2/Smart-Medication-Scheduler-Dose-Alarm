// @vitest-environment node
import doses from '../functions/doses';
import health from '../functions/health';
import medicine from '../functions/medicine';
import medicines from '../functions/medicines';
import * as repo from '../lib/repo';
import { createSessionToken } from '../lib/session';

// A stand-in for the database, so these tests never touch Neon.
vi.mock('../lib/repo', () => ({
  ping: vi.fn(),
  findOrCreateUser: vi.fn(),
  getUser: vi.fn(),
  getSessionVersion: vi.fn(async () => 0),
  endAllSessions: vi.fn(),
  listMedicines: vi.fn(),
  createMedicine: vi.fn(),
  updateMedicine: vi.fn(),
  deleteMedicine: vi.fn(),
  listDoses: vi.fn(),
  setDose: vi.fn(),
  clearDose: vi.fn(async () => true),
}));
const mocked = vi.mocked(repo);

const USER = '11111111-1111-4111-8111-111111111111';
let cookie = ''; // a valid session for USER
const MED_ID = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const sampleMedicine = {
  name: 'Vitamin D',
  dose: '1 tablet',
  times: ['08:00'],
  repeat: 'daily',
  startDate: '2026-12-01',
};

/** A request from the signed-in USER (pass signedIn=false for none). */
function req(method: string, path: string, body?: unknown, signedIn = true) {
  return new Request(`http://localhost${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(signedIn ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeAll(async () => {
  process.env.SESSION_SECRET = 'test-secret-that-is-at-least-32-chars-long';
  cookie = `sms_session=${await createSessionToken(USER, 0)}`;
});

beforeEach(() => {
  vi.clearAllMocks();
  mocked.getSessionVersion.mockResolvedValue(0);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('/api/medicines', () => {
  test('GET lists only the current user’s medicines', async () => {
    mocked.listMedicines.mockResolvedValue([]);
    const res = await medicines(req('GET', '/api/medicines'));
    expect(res.status).toBe(200);
    expect(mocked.listMedicines).toHaveBeenCalledWith(USER);
  });

  test('POST with valid input creates it (201) for the current user', async () => {
    mocked.createMedicine.mockResolvedValue({ id: MED_ID } as never);
    const res = await medicines(req('POST', '/api/medicines', sampleMedicine));
    expect(res.status).toBe(201);
    expect(mocked.createMedicine).toHaveBeenCalledWith(
      USER,
      expect.objectContaining({ name: 'Vitamin D' }),
    );
  });

  test('POST ignores a userId sent in the body', async () => {
    mocked.createMedicine.mockResolvedValue({ id: MED_ID } as never);
    await medicines(
      req('POST', '/api/medicines', {
        ...sampleMedicine,
        userId: 'someone-else',
      }),
    );
    expect(mocked.createMedicine).toHaveBeenCalledWith(
      USER,
      expect.not.objectContaining({ userId: expect.anything() }),
    );
  });

  test('POST with invalid input gives 400 and saves nothing', async () => {
    const res = await medicines(
      req('POST', '/api/medicines', { ...sampleMedicine, times: [] }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).fields[0].field).toBe('times');
    expect(mocked.createMedicine).not.toHaveBeenCalled();
  });

  test('POST with a body that isn’t JSON gives 400', async () => {
    const bad = new Request('http://localhost/api/medicines', {
      method: 'POST',
      headers: { cookie },
      body: 'not json',
    });
    expect((await medicines(bad)).status).toBe(400);
  });

  test('PATCH on another user’s (or a missing) medicine gives 404', async () => {
    mocked.updateMedicine.mockResolvedValue(undefined);
    const res = await medicine(
      req('PATCH', `/api/medicines/${MED_ID}`, sampleMedicine),
      { params: { id: MED_ID } },
    );
    expect(res.status).toBe(404);
    expect(mocked.updateMedicine).toHaveBeenCalledWith(
      USER,
      MED_ID,
      expect.anything(),
    );
  });

  test('DELETE of an own medicine gives 204; someone else’s gives 404', async () => {
    mocked.deleteMedicine.mockResolvedValueOnce(true);
    const ok = await medicine(req('DELETE', `/api/medicines/${MED_ID}`), {
      params: { id: MED_ID },
    });
    expect(ok.status).toBe(204);

    mocked.deleteMedicine.mockResolvedValueOnce(false);
    const missing = await medicine(req('DELETE', `/api/medicines/${MED_ID}`), {
      params: { id: MED_ID },
    });
    expect(missing.status).toBe(404);
  });

  test('a malformed id gives 404 without touching the database', async () => {
    const res = await medicine(req('DELETE', '/api/medicines/abc'), {
      params: { id: 'abc' },
    });
    expect(res.status).toBe(404);
    expect(mocked.deleteMedicine).not.toHaveBeenCalled();
  });

  test('a database error gives a plain 500 with no details', async () => {
    mocked.listMedicines.mockRejectedValue(
      new Error('connection to postgres://secret failed'),
    );
    const res = await medicines(req('GET', '/api/medicines'));
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('postgres');
  });

  test('reads the id from the URL when params are missing (netlify dev)', async () => {
    mocked.deleteMedicine.mockResolvedValueOnce(false);
    const res = await medicine(req('DELETE', `/api/medicines/${MED_ID}`));
    expect(res.status).toBe(404);
    expect(mocked.deleteMedicine).toHaveBeenCalledWith(USER, MED_ID);

    // ...or present but empty.
    mocked.deleteMedicine.mockResolvedValueOnce(false);
    const empty = await medicine(req('DELETE', `/api/medicines/${MED_ID}`), {
      params: { id: '' },
    });
    expect(empty.status).toBe(404);
  });

  test('not signed in: every medicines route gives 401 and touches no data', async () => {
    const list = await medicines(
      req('GET', '/api/medicines', undefined, false),
    );
    const add = await medicines(
      req('POST', '/api/medicines', sampleMedicine, false),
    );
    const del = await medicine(
      req('DELETE', `/api/medicines/${MED_ID}`, undefined, false),
      { params: { id: MED_ID } },
    );
    expect([list.status, add.status, del.status]).toEqual([401, 401, 401]);
    expect(mocked.listMedicines).not.toHaveBeenCalled();
    expect(mocked.createMedicine).not.toHaveBeenCalled();
    expect(mocked.deleteMedicine).not.toHaveBeenCalled();
  });
});

describe('/api/doses', () => {
  const dose = { medicineId: MED_ID, date: '2026-12-12', time: '08:00' };

  test('GET needs a valid date', async () => {
    expect((await doses(req('GET', '/api/doses?date=yesterday'))).status).toBe(
      400,
    );
    mocked.listDoses.mockResolvedValue([]);
    const res = await doses(req('GET', '/api/doses?date=2026-12-12'));
    expect(res.status).toBe(200);
    expect(mocked.listDoses).toHaveBeenCalledWith(USER, '2026-12-12');
  });

  test('PUT marks a dose; another user’s medicine gives 404', async () => {
    mocked.setDose.mockResolvedValueOnce(true);
    expect(
      (await doses(req('PUT', '/api/doses', { ...dose, status: 'taken' })))
        .status,
    ).toBe(200);

    mocked.setDose.mockResolvedValueOnce(false);
    expect(
      (await doses(req('PUT', '/api/doses', { ...dose, status: 'taken' })))
        .status,
    ).toBe(404);
  });

  test('PUT with an unknown status gives 400', async () => {
    const res = await doses(
      req('PUT', '/api/doses', { ...dose, status: 'missed' }),
    );
    expect(res.status).toBe(400);
    expect(mocked.setDose).not.toHaveBeenCalled();
  });

  test('not signed in: doses routes give 401', async () => {
    const get = await doses(
      req('GET', '/api/doses?date=2026-12-12', undefined, false),
    );
    const put = await doses(
      req('PUT', '/api/doses', { ...dose, status: 'taken' }, false),
    );
    expect([get.status, put.status]).toEqual([401, 401]);
    expect(mocked.setDose).not.toHaveBeenCalled();
  });

  test('DELETE clears a dose for the current user (204)', async () => {
    const res = await doses(req('DELETE', '/api/doses', dose));
    expect(res.status).toBe(204);
    expect(mocked.clearDose).toHaveBeenCalledWith(USER, dose);
  });
});

describe('/api/health', () => {
  test('reports the environment and whether the database answers', async () => {
    process.env.APP_ENV = 'staging';
    mocked.ping.mockResolvedValue(false);
    const res = await health();
    expect(await res.json()).toMatchObject({
      status: 'ok',
      env: 'staging',
      database: false,
    });
  });

  test('reports payment setup as true/false only, never the values', async () => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_abc';
    process.env.STRIPE_PRICE_ID = 'price_abc';
    process.env.STRIPE_WEBHOOK_SECRET = 'not-set-yet';
    mocked.ping.mockResolvedValue(true);
    const res = await health();
    const text = await res.text();
    expect(JSON.parse(text).payments).toEqual({
      secretKey: true,
      priceId: true,
      webhookSecret: false,
    });
    expect(text).not.toMatch(/sk_test_abc|price_abc|not-set-yet/);
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_PRICE_ID;
    delete process.env.STRIPE_WEBHOOK_SECRET;
    delete process.env.APP_ENV;
  });
});
