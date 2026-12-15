const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');

// Use the project's TypeScript compiler; no native runtime or test dependency needed.
require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    fileName: filename,
  });
  module._compile(outputText, filename);
};

const { spin, getWinProbability, generateStrip } = require('../src/services/slotEngine.ts');
const { createInitialState, applySpin, serializeGame, deserializeGame } = require('../src/services/gameState.ts');
const { createGameStorage } = require('../src/services/gameStorage.ts');
const { getDonationHistory } = require('../src/services/donationHistory.ts');
const { DONATION_PROJECTS } = require('../src/services/mockData.ts');
const { SLOT_SYMBOLS, BET_OPTIONS, VISIBLE_SYMBOLS } = require('../src/constants/slotConfig.ts');

const { newPlayer, arcadeAction, achievements, jstDay, defaultRules } = require('../server/src/arcade.ts');
const project = DONATION_PROJECTS[0];
const jackpot = () => spin(10, project.selfReturnRate, () => 0);
const miss = () => spin(10, project.selfReturnRate, () => 0.99);

test('offline bonus, free spin and daily budget survive saving without double spending', () => {
  const date = new Date('2026-12-13T14:59:00Z');
  const initial = { ...createInitialState(), player:{...newPlayer(),budget:10} };
  const state = applySpin(initial,10,project,jackpot(),date);
  assert.equal(state.player.bonus,1);
  assert.equal(initial.player.bonus,0);
  assert.throws(()=>applySpin(state,10,project,miss(),date));
  const choose = () => arcadeAction(state.player,'bonus','1',defaultRules,jstDay(),[],[],()=>0);
  choose();
  assert.throws(choose);
  const next = applySpin(state,10,project,{...jackpot(),free:true},date);
  assert.equal(next.player.free,1);
  assert.equal(next.player.bonus,0);
  assert.equal(next.player.spent,10);
  assert.equal(next.slotLogs[0].bet,0);
  assert.equal(next.coins,state.coins+jackpot().payout);
  assert.equal(next.player.collection.length,1);
  assert.deepEqual(deserializeGame(serializeGame(next)),next);
  assert.equal(jstDay(date.getTime()+60000),'2026-12-14');
  assert.equal(applySpin(next,10,project,miss(),new Date(date.getTime()+60000)).player.spent,10);
});

test('shop ownership, login rewards and unlocks are checked by the shared rules',()=>{
  const player=newPlayer();
  const act=(key,value='')=>arcadeAction(player,key,value,defaultRules,'2026-12-14',['1'],[true],Math.random);
  assert.equal(act('login'),100);
  assert.throws(()=>act('login'));
  assert.throws(()=>act('mission'));
  act('read','1');
  assert.equal(act('mission'),50);
  assert.throws(()=>act('mission'));
  assert.throws(()=>act('avatar','👑'));
  act('buy','premium');
  act('avatar','👑');
  assert.equal(player.credit,1000);
  assert.throws(()=>act('buy','premium'));
  assert.throws(()=>act('skin','gold'));
  assert.equal(act('buy','coins'),500);
  assert.equal(player.credit,900);
  assert.deepEqual(achievements({...player,collection:['seven3']},1000,['1'],{'1':1000}),[true,true,true,true,false,true]);
});

test('new players start with 1,000 coins and empty history', () => {
  const state = createInitialState();
  assert.equal(state.coins, 1000);
  assert.equal(state.totalSpins, 0);
  assert.deepEqual(state.slotLogs, []);
  assert.deepEqual(deserializeGame(serializeGame(state)), state);
});

// Fixed examples from the game guide. Returned coins, support and net change are distinct.
for (const [name, rolls, free, raw, paid, support, balance] of [
  ['triple', [0, 0, 0], false, 30, 7, 23, 997],
  ['outer pair', [0, 0.9, 0, 0, 0.5], false, 6, 1, 5, 991],
  ['miss', [0.99, 0, 0, 0], false, 0, 0, 0, 990],
  ['free triple', [0, 0, 0], true, 30, 7, 23, 1007],
]) {
  test(`10-coin spin at 25% return: ${name}`, () => {
    const initial = { ...createInitialState(), player: { ...newPlayer(), free: Number(free) } };
    const result = { ...spin(10, 0.25, () => rolls.shift()), free };
    const state = deserializeGame(serializeGame(applySpin(initial, 10, project, result)));
    assert.deepEqual([result.rawPayout, result.payout, result.donationAmount], [raw, paid, support]);
    assert.equal(state.coins, balance);
    assert.equal(state.donationsByProject[project.id], support);
    assert.equal(state.slotLogs.length, 1);
    assert.equal(state.slotLogs[0].bet, free ? 0 : 10);
    assert.equal(state.player.free, 0);
    assert.equal(state.player.bonus, Number(!free && result.matchCount === 3));
  });
}

