import assert from 'assert/strict';
import crypto from 'crypto';
import test from 'node:test';
import Profile from '../models/Profile.js';
import authRouter from '../routes/auth.js';
import profileRouter from '../routes/profile.js';
import { createTestApp, request } from './testApp.js';

const originalMethods = {
  create: Profile.create,
  find: Profile.find,
  findOne: Profile.findOne
};

function hashPassword(password) {
  return crypto
    .createHash('sha256')
    .update(password)
    .digest('hex');
}

test.afterEach(() => {
  Object.assign(Profile, originalMethods);
});

test('creates a profile with normalized email and hashed password', async () => {
  const createdProfile = {
    _id: 'profile-1',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '9876543210'
  };
  let createPayload;

  Profile.findOne = async query => {
    assert.deepEqual(query, { email: 'ada@example.com' });
    return null;
  };

  Profile.create = async payload => {
    createPayload = payload;
    return createdProfile;
  };

  const app = createTestApp(profileRouter);
  const response = await request(app, '/', {
    method: 'POST',
    body: JSON.stringify({
      name: '  Ada Lovelace  ',
      email: 'ADA@Example.com',
      phone: '9876543210',
      password: 'secret123'
    })
  });

  assert.equal(response.status, 201);
  assert.equal(createPayload.name, 'Ada Lovelace');
  assert.equal(createPayload.email, 'ada@example.com');
  assert.equal(createPayload.phone, '9876543210');
  assert.equal(createPayload.passwordHash, hashPassword('secret123'));
  assert.equal(createPayload.resume, null);
  assert.equal(createPayload.coverLetter, null);
  assert.deepEqual(response.body.profile, createdProfile);
});

test('rejects profile creation with invalid email', async () => {
  Profile.findOne = async () => {
    throw new Error('Profile.findOne should not be called');
  };

  const app = createTestApp(profileRouter);
  const response = await request(app, '/', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Ada',
      email: 'not-an-email',
      phone: '9876543210',
      password: 'secret123'
    })
  });

  assert.equal(response.status, 400);
  assert.equal(response.body.error, 'Enter a valid email address.');
});

test('rejects profile creation when required fields are missing', async () => {
  Profile.findOne = async () => {
    throw new Error('Profile.findOne should not be called');
  };

  const app = createTestApp(profileRouter);
  const response = await request(app, '/', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '9876543210'
    })
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Name, email, phone, and password are required.'
  });
});

test('rejects profile creation with invalid phone number', async () => {
  Profile.findOne = async () => {
    throw new Error('Profile.findOne should not be called');
  };

  const app = createTestApp(profileRouter);
  const response = await request(app, '/', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Ada',
      email: 'ada@example.com',
      phone: '12345',
      password: 'secret123'
    })
  });

  assert.equal(response.status, 400);
  assert.equal(response.body.error, 'Enter a valid 10-digit phone number.');
});

test('rejects profile creation with short password', async () => {
  Profile.findOne = async () => {
    throw new Error('Profile.findOne should not be called');
  };

  const app = createTestApp(profileRouter);
  const response = await request(app, '/', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Ada',
      email: 'ada@example.com',
      phone: '9876543210',
      password: '12345'
    })
  });

  assert.equal(response.status, 400);
  assert.equal(response.body.error, 'Password must be at least 6 characters.');
});

test('rejects duplicate profile email', async () => {
  Profile.findOne = async () => ({ _id: 'existing-profile' });

  const app = createTestApp(profileRouter);
  const response = await request(app, '/', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Ada',
      email: 'ada@example.com',
      phone: '9876543210',
      password: 'secret123'
    })
  });

  assert.equal(response.status, 409);
  assert.equal(response.body.error, 'A profile with this email already exists.');
});

test('returns profiles without passwordHash', async () => {
  const profiles = [{ _id: 'profile-1', email: 'ada@example.com' }];
  let selectedFields;
  let sortCriteria;

  Profile.find = () => ({
    select(fields) {
      selectedFields = fields;
      return {
        sort(criteria) {
          sortCriteria = criteria;
          return Promise.resolve(profiles);
        }
      };
    }
  });

  const app = createTestApp(profileRouter);
  const response = await request(app, '/');

  assert.equal(response.status, 200);
  assert.equal(selectedFields, '-passwordHash');
  assert.deepEqual(sortCriteria, { createdAt: -1 });
  assert.equal(response.body.count, 1);
  assert.deepEqual(response.body.profiles, profiles);
});

test('logs in the demo user and returns a token', async () => {
  Profile.findOne = async () => {
    throw new Error('Profile.findOne should not be called for demo login');
  };

  const app = createTestApp(authRouter);
  const response = await request(app, '/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'demo@example.com',
      password: 'password123',
      referralCode: 'DEMO123',
      rememberMe: true
    })
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.user.email, 'demo@example.com');
  assert.equal(response.body.user.referralCode, 'DEMO123');
  assert.match(response.body.token, /^[^.]+\.[^.]+\.[^.]+$/);
});

test('rejects invalid demo credentials', async () => {
  const app = createTestApp(authRouter);
  const response = await request(app, '/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'demo@example.com',
      password: 'wrong-password'
    })
  });

  assert.equal(response.status, 401);
  assert.equal(response.body.error, 'Invalid email or password.');
});

test('rejects invalid demo referral code', async () => {
  const app = createTestApp(authRouter);
  const response = await request(app, '/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'demo@example.com',
      password: 'password123',
      referralCode: 'WRONG'
    })
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Invalid referral code.'
  });
});

test('logs in a saved profile with hashed password', async () => {
  Profile.findOne = async query => {
    assert.deepEqual(query, { email: 'ada@example.com' });

    return {
      _id: {
        toString: () => 'profile-1'
      },
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '9876543210',
      passwordHash: hashPassword('secret123')
    };
  };

  const app = createTestApp(authRouter);
  const response = await request(app, '/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'ADA@Example.com',
      password: 'secret123'
    })
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.user.name, 'Ada Lovelace');
  assert.equal(response.body.user.email, 'ada@example.com');
  assert.match(response.body.token, /^[^.]+\.[^.]+\.[^.]+$/);
});

test('logs in a saved profile with phone fallback password', async () => {
  Profile.findOne = async query => {
    assert.deepEqual(query, { email: 'grace@example.com' });

    return {
      _id: {
        toString: () => 'profile-2'
      },
      name: 'Grace Hopper',
      email: 'grace@example.com',
      phone: '9876543210'
    };
  };

  const app = createTestApp(authRouter);
  const response = await request(app, '/login', {
    method: 'POST',
    body: JSON.stringify({
      email: ' grace@example.com ',
      password: '9876543210'
    })
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.user.name, 'Grace Hopper');
  assert.equal(response.body.user.phone, '9876543210');
  assert.match(response.body.token, /^[^.]+\.[^.]+\.[^.]+$/);
});

test('rejects referral code for saved profile login', async () => {
  Profile.findOne = async () => ({
    _id: {
      toString: () => 'profile-1'
    },
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '9876543210',
    passwordHash: hashPassword('secret123')
  });

  const app = createTestApp(authRouter);
  const response = await request(app, '/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'ada@example.com',
      password: 'secret123',
      referralCode: 'DEMO123'
    })
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Referral code is not required for profile accounts.'
  });
});

test('requires email and password on login', async () => {
  const app = createTestApp(authRouter);
  const response = await request(app, '/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'demo@example.com' })
  });

  assert.equal(response.status, 400);
  assert.equal(response.body.error, 'Email and password are required.');
});
