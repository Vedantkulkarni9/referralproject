import assert from 'assert/strict';
import test from 'node:test';
import { once } from 'events';
import { createServer } from 'http';
import { WebSocket } from 'ws';
import { attachChatSocket } from '../chat-socket.js';
import { createToken } from '../auth-token.js';
import router from '../routes/chat.js';
import Message from '../models/Message.js';
import Profile from '../models/Profile.js';
import { createTestApp } from './testApp.js';

const alice = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const bob = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const carol = 'cccccccccccccccccccccccc';

async function setup(t) {
  const app = createTestApp(router, '/api/chat');
  const server = createServer(app);
  app.locals.publishChat = attachChatSocket(server);
  const sockets = [];
  t.after(async () => {
    sockets.forEach(socket => socket.terminate());
    await new Promise(resolve => server.close(resolve));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, async connect(id, token = createToken({ id })) {
    const socket = new WebSocket(`${base.replace('http:', 'ws:')}/api/chat/socket`);
    sockets.push(socket);
    await once(socket, 'open');
    const ready = once(socket, token === 'invalid' ? 'close' : 'message');
    socket.send(JSON.stringify({ type: 'authenticate', token }));
    const [result] = await ready;
    if (token === 'invalid') assert.equal(result, 4401);
    else assert.deepEqual(JSON.parse(result.toString()), { type: 'ready' });
    return socket;
  } };
}

test('WebSocket rejects invalid authentication', { timeout: 5000 }, async t => {
  const fixture = await setup(t);
  await fixture.connect(alice, 'invalid');
});

test('saved messages are pushed only to participants; failed saves are never pushed', { timeout: 10000 }, async t => {
  const fixture = await setup(t);
  const sender = await fixture.connect(alice);
  const recipient = await fixture.connect(bob);
  const outsider = await fixture.connect(carol);
  const senderEvents = [], recipientEvents = [], outsiderEvents = [];
  sender.on('message', data => senderEvents.push(JSON.parse(data)));
  recipient.on('message', data => recipientEvents.push(JSON.parse(data)));
  outsider.on('message', data => outsiderEvents.push(JSON.parse(data)));
  t.mock.method(Profile, 'exists', async () => ({ _id: bob }));
  const message = { _id: 'dddddddddddddddddddddddd', senderId: alice, recipientId: bob, text: 'Hello' };
  t.mock.method(Message, 'create', async () => message);
  const received = once(recipient, 'message');
  const response = await fetch(`${fixture.base}/api/chat/messages/${bob}`, {
    method: 'POST', headers: { Authorization: `Bearer ${createToken({ id: alice })}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Hello' })
  });
  assert.equal(response.status, 201);
  assert.deepEqual(JSON.parse((await received)[0]), { type: 'message', data: message });
  Message.create.mock.mockImplementation(async () => { throw new Error('Database unavailable'); });
  const failed = await fetch(`${fixture.base}/api/chat/messages/${bob}`, {
    method: 'POST', headers: { Authorization: `Bearer ${createToken({ id: alice })}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Another message' })
  });
  assert.equal(failed.status, 500);
  assert.equal(senderEvents.length, 1);
  assert.equal(recipientEvents.length, 1);
  assert.deepEqual(outsiderEvents, []);
});
