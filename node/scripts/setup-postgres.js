import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync, readFileSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const root = fileURLToPath(new URL('../', import.meta.url));
const data = path.join(root, '.postgres-data');
const envFile = path.join(root, '.env');
const envText = existsSync(envFile) ? readFileSync(envFile, 'utf8') : '';
const env = dotenv.parse(envText);
const bin = process.env.PG_BIN || 'C:\\Program Files\\PostgreSQL\\17\\bin';
const port = '5433';

function run(command, args, allowFailure = false) {
  const result = spawnSync(path.join(bin, `${command}.exe`), args, {
    encoding: 'utf8', windowsHide: true,
    stdio: command === 'pg_ctl' ? 'ignore' : ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, PGPASSWORD: env.PGPASSWORD }
  });
  if (result.error || result.status !== 0) {
    if (allowFailure) return false;
    throw new Error(result.error?.message || result.stderr || result.stdout || `${command} failed (exit ${result.status}). Check node/.postgres-data/server.log.`);
  }
  return result.stdout || '';
}

try {
  if (!existsSync(path.join(bin, 'initdb.exe'))) throw new Error('PostgreSQL binaries missing. Install PostgreSQL or set PG_BIN to its bin folder.');
  if (!existsSync(path.join(data, 'PG_VERSION'))) {
    if (env.DATABASE_URL || Object.keys(env).some(key => key.startsWith('PG'))) throw new Error('Existing database configuration found. Use it, or remove it before creating an isolated local instance.');
    env.PGPASSWORD = randomBytes(32).toString('hex');
    env.PGUSER = 'referral_app';
    env.PGHOST = '127.0.0.1';
    env.PGPORT = port;
    env.PGDATABASE = 'referral_auth';
    env.JWT_SECRET ||= randomBytes(48).toString('hex');
    mkdirSync(data, { recursive: true });
    const passwordFile = path.join(root, '.pg-bootstrap-password');
    writeFileSync(passwordFile, env.PGPASSWORD, { mode: 0o600 });
    try {
      run('initdb', ['-D', data, '-U', env.PGUSER, '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C', `--pwfile=${passwordFile}`]);
    } finally {
      unlinkSync(passwordFile);
    }
    const additions = Object.entries(env).filter(([key]) => !Object.hasOwn(dotenv.parse(envText), key))
      .map(([key, value]) => `${key}=${value}`).join('\n');
    writeFileSync(envFile, `${envText}\n${additions}\n`, { mode: 0o600 });
  }
  if (!env.PGPASSWORD || env.PGPORT !== port) throw new Error('Local database configuration is missing from node/.env. Restore it before starting this cluster.');
  if (run('pg_ctl', ['-D', data, 'status'], true) === false) {
    run('pg_ctl', ['-D', data, '-l', path.join(data, 'server.log'), '-o', `-h 127.0.0.1 -p ${port}`, '-w', 'start']);
  }
  const database = run('psql', ['-w', '-h', '127.0.0.1', '-p', port, '-U', env.PGUSER, '-d', 'postgres', '-tAc', "SELECT 1 FROM pg_database WHERE datname = 'referral_auth'"]);
  if (!database.trim()) run('createdb', ['-w', '-h', '127.0.0.1', '-p', port, '-U', env.PGUSER, 'referral_auth']);
  console.log('Local PostgreSQL ready: 127.0.0.1:5433/referral_auth. Credentials saved in node/.env.');
} catch (error) {
  console.error('PostgreSQL setup failed:', error.message);
  process.exitCode = 1;
}

