const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { hashSync } = require('bcryptjs');
const { DataSource } = require('typeorm');
const { createServer } = require('../dist/main');
const { getDataSourceOptions, CoinTransactionEntity, UserEntity, SpinLogEntity, AccessTokenEntity } = require('../dist/data-source');
const { createPlayer, sha256, verifyPassword, hashPassword, LARAVEL_USER_TOKEN_TYPE } = require('../dist/auth.service');
const { calculateSpin } = require('../dist/slot-engine');
const { seedDefaultProjects } = require('../dist/project-seeder');

test('the game keeps the Laravel payout rules and integer rounding', () => {
  const result = calculateSpin(10, 25, () => 0);
  assert.deepEqual(result.reels, [0, 0, 0]);
  assert.equal(result.rawPayout, 30);
  assert.equal(result.payout, 7);
  assert.equal(result.donationAmount, 23);
});

test('single-symbol weights keep triples, pairs and misses distinct', () => {
  const weights = { cherry: 0, lemon: 0, bell: 0, diamond: 0, seven: 100 };
  const roll = (...values) => calculateSpin(10, 25, () => values.shift() ?? 0, weights);
  const triple = roll(0, 0);
  assert.deepEqual(triple.reels, [4, 4, 4]);
  assert.equal(triple.rawPayout, 1000);
  assert.equal(triple.payout, 250);
  const pair = roll(0, 0.9, 0, 0.999, 0);
  assert.deepEqual(pair.reels, [3, 4, 4]);
  assert.equal(pair.rawPayout, 200);
  const miss = roll(0.99);
  assert.equal(new Set(miss.reels).size, 3);
  assert.equal(miss.rawPayout, 0);
  assert.ok(miss.symbols.every(s => s && s.probability === weights[s.id]));
  assert.throws(() => calculateSpin(10, 25, Math.random, { ...weights, seven: 0 }), /Invalid symbol weights/);
});

test('relative weights select matching symbols without changing the default distribution', () => {
  const weights = { cherry: 1, lemon: 0, bell: 0, diamond: 0, seven: 3 };
  const roll = value => {
    const values = [0, 0, value];
    return calculateSpin(10, 25, () => values.shift(), weights).reels;
  };
  assert.deepEqual(roll(0.24999), [0, 0, 0]);
  assert.deepEqual(roll(0.25), [4, 4, 4]);
  assert.equal(calculateSpin(10, 25, () => 0).symbols[0].probability, 25);
});

test('PHP bcrypt credentials and newly created credentials are verified exactly', async () => {
  const phpHash = hashSync(' admin-credential-123 ', 4).replace('$2b$', '$2y$');
  assert.ok(await verifyPassword(' admin-credential-123 ', phpHash));
  assert.equal(await verifyPassword('admin-credential-123', phpHash), false);
  const next = await hashPassword('新しい password-123');
  assert.ok(await verifyPassword('新しい password-123', next));
  assert.equal(await verifyPassword('新しい password-124', next), false);
});

