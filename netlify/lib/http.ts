import type { ZodError } from 'zod';
import { readCookie, SESSION_COOKIE, verifySessionToken } from './session';
import { getSessionVersion } from './repo';
import { idParam } from './validation';

export const json = (body: unknown, status = 200, headers?: HeadersInit) =>
  Response.json(body, { status, headers });

export const badRequest = (error: ZodError) =>
  json(
    {
      error: 'Invalid input',
      fields: error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    },
    400,
  );

export const notFound = () => json({ error: 'Not found' }, 404);
export const methodNotAllowed = () =>
  json({ error: 'Method not allowed' }, 405);
const serverError = () => json({ error: 'Something went wrong' }, 500);

/** Thrown to stop a handler early with a ready-made response (401, 403…). */
export class HttpError extends Error {
  constructor(public response: Response) {
    super(`HTTP ${response.status}`);
    this.name = 'HttpError';
  }
}

/** Reads a JSON body; returns undefined if it isn't valid JSON. */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

/**
 * The signed-in user's id, from the signed session cookie. It never comes
 * from the request body or URL. No valid session -> 401.
 */
export async function requireUser(req: Request): Promise<string> {
  const notSignedIn = () =>
    new HttpError(json({ error: 'Not signed in' }, 401));
  const token = readCookie(req, SESSION_COOKIE);
  const session = token ? await verifySessionToken(token) : null;
  if (!session || !idParam.safeParse(session.userId).success) {
    throw notSignedIn();
  }
  // The user must still exist, and the session must not have been ended by
  // signing out (signing out increases the stored version).
  const current = await getSessionVersion(session.userId);
  if (current === undefined || current !== session.version) {
    throw notSignedIn();
  }
  return session.userId;
}

/**
 * Extra protection against cross-site requests: a request that changes data
 * and says it comes from another website is refused (403).
 */
export function requireSameOrigin(req: Request) {
  if (req.method === 'GET' || req.method === 'HEAD') return;
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) {
    throw new HttpError(json({ error: 'Cross-site request refused' }, 403));
  }
}

/** Wraps a handler so unexpected errors give a plain 500 with no details. */
export function handle(
  fn: (req: Request, params: Record<string, string>) => Promise<Response>,
) {
  return async (
    req: Request,
    context?: { params?: Record<string, string> },
  ) => {
    try {
      return await fn(req, context?.params ?? {});
    } catch (error) {
      if (error instanceof HttpError) return error.response;
      // Log only the error name, never request bodies, tokens or secrets.
      // Our own setup errors ("X is not configured") name the setting but
      // never its value, so they are safe to log and make problems clear.
      const setup =
        error instanceof Error &&
        /^[A-Z_]+ (is not configured|must be )/.test(error.message);
      console.error(
        'API error:',
        setup ? error.message : error instanceof Error ? error.name : 'unknown',
      );
      return serverError();
    }
  };
}
