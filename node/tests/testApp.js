import express from 'express';
import { once } from 'events';
import { createServer } from 'http';

export function createTestApp(router, basePath = '/') {
  const app = express();

  app.use(express.json());
  app.use(basePath, router);

  return app;
}

export async function request(app, path, options = {}) {
  const server = createServer(app);

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');

  const { port } = server.address();

  try {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'content-type': 'application/json' } : {}),
        ...options.headers
      }
    });

    const text = await response.text();
    const body = text ? JSON.parse(text) : null;

    return {
      status: response.status,
      body
    };
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}
