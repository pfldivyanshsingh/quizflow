# QuizFlow — Full-stack quiz platform MVP

A MERN-style application using React + Vite, Express, MongoDB + Mongoose, JWT cookies and Recharts. No Socket.IO is included.

## Included
- Creator and answerer registration/login with role-based routes
- Creator quiz builder (single-answer MCQ, multiple-answer MCQ, true/false-style questions)
- Draft and publish workflow with shareable quiz code
- Participant quiz attempt, timer, question navigation and database autosave
- Server-side scoring, explanations and answer review
- Creator analytics and participant leaderboard table
- Attempt history

## Requirements
- Node.js 18+
- MongoDB Atlas account or local MongoDB

## Run backend
```bash
cd server
cp .env.example .env
# Add your MongoDB URI and a long JWT_SECRET to .env
npm install
npm run dev
```
Backend runs at http://localhost:5000.

## Run frontend
Open another terminal:
```bash
cd client
npm install
npm run dev
```
Open http://localhost:5173.

Optional frontend environment variable: create `client/.env` with `VITE_API_URL=http://localhost:5000/api`.

## Quick test
1. Register as Creator and create a quiz with at least one question.
2. Publish the quiz and copy its code.
3. Register a separate Answerer account (use a private/incognito browser session).
4. Enter the quiz code, answer questions and submit.
5. Return to the Creator account to view analytics.

## Important MVP limitations / before production
- Private/invite-only quizzes are represented in the schema, but invitation management is not implemented. Private quizzes cannot currently be joined.
- Results mode `manual` blocks participant result retrieval, but a creator release-results UI/API is not yet implemented.
- This starter supports objective questions only. Descriptive answers need manual grading.
- Add rate limiting, email verification/password reset, request validation (Zod/Joi), audit logging, CSRF protection appropriate to your deployment, stronger error handling and automated tests before production.
- Use HTTPS in production. Set `CLIENT_URL` to the deployed frontend origin and `NODE_ENV=production`.
- The quiz response endpoint intentionally returns options without correctness flags. Correct answers are only returned after submission when results are released.
- A creator should not edit a quiz after participants have begun. The update endpoint blocks edits while active attempts exist; for a production app, version quiz content and snapshot it per attempt to preserve historical grading.
