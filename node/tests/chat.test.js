import assert from 'assert/strict';
import test from 'node:test';
import crypto from 'crypto';
import Profile from '../models/Profile.js';
import Message from '../models/Message.js';
import router from '../routes/chat.js';
import { createToken } from '../auth-token.js';
import { createTestApp, request } from './testApp.js';

const alice = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const bob = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const app = createTestApp(router);
const originals = { find: Message.find, create: Message.create, profiles: Profile.find, exists: Profile.exists,
  aggregate: Message.aggregate, updateMany: Message.updateMany };
const headers = () => ({ Authorization: `Bearer ${createToken({ id: alice })}` });
test.beforeEach(() => { Profile.exists = async () => ({ _id: bob }); });
test.afterEach(() => {
  Message.find = originals.find;
  Message.create = originals.create;
  Profile.find = originals.profiles;
  Profile.exists = originals.exists;
  Message.aggregate = originals.aggregate;
  Message.updateMany = originals.updateMany;
});

test('chat rejects missing, forged, expired, and malformed tokens', async () => {
  const expiredHeader = Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url');
  const expiredBody = Buffer.from(JSON.stringify({ id: alice, exp: 1 })).toString('base64url');
  const signature = crypto.createHmac('sha256', process.env.JWT_SECRET || 'change-this-secret-in-production')
    .update(`${expiredHeader}.${expiredBody}`).digest('base64url');
  for (const token of ['', 'invalid', `${createToken({ id: alice })}tampered`, `${expiredHeader}.${expiredBody}.${signature}`]) {
    const response = await request(app, '/users', { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, 401);
  }
});

test('contact directory excludes the current user and exposes only ID and name', async () => {
  Profile.find = () => ({ select(fields) {
    assert.equal(fields, '_id name');
    return { sort: () => ({ lean: async () => [
      { _id: alice, name: 'Alice', passwordHash: 'secret' },
      { _id: bob, name: 'Bob', phone: 'private' }
    ] }) };
  } });
  const response = await request(app, '/users', { headers: headers() });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data, [{ id: '1', name: 'Demo User' }, { id: bob, name: 'Bob' }]);
});

test('conversation reads are restricted to the authenticated participants', async () => {
  Message.find = query => {
    assert.deepEqual(query, { $or: [
      { senderId: alice, recipientId: bob }, { senderId: bob, recipientId: alice }
    ] });
    return { sort: order => {
      assert.deepEqual(order, { _id: -1 });
      return { limit: limit => {
        assert.equal(limit, 100);
        return { lean: async () => [{ _id: '2' }, { _id: '1' }] };
      } };
    } };
  };
  const response = await request(app, `/messages/${bob}?senderId=someone-else`, { headers: headers() });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data, [{ _id: '1' }, { _id: '2' }]);
});

test('older-message cursor is applied inside the participant filter', async () => {
  Message.find = query => {
    assert.equal(String(query._id.$lt), 'cccccccccccccccccccccccc');
    assert.equal(query.$or[0].senderId, alice);
    return { sort: () => ({ limit: () => ({ lean: async () => [] }) }) };
  };
  assert.equal((await request(app, `/messages/${bob}?before=cccccccccccccccccccccccc`, { headers: headers() })).status, 200);
  assert.equal((await request(app, `/messages/${bob}?before=bad`, { headers: headers() })).status, 400);
});

test('reconnection cursor returns missed messages oldest first within the participant filter', async () => {
  Message.find = query => {
    assert.equal(String(query._id.$gt), 'cccccccccccccccccccccccc');
    assert.deepEqual(query.$or, [
      { senderId: alice, recipientId: bob }, { senderId: bob, recipientId: alice }
    ]);
    return { sort: order => {
      assert.deepEqual(order, { _id: 1 });
      return { limit: () => ({ lean: async () => [{ _id: '1' }, { _id: '2' }] }) };
    } };
  };
  const response = await request(app, `/messages/${bob}?after=cccccccccccccccccccccccc`, { headers: headers() });
  assert.deepEqual(response.body.data, [{ _id: '1' }, { _id: '2' }]);
  assert.equal((await request(app, `/messages/${bob}?after=bad`, { headers: headers() })).status, 400);
  assert.equal((await request(app, `/messages/${bob}?after=cccccccccccccccccccccccc&before=cccccccccccccccccccccccc`, { headers: headers() })).status, 400);
});

