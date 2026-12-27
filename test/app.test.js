import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import EmbeddedPostgres from 'embedded-postgres';

const DB_PORT = 54329;
const PASSWORD = 'x';
let base;
let folder;
let postgres;
let server;
let sequelize;
let User;

before(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'users-test-'));
  postgres = new EmbeddedPostgres({
    databaseDir: folder, port: DB_PORT, user: 'test', password: 'test', persistent: false, onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  process.env.DATABASE_URL = `postgres://test:test@localhost:${DB_PORT}/postgres`;
  process.env.SESSION_SECRET = 'test';
  process.env.PORT = '0';
  delete process.env.RESEND_API_KEY;
  ({ sequelize, User } = await import('../user.js'));
  ({ server } = await import('../server.js'));
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  server?.close();
  await sequelize?.close();
  await postgres?.stop();
  await rm(folder, { recursive: true, force: true });
});

beforeEach(() => User.truncate({ restartIdentity: true }));

const send = (url, fields, cookie = '') => fetch(base + url, {
  method: 'POST', body: new URLSearchParams(fields), headers: { cookie }, redirect: 'manual',
});
const open = (url, cookie = '') => fetch(base + url, { headers: { cookie }, redirect: 'manual' });
const cookiesOf = (res) => res.headers.getSetCookie().map((cookie) => cookie.split(';')[0]).join('; ');
const register = (name, email = `${name}@example.com`) => send('/register', { name, email, password: PASSWORD });
const signIn = (name) => send('/login', { email: `${name}@example.com`, password: PASSWORD });
const find = (name) => User.findOne({ where: { name } });

async function signedIn(name) {
  await register(name);
  return cookiesOf(await signIn(name));
}

test('the database has a unique index on e-mail, separate from the primary key', async () => {
  const [indexes] = await sequelize.query("SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'users'");
  const index = indexes.find(({ indexname }) => indexname === 'users_email_unique');
  assert.match(index.indexdef, /CREATE UNIQUE INDEX .* \(email\)/);
  assert.ok(indexes.some(({ indexname }) => indexname === 'users_pkey'));
});

test('simultaneous registrations with one e-mail create one user', async () => {
  const emails = ['ann@example.com', 'ANN@example.com', ' ann@example.com '];
  const replies = await Promise.all(Array.from({ length: 12 }, (_, i) => register('Ann', emails[i % 3])));
  assert.equal(replies.filter((res) => res.status === 302).length, 1);
  assert.equal(replies.filter((res) => res.status === 409).length, 11);
  assert.equal(await User.count(), 1);
});

test('invalid registrations are explained', async () => {
  const cases = [
    [{ name: ' ', email: 'a@example.com', password: 'x' }, 'Enter your name.'],
    [{ name: 'Ann', email: 'nope', password: 'x' }, 'Enter a valid e-mail address.'],
    [{ name: 'Ann', email: 'a@example.com', password: '' }, 'Enter a password.'],
    [{}, 'Enter a password.'],
  ];
  for (const [fields, message] of cases) {
    const res = await send('/register', fields);
    assert.equal(res.status, 400);
    assert.ok((await res.text()).includes(message), message);
  }
});

test('the admin panel is closed to guests', async () => {
  for (const res of [await open('/users'), await send('/users/delete', { ids: 1 })]) {
    assert.equal(res.headers.get('location'), '/login');
  }
});

test('the confirmation link verifies a user, but a blocked user stays blocked', async () => {
  await register('ann');
  let ann = await find('ann');
  assert.equal(ann.status, 'Unverified');
  await open(`/verify/${ann.verifyToken}`);
  assert.equal((await ann.reload()).status, 'Active');

  await register('bob');
  const bob = await find('bob');
  await bob.update({ isBlocked: true });
  await open(`/verify/${bob.verifyToken}`);
  assert.equal((await bob.reload()).status, 'Blocked');
});

test('the confirmation message is shown to guests and to signed-in users', async () => {
  const signedInCookie = await signedIn('ann');
  const { verifyToken } = await find('ann');
  for (const [cookie, page] of [['', '/login'], [signedInCookie, '/users']]) {
    const res = await open(`/verify/${verifyToken}`, cookie);
    assert.equal(res.headers.get('location'), page);
    const html = await (await open(page, cookiesOf(res))).text();
    assert.ok(html.includes('Your e-mail is confirmed.'));
  }
});

test('a wrong password and a blocked account cannot sign in', async () => {
  await register('ann');
  assert.equal((await send('/login', { email: 'ann@example.com', password: 'y' })).status, 401);
  await User.update({ isBlocked: true }, { where: {} });
  assert.equal((await signIn('ann')).status, 403);
});

test('users can block and unblock each other', async () => {
  const cookie = await signedIn('ann');
  await register('bob');
  const bob = await find('bob');
  await send('/users/block', { ids: bob.id }, cookie);
  assert.equal((await bob.reload()).isBlocked, true);
  await send('/users/unblock', { ids: bob.id }, cookie);
  assert.equal((await bob.reload()).isBlocked, false);
});

test('blocking everyone sends the current user to the login page', async () => {
  const cookie = await signedIn('ann');
  await register('bob');
  const ids = (await User.findAll()).map((user) => ['ids', user.id]);
  await send('/users/block', ids, cookie);
  assert.equal(await User.count({ where: { isBlocked: true } }), 2);
  assert.equal((await open('/users', cookie)).headers.get('location'), '/login');
});

test('a deleted user is signed out and can register again', async () => {
  const cookie = await signedIn('ann');
  await send('/users/delete', { ids: (await find('ann')).id }, cookie);
  assert.equal(await User.count(), 0);
  assert.equal((await open('/users', cookie)).headers.get('location'), '/login');
  assert.equal((await register('ann')).status, 302);
});

test('delete unverified keeps active and blocked users', async () => {
  const cookie = await signedIn('ann');
  for (const name of ['bob', 'cat', 'dan']) await register(name);
  await User.update({ isVerified: true }, { where: { name: 'ann' } });
  await User.update({ isBlocked: true }, { where: { name: 'bob' } });
  await send('/users/delete-unverified', {}, cookie);
  const left = await User.findAll({ order: ['name'] });
  assert.deepEqual(left.map((user) => user.name), ['ann', 'bob']);
});

test('the table is sorted by last login and escapes names', async () => {
  await register('never');
  await signedIn('first');
  const cookie = await signedIn('second');
  await register('<b>hi</b>', 'html@example.com');
  const html = await (await open('/users', cookie)).text();
  const position = (email) => html.indexOf(`<td>${email}@example.com</td>`);
  assert.ok(position('second') < position('first'));
  assert.ok(position('first') < position('never'));
  assert.ok(!html.includes('<b>hi</b>'));
});
