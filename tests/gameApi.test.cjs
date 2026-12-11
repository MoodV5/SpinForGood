const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }, fileName: filename,
  });
  module._compile(outputText, filename);
};
const { createGameApi } = require('../src/services/gameApi.ts');
const snapshot = () => ({
  profile: { id: 1, name: 'Guest', email: null, isGuest: true }, version: 0,
  state: { coins: 1000, totalDonated: 0, totalSpins: 0, totalWins: 0, donationsByProject: {},
    slotLogs: [{ id: 1, timestamp: '2026-11-15T01:00:00Z' }] },
  projects: [], rankings: [], history: [],
});
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
function harness(handler) {
  const values = new Map();
  const calls = [];
  let id = 0;
  const store = { async getItem(key) { return values.get(key) ?? null; }, async setItem(key, value) { values.set(key, value); } };
  const options = { baseUrl: 'http://api.test/api/v1/', store, uuid: () => 'request-' + ++id,
    transport: async (url, init) => {
      const path = url.replace('http://api.test/api/v1', '');
      const body = init.body ? JSON.parse(init.body) : null;
      calls.push({ path, body, headers: init.headers });
      return handler(path, body, init);
    } };
  return { options, api: createGameApi(options), calls, values };
}

test('loads remote state with Bearer auth and hydrates history dates', async () => {
  const h = harness((path) => path === '/auth/guest' ? json({ token: 'private-token' }) : json(snapshot()));
  const result = await h.api.load();
  assert.ok(result.state.slotLogs[0].timestamp instanceof Date);
  assert.equal(h.calls[0].headers.Authorization, undefined);
  assert.equal(h.calls[1].headers.Authorization, 'Bearer private-token');
  assert.equal(h.calls[1].path, '/me');
});

test('a lost guest response reuses its persisted installation credential', async () => {
  let first = true;
  const keys = [];
  const h = harness((path, body) => {
    if (path === '/auth/guest') {
      keys.push(body.installationKey);
      if (first) { first = false; throw new Error('connection lost'); }
      return json({ token: 'token' });
    }
    return json(snapshot());
  });
  await assert.rejects(h.api.load());
  await h.api.load();
  assert.equal(keys.length, 2);
  assert.equal(keys[0], keys[1]);
});

test('lost committed spin response is recovered after restart without another debit', async () => {
  let loseResponse = true;
  let commits = 0;
  const committed = new Map();
  const h = harness((path, body) => {
    if (path === '/auth/guest') return json({ token: 'token' });
    if (path === '/spins') {
      if (!committed.has(body.requestId)) { commits++; committed.set(body.requestId, { snapshot: snapshot(), result: { reels: [0, 1, 2] } }); }
      if (loseResponse) { loseResponse = false; throw new Error('response lost after commit'); }
      return json(committed.get(body.requestId));
    }
    return json(snapshot());
  });
  await h.api.load();
  await assert.rejects(h.api.spin(10, '1'));
  const restarted = createGameApi(h.options);
  await restarted.load();
  assert.equal(commits, 1);
  const spins = h.calls.filter(call => call.path === '/spins');
  assert.equal(spins.length, 2);
  assert.equal(spins[0].body.requestId, spins[1].body.requestId);
  assert.ok([...h.values].some(([key, value]) => key.endsWith('.pending') && value === ''));
});

test('changing bet while a prior spin is uncertain does not submit another request', async () => {
  const h = harness(path => {
    if (path === '/auth/guest') return json({ token: 'token' });
    if (path === '/spins') throw new Error('lost response');
    return json(snapshot());
  });
  await h.api.load();
  await assert.rejects(h.api.spin(10, '1'));
  await assert.rejects(h.api.spin(25, '1'), error => error.code === 'PENDING_ACTION');
  assert.equal(h.calls.filter(call => call.path === '/spins').length, 1);
});

