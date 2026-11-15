# ReferralProject

ReferralProject is a full-stack referral and job-opening application. The frontend is built with Angular, and the backend is an Express API backed by PostgreSQL for login credentials and MongoDB for application data.

The app lets users create profiles, log in, post referral updates, post job openings, upload supporting files, comment, like/unlike, edit, delete, and see who created each post.

## Tech Stack

- Frontend: Angular 15, TypeScript, RxJS, Karma/Jasmine
- Backend: Node.js, Express, Mongoose, Multer
- Databases: PostgreSQL (email and password hashes), MongoDB (profiles, posts, openings, chat, notifications)
- File uploads: local `node/uploads` folder served by the backend

## Project Structure

```text
.
|-- src/                  Angular frontend
|   `-- app/
|       |-- auth/login/   Login and profile creation API service
|       |-- home/         Home page and referral feed
|       |-- opening-post/ Job opening posts
|       |-- post/         Referral posts
|       `-- profile/      Profile form
|-- node/                 Express backend
|   |-- models/           Mongoose models
|   |-- routes/           API routes
|   |-- tests/            Backend unit tests
|   |-- uploads/          Uploaded resumes/job descriptions
|   |-- db.js             MongoDB connection
|   `-- server.js         Backend entry point
`-- README.md
```

## Prerequisites

- Node.js and npm
- MongoDB running locally, or a MongoDB connection string
- PostgreSQL 17 installed (the Windows setup command uses its installed binaries)
- Chrome installed for Angular unit tests that use ChromeHeadless

By default, the backend connects to:

```text
mongodb://127.0.0.1:27017/referral_project
```

You can override this with `MONGO_URI`.

## Setup

Install frontend dependencies from the project root:

```bash
npm install
```

Install backend dependencies:

```bash
cd node
npm install
```

Backend environment example (the local setup command below creates `node/.env` automatically):

```bash
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/referral_project
PGHOST=127.0.0.1
PGPORT=5433
PGDATABASE=referral_auth
PGUSER=referral_app
PGPASSWORD=<your-local-password>
JWT_SECRET=<long-random-secret>
```

For a new local Windows database, run from `node`:

```powershell
npm.cmd run db:setup
```