test('a win commits bet, return, donation and history exactly once', () => {
  const initial = createInitialState();
  const result = jackpot();
  const state = applySpin(initial, 10, project, result);
  assert.equal(state.coins, 990 + result.payout);
  assert.equal(state.totalDonated, result.donationAmount);
  assert.equal(state.donationsByProject[project.id], result.donationAmount);
  assert.equal(state.totalSpins, 1);
  assert.equal(state.totalWins, 1);
  assert.equal(state.slotLogs[0].id, 1);
  assert.equal(initial.coins, 1000);
  assert.deepEqual(initial.slotLogs, []);
});

test('a loss deducts only the bet and records no donation', () => {
  const state = applySpin(createInitialState(), 10, project, miss());
  assert.equal(state.coins, 990);
  assert.equal(state.totalSpins, 1);
  assert.equal(state.totalWins, 0);
  assert.equal(state.totalDonated, 0);
  assert.equal(state.slotLogs[0].payout, 0);
  assert.equal(state.slotLogs[0].donation, 0);
  assert.deepEqual(deserializeGame(serializeGame(state)), state);
});

test('unsupported bets and insufficient balance leave state unchanged', () => {
  const initial = { ...createInitialState(), coins: 5 };
  for (const bet of [-10, 0, 5, NaN, Infinity, 10]) {
    assert.throws(() => applySpin(initial, bet, project, jackpot()));
  }
  assert.equal(initial.coins, 5);
});

test('save/reload restores dates, balances and independent project totals', async () => {
  let raw = null;
  const storage = createGameStorage({
    async getItem() { return raw; },
    async setItem(key, value) { raw = value; },
  });
  assert.equal((await storage.load()).coins, 1000);
  let state = applySpin(createInitialState(), 10, project, jackpot(), new Date(2026, 10, 10, 12));
  state = applySpin(state, 10, DONATION_PROJECTS[1], spin(10, 0.4, () => 0), new Date(2026, 10, 11, 12));
  await storage.save(state);
  const restored = await storage.load();
  assert.deepEqual(restored, state);
  assert.ok(restored.slotLogs[0].timestamp instanceof Date);
  assert.deepEqual(restored.slotLogs.map(log => log.id), [2, 1]);
});

test('read and write failures propagate and preserve the last saved snapshot', async () => {
  const previous = serializeGame(createInitialState());
  const storage = createGameStorage({
    async getItem() { return previous; },
    async setItem() { throw new Error('disk full'); },
  });
  await assert.rejects(storage.save(applySpin(createInitialState(), 10, project, jackpot())), /disk full/);
  assert.equal((await storage.load()).coins, 1000);
  await assert.rejects(createGameStorage({
    async getItem() { throw new Error('unavailable'); },
    async setItem() {},
  }).load(), /unavailable/);
});

test('invalid, incompatible and inconsistent saves are rejected', () => {
  for (const raw of ['invalid json', 'null', '{"version":2}', '{"version":1,"state":{}}']) {
    assert.throws(() => deserializeGame(raw));
  }
  const valid = serializeGame(applySpin(createInitialState(), 10, project, jackpot()));
  for (const change of [
    state => { state.coins = -1; },
    state => { state.totalDonated += 1; },
    state => { state.totalWins = 0; },
    state => { state.slotLogs[0].timestamp = 'bad date'; },
    state => { state.slotLogs[0].bet = -10; },
    state => { state.donationsByProject[project.id] = 999; },
  ]) {
    const saved = JSON.parse(valid);
    change(saved.state);
    assert.throws(() => deserializeGame(JSON.stringify(saved)));
  }
});

test('invalid spin inputs cannot generate winnings', () => {
  for (const bet of [0, -10, 11, NaN, Infinity]) assert.throws(() => spin(bet, 0.25));
  for (const rate of [-1, 2, NaN, Infinity]) assert.throws(() => spin(10, rate));
});

