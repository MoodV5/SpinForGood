const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const source = ts.transpileModule(fs.readFileSync('src/services/soundManager.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const tick = () => new Promise(resolve => setImmediate(resolve));
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

function harness({ loaded = false, download, mode } = {}) {
  const players = [];
  const downloads = [];
  const warnings = [];
  const audio = {
    modes: [], active: [],
    async setAudioModeAsync(value) { audio.modes.push(value); if (mode) await mode(); },
    async setIsAudioActiveAsync(value) { audio.active.push(value); },
    createAudioPlayer(asset, options) {
      const listeners = new Set();
      const player = {
        asset, options, isLoaded: loaded, currentTime: 0, playing: false,
        plays: 0, seeks: [], released: false, listeners,
        addListener(name, listener) {
          assert.equal(name, 'playbackStatusUpdate');
          listeners.add(listener);
          return { remove() { listeners.delete(listener); } };
        },
        emit(status) {
          if (status.isLoaded) this.isLoaded = true;
          for (const listener of listeners) listener(status);
        },
        play() {
          assert.equal(this.isLoaded, true, 'AVPlayer must be ready before playback');
          assert.equal(this.released, false);
          this.playing = true;
          this.plays++;
        },
        pause() { this.playing = false; },
        async seekTo(...args) {
          assert.equal(this.isLoaded, true, 'Do not seek a loading native player');
          this.seeks.push(args);
          this.currentTime = args[0];
        },
        release() { this.released = true; this.playing = false; },
      };
      players.push(player);
      return player;
    },
  };
  const exports = {};
  vm.runInNewContext(source, {
    exports, setTimeout, clearTimeout,
    console: { warn: (...args) => warnings.push(args) },
    require(name) {
      if (name === 'expo-audio') return audio;
      if (name === 'expo-asset') return { Asset: { fromModule(id) {
        return {
          uri: `http://metro/${id}`, localUri: null,
          async downloadAsync() {
            downloads.push(id);
            if (download) await download(id);
            this.localUri = `file:///cache/${id}`;
          },
        };
      } } };
      if (name.endsWith('.wav')) return name.split('/').at(-1);
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  const manager = exports.SoundManager;
  return { manager, audio, players, downloads, warnings,
    player: name => players.find(p => p.asset.uri.endsWith(`/${name}.wav`)),
    ready: () => players.forEach(p => p.emit({ isLoaded: true })),
  };
}

test('sound preparation downloads to the device and waits for every native player', async t => {
  const h = harness();
  t.after(() => h.manager.dispose());
  const preparing = h.manager.init();
  assert.equal(h.manager.init(), preparing, 'Concurrent initialization must share players');
  let finished = false;
  preparing.then(() => { finished = true; });
  await tick();
  assert.deepEqual(h.downloads.slice().sort(), [
    'jackpot.wav', 'lever.wav', 'lose.wav', 'spin.wav', 'stop.wav', 'tap.wav', 'triple.wav', 'win.wav',
  ]);
  assert.equal(h.players.length, h.downloads.length);
  assert.equal(finished, false);
  assert.equal(h.audio.modes[0].playsInSilentMode, true);
  assert.equal(h.audio.modes[0].allowsRecording, false);
  assert.equal(h.audio.modes[0].shouldRouteThroughEarpiece, false);
  assert.deepEqual(h.audio.active, [true]);
  assert.ok(h.players.every(p => p.asset.uri.startsWith('file:///cache/')));
  assert.ok(h.players.every(p => p.options.keepAudioSessionActive && !p.muted && p.volume > 0));
  assert.equal(h.player('spin').loop, true);
  assert.equal(h.players.filter(p => p.loop).length, 1);
  h.ready();
  await preparing;
  assert.equal(finished, true);
});

test('a first tap during loading plays once when ready without an initial seek', async t => {
  const h = harness();
  t.after(() => h.manager.dispose());
  const playing = h.manager.play('tap');
  await tick();
  const tap = h.player('tap');
  assert.equal(tap.plays, 0);
  assert.equal(tap.seeks.length, 0);
  h.ready();
  await playing;
  assert.equal(tap.plays, 1);
  assert.equal(tap.seeks.length, 0);
});

test('stop cancels a spin requested before assets finish downloading', async t => {
  const gate = deferred();
  const h = harness({ loaded: true, download: () => gate.promise });
  t.after(() => h.manager.dispose());
  const playing = h.manager.play('spin');
  await tick();
  assert.equal(h.players.length, 0);
  h.manager.stop('spin');
  gate.resolve();
  await playing;
  assert.equal(h.player('spin').plays, 0);
  await h.manager.play('spin');
  assert.equal(h.player('spin').plays, 1);
});

test('replay seeks exactly to zero and stop cancels a pending restart', async t => {
  const h = harness({ loaded: true });
  t.after(() => h.manager.dispose());
  await h.manager.play('win');
  const win = h.player('win');
  win.currentTime = 1;
  win.playing = false;
  await h.manager.play('win');
  assert.equal(win.plays, 2);
  assert.deepEqual(Array.from(win.seeks[0]), [0, 0, 0]);
  const gate = deferred();
  win.seekTo = () => gate.promise;
  const restarting = h.manager.play('win');
  h.manager.stop('win');
  gate.resolve();
  await restarting;
  assert.equal(win.plays, 2, 'A stopped request must not restart after its seek finishes');
  assert.equal(win.playing, false);
});

test('rapid play requests during loading keep only the latest request', async t => {
  const h = harness();
  t.after(() => h.manager.dispose());
  const requests = [h.manager.play('tap'), h.manager.play('tap'), h.manager.play('tap')];
  await tick();
  h.ready();
  await Promise.all(requests);
  assert.equal(h.player('tap').plays, 1);
});

test('dispose cancels pending loads and releases native players and listeners', async () => {
  const h = harness();
  const playing = h.manager.play('spin');
  await tick();
  h.manager.dispose();
  await playing;
  assert.ok(h.players.every(p => p.released && p.listeners.size === 0 && p.plays === 0));
});

test('dispose during mode setup prevents players from appearing later', async () => {
  const gate = deferred();
  const h = harness({ mode: () => gate.promise });
  const preparing = h.manager.init();
  h.manager.dispose();
  gate.resolve();
  await preparing;
  assert.equal(h.players.length, 0);
  assert.equal(h.audio.active.length, 0);
});

test('native load errors are reported, cleaned up, and retryable', async t => {
  const h = harness();
  t.after(() => h.manager.dispose());
  const preparing = h.manager.init();
  await tick();
  const rejected = assert.rejects(preparing, /decode failed/);
  h.player('tap').emit({ error: 'decode failed', isLoaded: false });
  await rejected;
  assert.ok(h.players.every(p => p.released));
  assert.ok(h.warnings.length > 0);
  const retry = h.manager.play('tap');
  await tick();
  h.ready();
  await retry;
  const retriedTap = h.players.find(player => !player.released && player.asset.uri.endsWith('/tap.wav'));
  assert.equal(retriedTap.plays, 1);
});