test('sending derives sender from token and trims text, ignoring spoofed fields', async () => {
  Message.create = async payload => {
    assert.deepEqual(payload, { senderId: alice, recipientId: bob, text: 'Hello Bob' });
    return { _id: 'message', ...payload };
  };
  const response = await request(app, `/messages/${bob}`, {
    method: 'POST', headers: headers(), body: JSON.stringify({ text: ' Hello Bob ', senderId: bob, recipientId: '1' })
  });
  assert.equal(response.status, 201);
  assert.equal(response.body.data.senderId, alice);
});

test('chat rejects blank, oversized and non-string messages before saving', async () => {
  Message.create = async () => { assert.fail('Invalid message must not be saved'); };
  for (const text of ['  ', 'x'.repeat(2001), { text: 'object' }, null]) {
    const response = await request(app, `/messages/${bob}`, { method: 'POST', headers: headers(), body: JSON.stringify({ text }) });
    assert.equal(response.status, 400);
  }
});

test('chat rejects self messaging, invalid IDs, and missing contacts', async () => {
  for (const id of [alice, 'bad-id']) {
    assert.equal((await request(app, `/messages/${id}`, { headers: headers() })).status, 400);
  }
  Profile.exists = async () => null;
  assert.equal((await request(app, `/messages/${bob}`, { headers: headers() })).status, 404);
});

test('database failures return a useful error without exposing details', async () => {
  Message.create = async () => { throw new Error('internal database credentials'); };
  const response = await request(app, `/messages/${bob}`, { method: 'POST', headers: headers(), body: JSON.stringify({ text: 'Hello' }) });
  assert.equal(response.status, 500);
  assert.equal(response.body.error, 'Unable to send message. Please try again.');
});

test('notifications count only unread messages addressed to the authenticated recipient', async () => {
  Message.aggregate = async pipeline => {
    assert.deepEqual(pipeline[0], { $match: { recipientId: alice, readAt: null } });
    return [{ _id: bob, count: 2, messageId: 'cccccccccccccccccccccccc' }];
  };
  Profile.find = query => {
    assert.deepEqual(query, { _id: { $in: [bob] } });
    return { select: () => ({ lean: async () => [{ _id: bob, name: 'Bob' }] }) };
  };
  const response = await request(app, '/notifications?recipientId=someone-else', { headers: headers() });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data, [{ senderId: bob, senderName: 'Bob', count: 2, messageId: 'cccccccccccccccccccccccc' }]);
});

test('reading a conversation updates only received messages through the displayed message', async () => {
  Message.updateMany = async (query, update) => {
    assert.equal(query.recipientId, alice);
    assert.equal(query.senderId, bob);
    assert.equal(query.readAt, null);
    assert.equal(String(query._id.$lte), 'cccccccccccccccccccccccc');
    assert.ok(update.$set.readAt instanceof Date);
  };
  const response = await request(app, `/messages/${bob}/read`, {
    method: 'POST', headers: headers(), body: JSON.stringify({ through: 'cccccccccccccccccccccccc', recipientId: bob })
  });
  assert.equal(response.status, 200);
});

test('notification endpoints reject unauthenticated requests and invalid read cursors', async () => {
  assert.equal((await request(app, '/notifications')).status, 401);
  assert.equal((await request(app, `/messages/${bob}/read`, { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await request(app, `/messages/${bob}/read`, {
    method: 'POST', headers: headers(), body: JSON.stringify({ through: 'invalid' })
  })).status, 400);
});
