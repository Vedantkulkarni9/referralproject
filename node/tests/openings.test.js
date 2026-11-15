import assert from 'assert/strict';
import test from 'node:test';
import Opening from '../models/Opening.js';
import openingsRouter from '../routes/openings.js';
import { createTestApp, request } from './testApp.js';
import { createToken } from '../auth-token.js';
import OpeningNotificationState from '../models/OpeningNotificationState.js';

const alice = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const headers = () => ({ Authorization: `Bearer ${createToken({ id: alice })}` });
const stateMethods = { findOne: OpeningNotificationState.findOne, updateOne: OpeningNotificationState.updateOne };

const originalMethods = {
  create: Opening.create,
  find: Opening.find,
  findById: Opening.findById,
  findByIdAndDelete: Opening.findByIdAndDelete,
  countDocuments: Opening.countDocuments
};

test.afterEach(() => {
  Object.assign(Opening, originalMethods);
  Object.assign(OpeningNotificationState, stateMethods);
});

test('creates an opening with trimmed text', async () => {
  const createdOpening = { _id: 'opening-1', text: 'Node developer needed' };
  let createPayload;

  Opening.create = async payload => {
    createPayload = payload;
    assert.equal(new Opening(payload).authorId, alice);
    return createdOpening;
  };

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/', {
    method: 'POST',
    body: JSON.stringify({ text: '  Node developer needed  ' }),
    headers: headers()
  });

  assert.equal(response.status, 201);
  assert.deepEqual(createPayload, {
    authorId: alice,
    text: 'Node developer needed',
    authorName: 'Unknown User',
    jobDescription: null
  });
  assert.deepEqual(response.body.opening, createdOpening);
});

test('creates an opening with trimmed author name', async () => {
  const createdOpening = {
    _id: 'opening-2',
    text: 'Frontend developer needed',
    authorName: 'Vedant Kulkarni'
  };
  let createPayload;

  Opening.create = async payload => {
    createPayload = payload;
    return createdOpening;
  };

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/', {
    method: 'POST',
    body: JSON.stringify({
      text: 'Frontend developer needed',
      authorName: '  Vedant Kulkarni  '
    }), headers: headers()
  });

  assert.equal(response.status, 201);
  assert.equal(createPayload.authorName, 'Vedant Kulkarni');
  assert.equal(response.body.opening.authorName, 'Vedant Kulkarni');
});

test('rejects an empty opening', async () => {
  Opening.create = async () => {
    throw new Error('Opening.create should not be called');
  };

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/', {
    method: 'POST',
    body: JSON.stringify({ text: '' }), headers: headers()
  });

  assert.equal(response.status, 400);
  assert.equal(response.body.error, 'Opening text is required');
});

test('returns openings sorted by newest first', async () => {
  const openings = [{ _id: 'opening-1', text: 'Backend opening' }];
  let sortCriteria;

  Opening.find = () => ({
    sort(criteria) {
      sortCriteria = criteria;
      return Promise.resolve(openings);
    }
  });

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/');

  assert.equal(response.status, 200);
  assert.deepEqual(sortCriteria, { createdAt: -1 });
  assert.deepEqual(response.body, openings);
});

test('adds a comment to an opening', async () => {
  const opening = {
    _id: 'opening-1',
    comments: [],
    async save() {}
  };

  Opening.findById = async () => opening;

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/opening-1/comments', {
    method: 'POST',
    body: JSON.stringify({ comment: '  Interested  ' })
  });

  assert.equal(response.status, 200);
  assert.deepEqual(opening.comments, [{ text: 'Interested' }]);
  assert.equal(response.body.message, 'Comment added successfully');
});

test('rejects an empty comment on an opening', async () => {
  const opening = {
    _id: 'opening-1',
    comments: [],
    async save() {
      throw new Error('opening.save should not be called');
    }
  };

  Opening.findById = async () => opening;

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/opening-1/comments', {
    method: 'POST',
    body: JSON.stringify({ comment: '   ' })
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Comment is required'
  });
  assert.deepEqual(opening.comments, []);
});

test('returns 404 when commenting on a missing opening', async () => {
  Opening.findById = async id => {
    assert.equal(id, 'missing');
    return null;
  };

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/missing/comments', {
    method: 'POST',
    body: JSON.stringify({ comment: 'Interested' })
  });

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Opening not found'
  });
});

test('increments opening likes', async () => {
  const opening = {
    _id: 'opening-1',
    likes: 1,
    async save() {}
  };

  Opening.findById = async () => opening;

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/opening-1/like', {
    method: 'POST'
  });

  assert.equal(response.status, 200);
  assert.equal(opening.likes, 2);
  assert.equal(response.body.message, 'Opening liked');
});

test('decrements opening likes', async () => {
  const opening = {
    _id: 'opening-1',
    likes: 2,
    async save() {}
  };

  Opening.findById = async () => opening;

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/opening-1/unlike', {
    method: 'POST'
  });

  assert.equal(response.status, 200);
  assert.equal(opening.likes, 1);
  assert.equal(response.body.message, 'Opening unliked');
});

test('does not decrement opening likes below zero', async () => {
  const opening = {
    _id: 'opening-1',
    likes: 0,
    async save() {}
  };

  Opening.findById = async () => opening;

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/opening-1/unlike', {
    method: 'POST'
  });

  assert.equal(response.status, 200);
  assert.equal(opening.likes, 0);
});

test('returns 404 when liking a missing opening', async () => {
  Opening.findById = async () => null;

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/missing/like', {
    method: 'POST'
  });

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Opening not found'
  });
});

test('returns 404 when unliking a missing opening', async () => {
  Opening.findById = async () => null;

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/missing/unlike', {
    method: 'POST'
  });

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Opening not found'
  });
});

test('updates an opening', async () => {
  const opening = {
    _id: 'opening-1',
    text: 'Old opening',
    async save() {}
  };

  Opening.findById = async () => opening;

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/opening-1', {
    method: 'PUT',
    body: JSON.stringify({ text: '  Updated opening  ' })
  });

  assert.equal(response.status, 200);
  assert.equal(opening.text, 'Updated opening');
  assert.equal(response.body.message, 'Opening updated successfully');
});

test('rejects an empty opening update', async () => {
  const opening = {
    _id: 'opening-1',
    text: 'Old opening',
    async save() {
      throw new Error('opening.save should not be called');
    }
  };

  Opening.findById = async () => opening;

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/opening-1', {
    method: 'PUT',
    body: JSON.stringify({ text: '   ' })
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Opening text is required'
  });
  assert.equal(opening.text, 'Old opening');
});

test('returns 404 when updating a missing opening', async () => {
  Opening.findById = async () => null;

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/missing', {
    method: 'PUT',
    body: JSON.stringify({ text: 'Updated opening' })
  });

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Opening not found'
  });
});

test('deletes an opening', async () => {
  const deletedOpening = { _id: 'opening-1', text: 'Delete this' };

  Opening.findByIdAndDelete = async () => deletedOpening;

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/opening-1', {
    method: 'DELETE'
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.message, 'Opening deleted');
  assert.deepEqual(response.body.opening, deletedOpening);
});

test('returns 404 when deleting a missing opening', async () => {
  Opening.findByIdAndDelete = async id => {
    assert.equal(id, 'missing');
    return null;
  };

  const app = createTestApp(openingsRouter);
  const response = await request(app, '/missing', {
    method: 'DELETE'
  });

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Opening not found'
  });
});