test('definitive rejection clears pending request so a different valid operation can proceed', async () => {
  let count = 0;
  const h = harness(path => {
    if (path === '/auth/guest') return json({ token: 'token' });
    if (path === '/spins') return ++count === 1 ? json({ code: 'INSUFFICIENT_COINS', message: '不足' }, 422) : json({ snapshot: snapshot(), result: {} });
    return json(snapshot());
  });
  await h.api.load();
  await assert.rejects(h.api.spin(100, '1'), error => error.code === 'INSUFFICIENT_COINS');
  await h.api.spin(10, '2');
  const calls = h.calls.filter(call => call.path === '/spins');
  assert.notEqual(calls[0].body.requestId, calls[1].body.requestId);
});

test('simultaneous loads share authentication and pending-action recovery', async () => {
  const h = harness(async path => {
    await new Promise(resolve => setTimeout(resolve, 5));
    return path === '/auth/guest' ? json({ token: 'token' }) : json(snapshot());
  });
  await Promise.all([h.api.load(), h.api.load(), h.api.load()]);
  assert.equal(h.calls.filter(call => call.path === '/auth/guest').length, 1);
  assert.equal(h.calls.filter(call => call.path === '/me').length, 1);
});

test('server failure does not create a local result or discard a pending spin', async () => {
  const h = harness(path => {
    if (path === '/auth/guest') return json({ token: 'token' });
    if (path === '/spins') return json({ message: '一時的な障害' }, 500);
    return json(snapshot());
  });
  await h.api.load();
  await assert.rejects(h.api.spin(10, '1'), error => error.status === 500);
  const pending = [...h.values].find(([key]) => key.endsWith('.pending'))[1];
  assert.equal(JSON.parse(pending).bet, 10);
});

test('first launch asks for authentication without silently creating a guest', async () => {
  const h = harness(() => { throw new Error('must not call server'); });
  assert.equal(await h.api.restore(), null);
  assert.equal(h.calls.length, 0);
});

test('login persists its token and a fresh app instance restores the same player without a guest', async () => {
  const h = harness(path => path === '/auth/login' ? json({ token: 'registered', userId: 1 }) : json(snapshot()));
  await h.api.login('sora@example.test', 'password');
  const restored = await createGameApi(h.options).restore();
  assert.equal(restored.profile.id, 1);
  assert.equal(h.calls.filter(call => call.path === '/auth/guest').length, 0);
  assert.equal(h.calls.at(-1).headers.Authorization, 'Bearer registered');
});

test('failed login preserves the existing session and never creates a player', async () => {
  const h = harness(path => {
    if (path === '/auth/guest') return json({ token: 'guest', userId: 1 });
    if (path === '/auth/login') return json({ message: '認証失敗', code: 'INVALID_CREDENTIALS' }, 422);
    return json(snapshot());
  });
  await h.api.load();
  await assert.rejects(h.api.login('bad@example.test', 'wrong'), error => error.code === 'INVALID_CREDENTIALS');
  await createGameApi(h.options).restore();
  assert.equal(h.calls.at(-1).headers.Authorization, 'Bearer guest');
  assert.equal(h.calls.filter(call => call.path === '/auth/guest').length, 1);
});

test('expired session requires login instead of creating another player', async () => {
  const h = harness(path => path === '/auth/login' ? json({ token: 'expired', userId: 1 }) : json(snapshot()));
  await h.api.login('sora@example.test', 'password');
  const expired = createGameApi({ ...h.options, transport: async () => json({ message: '期限切れ' }, 401) });
  await assert.rejects(expired.restore(), error => error.status === 401);
  assert.equal(h.calls.filter(call => call.path === '/auth/guest').length, 0);
});

test('signup sends confirmation and starts with the issued account credential', async () => {
  const h = harness(path => path === '/auth/signup' ? json({ token: 'new-account', userId: 1 }, 201) : json(snapshot()));
  await h.api.signup('Sora', 'sora@example.test', 'long-password', 'long-password');
  assert.equal(h.calls[0].body.password_confirmation, 'long-password');
  assert.equal(h.calls[1].headers.Authorization, 'Bearer new-account');
  assert.equal(h.calls.some(call => call.path === '/auth/guest'), false);
});

