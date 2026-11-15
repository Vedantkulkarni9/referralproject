import assert from 'assert/strict';
import test from 'node:test';
import Opening from '../models/Opening.js';
import State from '../models/OpeningNotificationState.js';
import router from '../routes/openings.js';
import { createToken } from '../auth-token.js';
import { createTestApp, request } from './testApp.js';

const alice = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const cursor = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const app = createTestApp(router);
const headers = () => ({ Authorization: `Bearer ${createToken({ id: alice })}` });
const originals = { find: Opening.find, count: Opening.countDocuments, findState: State.findOne, update: State.updateOne };
test.afterEach(() => {
  Opening.find = originals.find;
  Opening.countDocuments = originals.count;
  State.findOne = originals.findState;
  State.updateOne = originals.update;
});

test('opening notifications exclude own posts and posts already seen by this recipient', async () => {
  State.findOne = query => {
    assert.deepEqual(query, { userId: alice });
    return { lean: async () => ({ through: cursor }) };
  };
  const expected = { authorId: { $exists: true, $ne: alice }, _id: { $gt: cursor } };
  Opening.find = query => {
    assert.deepEqual(query, expected);
    return { sort: () => ({ limit: () => ({ select: () => ({ lean: async () => [{ _id: 'new', authorName: 'Bob' }] }) }) }) };
  };
  Opening.countDocuments = async query => { assert.deepEqual(query, expected); return 1; };
  const response = await request(app, '/notifications?userId=another-user', { headers: headers() });
  assert.equal(response.status, 200);
  assert.equal(response.body.count, 1);
  assert.equal(response.body.data[0].authorName, 'Bob');
});

test('opening notification acknowledgement is restricted to the signed-in user and cannot move backwards', async () => {
  State.updateOne = async (query, update, options) => {
    assert.deepEqual(query, { userId: alice });
    assert.equal(String(update.$max.through), cursor);
    assert.equal(options.upsert, true);
  };
  const response = await request(app, '/notifications/read', {
    method: 'POST', headers: headers(), body: JSON.stringify({ through: cursor, userId: 'someone-else' })
  });
  assert.equal(response.status, 200);
});

test('posting and opening notifications require login; invalid read cursors are rejected', async () => {
  assert.equal((await request(app, '/', { method: 'POST', body: '{"text":"Hello"}' })).status, 401);
  assert.equal((await request(app, '/notifications')).status, 401);
  assert.equal((await request(app, '/notifications/read', {
    method: 'POST', headers: headers(), body: '{"through":"invalid"}'
  })).status, 400);
});
