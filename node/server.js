import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { createServer } from 'http';
import { attachChatSocket } from './chat-socket.js';


import profileRouter from './routes/profile.js';
import postRouter from './routes/posts.js';
import openingsRouter from './routes/openings.js';
import authRouter from './routes/auth.js';
import chatRouter from './routes/chat.js';
import { connectDB } from './db.js';
import { connectPostgres, pool } from './postgres.js';

import path from 'path';
import { fileURLToPath } from 'url';


const app = express();
const server = createServer(app);
app.locals.publishChat = attachChatSocket(server);

const PORT = process.env.PORT || 3000;

/* ES Module __dirname Fix */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* Middleware */

app.use(cors());

app.use(express.json());
app.use('/api/chat', chatRouter);

/* Static Upload Folder */

app.use(
  '/uploads',
  express.static(
    path.join(__dirname, 'uploads')
  )
);

/* API Routes */


app.use(
  '/api/profile',
  profileRouter
);

app.use(
  '/api/posts',
  postRouter
);

app.use(
  '/api/openings',
  openingsRouter
);

app.use(
  '/api/auth',
  authRouter
);

/* Health Check */

app.get('/', (req, res) => {

  res.send(
    'Referral backend is running'
  );
});

/* Server Start */
/*
app.listen(PORT, () => {

  console.log(
    `Server running on http://localhost:${PORT}`
  );
});
*/

Promise.all([connectDB(), connectPostgres()]).then(() => {
  server.listen(PORT, '0.0.0.0', () => {
     console.log(`Server running on http://localhost:${PORT}`);
  });
}).catch(async error => {
  console.error('Database initialization failed:', error.message);
  await pool.end();
  process.exit(1);
});
