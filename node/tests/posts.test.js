import assert from 'assert/strict';
import test from 'node:test';
import Post from '../models/Post.js';
import postRouter from '../routes/posts.js';
import { createTestApp, request } from './testApp.js';

const originalMethods = {
  create: Post.create,
  find: Post.find,
  findById: Post.findById,
  findByIdAndDelete: Post.findByIdAndDelete
};

test.afterEach(() => {
  Object.assign(Post, originalMethods);
});

test('creates a post with trimmed text', async () => {
  const createdPost = { _id: 'post-1', text: 'Referral for backend role', resume: null };
  //createdPost =db response
  let createPayload;

  Post.create = async payload => {
    createPayload = payload;
    return createdPost;
  };    //Pretends MongoDB saved successfully.

  const app = createTestApp(postRouter);
  const response = await request(app, '/', {
    method: 'POST',
    body: JSON.stringify({ text: '  Referral for backend role  ' })
  });

  assert.equal(response.status, 201);
  assert.deepEqual(createPayload, {
    text: 'Referral for backend role',
    authorName: 'Unknown User',
    resume: null
  });
  assert.equal(response.body.success, true);
  assert.deepEqual(response.body.data, createdPost);
});

test('creates a post with trimmed author name', async () => {
  let createPayload;

  Post.create = async payload => {
    createPayload = payload;
    return { _id: 'post-1', ...payload };
  };

  const app = createTestApp(postRouter);
  const response = await request(app, '/', {
    method: 'POST',
    body: JSON.stringify({
      text: 'Referral for frontend role',
      authorName: '  Vedant Kulkarni  '
    })
  });

  assert.equal(response.status, 201);
  assert.equal(createPayload.authorName, 'Vedant Kulkarni');
  assert.equal(response.body.data.authorName, 'Vedant Kulkarni');
});

test('rejects an empty post', async () => {
  Post.create = async () => {
    throw new Error('Post.create should not be called');
  };

  const app = createTestApp(postRouter);
  const response = await request(app, '/', {
    method: 'POST',
    body: JSON.stringify({ text: '   ' })
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Post text is required'
  });
});

test('returns posts sorted by newest first', async () => {
  const posts = [
    { _id: 'post-2', text: 'Second post' },
    { _id: 'post-1', text: 'First post' }
  ];
  let sortCriteria;

  Post.find = () => ({
    sort(criteria) {
      sortCriteria = criteria;
      return Promise.resolve(posts);
    }
  });

  const app = createTestApp(postRouter);
  const response = await request(app, '/');

  assert.equal(response.status, 200);
  assert.deepEqual(sortCriteria, { createdAt: -1 });
  assert.equal(response.body.count, 2);
  assert.deepEqual(response.body.data, posts);
});

test('adds a trimmed comment to an existing post', async () => {
  const post = {
    _id: 'post-1',
    comments: [],
    saveCalled: false,
    async save() {
      this.saveCalled = true;
    }
  };

  Post.findById = async id => {
    assert.equal(id, 'post-1');
    return post;
  };

  const app = createTestApp(postRouter);
  const response = await request(app, '/post-1/comment', {
    method: 'POST',
    body: JSON.stringify({ comment: '  Looks good  ' })
  });

  assert.equal(response.status, 200);
  assert.equal(post.saveCalled, true);
  assert.deepEqual(post.comments, [{ text: 'Looks good' }]);
  assert.equal(response.body.message, 'Comment added successfully');
});

test('rejects an empty comment on an existing post', async () => {
  const post = {
    _id: 'post-1',
    comments: [],
    async save() {
      throw new Error('post.save should not be called');
    }
  };

  Post.findById = async () => post;

  const app = createTestApp(postRouter);
  const response = await request(app, '/post-1/comment', {
    method: 'POST',
    body: JSON.stringify({ comment: '   ' })
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Comment is required'
  });
  assert.deepEqual(post.comments, []);
});

