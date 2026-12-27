import path from 'node:path';
import express from 'express';
import { ConnectionError } from 'sequelize';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { readNotice, session } from './session.js';
import { sequelize } from './user.js';

const PORT = process.env.PORT ?? 3000;
const folder = (...parts) => path.join(import.meta.dirname, ...parts);
const app = express();

app.set('view engine', 'ejs');
app.set('views', folder('views'));
app.set('trust proxy', 1);

app.use(express.static(folder('public')));
app.use('/vendor/bootstrap', express.static(folder('node_modules/bootstrap/dist')));
app.use('/vendor/icons', express.static(folder('node_modules/bootstrap-icons/font')));
app.use(express.urlencoded({ extended: false }));
app.use(session, readNotice);

app.get('/', (req, res) => res.redirect('/users'));
app.use(authRouter);
app.use('/users', usersRouter);

app.use((req, res) => res.status(404).render('error', { message: 'This page does not exist.' }));

// Express recognises an error handler by its four parameters.
app.use((err, req, res, next) => {
  console.error(err);
  if (err instanceof ConnectionError) {
    return res.status(503).render('error', { message: 'The database is not available. Try again in a moment.' });
  }
  res.status(500).render('error', { message: 'Something went wrong. Try again.' });
});

await sequelize.sync();
export const server = app.listen(PORT, () => console.log(`User Management on http://localhost:${server.address().port}`));