This uses the PostgreSQL 17 binaries already installed in `C:\Program Files\PostgreSQL\17\bin`. If PostgreSQL is absent, install it from the [official Windows installer page](https://www.postgresql.org/download/windows/). Set `PG_BIN` to the installation's `bin` directory if needed. The command initializes an isolated cluster in `node/.postgres-data`, binds it to `127.0.0.1:5433`, creates `referral_auth`, and saves a generated app password and token secret in the ignored `node/.env`. It leaves other PostgreSQL instances in place. Run it again after reboot to start the cluster. Keep `.env` and `.postgres-data` together; neither belongs in Git.

For an existing PostgreSQL server, create an empty database, copy `node/.env.example` to `node/.env`, and fill in the connection details instead. `DATABASE_URL` is also supported. The API creates the `user_credentials` table on startup using `node/sql/credentials.sql`.

### Migrating existing accounts

Stop the backend before migration, then run from `node`:

```powershell
npm.cmd run db:migrate-credentials
```

The command copies existing password hashes into PostgreSQL and removes each MongoDB hash only after confirming the SQL credential. It preserves MongoDB profile IDs and can be rerun after interruption. Existing SHA-256 hashes are upgraded to salted scrypt hashes after a successful login. New passwords use scrypt immediately.

Very old accounts without a password hash previously used their phone number as a password. To explicitly preserve those passwords, run `npm.cmd run db:migrate-credentials -- --allow-legacy-phone`. Normal login never reads password hashes or uses phone numbers from MongoDB. The hardcoded demo login has been removed; create a profile to sign in.

Profiles still contain contact email and phone in MongoDB; PostgreSQL holds the authoritative login email, password hash, and linked profile ID. Posts, openings, chat messages, notifications, and files keep their existing storage. Registration removes a newly created MongoDB profile if storing its SQL credential fails. Since the two databases cannot share a transaction, an abrupt process or machine failure between writes may require reconciling an incomplete signup.

## Running the App

Use the following commands in Windows PowerShell. Keep each application running in its own terminal.

### 1. Start MongoDB

If MongoDB is installed as a Windows service, run this in PowerShell as Administrator:

```powershell
Start-Service -Name MongoDB
```

If you did not install MongoDB as a service, start it manually in a separate terminal (requires `mongod` on your PATH):

```powershell
New-Item -ItemType Directory -Force -Path "$env:LOCALAPPDATA\ReferralProject\mongodb"
mongod --dbpath "$env:LOCALAPPDATA\ReferralProject\mongodb" --bind_ip 127.0.0.1 --port 27017
```

Choose one of these MongoDB startup methods. The backend uses `mongodb://127.0.0.1:27017/referral_project` by default.

### 2. Start PostgreSQL and the Node.js backend

Open a new terminal:

```powershell
cd C:\Users\vedan\Documents\ReferralProject\node
npm.cmd run db:setup
npm.cmd start
```

Backend URL: http://localhost:3000

### 3. Start the Angular frontend

Open another terminal from the project root:

```powershell
cd C:\Users\vedan\Documents\ReferralProject
npm start
```

Frontend URL: http://localhost:4200

Run the dependency installation commands in **Setup** once before starting the app. Adjust the project paths above if your checkout is in a different location. The frontend npm scripts currently use Windows command syntax.

The Angular services currently call the backend directly at `http://localhost:3000`.

To stop Angular, Node.js, or a manually started MongoDB process, press `Ctrl+C` in its terminal. To stop the MongoDB Windows service, run `Stop-Service -Name MongoDB` in an Administrator PowerShell terminal.

## Main Features

- One-to-one chat with other users, saved message history, contact search, and live WebSocket message delivery
- Create a user profile with required name, email, and password
- Log in with profile credentials
- Show `Welcome {username}` on the home page after login
- Create referral posts with optional resume upload
- Create opening posts with optional job requirement upload
- Show the original poster name above posts and openings
- Like and unlike posts/openings once per browser session
- Add comments to posts/openings
- Edit and delete posts/openings
- Hide login-page navigation buttons that do not belong on the login screen

## API Overview

Backend routes are mounted under these paths:

```text
GET    /api/chat/users
GET    /api/chat/messages/:userId
POST   /api/chat/messages/:userId

POST   /api/profile
GET    /api/profile
POST   /api/auth/login

GET    /api/posts
POST   /api/posts
POST   /api/posts/:id/comment
POST   /api/posts/:id/like
POST   /api/posts/:id/unlike
PUT    /api/posts/:id
DELETE /api/posts/:id

GET    /api/openings
POST   /api/openings
POST   /api/openings/:id/comments
POST   /api/openings/:id/like
POST   /api/openings/:id/unlike
PUT    /api/openings/:id
DELETE /api/openings/:id
```

Chat HTTP routes require an `Authorization: Bearer <login-token>` header. Messages are restricted to the logged-in user and the selected contact. History is returned in pages of 100 messages; pass `?before=<oldest-message-id>` for earlier messages or `?after=<message-id>` for missed messages in ascending order. Message text is limited to 2000 characters.

The WebSocket endpoint is `ws://localhost:3000/api/chat/socket` on the same backend port. The client sends `{ "type": "authenticate", "token": "<login-token>" }` as its first frame. After validating the token, the server replies with `{ "type": "ready" }` and sends `message` and `read` events only to the authenticated participants. Messages are saved in MongoDB through the HTTP POST endpoint before they are pushed. The client reconnects with exponential backoff and recovers missed messages through paginated HTTP history requests. The current event broadcaster supports a single backend process; multiple instances would need a shared event broker.

### Using Chat

1. Start MongoDB, the backend, and Angular using the commands above.
2. Create two profile accounts, then log in. Click the circular chat icon at the right of the top navigation to open the Chats dropdown, or select **Chat** in the navigation for the full page.
3. Choose a person and send a message. Use **Refresh** beside People to discover newly registered accounts.
4. Log in as the other account in a different browser or private window to reply. Separate tabs share the same login storage.
5. Conversation history remains after refreshing or logging back in. Use **Load earlier messages** for longer conversations.

The chat dropdown follows a Messenger-style layout with a search field, scrollable people list, and **See all chats** link. Select a person to open a conversation. Click outside, press Escape, or click the chat icon again to dismiss it while preserving the conversation and draft. Click the icon to resume. The arrow and **See all chats** link open the full chat page. Closing with the X clears the unsent draft. Press Enter to send, Shift+Enter for a new line, or use the smile button to insert an emoji. The back arrow returns to the people list. Dismissed conversations keep refreshing, while new messages remain unread until the conversation is visible.

Chat receives new messages through an authenticated WebSocket connection while the app is open. Contacts, sending, history, and marking messages as read use HTTP. Unread counts refresh on socket events and successful read acknowledgements, without periodic HTTP polling. Recipients see a notification with the sender's name and unread counts on the Chat button and in the contact list. Click the notification to open that conversation. Counts survive refreshing or logging back in and clear when the conversation is visible; minimized chats do not clear unread messages. Use separate browsers or a private window to test with two accounts.

Notifications appear inside the app; they are not operating system push notifications and do not appear when the app is closed. Restart the backend after updating to enable the notification endpoints. Chat supports text messages; attachments, typing indicators, and sender-visible read receipts are not included. Login tokens expire after one hour; chat will redirect you to log in again when the token expires. The legacy demo contact may still appear in the contact list, but its hardcoded login is disabled.

New job openings also notify other signed-in accounts within about three seconds. A popup names the poster, and the home page shows a button with the number of new openings. Click **View openings** or the new-openings button to see the feed and acknowledge openings through that notification. Dismissing a popup keeps the unread count. Counts are saved separately for each account. Posting an opening requires a valid login; the author ID comes from the login token so posters do not receive their own notifications. Existing openings without an author ID do not generate notifications.

Set `JWT_SECRET` to a long random secret in `node/.env` before exposing the app outside local development. Changing this value invalidates existing login tokens.

Uploaded files are available from:

```text
http://localhost:3000/uploads/<file-name>
```

## Testing

Run Angular unit tests:

```bash
npm test
```

Run a focused Angular spec:

```bash
npx ng test --watch=false --browsers=ChromeHeadless --include=src/app/post/post.component.spec.ts
```

Run backend unit tests:

```bash
cd node
npm test
```

## Build

Build the Angular app:

```bash
npm run build
```

The build output is generated in `dist/`.

## Notes for Development

- Restart the backend after changing backend routes or Mongoose models.
- Existing database records created before `authorName` was added may show `Unknown User`.
- Like/unlike state is tracked in browser `localStorage` and the count is stored on each post/opening document.
- Uploaded files are stored locally in `node/uploads`; this folder should be treated as runtime data.