test('all three matching symbols use their documented multipliers', () => {
  const totalWeight = SLOT_SYMBOLS.reduce((sum, symbol) => sum + symbol.probability, 0);
  let previousWeight = 0;
  for (const symbol of SLOT_SYMBOLS) {
    const values = [0, 0, (previousWeight + symbol.probability / 2) / totalWeight];
    const result = spin(100, 0.25, () => values.shift());
    assert.equal(result.matchCount, 3);
    assert.equal(result.rawPayout, 100 * symbol.multiplier);
    assert.equal(result.payout + result.donationAmount, result.rawPayout);
    previousWeight += symbol.probability;
  }
});

test('two matching symbols pay 20% and integer rounding conserves every coin', () => {
  const values = [0, 0.99, 0, 0, 0.5];
  const result = spin(25, 0.25, () => values.shift());
  assert.equal(result.matchCount, 2);
  assert.equal(result.rawPayout, 15);
  assert.equal(result.payout, 3);
  assert.equal(result.donationAmount, 12);
});

for (const [index, expected] of [0.70, 0.58, 0.50, 0.38, 0.30, 0.22].entries()) {
  test(`${DONATION_PROJECTS[index].country}: odds, matches and payout conservation`, () => {
    const rate = DONATION_PROJECTS[index].selfReturnRate;
    assert.ok(Math.abs(getWinProbability(rate) - expected) < 1e-10);
    let seed = 123456 + index;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    let wins = 0;
    for (let i = 0; i < 10000; i++) {
      const result = spin(BET_OPTIONS[i % BET_OPTIONS.length], rate, random);
      const unique = new Set(result.reels).size;
      assert.equal(result.isWin, unique < 3);
      assert.equal(result.matchCount, unique === 1 ? 3 : unique === 2 ? 2 : 0);
      assert.equal(result.payout + result.donationAmount, result.rawPayout);
      assert.ok(Number.isInteger(result.payout) && result.payout >= 0);
      wins += Number(result.isWin);
    }
    assert.ok(Math.abs(wins / 10000 - expected) < 0.025);
  });
}

test('animation center payline matches the selected result', () => {
  for (let i = 0; i < SLOT_SYMBOLS.length; i++) {
    const strip = generateStrip(i);
    assert.equal(strip[strip.length - VISIBLE_SYMBOLS + 1], i);
  }
});

test('reels show distinct symbols during movement, at rest and when skipping', () => {
  const symbols = SLOT_SYMBOLS.map((_, i) => i);
  for (const reel of [0, 1, 2]) {
    for (const target of symbols) {
      const stopped = generateStrip(target, VISIBLE_SYMBOLS, reel);
      assert.equal(stopped.length, 3);
      assert.equal(stopped[1], target);
      assert.equal(new Set(stopped).size, 3);
      for (const previous of symbols) {
        const strip = generateStrip(target, undefined, reel, previous);
        assert.deepEqual(strip.slice(0, VISIBLE_SYMBOLS), generateStrip(previous, VISIBLE_SYMBOLS, reel));
        assert.deepEqual(strip.slice(-VISIBLE_SYMBOLS), stopped);
        for (let i = 0; i <= strip.length - symbols.length; i++) {
          const turn = strip.slice(i, i + symbols.length);
          assert.deepEqual(turn.sort((a, b) => a - b), symbols);
        }
      }
    }
  }
});

test('empty history displays zero rather than invented donations', () => {
  const history = getDonationHistory([], new Date(2026, 10, 11, 12));
  assert.equal(history.length, 14);
  assert.ok(history.every(day => day.amount === 0));
});

test('chart includes older contributions, local midnight boundaries and the latest day', () => {
  const logs = [
    { timestamp: new Date(2026, 9, 1), donation: 100 },
    { timestamp: new Date(2026, 10, 10, 23, 59), donation: 20 },
    { timestamp: new Date(2026, 10, 11, 0), donation: 30 },
    { timestamp: new Date(2026, 10, 12, 0), donation: 999 },
  ];
  const history = getDonationHistory(logs, new Date(2026, 10, 11, 12));
  assert.equal(history[0].amount, 100);
  assert.deepEqual(history.at(-2), { date: '11/10', amount: 120 });
  assert.deepEqual(history.at(-1), { date: '11/11', amount: 150 });
  assert.deepEqual(history, getDonationHistory(logs, new Date(2026, 10, 11, 12)));
});