test('logout revokes the token and restart stays on the login screen', async () => {
  const h = harness(path => path === '/auth/login' ? json({ token: 'registered', userId: 1 }) : json(snapshot()));
  await h.api.login('sora@example.test', 'password');
  await h.api.logout();
  assert.equal(h.calls.at(-1).path, '/auth/logout');
  assert.equal(h.calls.at(-1).headers.Authorization, 'Bearer registered');
  assert.equal(await createGameApi(h.options).restore(), null);
});

test('failed logout keeps credentials available for retry', async () => {
  const h = harness(path => {
    if (path === '/auth/login') return json({ token: 'registered', userId: 1 });
    if (path === '/auth/logout') throw new Error('offline');
    return json(snapshot());
  });
  await h.api.login('sora@example.test', 'password');
  await assert.rejects(h.api.logout());
  assert.equal((await createGameApi(h.options).restore()).profile.id, 1);
});

test('pending spin cannot be replayed using another player token', async () => {
  const h = harness(path => {
    if (path === '/auth/guest') return json({ token: 'guest', userId: 1 });
    if (path === '/spins') throw new Error('lost response');
    if (path === '/auth/login') return json({ token: 'another-player', userId: 2 });
    return json(snapshot());
  });
  await h.api.load();
  await assert.rejects(h.api.spin(10, '1'));
  await assert.rejects(h.api.login('other@example.test', 'password'), error => error.code === 'PENDING_ACCOUNT');
  assert.equal(h.calls.filter(call => call.path === '/spins').length, 1);
  assert.equal(h.calls.at(-1).path, '/auth/logout');
  assert.equal(h.calls.at(-1).headers.Authorization, 'Bearer another-player');
  assert.ok([...h.values].find(([key]) => key.endsWith('.pending'))[1]);
});

test('logging back into the same player recovers a pending spin with the fresh token', async () => {
  let lost = true;
  const h = harness((path, body, init) => {
    if (path === '/auth/guest') return json({ token: 'expired', userId: 1 });
    if (path === '/auth/login') return json({ token: 'fresh', userId: 1 });
    if (path === '/spins') {
      if (lost) { lost = false; throw new Error('lost response'); }
      assert.equal(init.headers.Authorization, 'Bearer fresh');
      return json({ snapshot: snapshot(), result: {} });
    }
    return json(snapshot());
  });
  await h.api.load();
  await assert.rejects(h.api.spin(10, '1'));
  await createGameApi(h.options).login('sora@example.test', 'password');
  const spins = h.calls.filter(call => call.path === '/spins');
  assert.equal(spins[0].body.requestId, spins[1].body.requestId);
});

test('failed account loading retains the previous displayed account credential', async () => {
  const h = harness((path, body, init) => {
    if (path === '/auth/guest') return json({ token: 'guest', userId: 1 });
    if (path === '/auth/login') return json({ token: 'other', userId: 2 });
    if (init.headers.Authorization === 'Bearer other') return json({ message: '一時エラー' }, 500);
    return json(snapshot());
  });
  await h.api.load();
  await assert.rejects(h.api.login('other@example.test', 'password'));
  assert.equal((await createGameApi(h.options).restore()).profile.id, 1);
  assert.equal(h.calls.at(-1).headers.Authorization, 'Bearer guest');
});

test('an explicit guest choice can start again after revocation when no play is pending', async () => {
  let revoked = false;
  const h = harness((path, body, init) => {
    if (path === '/auth/login') return json({ token: 'revoked', userId: 1 });
    if (path === '/auth/guest') return json({ token: 'new-guest', userId: 1 });
    if (revoked && init.headers.Authorization === 'Bearer revoked') return json({ message: '未認証' }, 401);
    return json(snapshot());
  });
  await h.api.login('sora@example.test', 'password');
  revoked = true;
  await h.api.guest();
  assert.equal(h.calls.at(-1).headers.Authorization, 'Bearer new-guest');
});

test('already revoked token can be logged out locally after a lost logout response', async () => {
  const h = harness(path => {
    if (path === '/auth/login') return json({ token: 'registered', userId: 1 });
    if (path === '/auth/logout') return json({ message: '未認証' }, 401);
    return json(snapshot());
  });
  await h.api.login('sora@example.test', 'password');
  await h.api.logout();
  assert.equal(await createGameApi(h.options).restore(), null);
});
