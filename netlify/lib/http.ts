import type { ZodError } from 'zod';
import { ensureUser } from './repo';
import { idParam } from './validation';

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status });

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

/** Reads a JSON body; returns undefined if it isn't valid JSON. */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

/**
 * The current user's id. Until sign-in (week 6) everyone is the demo user
 * from DEMO_USER_ID. It never comes from the request.
 */
export async function currentUserId(): Promise<string> {
  const id = process.env.DEMO_USER_ID;
  if (!id) throw new Error('DEMO_USER_ID is not configured');
  if (!idParam.safeParse(id).success) {
    throw new Error('DEMO_USER_ID must be a uuid');
  }
  await ensureUser(id);
  return id;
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
      // Log only the error name, never request bodies or connection strings.
      console.error(
        'API error:',
        error instanceof Error ? error.name : 'unknown',
      );
      return serverError();
    }
  };
}
