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

test('provider sign-in verifies issuer, audience, nonce and signature', () => {
  const { generateKeyPairSync, sign } = require('node:crypto');
  const { verifiedSubject } = require('../dist/identity.controller');
  const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const jwks=[{...publicKey.export({format:'jwk'}),kid:'test'}];
  const encode=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url');
  const now=Math.floor(Date.now()/1000);
  const data=encode({alg:'RS256',kid:'test'})+'.'+encode({iss:'issuer',aud:'app',nonce:'n',sub:'123',iat:now,exp:now+60});
  const token=data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url');
  assert.equal(verifiedSubject(token,'issuer','app','n',jwks),sha256('issuer|123'));
  for(const args of [['other','app','n'],['issuer','app','z'],['issuer','wrong','n']]) assert.throws(()=>verifiedSubject(token,...args,jwks));
  assert.throws(()=>verifiedSubject(data+'.invalid','issuer','app','n',jwks));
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

  await t.test('operations, rules, demo purchases, friends and recovery', async () => {
    const consolePage = await web('/console',auth);
    assert.equal(consolePage.status,200,consolePage.html);
    assert.match(consolePage.html,/運営ダッシュボード/);
    const publish = body => web('/console',{...auth,csrf:settings.csrf,body:{reason:'運営テスト',...body}});
    const event={operation:'publish',notice:'お知らせ',event:'共同支援',goal:6000,sponsor:'テスト',giftName:'初回',gift:125,distribute:1};
    const published=await publish({...event,version:2});
    assert.equal(published.status,303,published.html);
    const project={operation:'project',id:0,name:'テスト地域',description:'テスト',country:'日本',region:'アジア',goal:100,donation:80,win:100,cost:10,active:1};
    const added=await publish({...project,version:3});
    assert.equal(added.status,303,added.html);
    const newBets={...changes,version:4,bets:'15, 1, 1000',mult_bell:50};
    assert.equal((await update({...newBets,bets:'0,1'})).status,422);
    assert.equal((await update({...newBets,bets:'1,1'})).status,422);
    assert.equal((await update(newBets)).status,303);
    const slotPage = await web('/slots',auth);
    assert.equal(slotPage.status,200);
    assert.match(slotPage.html,/value="1, 15, 1000"/);
    assert.match(slotPage.html,/data-win="100"/);
    const person = await (await api('/auth/signup',null,{...credentials,email:'arcade@example.test'})).json();
    const me = async () => (await api('/me',person.token)).json();
    let state=await me();
    assert.deepEqual(state.rules.bets,[1,15,1000]);
    assert.equal(state.rules.multipliers[2],50);
    assert.equal(state.rules.notice,'お知らせ');
    assert.equal(state.projects.at(-1).win,100);
    const change = (action,value='') => api('/me/arcade',person.token,{action,value,version:state.version});
    const act = async (key,value='')=>{
      const response=await change(key,value);
      assert.equal(response.status,200,await response.clone().text());
      state=await response.json();
    };
    const loginResults=await Promise.all([change('login'),change('login')]);
    assert.deepEqual(loginResults.map(x=>x.status).sort(),[200,409]);
    state=await me();
    assert.equal((await change('login')).status,422);
    assert.equal((await change('mission')).status,422);
    await act('read','1'); await act('mission');
    await act('gift',state.rules.giftId);
    assert.equal((await change('gift',state.rules.giftId)).status,422);
    await act('buy','coins');await act('buy','gold');
    assert.equal(state.state.player.skin,'gold');
    assert.equal(state.state.coins,1775);
    assert.equal(state.state.player.credit,1100);
    assert.equal((await change('buy','gold')).status,422);
    await act('invite');
    const token=legacyToken.id+'|'+legacySecret;
    const other=await (await api('/me',token)).json();
    const friend=await api('/me/arcade',token,{action:'friend',value:state.friendCode,version:other.version});
    assert.equal((await friend.json()).friends[0].id,person.userId);
    const spin=(bet,free=false)=>api('/spins',person.token,{bet,projectId:state.projects.at(-1).id,requestId:randomUUID(),free});
    assert.equal((await spin(10)).status,422);
    const small = await (await api('/auth/guest',undefined,{installationKey:randomUUID()})).json();
    await db.manager.update(UserEntity,small.userId,{coins:1});
    assert.equal((await api('/me/refills',small.token,{requestId:randomUUID()})).status,422);
    await db.manager.update(UserEntity,small.userId,{coins:0});
    assert.equal((await api('/me/refills',small.token,{requestId:randomUUID()})).status,200);
    assert.equal((await spin(1,true)).status,422);
    await act('budget','10');
    assert.equal((await spin(15)).status,422);
    const play=await (await spin(1)).json();
    assert.ok([10,50].includes(play.result.rawPayout));
    state=play.snapshot;
    assert.equal(state.state.player.spent,1);
    const user=await db.manager.findOneByOrFail(UserEntity,{id:person.userId});
    await db.manager.update(UserEntity,person.userId,{arcade:{...user.arcade,bonus:1}});
    await act('bonus','1');
    const balance = state.state.coins;
    assert.equal((await spin(1000,true)).status,422);
    const free=await (await spin(1,true)).json();
    assert.equal(free.snapshot.state.coins,balance+free.result.payout);
    assert.equal(free.snapshot.state.slotLogs[0].bet,0);
    assert.equal(free.snapshot.state.player.free,state.state.player.free-1);
    for (const period of ['week','month']) {
      const scores=await (await api('/rankings?period='+period,person.token)).json();
      assert.equal(scores.data.find(s=>s.isYou).totalDonation,free.snapshot.state.totalDonated);
    }
    assert.equal((await publish({version:5,operation:'publish',goal:100,maintenance:1})).status,303);
    assert.equal((await spin(1)).status,422);
    assert.equal((await publish({...project,id:state.projects.at(-1).id,version:6,active:0})).status,303);
    assert.equal((await me()).projects.length,6);
    const {code}=await (await api('/auth/recovery',person.token,{password:credentials.password})).json();
    const reset={email:'arcade@example.test',code,password:'new-password-456',password_confirmation:'new-password-456'};
    assert.equal((await api('/auth/reset',null,reset)).status,200);
    assert.equal((await api('/auth/reset',null,reset)).status,422);
    assert.equal((await api('/me',person.token)).status,401);
    assert.equal((await api('/auth/login',null,reset)).status,200);
    const handoff=randomUUID();
    await db.query('INSERT INTO login_codes VALUES (?,?,UTC_TIMESTAMP()+INTERVAL 3 MINUTE)',[sha256(handoff),sha256('sample')]);
    assert.equal((await api('/auth/exchange',null,{code:handoff})).status,200);
    assert.equal((await api('/auth/exchange',null,{code:handoff})).status,422);
  });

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
