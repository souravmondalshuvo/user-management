# User Management

User registration, sign-in and an admin table where every user can block, unblock and delete users, including themselves.

Itransition intern training, task #5. Node.js + Express 5, Sequelize, PostgreSQL, Bootstrap 5.

## Unique e-mails

The database keeps e-mails unique, not the code. `user.js` defines this index, and Sequelize creates it when the server starts:

```sql
CREATE UNIQUE INDEX users_email_unique ON users (email);
```

Registration only inserts the user. If the index rejects the e-mail, `routes/auth.js` catches `UniqueConstraintError` and shows "This e-mail is already registered." This also works when several requests arrive at the same moment. E-mails are saved in lower case, so `Ann@example.com` and `ann@example.com` are the same user.

The primary key is a separate `id` column.

## How it works

- Before every request to the admin panel, `requireUser` in `session.js` loads the user from the database. If the user is deleted or blocked, they go to the login page.
- A new user is `Unverified` and can use everything. The link in the e-mail makes them `Active`. A blocked user stays `Blocked` until someone unblocks them.
- The e-mail is sent in the background, so registration does not wait for it.
- Deleted users are removed from the database and can register again.
- The table is sorted by last login, newest first.

## Run locally

You need Node.js 22.9 or newer and a PostgreSQL database.

```bash
git clone https://github.com/souravmondalshuvo/user-management.git
cd user-management
npm install
cp .env.example .env
npm start
```

Fill in `.env` before the last command, then open http://localhost:3000.

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `SESSION_SECRET` | Long random text that signs the session cookie |
| `RESEND_API_KEY` | [Resend](https://resend.com) key for sending e-mail. Without it, the link is printed in the server log |
| `MAIL_FROM` | Sender address on a domain verified in Resend |

`npm test` runs the tests on a temporary PostgreSQL that it starts itself.

## Project structure

| File | What it does |
| --- | --- |
| `server.js` | App setup, static files, error pages |
| `user.js` | Database connection, user table and unique index |
| `session.js` | Session cookie, one-time messages, access check |
| `mailer.js` | Confirmation e-mail |
| `routes/auth.js` | Sign up, sign in, log out, confirm e-mail |
| `routes/users.js` | Admin table and its actions |
| `views/` | Pages |
| `public/users.js` | Checkboxes, toolbar state and tooltips |
| `test/app.test.js` | Tests |
