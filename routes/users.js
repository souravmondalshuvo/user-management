import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime.js';
import { Router } from 'express';
import { notify, requireUser } from '../session.js';
import { User } from '../user.js';

dayjs.extend(relativeTime);

export const usersRouter = Router();
usersRouter.use(requireUser);

const timeAgo = (date) => dayjs(date).fromNow();

// One checked box arrives as a string, several as an array.
const selectedIds = (req) => [].concat(req.body.ids ?? []).map(Number).filter(Number.isInteger);

function finish(req, res, count, action) {
  notify(req, 'success', `${count} ${count === 1 ? 'user' : 'users'} ${action}.`);
  res.redirect('/users');
}

usersRouter.get('/', async (req, res) => {
  const users = await User.findAll({ order: [['lastLoginAt', 'DESC NULLS LAST'], ['id', 'DESC']] });
  res.render('users', { users, timeAgo });
});

usersRouter.post('/block', async (req, res) => {
  const [count] = await User.update({ isBlocked: true }, { where: { id: selectedIds(req) } });
  finish(req, res, count, 'blocked');
});

usersRouter.post('/unblock', async (req, res) => {
  const [count] = await User.update({ isBlocked: false }, { where: { id: selectedIds(req) } });
  finish(req, res, count, 'unblocked');
});

usersRouter.post('/delete', async (req, res) => {
  const count = await User.destroy({ where: { id: selectedIds(req) } });
  finish(req, res, count, 'deleted');
});

usersRouter.post('/delete-unverified', async (req, res) => {
  const count = await User.destroy({ where: { isVerified: false, isBlocked: false } });
  finish(req, res, count, 'deleted');
});
