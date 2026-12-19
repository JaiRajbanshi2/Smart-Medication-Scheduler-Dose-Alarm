// Privacy-first analytics (see docs/analytics.md).
// Nothing is sent until the user clicks "Allow". No health data, ever.
import posthog from 'posthog-js';

export type Consent = 'granted' | 'denied' | null;
const CONSENT_KEY = 'sms.analyticsConsent';

// Only these events, and only these properties per event, are ever sent.
const ALLOWED: Record<string, readonly string[]> = {
  $pageview: ['path'],
  signed_in: [],
  medicine_added: ['repeat'],
  medicine_removed: [],
  dose_marked: ['status', 'page'],
  checkout_started: ['plan'],
  checkout_completed: ['plan'],
};

let started = false;

/** Do Not Track / Global Privacy Control count as "Decline". */
export function browserSaysNo(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.doNotTrack === '1' || nav.globalPrivacyControl === true;
}

export function getConsent(): Consent {
  if (browserSaysNo()) return 'denied';
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

const key = () => import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const host = () => import.meta.env.VITE_POSTHOG_HOST as string | undefined;

/** Keeps only allowlisted properties; drops unknown events entirely. */
export function sanitize(
  event: string,
  props: Record<string, unknown> = {},
): Record<string, string> | null {
  const allowed = ALLOWED[event];
  if (!allowed) return null;
  const clean: Record<string, string> = {};
  for (const name of allowed) {
    const value = props[name];
    if (typeof value === 'string') clean[name] = value;
  }
  return clean;
}

function start() {
  const k = key();
  if (started || !k || getConsent() !== 'granted') return;
  posthog.init(k, {
    api_host: host() ?? 'https://us.i.posthog.com',
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: true,
    disable_surveys: true,
    persistence: 'localStorage',
    // Last line of defence: anything not on the allowlist never leaves.
    before_send: (e) => {
      if (!e) return null;
      const clean = sanitize(e.event, e.properties);
      if (!clean) return null;
      // Keep PostHog's own technical fields, but never full URLs or titles.
      const kept: Record<string, unknown> = {};
      for (const [name, value] of Object.entries(e.properties ?? {})) {
        if (
          name.startsWith('$') &&
          ![
            '$current_url',
            '$referrer',
            '$referring_domain',
            '$title',
          ].includes(name)
        ) {
          kept[name] = value;
        }
      }
      return { ...e, properties: { ...kept, ...clean } };
    },
  });
  started = true;
}

/** Called once when the app loads. */
export function initAnalytics() {
  start();
}

export function setConsent(value: 'granted' | 'denied') {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
  if (value === 'granted') {
    start();
    if (started) posthog.opt_in_capturing();
  } else if (started) {
    posthog.opt_out_capturing();
    posthog.reset();
    started = false;
  }
}

/** Sends one event from the plan, if the user allowed analytics. */
export function track(event: string, props?: Record<string, unknown>) {
  if (!started || getConsent() !== 'granted') return;
  const clean = sanitize(event, props);
  if (clean) posthog.capture(event, clean);
}

/** Links events to our internal user id only (never email or name). */
export function identify(userId: string) {
  if (started && getConsent() === 'granted') posthog.identify(userId);
}

export function forgetUser() {
  if (started) posthog.reset();
}
