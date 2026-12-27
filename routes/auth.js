import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { UniqueConstraintError, ValidationError } from 'sequelize';
import { sendVerification } from '../mailer.js';
import { notify } from '../session.js';
import { normalizeEmail, User } from '../user.js';

export const authRouter = Router();

authRouter.get('/register', (req, res) => res.render('register', { name: '', email: '' }));

authRouter.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  const reject = (status, error) => res.status(status).render('register', { name, email, error });

  if (!password) return reject(400, 'Enter a password.');
  try {
    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
    sendVerification(user).catch(console.error);
    notify(req, 'success', 'You are registered. We are sending you a link to confirm your e-mail. You can sign in now.');
    res.redirect('/login');
  } catch (err) {
    // The unique index users_email_unique rejected the e-mail.
    if (err instanceof UniqueConstraintError) return reject(409, 'This e-mail is already registered.');
    if (err instanceof ValidationError) return reject(400, err.errors[0].message);
    throw err;
  }
});

authRouter.get('/login', (req, res) => {
  if (req.session.userId) return res.redirect('/users');
  res.render('login', { email: '' });
});

authRouter.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const reject = (status, error) => res.status(status).render('login', { email, error });

  const user = await User.findOne({ where: { email: normalizeEmail(email) } });
  const passwordMatches = user && await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) return reject(401, 'Wrong e-mail or password.');
  if (user.isBlocked) return reject(403, 'Your account is blocked.');

  await user.update({ lastLoginAt: new Date() });
  req.session.userId = user.id;
  res.redirect('/users');
});

authRouter.post('/logout', (req, res) => {
  req.session = null;
  res.redirect('/login');
});

authRouter.get('/verify/:token', async (req, res) => {
  const [count] = await User.update({ isVerified: true }, { where: { verifyToken: req.params.token } });
  if (count) notify(req, 'success', 'Your e-mail is confirmed.');
  else notify(req, 'danger', 'This confirmation link is not valid.');
  res.redirect(req.session.userId ? '/users' : '/login');
});
