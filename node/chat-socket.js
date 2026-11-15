import { WebSocket, WebSocketServer } from 'ws';
import { verifyToken } from './auth-token.js';

// Only authenticated sockets receive events, and only for their own user ID.
export function attachChatSocket(server) {
  const wss = new WebSocketServer({ server, path: '/api/chat/socket', maxPayload: 8192 });
  wss.on('connection', socket => {
    let authenticated = false;
    const authTimeout = setTimeout(() => socket.close(4401, 'Authentication required'), 5000);
    let expiryTimeout;
    socket.alive = true;
    socket.on('error', () => {});
    socket.on('pong', () => { socket.alive = true; });
    socket.on('message', data => {
      if (authenticated) return; // This channel delivers events; writes use the HTTP API.
      try {
        const event = JSON.parse(data.toString());
        if (event.type !== 'authenticate' || typeof event.token !== 'string') throw new Error('Invalid authentication');
        const user = verifyToken(event.token);
        authenticated = true;
        socket.userId = user.id;
        clearTimeout(authTimeout);
        expiryTimeout = setTimeout(() => socket.close(4401, 'Session expired'), user.exp * 1000 - Date.now());
        socket.send(JSON.stringify({ type: 'ready' }));
      } catch {
        socket.close(4401, 'Please log in again');
      }
    });
    socket.on('close', () => {
      clearTimeout(authTimeout);
      clearTimeout(expiryTimeout);
    });
  });
  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.alive) { socket.terminate(); continue; }
      socket.alive = false;
      socket.ping();
    }
  }, 30000);
  wss.on('close', () => clearInterval(heartbeat));
  server.on('close', () => {
    for (const socket of wss.clients) socket.terminate();
    wss.close();
  });
  return (userIds, event) => {
    const payload = JSON.stringify(event);
    for (const socket of wss.clients) {
      if (socket.readyState === WebSocket.OPEN && userIds.includes(socket.userId)) {
        if (socket.bufferedAmount > 1024 * 1024) socket.terminate();
        else socket.send(payload);
      }
    }
  };
}
