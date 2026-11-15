import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import Profile from '../models/Profile.js';
import Credentials from '../credentials.js';
import { hashPassword, verifyPassword } from '../passwords.js';
import authRouter from '../routes/auth.js';
import profileRouter from '../routes/profile.js';
import { createTestApp, request } from './testApp.js';

const profileMethods = { create: Profile.create, find: Profile.find, findOne: Profile.findOne,
  findById: Profile.findById, deleteOne: Profile.deleteOne };
const credentialMethods = { ...Credentials };
const profile = { _id: '0123456789abcdef01234567', name: 'Ada Lovelace', email: 'ada@example.com', phone: '9876543210' };
const signup = { name: '  Ada Lovelace  ', email: 'ADA@Example.com', phone: profile.phone, password: 'secret123' };
const post = (router, body, url = '/') => request(createTestApp(router), url, { method: 'POST', body: JSON.stringify(body) });

test.beforeEach(() => {
  Profile.findOne = async () => null;
  Credentials.findByEmail = async () => null;
});
test.afterEach(() => {
  Object.assign(Profile, profileMethods);
  Object.assign(Credentials, credentialMethods);
});

test('registration stores only profile details in MongoDB and salted credentials in PostgreSQL', async () => {
  let details, credential;
  Profile.create = async value => { details = value; return profile; };
  Credentials.create = async value => { credential = value; };
  const response = await post(profileRouter, signup);
  assert.equal(response.status, 201);
  assert.equal(details.name, profile.name);
  assert.equal(details.email, profile.email);
  assert.equal(details.passwordHash, undefined);
  assert.equal(details.password, undefined);
  assert.equal(credential.profileId, profile._id);
  assert.equal(credential.email, profile.email);
  assert.match(credential.passwordHash, /^scrypt:/);
  assert.ok(await verifyPassword(signup.password, credential.passwordHash));
  assert.deepEqual(response.body.profile, profile);
});

for (const [description, change, message] of [
  ['missing password', { password: undefined }, 'Name, email, phone, and password are required.'],
  ['object password', { password: {} }, 'Name, email, phone, and password are required.'],
  ['invalid email', { email: 'invalid' }, 'Enter a valid email address.'],
  ['invalid phone', { phone: '123' }, 'Enter a valid 10-digit phone number.'],
  ['short password', { password: '12345' }, 'Password must be at least 6 characters.']
]) {
  test(`rejects ${description} at registration`, async () => {
    Profile.create = async () => assert.fail('Must not persist invalid signup');
    const response = await post(profileRouter, { ...signup, ...change });
    assert.equal(response.status, 400);
    assert.equal(response.body.error, message);
  });
}

for (const store of ['mongo', 'postgres']) {
  test(`rejects an email already in ${store}`, async () => {
    if (store === 'mongo') Profile.findOne = async () => profile;
    else Credentials.findByEmail = async () => ({ profile_id: profile._id });
    assert.equal((await post(profileRouter, signup)).status, 409);
  });
}

test('removes the new MongoDB profile when PostgreSQL rejects duplicate credentials', async () => {
  let deleted;
  Profile.create = async () => profile;
  Profile.deleteOne = async query => { deleted = query; };
  Credentials.create = async () => { throw Object.assign(new Error('duplicate'), { code: '23505' }); };
  const response = await post(profileRouter, signup);
  assert.equal(response.status, 409);
  assert.deepEqual(deleted, { _id: profile._id });
});

test('removes the new profile and hides SQL errors if credential storage fails', async () => {
  let removed = false;
  Profile.create = async () => profile;
  Profile.deleteOne = async () => { removed = true; };
  Credentials.create = async () => { throw new Error('private connection details'); };
  const response = await post(profileRouter, signup);
  assert.equal(response.status, 500);
  assert.equal(response.body.error, 'Server Error');
  assert.ok(removed);
});

test('profile list excludes any unmigrated MongoDB password hashes', async () => {
  Profile.find = () => ({ select(fields) {
    assert.equal(fields, '-passwordHash');
    return { sort: async () => [profile] };
  } });
  const response = await request(createTestApp(profileRouter), '/');
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.profiles, [profile]);
});

async function mockLogin(hash = null) {
  const passwordHash = hash || await hashPassword('secret123');
  Credentials.findByEmail = async email => {
    assert.equal(email, profile.email);
    return { profile_id: profile._id, email, password_hash: passwordHash };
  };
  Profile.findById = id => {
    assert.equal(id, profile._id);
    return { select: async () => profile };
  };
  return passwordHash;
}

test('authenticates from PostgreSQL and preserves MongoDB user ID in token and response', async () => {
  await mockLogin();
  Profile.findOne = async () => assert.fail('Must not read credentials from MongoDB');
  const response = await post(authRouter, { email: ' ADA@Example.com ', password: 'secret123' }, '/login');
  assert.equal(response.status, 200);
  assert.equal(response.body.user.id, profile._id);
  const claims = JSON.parse(Buffer.from(response.body.token.split('.')[1], 'base64url'));
  assert.equal(claims.id, profile._id);
  assert.equal(response.body.user.password_hash, undefined);
});

test('rejects wrong passwords', async () => {
  await mockLogin();
  assert.equal((await post(authRouter, { email: profile.email, password: 'wrong' }, '/login')).status, 401);
});

test('rejects unknown accounts including the old hardcoded demo', async () => {
  const response = await post(authRouter, { email: 'demo@example.com', password: 'password123' }, '/login');
  assert.equal(response.status, 401);
});

test('upgrades migrated SHA-256 credentials after successful login', async () => {
  const previous = crypto.createHash('sha256').update('secret123').digest('hex');
  await mockLogin(previous);
  let upgraded = false;
  Credentials.upgradePassword = async (id, oldHash, newHash) => {
    assert.equal(id, profile._id);
    assert.equal(oldHash, previous);
    assert.ok(await verifyPassword('secret123', newHash));
    upgraded = true;
  };
  assert.equal((await post(authRouter, { email: profile.email, password: 'secret123' }, '/login')).status, 200);
  assert.ok(upgraded);
});

test('rejects credentials with no matching MongoDB profile', async () => {
  await mockLogin();
  Profile.findById = () => ({ select: async () => null });
  assert.equal((await post(authRouter, { email: profile.email, password: 'secret123' }, '/login')).status, 401);
});

test('rejects referral codes for profile accounts', async () => {
  await mockLogin();
  const response = await post(authRouter, { email: profile.email, password: 'secret123', referralCode: 'DEMO123' }, '/login');
  assert.equal(response.status, 400);
});

test('requires string email and password on login', async () => {
  for (const body of [{ email: profile.email }, { email: {}, password: 'secret123' }]) {
    assert.equal((await post(authRouter, body, '/login')).status, 400);
  }
});

test('password hashing uses independent salts and rejects malformed hashes', async () => {
  const first = await hashPassword('secret123');
  assert.notEqual(first, await hashPassword('secret123'));
  assert.equal(await verifyPassword('wrong', first), false);
  assert.equal(await verifyPassword('secret123', 'scrypt:bad:hash'), false);
});
