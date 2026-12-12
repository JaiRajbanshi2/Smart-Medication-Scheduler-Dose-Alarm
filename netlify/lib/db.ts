import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from '../../src/db/schema';

let instance: ReturnType<typeof createDb> | undefined;

function createDb() {
  const url = process.env.DATABASE_URL;
  // Never log or return the URL itself: it contains the password.
  if (!url || !url.startsWith('postgres')) {
    throw new Error('DATABASE_URL is not configured');
  }
  return drizzle(neon(url), { schema });
}

/** One shared database client per function instance. */
export function getDb() {
  instance ??= createDb();
  return instance;
}
