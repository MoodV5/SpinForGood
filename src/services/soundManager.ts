import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync, type AudioPlayer } from 'expo-audio';
import { Asset } from 'expo-asset';

export const SOUNDS = {
  tap: require('../../assets/sounds/tap.wav'),
  lever: require('../../assets/sounds/lever.wav'),
  spin: require('../../assets/sounds/spin.wav'),
  stop: require('../../assets/sounds/stop.wav'),
  win: require('../../assets/sounds/win.wav'),
  triple: require('../../assets/sounds/triple.wav'),
  jackpot: require('../../assets/sounds/jackpot.wav'),
  lose: require('../../assets/sounds/lose.wav'),
};

type SoundName = keyof typeof SOUNDS;
const names = Object.keys(SOUNDS) as SoundName[];
const soundObjects: Partial<Record<SoundName, AudioPlayer>> = {};
const playbackRequests: Partial<Record<SoundName, number>> = {};
const subscriptions = new Map<AudioPlayer, { remove(): void }>();
const pendingLoads = new Map<AudioPlayer, () => void>();
let initialization: Promise<void> | undefined;
let generation = 0;
let volume = 1;

function waitForPlayer(sound: AudioPlayer, name: SoundName): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      pendingLoads.delete(sound);
      if (error) reject(error); else resolve();
    };
    subscriptions.set(sound, sound.addListener('playbackStatusUpdate', status => {
      if (status.error) {
        const error = new Error(`${name}: ${status.error}`);
        console.warn('Sound playback failed:', error);
        finish(error);
      } else if (status.isLoaded) finish();
    }));
    pendingLoads.set(sound, () => finish());
    if (sound.isLoaded) finish();
    else timeout = setTimeout(() => finish(new Error(`Sound loading timed out: ${name}`)), 10000);
  });
}

export const SoundManager = {
  volume(value:number) {
    volume = value;
    for (const sound of Object.values(soundObjects)) if (sound) sound.volume = volume;
  },
  init(): Promise<void> {
    if (initialization) return initialization;
    const currentGeneration = generation;
    const pending = (async () => {
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
        shouldPlayInBackground: false,
        shouldRouteThroughEarpiece: false,
        interruptionMode: 'mixWithOthers',
      });
      if (currentGeneration !== generation) return;
      await setIsAudioActiveAsync(true);
      if (currentGeneration !== generation) return;

      await Promise.all(names.map(async name => {
        // Expo Go serves bundled assets over the network; cache the WAV before AVPlayer opens it.
        const asset = Asset.fromModule(SOUNDS[name]);
        await asset.downloadAsync();
        if (currentGeneration !== generation) return;
        const sound = createAudioPlayer({ uri: asset.localUri ?? asset.uri }, {
          keepAudioSessionActive: true,
        });
        soundObjects[name] = sound;
        sound.loop = name === 'spin';
        sound.muted = false;
        sound.volume = volume;
        await waitForPlayer(sound, name);
      }));
    })();
    initialization = pending;
    void pending.catch(error => {
      if (currentGeneration !== generation) return;
      SoundManager.dispose();
      console.warn('Failed to prepare sounds:', error);
    });
    return pending;
  },

  async play(name: SoundName) {
    const currentGeneration = generation;
    const request = (playbackRequests[name] ?? 0) + 1;
    playbackRequests[name] = request;
    try {
      let sound = soundObjects[name];
      if (!sound?.isLoaded) {
        await SoundManager.init();
        sound = soundObjects[name];
      }
      const isCurrent = () => generation === currentGeneration && playbackRequests[name] === request && soundObjects[name] === sound;
      if (!sound?.isLoaded || !isCurrent()) return;

      // An initial seek on a still-loading AVPlayer can stall playback. Only rewind loaded replays.
      if (sound.currentTime > 0 || sound.playing) {
        sound.pause();
        await sound.seekTo(0, 0, 0);
      }
      if (isCurrent()) sound.play();
    } catch (error) {
      if (currentGeneration === generation) console.warn(`Failed to play sound: ${name}`, error);
    }
  },

  stop(name: SoundName) {
    playbackRequests[name] = (playbackRequests[name] ?? 0) + 1;
    try {
      // Rewind on the next play, so an asynchronous stop seek cannot overwrite a new play.
      soundObjects[name]?.pause();
    } catch (error) {
      console.warn(`Failed to stop sound: ${name}`, error);
    }
  },

  dispose() {
    generation += 1;
    initialization = undefined;
    for (const cancel of pendingLoads.values()) cancel();
    pendingLoads.clear();
    for (const subscription of subscriptions.values()) subscription.remove();
    subscriptions.clear();
    for (const name of names) {
      const sound = soundObjects[name];
      delete soundObjects[name];
      delete playbackRequests[name];
      try { sound?.release(); } catch { /* Already released by the native runtime. */ }
    }
  },
};
