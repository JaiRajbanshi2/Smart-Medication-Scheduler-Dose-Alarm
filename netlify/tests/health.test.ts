// @vitest-environment node
import health from '../functions/health';

const original = process.env.APP_ENV;
afterEach(() => {
  if (original === undefined) delete process.env.APP_ENV;
  else process.env.APP_ENV = original;
});

test('reports ok and the environment name', async () => {
  process.env.APP_ENV = 'staging';
  const res = await health();
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ status: 'ok', env: 'staging' });
});

test('says "local" when APP_ENV is not set', async () => {
  delete process.env.APP_ENV;
  const res = await health();
  expect(await res.json()).toEqual({ status: 'ok', env: 'local' });
});
