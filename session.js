import cookieSession from 'cookie-session';
import { User } from './user.js';

export const session = cookieSession({
  keys: [process.env.SESSION_SECRET],
  maxAge: 7 * 24 * 60 * 60 * 1000,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
});

// Saves a message in the session, to be shown once on the next page.
export function notify(req, type, text) {
  req.session.notice = { type, text };
}

export function readNotice(req, res, next) {
  res.locals.notice = req.session.notice;
  delete req.session.notice;
  next();
}

function accessProblem(userId, user) {
  if (!userId) return 'Sign in to continue.';
  if (!user) return 'Your account was deleted.';
  if (user.isBlocked) return 'Your account is blocked.';
  return null;
}

// Runs before every request to the admin panel.
export async function requireUser(req, res, next) {
  const { userId } = req.session;
  const user = userId ? await User.findByPk(userId) : null;
  const problem = accessProblem(userId, user);
  if (problem) {
    req.session = {};
    notify(req, 'warning', problem);
    return res.redirect('/login');
  }
  res.set('Cache-Control', 'no-store');
  res.locals.currentUser = user;
  next();
}
