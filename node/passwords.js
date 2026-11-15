import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return `scrypt:${salt}:${key.toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string') return false;
  // Existing SHA-256 hashes are imported unchanged, then upgraded at login.
  if (/^[a-f0-9]{64}$/.test(storedHash)) {
    return timingSafeEqual(createHash('sha256').update(password).digest(), Buffer.from(storedHash, 'hex'));
  }
  const match = /^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/.exec(storedHash);
  if (!match) return false;
  const key = await scrypt(password, match[1], 64);
  return timingSafeEqual(key, Buffer.from(match[2], 'hex'));
}
