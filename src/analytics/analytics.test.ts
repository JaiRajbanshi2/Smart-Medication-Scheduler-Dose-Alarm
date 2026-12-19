import posthog from 'posthog-js';

vi.mock('posthog-js', () => ({
  default: {
    init: vi.fn(),
    capture: vi.fn(),
    identify: vi.fn(),
    reset: vi.fn(),
    opt_in_capturing: vi.fn(),
    opt_out_capturing: vi.fn(),
  },
}));

// Fresh module (and fresh "started" flag) for every test.
async function load() {
  vi.resetModules();
  return import('./analytics');
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
  vi.stubEnv('VITE_POSTHOG_HOST', 'https://us.i.posthog.com');
  Object.defineProperty(navigator, 'doNotTrack', {
    value: null,
    configurable: true,
  });
});

afterEach(() => vi.unstubAllEnvs());

test('nothing is started or sent before the user chooses', async () => {
  const a = await load();
  a.initAnalytics();
  a.track('$pageview', { path: '/today' });
  expect(posthog.init).not.toHaveBeenCalled();
  expect(posthog.capture).not.toHaveBeenCalled();
});

test('after Allow: starts with no autocapture, no recording, no automatic page views', async () => {
  const a = await load();
  a.setConsent('granted');
  expect(posthog.init).toHaveBeenCalledWith(
    'phc_test',
    expect.objectContaining({
      autocapture: false,
      capture_pageview: false,
      disable_session_recording: true,
    }),
  );
  a.track('$pageview', { path: '/today' });
  expect(posthog.capture).toHaveBeenCalledWith('$pageview', {
    path: '/today',
  });
});

test('health data never gets through: unknown properties and events are dropped', async () => {
  const a = await load();
  a.setConsent('granted');
  a.track('medicine_added', {
    repeat: 'daily',
    name: 'TestMed 50mg',
    dose: '50mg',
    times: ['08:00'],
  });
  a.track('medicine_details', { name: 'TestMed 50mg' });
  expect(posthog.capture).toHaveBeenCalledTimes(1);
  expect(posthog.capture).toHaveBeenCalledWith('medicine_added', {
    repeat: 'daily',
  });
  expect(JSON.stringify(vi.mocked(posthog.capture).mock.calls)).not.toContain(
    'TestMed',
  );
});

test('the before_send filter also strips health data and full URLs', async () => {
  const a = await load();
  a.setConsent('granted');
  const options = vi.mocked(posthog.init).mock.calls[0]![1]!;
  const beforeSend = options.before_send as (e: unknown) => {
    properties: Record<string, unknown>;
  } | null;
  const out = beforeSend({
    event: 'dose_marked',
    properties: {
      status: 'taken',
      page: 'today',
      name: 'TestMed 50mg',
      $current_url: 'https://site/today?q=TestMed',
      $lib: 'web',
    },
  });
  expect(out!.properties).toEqual({
    $lib: 'web',
    status: 'taken',
    page: 'today',
  });
});

test('Decline: nothing is sent, and the choice is remembered', async () => {
  let a = await load();
  a.setConsent('denied');
  a = await load();
  a.initAnalytics();
  a.track('$pageview', { path: '/' });
  expect(posthog.init).not.toHaveBeenCalled();
  expect(a.getConsent()).toBe('denied');
});

test('turning analytics off later stops it and forgets the user', async () => {
  const a = await load();
  a.setConsent('granted');
  a.setConsent('denied');
  expect(posthog.opt_out_capturing).toHaveBeenCalled();
  expect(posthog.reset).toHaveBeenCalled();
  a.track('$pageview', { path: '/' });
  expect(posthog.capture).not.toHaveBeenCalled();
});

test('a browser that asks not to be tracked counts as Decline', async () => {
  Object.defineProperty(navigator, 'doNotTrack', {
    value: '1',
    configurable: true,
  });
  const a = await load();
  a.setConsent('granted');
  expect(a.getConsent()).toBe('denied');
  expect(posthog.init).not.toHaveBeenCalled();
});
