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

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