test('returns 404 when commenting on a missing post', async () => {
  Post.findById = async id => {
    assert.equal(id, 'missing');
    return null;
  };

  const app = createTestApp(postRouter);
  const response = await request(app, '/missing/comment', {
    method: 'POST',
    body: JSON.stringify({ comment: 'Looks good' })
  });

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Post not found'
  });
});

test('increments likes for an existing post', async () => {
  const post = {
    _id: 'post-1',
    likes: 3,
    async save() {}
  };

  Post.findById = async () => post;

  const app = createTestApp(postRouter);
  const response = await request(app, '/post-1/like', {
    method: 'POST'
  });

  assert.equal(response.status, 200);
  assert.equal(post.likes, 4);
  assert.equal(response.body.message, 'Post liked');
});

test('decrements likes for an existing post', async () => {
  const post = {
    _id: 'post-1',
    likes: 3,
    async save() {}
  };

  Post.findById = async () => post;

  const app = createTestApp(postRouter);
  const response = await request(app, '/post-1/unlike', {
    method: 'POST'
  });

  assert.equal(response.status, 200);
  assert.equal(post.likes, 2);
  assert.equal(response.body.message, 'Post unliked');
});

test('does not decrement post likes below zero', async () => {
  const post = {
    _id: 'post-1',
    likes: 0,
    async save() {}
  };

  Post.findById = async () => post;

  const app = createTestApp(postRouter);
  const response = await request(app, '/post-1/unlike', {
    method: 'POST'
  });

  assert.equal(response.status, 200);
  assert.equal(post.likes, 0);
});

test('updates an existing post', async () => {
  const post = {
    _id: 'post-1',
    text: 'Old text',
    async save() {}
  };

  Post.findById = async () => post;

  const app = createTestApp(postRouter);
  const response = await request(app, '/post-1', {
    method: 'PUT',
    body: JSON.stringify({ text: '  New text  ' })
  });

  assert.equal(response.status, 200);
  assert.equal(post.text, 'New text');
  assert.equal(response.body.message, 'Post updated successfully');
});

test('rejects an empty post update', async () => {
  const post = {
    _id: 'post-1',
    text: 'Old text',
    async save() {
      throw new Error('post.save should not be called');
    }
  };

  Post.findById = async () => post;

  const app = createTestApp(postRouter);
  const response = await request(app, '/post-1', {
    method: 'PUT',
    body: JSON.stringify({ text: '   ' })
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Post text is required'
  });
  assert.equal(post.text, 'Old text');
});

test('returns 404 when updating a missing post', async () => {
  Post.findById = async () => null;

  const app = createTestApp(postRouter);
  const response = await request(app, '/missing', {
    method: 'PUT',
    body: JSON.stringify({ text: 'New text' })
  });

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Post not found'
  });
});

test('deletes an existing post', async () => {
  const deletedPost = { _id: 'post-1', text: 'Remove me' };

  Post.findByIdAndDelete = async id => {
    assert.equal(id, 'post-1');
    return deletedPost;
  };

  const app = createTestApp(postRouter);
  const response = await request(app, '/post-1', {
    method: 'DELETE'
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.message, 'Post deleted successfully');
  assert.deepEqual(response.body.data, deletedPost);
});

test('returns 404 when liking a missing post', async () => {
  Post.findById = async () => null;

  const app = createTestApp(postRouter);
  const response = await request(app, '/missing/like', {
    method: 'POST'
  });

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Post not found'
  });
});

test('returns 404 when unliking a missing post', async () => {
  Post.findById = async () => null;

  const app = createTestApp(postRouter);
  const response = await request(app, '/missing/unlike', {
    method: 'POST'
  });

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Post not found'
  });
});

test('returns 404 when deleting a missing post', async () => {
  Post.findByIdAndDelete = async id => {
    assert.equal(id, 'missing');
    return null;
  };

  const app = createTestApp(postRouter);
  const response = await request(app, '/missing', {
    method: 'DELETE'
  });

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    success: false,
    error: 'Post not found'
  });
});
