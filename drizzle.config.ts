import { defineConfig } from 'drizzle-kit';

// Locally, DATABASE_URL comes from .env.local / .env (never committed).
// In GitHub Actions it comes from the environment's secret.
for (const file of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(file);
  } catch {
    // File missing: fine, the variable may already be set.
  }
}

if (!process.env.DATABASE_URL) {
  // Say what's wrong without ever printing the value itself.
  throw new Error(
    'DATABASE_URL is not set. Run "neon checkout development" or add it to .env.local.',
  );
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL },
});
