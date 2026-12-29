import { Pool } from 'pg';

let pool: Pool | undefined;

/** Return the shared PostgreSQL pool, creating it only when the API needs it. */
export function getDatabasePool(): Pool {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured');
  }

  if (!pool) {
    pool = new Pool({
      connectionString,
      connectionTimeoutMillis: 3_000,
      idleTimeoutMillis: 30_000,
      max: 10,
    });
  }

  return pool;
}
