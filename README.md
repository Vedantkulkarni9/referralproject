# ReferralProject

ReferralProject is a full-stack referral and job-opening application. The frontend is built with Angular, and the backend is an Express API backed by MongoDB.

The app lets users create profiles, log in, post referral updates, post job openings, upload supporting files, comment, like/unlike, edit, delete, and see who created each post.

## Tech Stack

- Frontend: Angular 15, TypeScript, RxJS, Karma/Jasmine
- Backend: Node.js, Express, Mongoose, Multer
- Database: MongoDB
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

Optional backend environment file:

```bash
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/referral_project
```

Save that as `node/.env` if you need custom values.

## Running the App

Start MongoDB first.

Start the backend:

```bash
cd node
npm start
```

Backend URL:

```text
http://localhost:3000
```

Start the Angular frontend in a second terminal:

```bash
npm start
```

Frontend URL:

```text
http://localhost:4200
```

The Angular services currently call the backend directly at `http://localhost:3000`.

## Main Features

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
