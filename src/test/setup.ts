import { fakeFetch } from './fakeApi';

// Every test talks to the fake API instead of a real server.
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(fakeFetch));
});

afterEach(() => {
  vi.unstubAllGlobals();
});
