import 'dotenv/config';
import pg from 'pg';
import { readFile } from 'node:fs/promises';

// DATABASE_URL or the standard PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE variables.
export const pool = new pg.Pool({
  ...(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {}),
  database: process.env.DATABASE_URL ? undefined : (process.env.PGDATABASE || 'referral_auth'),
  connectionTimeoutMillis: 5000
});

pool.on('error', error => console.error('PostgreSQL pool error:', error.message));

export async function connectPostgres() {
  const schema = await readFile(new URL('./sql/credentials.sql', import.meta.url), 'utf8');
  await pool.query(schema);
  console.log('PostgreSQL credentials database connected');
}