test('MySQL end-to-end: app compatibility, concurrent spins, and protected admin changes', { skip: process.env.SPINFORGOOD_MYSQL_TEST !== '1' }, async t => {
  const config = getDataSourceOptions();
  assert.match(config.database, /^spinforgood_nest_test(?:_[a-z0-9]+)?$/);
  const db = await new DataSource(config).initialize();
  t.after(() => db.destroy());
  await db.runMigrations();
  assert.equal(await db.manager.count(UserEntity), 0, 'use an empty test database');
  await seedDefaultProjects(db.manager);

  const adminPassword = ' admin-password-123 ';
  const adminEmail = 'staff@example.test';
  const admin = await db.transaction(manager => createPlayer(manager, { email: adminEmail, name: '運営', is_guest: false, is_admin: true,
    password: hashSync(adminPassword, 4).replace('$2b$', '$2y$') }));
  const legacyGuest = await db.transaction(manager => createPlayer(manager, { name: '旧ゲスト', is_guest: true }));
  const legacySecret = 'test-existing-laravel-token000000000000000';
  const legacyToken = await db.manager.save(AccessTokenEntity, { tokenable_type: LARAVEL_USER_TOKEN_TYPE, tokenable_id: legacyGuest.id, token: sha256(legacySecret), name: 'installation' });

  const app = await createServer();
  await app.listen(0, '127.0.0.1');
  t.after(() => app.close());
  const base = await app.getUrl();
  const api = (url, token, body) => fetch(base + '/api/v1' + url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  assert.deepEqual(await (await api('/health')).json(), { status: 'ok' });
  assert.equal((await api('/me')).status, 401);
  const legacy = await api('/me', legacyToken.id + '|' + legacySecret);
  assert.equal(legacy.status, 200);
  assert.equal((await legacy.json()).profile.name, '旧ゲスト');

  const installationKey = randomUUID();
  const first = await api('/auth/guest', undefined, { installationKey });
  assert.equal(first.status, 200);
  const guest = await first.json();
  const restored = await (await api('/auth/guest', undefined, { installationKey })).json();
  assert.equal(restored.userId, guest.userId);
  assert.equal((await api('/me', guest.token)).status, 401);
  const body = { requestId: randomUUID(), bet: 10, projectId: '1' };
  const results = await Promise.all(Array.from({ length: 4 }, () => api('/spins', restored.token, body)));
  for (const result of results) assert.equal(result.status, 200, await result.clone().text());
  const plays = await Promise.all(results.map(response => response.json()));
  for (const play of plays) assert.deepEqual(play.result, plays[0].result);
  const snapshot = plays[0].snapshot;
  assert.equal(snapshot.state.totalSpins, 1);
  assert.equal(snapshot.state.coins, 990 + plays[0].result.payout);
  assert.equal(snapshot.projects.length, 6);
  assert.equal(snapshot.projects[0].id, '1');
  assert.equal(snapshot.history.length, 14);
  assert.equal(snapshot.history.at(-1).amount, snapshot.state.totalDonated);
  assert.equal((await api('/spins', restored.token, { ...body, bet: 25 })).status, 409);
  assert.equal((await api('/me/refills', restored.token, { requestId: randomUUID() })).status, 422);
  const history = await (await api('/me/spins', restored.token)).json();
  assert.equal(history.data[0].requestId, body.requestId);
  assert.equal(history.meta.links[0].active, true);

  const credentials = { name: '選手', email: 'player@example.test', password: 'player-password-123', password_confirmation: 'player-password-123' };
  assert.equal((await api('/auth/register', restored.token, credentials)).status, 200);
  const login = await (await api('/auth/login', undefined, credentials)).json();
  assert.equal(login.userId, guest.userId);

  const web = async (path, { cookie, body, csrf } = {}) => {
    const response = await fetch(base + '/admin' + path, {
      redirect: 'manual',
      method: body ? 'POST' : 'GET',
      headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
      body: body ? new URLSearchParams({ ...body, ...(csrf ? { csrf } : {}) }) : undefined,
    });
    const html = await response.text();
    return { status: response.status, html, cookie: response.headers.getSetCookie().map(raw => raw.split(';')[0]).find(part => part.startsWith(body ? 'spin_admin=' : 'spin_admin_login=')),
      csrf: html.match(/name="csrf" value="([a-f0-9]{64})"/)?.[1] };
  };
  assert.equal((await web('/users')).status, 303);
  const form = await web('/login');
  assert.equal(form.status, 200, form.html);
  assert.ok(form.csrf);
  const adminLogin = await web('/login', { cookie: form.cookie, csrf: form.csrf, body: { email: adminEmail, password: adminPassword } });
  assert.equal(adminLogin.status, 303, adminLogin.html);
  const auth = { cookie: adminLogin.cookie };
  const list = await web('/users?q=' + credentials.email, auth);
  assert.equal(list.status, 200, list.html);
  assert.match(list.html, /選手/);
  assert.doesNotMatch(list.html, /旧ゲスト/);

  assert.match(list.html, /href="\/admin\/slots"/);
  assert.equal((await web('/slots')).status, 303);
  const settings = await web('/slots', auth);
  assert.equal(settings.status, 200, settings.html);
  const changes = { version: 1, reason: '当たり絵柄の調整', cherry: 0, lemon: 0, bell: 10, diamond: 0, seven: 0 };
  const update = body => web('/slots', { ...auth, csrf: settings.csrf, body });
  assert.equal((await web('/slots', { ...auth, body: changes })).status, 403);
  for (const bell of [0, -1, 0.5, 10001, '', 'bad']) {
    assert.equal((await update({ ...changes, bell })).status, 422);
  }
  const saves = await Promise.all([update(changes), update(changes)]);
  assert.deepEqual(saves.map(s => s.status).sort(), [303, 409]);
  assert.match((await web('/slots', auth)).html, /設定 #2/);
  assert.match((await web('/activity', auth)).html, /当たり絵柄の調整/);
  const replay = await (await api('/spins', login.token, body)).json();
  assert.deepEqual(replay.result, plays[0].result);
  assert.equal(replay.snapshot.state.slotLogs[0].rulesVersion, 1);
  const changed = await (await api('/spins', legacyToken.id + '|' + legacySecret, { ...body, requestId: randomUUID() })).json();
  assert.equal(changed.snapshot.state.slotLogs[0].rulesVersion, 2);
  assert.ok(changed.result.symbols.some(s => s.id === 'bell' && s.probability === 10));
  assert.ok(changed.result.symbols.every(s => s.probability === changes[s.id]));

  const detailPath = '/users/' + guest.userId;
  const detail = await web(detailPath, auth);
  assert.equal(detail.status, 200, detail.html);
  assert.match(detail.html, /プレイ履歴/);
  const scope = { ...auth, csrf: detail.csrf };
  const adjustment = { version: snapshot.version + 1, reason: 'テスト調整', confirm_adjustment: '1', amount: '30', request_id: randomUUID() };
  assert.equal((await web(detailPath + '/coins', { ...scope, body: adjustment })).status, 303);
  assert.equal((await web(detailPath + '/coins', { ...scope, body: adjustment })).status, 303);
  const player = await db.manager.findOneByOrFail(UserEntity, { id: guest.userId });
  assert.equal(player.coins, snapshot.state.coins + 30);
  assert.equal((await web(detailPath + '/status', { ...scope, body: { version: player.version, reason: 'テスト停止', suspended: '1', confirm_status: '1' } })).status, 303);
  assert.equal((await api('/me', login.token)).status, 403);
  const deletion = { version: player.version + 1, reason: '退会申請', confirm_user_id: guest.userId, confirm_deletion: '1', current_password: adminPassword };
  assert.equal((await web(detailPath + '/delete', { ...auth, body: deletion })).status, 403);
  assert.equal((await web(detailPath + '/delete', { ...scope, body: { ...deletion, current_password: 'wrong' } })).status, 422);
  assert.equal((await web(detailPath + '/delete', { ...scope, body: deletion })).status, 303);
  assert.equal((await api('/me', login.token)).status, 401);
  assert.equal(await db.manager.countBy(SpinLogEntity, { user_id: guest.userId }), 0);
  assert.equal(await db.manager.countBy(CoinTransactionEntity, { user_id: guest.userId }), 0);
  assert.match((await web('/activity', auth)).html, /退会申請/);
  assert.equal((await web('/account', auth)).status, 200);
  const newAdmin = { version: admin.version, name: '新しい運営', email: 'new-staff@example.test', current_password: adminPassword, reason: '再設定',
    password: 'new-admin-password-123', password_confirmation: 'new-admin-password-123' };
  assert.equal((await web('/account', { ...scope, body: newAdmin })).status, 303);
  assert.equal((await web('/users', auth)).status, 303);
  const nextForm = await web('/login');
  assert.equal((await web('/login', { cookie: nextForm.cookie, csrf: nextForm.csrf, body: newAdmin })).status, 303);
});
